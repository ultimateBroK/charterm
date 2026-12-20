use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::{HashMap, VecDeque};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Weak};
use std::time::{Duration, Instant};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::{oneshot, Mutex};

const MAX_TEXT_CHARS: usize = 240;
const MAX_AUDIO_CACHE: usize = 128;
const TTS_REQUEST_TIMEOUT: Duration = Duration::from_secs(30);
const TTS_IDLE_TIMEOUT: Duration = Duration::from_secs(15 * 60);

#[derive(Debug, Clone)]
pub struct TtsAudio {
    pub bytes: Vec<u8>,
    pub mime: String,
    pub engine_used: String,
    pub cached: bool,
}

#[derive(Debug, Clone)]
pub enum TtsError {
    BadInput(String),
    Unavailable(String),
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TtsIpcRequest<'a> {
    id: &'a str,
    op: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    lang: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    text: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    voice: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    speed: Option<f64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct TtsIpcResponse {
    id: String,
    ok: bool,
    mime: Option<String>,
    engine_used: Option<String>,
    audio_base64: Option<String>,
    error: Option<String>,
}

struct AudioCache {
    map: HashMap<String, TtsAudio>,
    order: VecDeque<String>,
}

impl AudioCache {
    fn new() -> Self {
        Self {
            map: HashMap::new(),
            order: VecDeque::new(),
        }
    }

    fn get(&mut self, key: &str) -> Option<TtsAudio> {
        let mut hit = self.map.get(key)?.clone();
        self.order.retain(|k| k != key);
        self.order.push_back(key.to_string());
        hit.cached = true;
        Some(hit)
    }

    fn put(&mut self, key: String, item: TtsAudio) {
        if self.map.contains_key(&key) {
            self.order.retain(|k| k != &key);
        } else if self.map.len() >= MAX_AUDIO_CACHE {
            if let Some(oldest) = self.order.pop_front() {
                self.map.remove(&oldest);
            }
        }
        self.order.push_back(key.clone());
        self.map.insert(key, item);
    }
}

type PendingMap = Arc<Mutex<HashMap<String, oneshot::Sender<TtsIpcResponse>>>>;

struct WorkerProc {
    child: Child,
    stdin: ChildStdin,
    pending: PendingMap,
    reader_alive: Arc<AtomicBool>,
    last_used: Instant,
}

struct PendingCleanupGuard {
    pending: Option<(PendingMap, String)>,
}

impl PendingCleanupGuard {
    fn new(pending: PendingMap, id: String) -> Self {
        Self {
            pending: Some((pending, id)),
        }
    }

    fn disarm(&mut self) {
        self.pending = None;
    }
}

impl Drop for PendingCleanupGuard {
    fn drop(&mut self) {
        if let Some((pending, id)) = self.pending.take() {
            if let Ok(handle) = tokio::runtime::Handle::try_current() {
                handle.spawn(async move {
                    pending.lock().await.remove(&id);
                });
            }
        }
    }
}

pub struct TtsManager {
    bin_path: PathBuf,
    next_id: AtomicU64,
    cache: Mutex<AudioCache>,
    worker: Arc<Mutex<Option<WorkerProc>>>,
    reaper_started: AtomicBool,
}

pub fn normalize_tts_lang(raw: Option<&str>) -> &'static str {
    match raw.map(str::trim) {
        Some(s) if s.eq_ignore_ascii_case("vi") => "vi",
        _ => "en",
    }
}

pub fn resolve_tts_binary(root_dir: &Path) -> PathBuf {
    if let Some(explicit) = std::env::var_os("CHARTERM_TTS_BIN")
        .map(PathBuf::from)
        .filter(|p| p.is_file())
    {
        return explicit;
    }
    let bin_name = if cfg!(windows) {
        "charterm_tts.exe"
    } else {
        "charterm_tts"
    };
    for cand in [
        root_dir.join("target").join("release").join(bin_name),
        root_dir.join("target").join("debug").join(bin_name),
    ] {
        if cand.is_file() {
            return cand;
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let sibling = dir.join(bin_name);
            if sibling.is_file() {
                return sibling;
            }
        }
    }
    PathBuf::from(bin_name)
}

impl TtsManager {
    pub fn discover(root_dir: &Path) -> Self {
        let bin_path = resolve_tts_binary(root_dir);
        Self {
            bin_path,
            next_id: AtomicU64::new(1),
            cache: Mutex::new(AudioCache::new()),
            worker: Arc::new(Mutex::new(None)),
            reaper_started: AtomicBool::new(false),
        }
    }

    pub fn with_bin(bin_path: PathBuf) -> Self {
        Self {
            bin_path,
            next_id: AtomicU64::new(1),
            cache: Mutex::new(AudioCache::new()),
            worker: Arc::new(Mutex::new(None)),
            reaper_started: AtomicBool::new(false),
        }
    }

