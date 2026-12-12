use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, VecDeque};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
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
    id: u64,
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
    id: u64,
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

struct WorkerProc {
    child: Child,
    stdin: ChildStdin,
    last_used: Instant,
}

pub struct TtsManager {
    bin_path: PathBuf,
    next_id: AtomicU64,
    cache: Mutex<AudioCache>,
    pending: Arc<Mutex<HashMap<u64, oneshot::Sender<TtsIpcResponse>>>>,
    worker: Mutex<Option<WorkerProc>>,
}

impl TtsManager {
    pub fn discover(root_dir: &Path) -> Self {
        let bin_path = std::env::var_os("CHARTERM_TTS_BIN")
            .map(PathBuf::from)
            .filter(|p| p.exists())
            .or_else(|| {
                let candidate = root_dir.join("target/release/charterm_tts");
                candidate.exists().then_some(candidate)
            })
            .or_else(|| {
                let candidate = root_dir.join("target/debug/charterm_tts");
                candidate.exists().then_some(candidate)
            })
            .unwrap_or_else(|| PathBuf::from("charterm_tts"));

        Self {
            bin_path,
            next_id: AtomicU64::new(1),
            cache: Mutex::new(AudioCache::new()),
            pending: Arc::new(Mutex::new(HashMap::new())),
            worker: Mutex::new(None),
        }
    }

    pub fn with_bin(bin_path: PathBuf) -> Self {
        Self {
            bin_path,
            next_id: AtomicU64::new(1),
            cache: Mutex::new(AudioCache::new()),
            pending: Arc::new(Mutex::new(HashMap::new())),
            worker: Mutex::new(None),
        }
    }

    async fn ensure_worker_and_send(
        &self,
        line: String,
        id: u64,
    ) -> Result<oneshot::Receiver<TtsIpcResponse>, TtsError> {
        let (tx, rx) = oneshot::channel();
        self.pending.lock().await.insert(id, tx);

        let mut guard = self.worker.lock().await;
        if let Some(w) = guard.as_mut() {
            if w.child.try_wait().ok().flatten().is_some()
                || w.last_used.elapsed() > TTS_IDLE_TIMEOUT
            {
                let _ = w.child.kill().await;
                *guard = None;
            }
        }

        if guard.is_none() {
            let mut cmd = Command::new(&self.bin_path);
            cmd.stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::inherit());
            let mut child = match cmd.spawn() {
                Ok(c) => c,
                Err(e) => {
                    self.pending.lock().await.remove(&id);
                    return Err(TtsError::Unavailable(format!(
                        "Failed to launch charterm_tts ({}): {e}",
                        self.bin_path.display()
                    )));
                }
            };
            let Some(stdin) = child.stdin.take() else {
                let _ = child.kill().await;
                self.pending.lock().await.remove(&id);
                return Err(TtsError::Unavailable(
                    "charterm_tts missing piped stdin".to_string(),
                ));
            };
            let Some(stdout) = child.stdout.take() else {
                let _ = child.kill().await;
                self.pending.lock().await.remove(&id);
                return Err(TtsError::Unavailable(
                    "charterm_tts missing piped stdout".to_string(),
                ));
            };
            let pending = self.pending.clone();
            tokio::spawn(async move {
                let mut reader = BufReader::new(stdout).lines();
                while let Ok(Some(raw)) = reader.next_line().await {
                    let trimmed = raw.trim();
                    if trimmed.is_empty() {
                        continue;
                    }
                    if let Ok(msg) = serde_json::from_str::<TtsIpcResponse>(trimmed) {
                        if let Some(waiter) = pending.lock().await.remove(&msg.id) {
                            let _ = waiter.send(msg);
                        }
                    }
                }
                pending.lock().await.clear();
            });
            *guard = Some(WorkerProc {
                child,
                stdin,
                last_used: Instant::now(),
            });
        }

        let w = guard.as_mut().expect("worker spawned");
        w.last_used = Instant::now();
        if let Err(e) = w.stdin.write_all(format!("{line}\n").as_bytes()).await {
            let _ = w.child.kill().await;
            *guard = None;
            self.pending.lock().await.remove(&id);
            return Err(TtsError::Unavailable(format!("TTS write failed: {e}")));
        }
        let _ = w.stdin.flush().await;
        Ok(rx)
    }

    pub async fn speak(
        &self,
        raw_text: &str,
        lang: Option<&str>,
        voice: Option<&str>,
        speed: Option<f64>,
    ) -> Result<TtsAudio, TtsError> {
        let trimmed: String = raw_text.trim().chars().take(MAX_TEXT_CHARS).collect();
        if trimmed.is_empty() {
            return Err(TtsError::BadInput("Missing text".to_string()));
        }
        let eff_lang = lang
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("vi");
        let eff_voice = voice.map(str::trim).filter(|s| !s.is_empty());
        let eff_speed = speed.map(|v| v.clamp(0.5, 2.0));
        let cache_key = format!(
            "{eff_lang}:{}:{}:{trimmed}",
            eff_voice.unwrap_or("default"),
            eff_speed.unwrap_or(1.0)
        );
        if let Some(hit) = self.cache.lock().await.get(&cache_key) {
            return Ok(hit);
        }

        let id = self.next_id.fetch_add(1, Ordering::SeqCst);
        let payload = serde_json::to_string(&TtsIpcRequest {
            id,
            op: "speak",
            lang: Some(eff_lang),
            text: Some(&trimmed),
            voice: eff_voice,
            speed: eff_speed,
        })
        .map_err(|e| TtsError::Unavailable(e.to_string()))?;

        let rx = self.ensure_worker_and_send(payload, id).await?;
        let resp = match tokio::time::timeout(TTS_REQUEST_TIMEOUT, rx).await {
            Ok(Ok(r)) => r,
            Ok(Err(_)) => {
                self.pending.lock().await.remove(&id);
                return Err(TtsError::Unavailable(
                    "charterm_tts exited before replying".to_string(),
                ));
            }
            Err(_) => {
                self.pending.lock().await.remove(&id);
                return Err(TtsError::Unavailable(
                    "charterm_tts request timed out".to_string(),
                ));
            }
        };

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

    pub async fn warm(&self) -> Result<(), TtsError> {
        let id = self.next_id.fetch_add(1, Ordering::SeqCst);
        let payload = serde_json::to_string(&TtsIpcRequest {
            id,
            op: "warm",
            lang: None,
            text: None,
            voice: None,
            speed: None,
        })
        .map_err(|e| TtsError::Unavailable(e.to_string()))?;
        let rx = self.ensure_worker_and_send(payload, id).await?;
        let resp = match tokio::time::timeout(TTS_REQUEST_TIMEOUT, rx).await {
            Ok(Ok(r)) => r,
            Ok(Err(_)) => {
                self.pending.lock().await.remove(&id);
                return Err(TtsError::Unavailable(
                    "charterm_tts exited during warm".to_string(),
                ));
            }
            Err(_) => {
                self.pending.lock().await.remove(&id);
                return Err(TtsError::Unavailable(
                    "charterm_tts warm timed out".to_string(),
                ));
            }
        };
        if resp.ok {
            Ok(())
        } else {
            Err(TtsError::Unavailable(
                resp.error.unwrap_or_else(|| "warm failed".to_string()),
            ))
        }
    }
}
