use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Weak};
use std::time::{Duration, Instant};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::{oneshot, Mutex, OnceCell};

const DECISION_TIMEOUT: Duration = Duration::from_millis(8_000);
const DECISION_IDLE_TIMEOUT: Duration = Duration::from_secs(60);
const CACHE_TTL: Duration = Duration::from_secs(120);
const MAX_CACHE_ENTRIES: usize = 100;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DecisionStructureContext {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bias: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub zone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_structure: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sweep: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DecisionSessionsContext {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub killzones: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub silver_bullet: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DecisionInput {
    pub symbol: String,
    pub timeframe: String,
    pub stance: String,
    pub last_price: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub confluence_score: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tier: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub smc: Option<DecisionStructureContext>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sessions: Option<DecisionSessionsContext>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub macro_context: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DecisionResult {
    pub available: bool,
    pub decision: Option<bool>,
    pub win_probability: Option<f64>,
    pub regime: Option<String>,
    pub regime_confidence: Option<f64>,
    pub quality_score: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
}

impl DecisionResult {
    pub fn unavailable(reason: impl Into<String>) -> Self {
        Self {
            available: false,
            decision: None,
            win_probability: None,
            regime: None,
            regime_confidence: None,
            quality_score: None,
            model: None,
            reason: Some(reason.into()),
        }
    }
}

#[derive(Deserialize)]
struct DecisionWorkerRawLine {
    #[serde(default)]
    id: Option<String>,
    #[serde(default)]
    ready: Option<bool>,
    #[serde(default)]
    available: bool,
    #[serde(default)]
    reason: Option<String>,
    #[serde(default)]
    decision: Option<bool>,
    #[serde(default)]
    win_probability: Option<f64>,
    #[serde(default)]
    regime: Option<String>,
    #[serde(default)]
    regime_confidence: Option<f64>,
    #[serde(default)]
    quality_score: Option<i64>,
    #[serde(default)]
    model: Option<String>,
}

struct CachedDecision {
    result: DecisionResult,
    inserted_at: Instant,
}

type InFlightDecision = OnceCell<DecisionResult>;

struct DecisionCache {
    pending: HashMap<String, Weak<InFlightDecision>>,
    map: HashMap<String, CachedDecision>,
    order: VecDeque<String>,
}

impl DecisionCache {
    fn new() -> Self {
        Self {
            pending: HashMap::new(),
            map: HashMap::new(),
            order: VecDeque::new(),
        }
    }

    fn key(input: &DecisionInput) -> String {
        // All fields here are model inputs, including session, news, structure and score.
        // Rounding prices to tenths would also merge distinct FX ticks.
        serde_json::to_string(input).expect("Decision input is serializable")
    }

    fn in_flight(&mut self, key: &str) -> Arc<InFlightDecision> {
        self.pending.retain(|_, cell| cell.strong_count() > 0);
        if let Some(cell) = self.pending.get(key).and_then(Weak::upgrade) {
            return cell;
        }
        let cell = Arc::new(OnceCell::new());
        self.pending.insert(key.to_owned(), Arc::downgrade(&cell));
        cell
    }

    fn prune(&mut self) {
        let now = Instant::now();
        self.order.retain(|k| {
            let keep = self
                .map
                .get(k)
                .is_some_and(|e| now.duration_since(e.inserted_at) < CACHE_TTL);
            if !keep {
                self.map.remove(k);
            }
            keep
        });
        while self.map.len() > MAX_CACHE_ENTRIES {
            if let Some(oldest) = self.order.pop_front() {
                self.map.remove(&oldest);
            } else {
                break;
            }
        }
    }

    fn get(&mut self, key: &str) -> Option<DecisionResult> {
        self.prune();
        self.map.get(key).map(|e| e.result.clone())
    }

    fn put(&mut self, k: String, result: DecisionResult) {
        self.prune();
        if self.map.contains_key(&k) {
            self.order.retain(|x| x != &k);
        }
        self.order.push_back(k.clone());
        self.map.insert(
            k,
            CachedDecision {
                result,
                inserted_at: Instant::now(),
            },
        );
    }
}

type PendingMap = Arc<Mutex<HashMap<String, oneshot::Sender<DecisionWorkerRawLine>>>>;

struct WorkerProc {
    child: Child,
    stdin: ChildStdin,
    pending: PendingMap,
    reader_alive: Arc<AtomicBool>,
    last_used: Instant,
}

struct PendingCleanup {
    pending: Option<(PendingMap, String)>,
}

impl PendingCleanup {
    fn new(pending: PendingMap, id: String) -> Self {
        Self {
            pending: Some((pending, id)),
        }
    }

    fn disarm(&mut self) {
        self.pending = None;
    }
}

impl Drop for PendingCleanup {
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

pub struct DecisionManager {
    root_dir: PathBuf,
    bin_path: Option<PathBuf>,
    http: reqwest::Client,
    next_id: AtomicU64,
    cache: Mutex<DecisionCache>,
    worker: Arc<Mutex<Option<WorkerProc>>>,
    reaper_started: AtomicBool,
}

pub fn resolve_julia_binary(root_dir: &Path) -> Option<PathBuf> {
    if let Ok(explicit) = std::env::var("CHARTERM_JULIA_BIN") {
        let p = PathBuf::from(explicit.trim());
        if p.is_file() {
            return Some(p);
        }
    }
    let bin_name = if cfg!(windows) {
        "charterm_julia.exe"
    } else {
        "charterm_julia"
    };
    for cand in [
        root_dir.join("target").join("release").join(bin_name),
        root_dir.join("target").join("debug").join(bin_name),
    ] {
        if cand.is_file() {
            return Some(cand);
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let sibling = dir.join(bin_name);
            if sibling.is_file() {
                return Some(sibling);
            }
        }
    }
    if let Ok(path_var) = std::env::var("PATH") {
        for dir in std::env::split_paths(&path_var) {
            let cand = dir.join(bin_name);
            if cand.is_file() {
                return Some(cand);
            }
        }
    }
    None
}

impl DecisionManager {
    pub fn discover(root_dir: &Path, http: reqwest::Client) -> Self {
        Self {
            root_dir: root_dir.to_path_buf(),
            bin_path: resolve_julia_binary(root_dir),
            http,
            next_id: AtomicU64::new(1),
            cache: Mutex::new(DecisionCache::new()),
            worker: Arc::new(Mutex::new(None)),
            reaper_started: AtomicBool::new(false),
        }
    }

    pub fn startup_status_line(&self) -> String {
        let model_ok = self.model_exists();
        match (self.bin_path.as_ref(), model_ok) {
            (Some(bin), true) => format!(
                "provider=julia status=ready model=Julia-2-Flash-Local bin={}",
                bin.file_name().and_then(|s| s.to_str()).unwrap_or("charterm_julia")
            ),
            (None, true) => "provider=julia status=missing_binary (charterm_julia)".into(),
            (Some(_), false) => "provider=julia status=missing_weights (models/julia-2-flash)".into(),
            (None, false) => "provider=julia status=missing_binary_and_weights".into(),
        }
    }

    fn has_model_files(dir: &Path) -> bool {
        (dir.join("text.safetensors").is_file() || dir.join("model.safetensors").is_file())
            && dir.join("trunk").join("config.json").is_file()
            && dir.join("tokenizer").join("tokenizer.json").is_file()
    }

    fn model_exists(&self) -> bool {
        if let Ok(dir) = std::env::var("CHARTERM_JULIA_MODEL_DIR") {
            if Self::has_model_files(Path::new(dir.trim())) {
                return true;
            }
        }
        Self::has_model_files(&self.root_dir.join("models").join("julia-2-flash"))
    }

    fn ensure_reaper_started(&self) {
        if self
            .reaper_started
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_ok()
        {
            let weak: Weak<Mutex<Option<WorkerProc>>> = Arc::downgrade(&self.worker);
            tokio::spawn(async move {
                let mut ticker = tokio::time::interval(Duration::from_secs(20));
                loop {
                    ticker.tick().await;
                    let Some(arc) = weak.upgrade() else {
                        break;
                    };
                    let mut guard = arc.lock().await;
                    let should_reap = if let Some(w) = guard.as_ref() {
                        !w.reader_alive.load(Ordering::SeqCst)
                            || (w.last_used.elapsed() > DECISION_IDLE_TIMEOUT
                                && w.pending.lock().await.is_empty())
                    } else {
                        false
                    };
                    if should_reap {
                        if let Some(mut old) = guard.take() {
                            let _ = old.child.kill().await;
                            crate::http::logging::info("decision", "worker stopped (idle 60s)");
                        }
                    }
                }
            });
        }
    }

    async fn send_ndjson(
        &self,
        bin: &Path,
        id: &str,
        payload_line: &str,
    ) -> Result<(oneshot::Receiver<DecisionWorkerRawLine>, PendingMap), String> {
        self.ensure_reaper_started();
        let mut guard = self.worker.lock().await;
        if let Some(w) = guard.as_mut() {
            let dead = !w.reader_alive.load(Ordering::SeqCst)
                || w.child.try_wait().ok().flatten().is_some()
                || (w.last_used.elapsed() > DECISION_IDLE_TIMEOUT
                    && w.pending.lock().await.is_empty());
            if dead {
                let _ = w.child.kill().await;
                w.pending.lock().await.clear();
                *guard = None;
            }
        }

        if guard.is_none() {
            let mut cmd = Command::new(bin);
            cmd.arg("--server")
                .kill_on_drop(true)
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::null());
            let mut child = cmd
                .spawn()
                .map_err(|e| format!("Failed to spawn charterm_julia: {e}"))?;
            crate::http::logging::info(
                "decision",
                format!(
                    "worker spawned bin={}",
                    bin.file_name().and_then(|s| s.to_str()).unwrap_or("charterm_julia")
                ),
            );
            let Some(stdin) = child.stdin.take() else {
                let _ = child.kill().await;
                return Err("charterm_julia missing stdin".into());
            };
            let Some(stdout) = child.stdout.take() else {
                let _ = child.kill().await;
                return Err("charterm_julia missing stdout".into());
            };

            let pending_map: PendingMap = Arc::new(Mutex::new(HashMap::new()));
            let reader_alive = Arc::new(AtomicBool::new(true));
            let pending_reader = pending_map.clone();
            let alive_reader = reader_alive.clone();
            tokio::spawn(async move {
                let mut reader = BufReader::new(stdout);
                let mut buf = Vec::new();
                loop {
                    buf.clear();
                    match reader.read_until(b'\n', &mut buf).await {
                        Ok(0) | Err(_) => break,
                        Ok(_) => {
                            let line = String::from_utf8_lossy(&buf);
                            let trimmed = line.trim();
                            if trimmed.is_empty() {
                                continue;
                            }
                            if let Ok(msg) = serde_json::from_str::<DecisionWorkerRawLine>(trimmed) {
                                if msg.ready == Some(true) {
                                    let mname = msg.model.as_deref().unwrap_or("Julia-2-Flash-Local");
                                    crate::http::logging::info(
                                        "decision",
                                        format!("worker ready model={mname}"),
                                    );
                                    continue;
                                }
                                if let Some(ref msg_id) = msg.id {
                                    if let Some(tx) = pending_reader.lock().await.remove(msg_id) {
                                        let _ = tx.send(msg);
                                    }
                                }
                            }
                        }
                    }
                }
                alive_reader.store(false, Ordering::SeqCst);
                pending_reader.lock().await.clear();
            });

            *guard = Some(WorkerProc {
                child,
                stdin,
                pending: pending_map,
                reader_alive,
                last_used: Instant::now(),
            });
        }

        let w = guard.as_mut().expect("worker initialized");
        let (tx, rx) = oneshot::channel();
        let pending_ref = w.pending.clone();
        pending_ref.lock().await.insert(id.to_string(), tx);
        w.last_used = Instant::now();

        let write_res = async {
            w.stdin
                .write_all(format!("{payload_line}\n").as_bytes())
                .await?;
            w.stdin.flush().await
        }
        .await;

        if let Err(e) = write_res {
            pending_ref.lock().await.remove(id);
            let _ = w.child.kill().await;
            *guard = None;
            return Err(format!("charterm_julia write failed: {e}"));
        }

        Ok((rx, pending_ref))
    }

    async fn run_local_worker(
        &self,
        input: &DecisionInput,
        timeout: Duration,
    ) -> DecisionResult {
        let Some(ref bin) = self.bin_path else {
            return DecisionResult::unavailable("charterm_julia binary not found");
        };
        let id = format!("d_{}", self.next_id.fetch_add(1, Ordering::SeqCst));
        let line = match serde_json::to_string(&json!({ "id": id, "payload": input })) {
            Ok(s) => s,
            Err(e) => return DecisionResult::unavailable(e.to_string()),
        };
        let (rx, pending_map) = match tokio::time::timeout(timeout, self.send_ndjson(bin, &id, &line))
            .await
        {
            Ok(Ok(v)) => v,
            Ok(Err(e)) => return DecisionResult::unavailable(e),
            Err(_) => {
                return DecisionResult::unavailable("charterm_julia send timed out");
            }
        };
        let mut cleanup = PendingCleanup::new(pending_map, id);
        let raw = match tokio::time::timeout(timeout, rx).await {
            Ok(Ok(r)) => r,
            Ok(Err(_)) => return DecisionResult::unavailable("charterm_julia exited"),
            Err(_) => {
                return DecisionResult::unavailable(format!(
                    "Decision worker timed out (>{}ms)",
                    timeout.as_millis()
                ));
            }
        };
        cleanup.disarm();
        if !raw.available {
            return DecisionResult::unavailable(
                raw.reason
                    .unwrap_or_else(|| "Decision model returned unavailable".into()),
            );
        }
        DecisionResult {
            available: true,
            decision: raw.decision,
            win_probability: raw.win_probability,
            regime: raw.regime,
            regime_confidence: raw.regime_confidence,
            quality_score: raw.quality_score,
            model: Some(raw.model.unwrap_or_else(|| "Julia-2-Flash-Local".into())),
            reason: None,
        }
    }

    async fn query_jev_api(
        &self,
        input: &DecisionInput,
        api_key: &str,
        timeout: Duration,
    ) -> DecisionResult {
        let root = std::env::var("TYPESAFE_BASE_URL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "https://api.typesafe.ai".into());
        let root = root.trim().trim_end_matches('/');
        let model = std::env::var("TYPESAFE_DEFAULT_MODEL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "jev-latest".into());
        let stance_upper = input.stance.to_uppercase();
        let body = json!({
            "state": input,
            "model": model,
            "questions": {
                "should_dispatch": {
                    "type": "noul",
                    "instructions": format!(
                        "Evaluate if this {} signal for {} on {} has a high probability (>= 65%) to reach Take Profit 1 before Stop Loss.",
                        stance_upper, input.symbol, input.timeframe
                    ),
                    "criteria": {
                        "true": "High probability trade with clean momentum, structural alignment, and clear liquidity path.",
                        "false": "Low probability, choppy, counter-trend, or high risk of false breakout / immediate reversal."
                    }
                },
                "regime": {
                    "type": "choice",
                    "instructions": format!("Classify the current market regime for {}.", input.symbol),
                    "criteria": {
                        "TRENDING": "Directional expansion with strong momentum and structural trend.",
                        "RANGING_CHOP": "Sideways, overlapping candles, low momentum or consolidation range.",
                        "LIQUIDITY_HUNT": "Wick-heavy volatility sweeping session highs/lows or news spikes."
                    }
                },
                "quality_score": {
                    "type": "score",
                    "instructions": format!("Rate the overall technical setup quality for this {} signal from 0 to 4.", stance_upper),
                    "criteria": [
                        "Grade F (0): Contradictory signals, severe chop, poor risk-reward.",
                        "Grade C (1): Weak confluence, mixed indicators, marginal edge.",
                        "Grade B (2): Standard setup, reasonable confluence and structure.",
                        "Grade A (3): High quality setup with aligned multi-timeframe confirmation.",
                        "Grade A+ (4): Prime institutional-grade setup with high confluence."
                    ]
                }
            }
        });
        let resp = match self
            .http
            .post(format!("{root}/v1/systemone"))
            .bearer_auth(api_key)
            .header("Accept", "application/json")
            .header("User-Agent", "charterm-jev-client/1.0")
            .timeout(timeout)
            .json(&body)
            .send()
            .await
        {
            Ok(r) if r.status().is_success() => r,
            Ok(r) => return DecisionResult::unavailable(format!("Jev API HTTP {}", r.status())),
            Err(e) => return DecisionResult::unavailable(format!("Jev API error: {e}")),
        };
        let Ok(data) = resp.json::<Value>().await else {
            return DecisionResult::unavailable("Invalid JSON from Jev API");
        };
        let answers = data.get("answers").unwrap_or(&data);
        let sd = answers.get("should_dispatch");
        let reg = answers.get("regime");
        let qs = answers.get("quality_score");
        let win_prob = sd
            .and_then(|v| v.get("probability").or_else(|| v.get("confidence")))
            .and_then(|v| v.as_f64());
        let decision = sd.and_then(|v| v.get("answer").and_then(|a| a.as_bool()));
        let regime = reg
            .and_then(|v| v.get("answer").and_then(|a| a.as_str()))
            .map(str::to_string);
        let regime_conf = reg
            .and_then(|v| v.get("confidence").and_then(|c| c.as_f64()));
        let quality_score = qs
            .and_then(|v| v.get("answer").and_then(|a| a.as_f64()))
            .map(|n| (n * 25.0).clamp(0.0, 100.0).round() as i64);

        DecisionResult {
            available: true,
            decision,
            win_probability: win_prob,
            regime,
            regime_confidence: regime_conf,
            quality_score,
            model: Some(model),
            reason: None,
        }
    }

    pub async fn get_cached(&self, input: &DecisionInput) -> Option<DecisionResult> {
        self.cache.lock().await.get(&DecisionCache::key(input))
    }

    pub async fn evaluate(&self, input: DecisionInput) -> DecisionResult {
        self.evaluate_with_timeout(input, DECISION_TIMEOUT).await
    }

    fn log_decision(&self, tag: &str, input: &DecisionInput, res: &DecisionResult, ms: u64) {
        let stance = input.stance.to_ascii_uppercase();
        let dur = crate::http::logging::format_duration_ms(ms);
        if res.available {
            let dec = match res.decision {
                Some(true) => "GO",
                Some(false) => "NO-GO",
                None => "N/A",
            };
            let win = res
                .win_probability
                .map(|p| format!("{:.1}%", p * 100.0))
                .unwrap_or_else(|| "n/a".into());
            let reg = res.regime.as_deref().unwrap_or("n/a");
            let rconf = res
                .regime_confidence
                .map(|c| format!("({:.0}%)", c * 100.0))
                .unwrap_or_default();
            let q = res
                .quality_score
                .map(|s| format!("{s}/100"))
                .unwrap_or_else(|| "n/a".into());
            let model = res.model.as_deref().unwrap_or("Julia-2-Flash-Local");
            crate::http::logging::info(
                "decision",
                format!(
                    "{tag:<4} {} {} {stance} -> {dec} win={win} regime={reg}{rconf} score={q} model={model} {dur}",
                    input.symbol, input.timeframe
                ),
            );
        } else {
            let reason = res.reason.as_deref().unwrap_or("unavailable");
            crate::http::logging::warn(
                "decision",
                format!(
                    "MISS {} {} {stance} -> {reason} {dur}",
                    input.symbol, input.timeframe
                ),
            );
        }
    }

    pub async fn evaluate_with_timeout(
        &self,
        input: DecisionInput,
        timeout: Duration,
    ) -> DecisionResult {
        let t0 = Instant::now();
        let key = DecisionCache::key(&input);
        let pending = {
            let mut cache = self.cache.lock().await;
            if let Some(hit) = cache.get(&key) {
                self.log_decision("HIT", &input, &hit, t0.elapsed().as_millis() as u64);
                return hit;
            }
            cache.in_flight(&key)
        };
        // No cache lock is held while waiting for the provider. A cancelled waiter
        // cannot cancel the owner, and a dropped owner leaves the cell retryable.
        let result = pending.get_or_init(|| async {
            let res = self.evaluate_uncached(&input, timeout).await;
            if res.available {
                self.cache.lock().await.put(key, res.clone());
            }
            res
        });
        match tokio::time::timeout(timeout, result).await {
            Ok(result) => result.clone(),
            Err(_) => {
                let result = DecisionResult::unavailable("Decision deadline exceeded");
                self.log_decision("TIMEOUT", &input, &result, t0.elapsed().as_millis() as u64);
                result
            }
        }
    }

    async fn evaluate_uncached(
        &self,
        input: &DecisionInput,
        timeout: Duration,
    ) -> DecisionResult {
        let t0 = Instant::now();
        let provider = std::env::var("DECISION_PROVIDER")
            .unwrap_or_else(|_| "julia".into())
            .trim()
            .to_ascii_lowercase();

        if provider == "jev" {
            let api_key = std::env::var("TYPESAFE_API_KEY")
                .unwrap_or_default()
                .trim()
                .to_string();
            if api_key.is_empty() {
                let res = DecisionResult::unavailable("TYPESAFE_API_KEY is not configured");
                self.log_decision("MISS", input, &res, t0.elapsed().as_millis() as u64);
                return res;
            }
            let res = self.query_jev_api(input, &api_key, timeout).await;
            self.log_decision("JEV", input, &res, t0.elapsed().as_millis() as u64);
            return res;
        }

        if self.model_exists() {
            let res = self.run_local_worker(input, timeout).await;
            self.log_decision("EVAL", input, &res, t0.elapsed().as_millis() as u64);
            return res;
        }

        let res = DecisionResult::unavailable(
            "Local Julia-2-Flash model not found at models/julia-2-flash",
        );
        self.log_decision("MISS", input, &res, t0.elapsed().as_millis() as u64);
        res
    }

    pub fn trigger_background(self: &Arc<Self>, input: DecisionInput) {
        let mgr = Arc::clone(self);
        tokio::spawn(async move {
            if mgr.get_cached(&input).await.is_some() {
                return;
            }
            let _ = mgr
                .evaluate_with_timeout(input, Duration::from_secs(15))
                .await;
        });
    }
}

pub fn format_decision_brief(res: &DecisionResult) -> String {
    if !res.available {
        return String::new();
    }
    let decision_tag = match res.decision {
        Some(true) => "[GO] XÁC NHẬN ĐẠT CHUẨN",
        Some(false) => "[NO-GO] CẢNH BÁO RỦI RO / CHƯA ĐẠT",
        None => "CHƯA XÁC ĐỊNH",
    };
    let win_pct = res
        .win_probability
        .map(|p| format!("{:.1}%", p * 100.0))
        .unwrap_or_else(|| "N/A".into());
    let q_score = res
        .quality_score
        .map(|s| format!("{s}/100"))
        .unwrap_or_else(|| "N/A".into());
    let regime_conf = res
        .regime_confidence
        .map(|c| format!(" (Độ tin cậy: {:.0}%)", c * 100.0))
        .unwrap_or_default();
    let regime = res.regime.as_deref().unwrap_or("N/A");
    let model = res.model.as_deref().unwrap_or("Julia-2-Flash-Local");

    format!(
        "- Đánh Giá Mô Hình Quyết Định ({model} Meta-Filter):\n  \
         * Quyết định: {decision_tag}\n  \
         * Xác suất thắng ước tính (Win Prob): {win_pct}\n  \
         * Điểm chất lượng kèo (Quality Score): {q_score}\n  \
         * Trạng thái thị trường (Regime): {regime}{regime_conf}\n  \
         * Engine: {model}"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn missing_model_fails_open_without_spawning() {
        let http = reqwest::Client::builder().no_proxy().build().unwrap();
        let mgr = DecisionManager::discover(&std::env::temp_dir(), http);
        let res = mgr
            .evaluate(DecisionInput {
                symbol: "XAUUSD".into(),
                timeframe: "h1".into(),
                stance: "buy".into(),
                last_price: 2650.12,
                confluence_score: Some(80),
                tier: Some("strong_buy".into()),
                smc: None,
                sessions: None,
                macro_context: None,
            })
            .await;
        assert!(!res.available);
        assert!(res.reason.unwrap_or_default().contains("not found"));
    }

    #[test]
    fn cache_identity_includes_precise_price_and_market_context() {
        let input = DecisionInput {
            symbol: "XAUUSD".into(),
            timeframe: "h1".into(),
            stance: "buy".into(),
            last_price: 2650.24,
            confluence_score: None,
            tier: None,
            smc: None,
            sessions: None,
            macro_context: None,
        };
        let key = DecisionCache::key(&input);
        let mut cache = DecisionCache::new();
        let first = cache.in_flight(&key);
        assert!(Arc::ptr_eq(&first, &cache.in_flight(&key)));
        for changed in [
            DecisionInput { last_price: 2650.241, ..input.clone() },
            DecisionInput { confluence_score: Some(70), ..input.clone() },
            DecisionInput { macro_context: Some("high_impact_news_today".into()), ..input.clone() },
            DecisionInput { sessions: Some(DecisionSessionsContext {
                killzones: Some(vec!["London".into()]), silver_bullet: Some(true),
            }), ..input.clone() },
        ] {
            assert_ne!(DecisionCache::key(&changed), key);
            assert!(!Arc::ptr_eq(&first, &cache.in_flight(&DecisionCache::key(&changed))));
        }
        drop(first);
        assert_eq!(Arc::strong_count(&cache.in_flight(&key)), 1);
    }

    #[tokio::test]
    #[ignore = "requires local Julia weights and a release worker"]
    async fn shared_local_inference_runs_once_and_reuses_the_result() {
        assert_ne!(std::env::var("DECISION_PROVIDER").unwrap_or_default().to_lowercase(), "jev");
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let mgr = DecisionManager::discover(&root, reqwest::Client::new());
        let input = DecisionInput {
            symbol: "BTCUSD".into(),
            timeframe: "m15".into(),
            stance: "wait".into(),
            last_price: 50000.0,
            confluence_score: Some(56),
            tier: None,
            smc: None,
            sessions: None,
            macro_context: None,
        };
        let start = Instant::now();
        let (a, b) = tokio::join!(mgr.evaluate(input.clone()), mgr.evaluate(input.clone()));
        let cold = start.elapsed();
        assert!(a.available && b.available);
        assert_eq!(serde_json::to_value(&a).unwrap(), serde_json::to_value(&b).unwrap());
        let warm = Instant::now();
        assert!(mgr.evaluate(input.clone()).await.available);
        eprintln!("Concurrent pair {cold:?}, cache hit {:?}", warm.elapsed());
        assert_eq!(mgr.next_id.load(Ordering::SeqCst), 2);
        let changed = DecisionInput { confluence_score: Some(57), ..input };
        assert!(mgr.get_cached(&changed).await.is_none());
    }

    #[test]
    fn formats_decision_brief() {
        let brief = format_decision_brief(&DecisionResult {
            available: true,
            decision: Some(true),
            win_probability: Some(0.742),
            regime: Some("TRENDING".into()),
            regime_confidence: Some(0.88),
            quality_score: Some(82),
            model: Some("Julia-2-Flash-Local".into()),
            reason: None,
        });
        assert!(brief.contains("74.2%"));
        assert!(brief.contains("82/100"));
        assert!(brief.contains("TRENDING"));
    }
}