    fn ensure_reaper_started(&self) {
        if self
            .reaper_started
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_ok()
        {
            let weak: Weak<Mutex<Option<WorkerProc>>> = Arc::downgrade(&self.worker);
            tokio::spawn(async move {
                let mut ticker = tokio::time::interval(Duration::from_secs(60));
                loop {
                    ticker.tick().await;
                    let Some(worker_arc) = weak.upgrade() else {
                        break;
                    };
                    let mut guard = worker_arc.lock().await;
                    let should_reap = if let Some(w) = guard.as_ref() {
                        !w.reader_alive.load(Ordering::SeqCst)
                            || (w.last_used.elapsed() > TTS_IDLE_TIMEOUT
                                && w.pending.lock().await.is_empty())
                    } else {
                        false
                    };
                    if should_reap {
                        if let Some(mut old) = guard.take() {
                            let _ = old.child.kill().await;
                        }
                    }
                }
            });
        }
    }

    async fn send_ipc_line(
        &self,
        id: &str,
        line: &str,
    ) -> Result<(oneshot::Receiver<TtsIpcResponse>, PendingMap), TtsError> {
        self.ensure_reaper_started();
        let mut guard = self.worker.lock().await;
        if let Some(w) = guard.as_mut() {
            let dead = !w.reader_alive.load(Ordering::SeqCst)
                || w.child.try_wait().ok().flatten().is_some()
                || (w.last_used.elapsed() > TTS_IDLE_TIMEOUT && w.pending.lock().await.is_empty());
            if dead {
                let _ = w.child.kill().await;
                w.pending.lock().await.clear();
                *guard = None;
            }
        }

        if guard.is_none() {
            let mut cmd = Command::new(&self.bin_path);
            cmd.kill_on_drop(true)
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::inherit());
            let mut child = cmd.spawn().map_err(|e| {
                TtsError::Unavailable(format!(
                    "Failed to launch charterm_tts ({}): {e}",
                    self.bin_path.display()
                ))
            })?;
            let Some(stdin) = child.stdin.take() else {
                let _ = child.kill().await;
                return Err(TtsError::Unavailable(
                    "charterm_tts missing piped stdin".to_string(),
                ));
            };
            let Some(stdout) = child.stdout.take() else {
                let _ = child.kill().await;
                return Err(TtsError::Unavailable(
                    "charterm_tts missing piped stdout".to_string(),
                ));
            };

            let worker_pending: PendingMap = Arc::new(Mutex::new(HashMap::new()));
            let reader_alive = Arc::new(AtomicBool::new(true));
            let pending_for_reader = worker_pending.clone();
            let alive_for_reader = reader_alive.clone();
            tokio::spawn(async move {
                let mut reader = BufReader::new(stdout);
                let mut buf = Vec::new();
                loop {
                    buf.clear();
                    match reader.read_until(b'\n', &mut buf).await {
                        Ok(0) | Err(_) => break,
                        Ok(_) => {
                            let line_str = String::from_utf8_lossy(&buf);
                            let trimmed = line_str.trim();
                            if trimmed.is_empty() {
                                continue;
                            }
                            if let Ok(msg) = serde_json::from_str::<TtsIpcResponse>(trimmed) {
                                if let Some(waiter) =
                                    pending_for_reader.lock().await.remove(&msg.id)
                                {
                                    let _ = waiter.send(msg);
                                }
                            }
                        }
                    }
                }
                alive_for_reader.store(false, Ordering::SeqCst);
                pending_for_reader.lock().await.clear();
            });

            *guard = Some(WorkerProc {
                child,
                stdin,
                pending: worker_pending,
                reader_alive,
                last_used: Instant::now(),
            });
        }

        let w = guard.as_mut().expect("worker spawned");
        let (tx, rx) = oneshot::channel();
        let pending_ref = w.pending.clone();
        pending_ref.lock().await.insert(id.to_string(), tx);
        w.last_used = Instant::now();

        let write_res = async {
            w.stdin
                .write_all(format!("{line}\n").as_bytes())
                .await?;
            w.stdin.flush().await
        }
        .await;

        if let Err(e) = write_res {
            pending_ref.lock().await.remove(id);
            let _ = w.child.kill().await;
            *guard = None;
            return Err(TtsError::Unavailable(format!("TTS write/flush failed: {e}")));
        }

        Ok((rx, pending_ref))
    }

    async fn roundtrip_ipc(&self, id: &str, payload: &str) -> Result<TtsIpcResponse, TtsError> {
        let mut guard = PendingCleanupGuard::new(Arc::new(Mutex::new(HashMap::new())), String::new());
        guard.disarm();

        let (rx, pending_map) =
            tokio::time::timeout(TTS_REQUEST_TIMEOUT, self.send_ipc_line(id, payload))
                .await
                .map_err(|_| TtsError::Unavailable("charterm_tts send timed out".to_string()))??;
        let mut cleanup = PendingCleanupGuard::new(pending_map.clone(), id.to_string());
        let res = match tokio::time::timeout(TTS_REQUEST_TIMEOUT, rx).await {
            Ok(Ok(r)) => Ok(r),
            Ok(Err(_)) => Err(TtsError::Unavailable(
                "charterm_tts exited before replying".to_string(),
            )),
            Err(_) => Err(TtsError::Unavailable(
                "charterm_tts request timed out".to_string(),
            )),
        };
        if res.is_ok() {
            cleanup.disarm();
        }
        res
    }

    pub async fn status(&self) -> serde_json::Value {
        let guard = self.worker.lock().await;
        let worker_alive = guard
            .as_ref()
            .map(|w| w.reader_alive.load(Ordering::SeqCst))
            .unwrap_or(false);
        drop(guard);
        let cached_count = self.cache.lock().await.map.len();
        json!({
            "ok": true,
            "workerAlive": worker_alive,
            "engine": "kokoro+piper",
            "cachedCount": cached_count,
            "binaryPath": self.bin_path.display().to_string(),
        })
    }

    pub async fn speak(
        &self,
        raw_text: &str,
        lang: Option<&str>,
        voice: Option<&str>,
        speed: Option<f64>,
    ) -> Result<TtsAudio, TtsError> {
        let sanitized: String = raw_text
            .trim()
            .chars()
            .filter(|c| !c.is_control() || *c == ' ')
            .take(MAX_TEXT_CHARS)
            .collect();
        if sanitized.is_empty() {
            return Err(TtsError::BadInput("Missing text".to_string()));
        }
        let eff_lang = normalize_tts_lang(lang);
        let eff_voice = voice.map(str::trim).filter(|s| !s.is_empty());
        let eff_speed = speed
            .filter(|v| v.is_finite())
            .map(|v| (v.clamp(0.5, 2.0) * 100.0).round() / 100.0);
        let speed_hundredths = eff_speed.map(|s| (s * 100.0).round() as i64).unwrap_or(100);
        let cache_key = serde_json::to_string(&(eff_lang, eff_voice, speed_hundredths, &sanitized))
            .unwrap_or_else(|_| sanitized.clone());

        if let Some(hit) = self.cache.lock().await.get(&cache_key) {
            return Ok(hit);
        }

        let id = self.next_id.fetch_add(1, Ordering::SeqCst).to_string();
        let payload = serde_json::to_string(&TtsIpcRequest {
            id: &id,
            op: "speak",
            lang: Some(eff_lang),
            text: Some(&sanitized),
            voice: eff_voice,
            speed: eff_speed,
        })
        .map_err(|e| TtsError::Unavailable(e.to_string()))?;

        let resp = self.roundtrip_ipc(&id, &payload).await?;
        if !resp.ok {
            return Err(TtsError::Unavailable(
                resp.error
                    .unwrap_or_else(|| "charterm_tts synthesis error".to_string()),
            ));
        }
        let b64 = resp.audio_base64.ok_or_else(|| {
            TtsError::Unavailable("charterm_tts returned empty audioBase64".to_string())
        })?;
        let bytes = BASE64
            .decode(b64.as_bytes())
            .map_err(|e| TtsError::Unavailable(format!("Invalid TTS base64: {e}")))?;
        let audio = TtsAudio {
            bytes,
            mime: resp.mime.unwrap_or_else(|| "audio/wav".to_string()),
            engine_used: resp.engine_used.unwrap_or_else(|| "neural".to_string()),
            cached: false,
        };
        self.cache.lock().await.put(cache_key, audio.clone());
        Ok(audio)
    }

    pub async fn warm(&self, lang: Option<&str>) -> Result<(), TtsError> {
        let eff_lang = normalize_tts_lang(lang);
        let id = self.next_id.fetch_add(1, Ordering::SeqCst).to_string();
        let payload = serde_json::to_string(&TtsIpcRequest {
            id: &id,
            op: "warm",
            lang: Some(eff_lang),
            text: None,
            voice: None,
            speed: None,
        })
        .map_err(|e| TtsError::Unavailable(e.to_string()))?;
        let resp = self.roundtrip_ipc(&id, &payload).await?;
        if resp.ok {
            Ok(())
        } else {
            Err(TtsError::Unavailable(
                resp.error.unwrap_or_else(|| "warm failed".to_string()),
            ))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_tts_binary_uses_platform_exe_name_and_prefers_release() {
        let bin_name = if cfg!(windows) {
            "charterm_tts.exe"
        } else {
            "charterm_tts"
        };
        let tmp = std::env::temp_dir().join(format!("charterm-tts-resolve-{}", std::process::id()));
        let rel = tmp.join("target").join("release").join(bin_name);
        let dbg = tmp.join("target").join("debug").join(bin_name);
        std::fs::create_dir_all(dbg.parent().unwrap()).unwrap();
        std::fs::write(&dbg, b"").unwrap();
        assert_eq!(resolve_tts_binary(&tmp), dbg);

        std::fs::create_dir_all(rel.parent().unwrap()).unwrap();
        std::fs::write(&rel, b"").unwrap();
        assert_eq!(resolve_tts_binary(&tmp), rel);

        let _ = std::fs::remove_dir_all(&tmp);
    }
}
