use crate::propr::{load_propr_credentials, load_propr_credentials_for_paths};
use crate::state::AppState;
use futures_util::StreamExt;
use parking_lot::Mutex;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::sync::broadcast;
use tokio::task::JoinHandle;
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::http::HeaderValue;
use tokio_tungstenite::tungstenite::Message;

const IDLE_SHUTDOWN_MS: u64 = 20_000;
const BASE_RECONNECT_MS: u64 = 1_000;
const MAX_RECONNECT_MS: u64 = 30_000;
const BRIDGE_PREF_TTL_MS: i64 = 5 * 60_000;
const WS_STALE_TIMEOUT_MS: i64 = 25_000;

fn parse_positive_f64(val: &Value) -> Option<f64> {
    val.as_f64()
        .or_else(|| val.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
        .filter(|p| p.is_finite() && *p > 0.0)
}

fn extract_bid_ask(obj: &serde_json::Map<String, Value>) -> Option<(f64, f64)> {
    let bid_ask = ["bid", "bestBid", "bidPrice", "bid_price"]
        .into_iter()
        .find_map(|k| obj.get(k).and_then(parse_positive_f64))
        .zip(
            ["ask", "bestAsk", "askPrice", "ask_price"]
                .into_iter()
                .find_map(|k| obj.get(k).and_then(parse_positive_f64)),
        )
        .or_else(|| {
            let arr = obj.get("bbo")?.as_array()?;
            let bid = arr.first()?.get("px").and_then(parse_positive_f64)?;
            let ask = arr.get(1)?.get("px").and_then(parse_positive_f64)?;
            Some((bid, ask))
        })
        .or_else(|| {
            let levels = obj.get("levels")?.as_array()?;
            let bid = levels
                .first()?
                .as_array()?
                .first()?
                .get("px")
                .and_then(parse_positive_f64)?;
            let ask = levels
                .get(1)?
                .as_array()?
                .first()?
                .get("px")
                .and_then(parse_positive_f64)?;
            Some((bid, ask))
        })?;
    (bid_ask.0.is_finite() && bid_ask.1.is_finite() && bid_ask.0 > 0.0 && bid_ask.1 >= bid_ask.0)
        .then_some(bid_ask)
}

#[derive(Debug, Clone)]
pub struct WsBridgeCommand {
    pub cmd: String,
    pub args: Vec<String>,
}

pub fn resolve_ws_bridge_command(root_dir: Option<&Path>) -> Option<WsBridgeCommand> {
    let cwd = root_dir
        .map(PathBuf::from)
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));
    let bin_name = if cfg!(windows) {
        "charterm_ws_bridge.exe"
    } else {
        "charterm_ws_bridge"
    };
    for candidate in [
        cwd.join("target").join("release").join(bin_name),
        cwd.join("target").join("debug").join(bin_name),
    ] {
        if candidate.is_file() {
            return Some(WsBridgeCommand {
                cmd: candidate.to_string_lossy().into_owned(),
                args: Vec::new(),
            });
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let sibling = dir.join(bin_name);
            if sibling.is_file() {
                return Some(WsBridgeCommand {
                    cmd: sibling.to_string_lossy().into_owned(),
                    args: Vec::new(),
                });
            }
        }
    }
    None
}

pub struct ProprWsHub {
    latest_marks: Mutex<HashMap<String, f64>>,
    latest_mark_timestamps: Mutex<HashMap<String, i64>>,
    latest_quotes: Mutex<HashMap<String, (f64, f64, i64)>>,
    connected: Mutex<bool>,
    last_connected_at: Mutex<Option<i64>>,
    last_message_at: Mutex<i64>,
    last_error: Mutex<Option<String>>,
    bridge_preferred_until: Mutex<i64>,
    tx: Mutex<Option<broadcast::Sender<Value>>>,
    worker: Mutex<Option<JoinHandle<()>>>,
    idle_task: Mutex<Option<JoinHandle<()>>>,
    subscriber_count: AtomicUsize,
    config_path: Mutex<Option<PathBuf>>,
    ws_url_override: Mutex<Option<String>>,
    metrics: Mutex<Option<Arc<crate::http::metrics::ServerMetrics>>>,
}

impl Default for ProprWsHub {
    fn default() -> Self {
        Self::new()
    }
}

pub struct ProprWsSubscriberGuard {
    hub: Arc<ProprWsHub>,
}

impl Drop for ProprWsSubscriberGuard {
    fn drop(&mut self) {
        let prev = self.hub.subscriber_count.fetch_sub(1, Ordering::SeqCst);
        if prev <= 1 {
            self.hub.schedule_idle_shutdown();
        }
    }
}

impl ProprWsHub {
    pub fn new() -> Self {
        let (tx, _) = broadcast::channel(256);
        Self {
            latest_marks: Mutex::new(HashMap::new()),
            latest_mark_timestamps: Mutex::new(HashMap::new()),
            latest_quotes: Mutex::new(HashMap::new()),
            connected: Mutex::new(false),
            last_connected_at: Mutex::new(None),
            last_message_at: Mutex::new(0),
            last_error: Mutex::new(None),
            bridge_preferred_until: Mutex::new(0),
            tx: Mutex::new(Some(tx)),
            worker: Mutex::new(None),
            idle_task: Mutex::new(None),
            subscriber_count: AtomicUsize::new(0),
            config_path: Mutex::new(None),
            ws_url_override: Mutex::new(None),
            metrics: Mutex::new(None),
        }
    }

    pub fn set_defaults(&self, config_path: PathBuf, ws_url_override: Option<String>) {
        *self.config_path.lock() = Some(config_path);
        *self.ws_url_override.lock() = ws_url_override;
    }

    pub fn set_metrics(&self, metrics: Arc<crate::http::metrics::ServerMetrics>) {
        *self.metrics.lock() = Some(metrics);
    }

    fn record_reconnect(&self) {
        if let Some(m) = self.metrics.lock().as_ref() {
            m.ws_reconnects_total.fetch_add(1, Ordering::Relaxed);
        }
    }

    pub fn is_connected(&self) -> bool {
        *self.connected.lock()
    }

    pub fn get_latest_marks(&self) -> HashMap<String, f64> {
        self.latest_marks.lock().clone()
    }

    pub fn get_fresh_mark(&self, keys: &[&str], now_ms: i64, max_age_ms: i64) -> Option<f64> {
        if !*self.connected.lock() {
            return None;
        }
        let marks = self.latest_marks.lock();
        let ts_map = self.latest_mark_timestamps.lock();
        for key in keys {
            if let (Some(&px), Some(&ts)) = (marks.get(*key), ts_map.get(*key)) {
                let age = now_ms - ts;
                if px.is_finite() && px > 0.0 && age >= 0 && age <= max_age_ms {
                    return Some(px);
                }
            }
        }
        None
    }

    pub fn get_fresh_spread_bps(
        &self,
        keys: &[&str],
        now_ms: i64,
        max_age_ms: i64,
    ) -> Option<f64> {
        if !*self.connected.lock() {
            return None;
        }
        let quotes = self.latest_quotes.lock();
        for key in keys {
            if let Some(&(bid, ask, ts)) = quotes.get(*key) {
                let age = now_ms - ts;
                if bid.is_finite()
                    && ask.is_finite()
                    && bid > 0.0
                    && ask >= bid
                    && age >= 0
                    && age <= max_age_ms
                {
                    let mid = (bid + ask) * 0.5;
                    if mid.is_finite() && mid > 0.0 {
                        let bps = ((ask - bid) / mid) * 10_000.0;
                        if bps.is_finite() && bps >= 0.0 {
                            return Some(bps);
                        }
                    }
                }
            }
        }
        None
    }

    pub fn reset_connection(&self) {
        if let Some(handle) = self.idle_task.lock().take() {
            handle.abort();
        }
        if let Some(handle) = self.worker.lock().take() {
            handle.abort();
        }
        *self.connected.lock() = false;
        *self.bridge_preferred_until.lock() = 0;
        *self.last_error.lock() = None;
        self.latest_marks.lock().clear();
        self.latest_mark_timestamps.lock().clear();
        self.latest_quotes.lock().clear();
    }

    fn emit(&self, event: Value) {
        if let Some(tx) = self.tx.lock().as_ref() {
            let _ = tx.send(event);
        }
    }

    fn handle_open(&self) {
        let now = chrono::Utc::now().timestamp_millis();
        *self.connected.lock() = true;
        *self.last_connected_at.lock() = Some(now);
        *self.last_message_at.lock() = now;
        *self.last_error.lock() = None;
        self.emit(json!({
            "type": "status",
            "data": {
                "connected": true,
                "lastConnectedAt": now,
                "lastMessageAt": now
            },
            "timestamp": now
        }));
    }

    fn handle_disconnected(&self, reason: Option<String>) {
        if let Some(r) = reason {
            *self.last_error.lock() = Some(r);
        }
        let was_connected = {
            let mut lock = self.connected.lock();
            let prev = *lock;
            *lock = false;
            prev
        };
        self.latest_marks.lock().clear();
        self.latest_mark_timestamps.lock().clear();
        self.latest_quotes.lock().clear();
        if was_connected {
            let err = self.last_error.lock().clone();
            self.emit(json!({
                "type": "disconnected",
                "data": { "connected": false, "error": err },
                "timestamp": chrono::Utc::now().timestamp_millis()
            }));
        }
    }

    pub fn ingest_raw_message(&self, raw: &str) {
        let now = chrono::Utc::now().timestamp_millis();
        *self.last_message_at.lock() = now;
        let Ok(parsed) = serde_json::from_str::<Value>(raw) else {
            return;
        };

        // Update marks from official `mark.updated` payload (`data.marks.hyperliquid`)
        // or fallback `{ data: { mids } }` / `{ mids }`.
        let hl_marks = parsed
            .get("data")
            .and_then(|d| d.get("marks"))
            .and_then(|m| m.get("hyperliquid"))
            .and_then(|v| v.as_object())
            .or_else(|| {
                parsed
                    .get("data")
                    .and_then(|d| d.get("mids"))
                    .and_then(|v| v.as_object())
            })
            .or_else(|| parsed.get("mids").and_then(|v| v.as_object()));

        if let Some(mids) = hl_marks {
            let mut lock = self.latest_marks.lock();
            let mut ts_lock = self.latest_mark_timestamps.lock();
            for (k, v) in mids {
                if let Some(px) = parse_positive_f64(v) {
                    lock.insert(k.clone(), px);
                    ts_lock.insert(k.clone(), now);
                }
            }
        }

        // Update bid/ask quotes from WS ticker/book/bbo payloads when valid (bid > 0 && ask >= bid)
        self.ingest_quote_payload(&parsed, now);

        // Preserve top-level event structure (`mark.updated`, `order.filled`, etc.) expected by TS stream-client
        if parsed
            .get("type")
            .and_then(|t| t.as_str())
            .is_some_and(|s| !s.is_empty())
        {
            self.emit(parsed);
        } else {
            self.emit(json!({
                "type": "message",
                "data": parsed,
                "timestamp": now
            }));
        }
    }

    fn ingest_quote_payload(&self, parsed: &Value, now_ms: i64) {
        let mut updates: Vec<(String, f64, f64)> = Vec::new();
        let data = parsed.get("data").unwrap_or(parsed);

        if let Some(data_obj) = data.as_object() {
            for container_key in ["quotes", "books", "tickers"] {
                if let Some(container) = data_obj.get(container_key).and_then(Value::as_object) {
                    let map = container
                        .get("hyperliquid")
                        .and_then(Value::as_object)
                        .unwrap_or(container);
                    for (sym, entry) in map {
                        if let Some(obj) = entry.as_object() {
                            if let Some((bid, ask)) = extract_bid_ask(obj) {
                                updates.push((sym.clone(), bid, ask));
                            }
                        }
                    }
                }
            }

            if let Some(sym) = data_obj
                .get("symbol")
                .or_else(|| data_obj.get("asset"))
                .or_else(|| data_obj.get("coin"))
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                if let Some((bid, ask)) = extract_bid_ask(data_obj) {
                    updates.push((sym.to_string(), bid, ask));
                }
            }
        }

        if !updates.is_empty() {
            let mut quotes = self.latest_quotes.lock();
            for (sym, bid, ask) in updates {
                quotes.insert(sym, (bid, ask, now_ms));
            }
        }
    }

    fn is_bridge_preferred(&self) -> bool {
        let now = chrono::Utc::now().timestamp_millis();
        let mut guard = self.bridge_preferred_until.lock();
        if *guard <= 0 {
            return false;
        }
        if now > *guard {
            *guard = 0;
            return false;
        }
        true
    }

    fn schedule_idle_shutdown(self: &Arc<Self>) {
        if let Some(prev) = self.idle_task.lock().take() {
            prev.abort();
        }
        let hub = Arc::clone(self);
        let handle = tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(IDLE_SHUTDOWN_MS)).await;
            if hub.subscriber_count.load(Ordering::SeqCst) == 0 {
                if let Some(w) = hub.worker.lock().take() {
                    w.abort();
                }
                *hub.connected.lock() = false;
                hub.latest_marks.lock().clear();
                hub.latest_mark_timestamps.lock().clear();
                hub.latest_quotes.lock().clear();
            }
        });
        *self.idle_task.lock() = Some(handle);
    }

    fn ensure_connected_with_creds(
        self: &Arc<Self>,
        ws_url: String,
        api_key: String,
        builder_code: Option<String>,
    ) {
        if self.subscriber_count.load(Ordering::SeqCst) == 0 {
            return;
        }
        let mut w_lock = self.worker.lock();
        if w_lock.as_ref().is_some_and(|h| !h.is_finished()) {
            return;
        }
        let hub = Arc::clone(self);
        let handle = tokio::spawn(async move {
            hub.run_ws_loop(ws_url, api_key, builder_code).await;
        });
        *w_lock = Some(handle);
    }

    fn ensure_connected_for_state(self: &Arc<Self>, state: &AppState) {
        if self.subscriber_count.load(Ordering::SeqCst) == 0 {
            return;
        }
        let (creds_opt, _) = load_propr_credentials(state);
        let Some(creds) = creds_opt else {
            return;
        };
        let ws_url = state
            .propr_ws_url_override
            .clone()
            .unwrap_or(creds.ws_url);
        self.ensure_connected_with_creds(ws_url, creds.api_key, creds.builder_code);
    }

    pub fn subscribe_managed(
        self: &Arc<Self>,
    ) -> (Vec<Value>, broadcast::Receiver<Value>, ProprWsSubscriberGuard) {
        if let Some(prev_idle) = self.idle_task.lock().take() {
            prev_idle.abort();
        }
        self.subscriber_count.fetch_add(1, Ordering::SeqCst);

        let marks = self.latest_marks.lock().clone();
        let is_conn = *self.connected.lock();
        let last_conn = *self.last_connected_at.lock();
        let rx = {
            let mut guard = self.tx.lock();
            match guard.as_ref() {
                Some(tx) => tx.subscribe(),
                None => {
                    let (tx, rx) = broadcast::channel(256);
                    *guard = Some(tx);
                    rx
                }
            }
        };

        let now = chrono::Utc::now().timestamp_millis();
        let mut initial = vec![json!({
            "type": "status",
            "data": {
                "connected": is_conn,
                "lastConnectedAt": last_conn,
                "marksCount": marks.len(),
            },
            "timestamp": now
        })];
        if !marks.is_empty() {
            initial.push(json!({
                "type": "mark.updated",
                "data": {
                    "marks": { "hyperliquid": marks },
                    "timestamp": now
                },
                "timestamp": now
            }));
        }

        let cfg_path = self
            .config_path
            .lock()
            .clone()
            .unwrap_or_else(|| PathBuf::from("data/propr/propr-server-config.json"));
        let ws_ovr = self.ws_url_override.lock().clone();
        let (creds_opt, _) = load_propr_credentials_for_paths(&cfg_path, None, ws_ovr.as_deref());
        if let Some(creds) = creds_opt {
            self.ensure_connected_with_creds(creds.ws_url, creds.api_key, creds.builder_code);
        }

        (initial, rx, ProprWsSubscriberGuard { hub: Arc::clone(self) })
    }

    async fn run_ws_loop(
        self: Arc<Self>,
        ws_url: String,
        api_key: String,
        builder_code: Option<String>,
    ) {
        let mut attempt = 0_u32;
        let mut is_first_connect = true;
        loop {
            if self.subscriber_count.load(Ordering::SeqCst) == 0 {
                break;
            }
            if !is_first_connect {
                self.record_reconnect();
            }
            is_first_connect = false;

            let opened_or_clean = if self.is_bridge_preferred() {
                self.connect_via_bridge(&ws_url, &api_key, builder_code.as_deref())
                    .await
            } else {
                let (opened, err_opt) = self
                    .connect_native(&ws_url, &api_key, builder_code.as_deref())
                    .await;
                if !opened {
                    if resolve_ws_bridge_command(None).is_some() {
                        *self.bridge_preferred_until.lock() =
                            chrono::Utc::now().timestamp_millis() + BRIDGE_PREF_TTL_MS;
                        self.record_reconnect();
                        self.connect_via_bridge(&ws_url, &api_key, builder_code.as_deref())
                            .await
                    } else {
                        self.handle_disconnected(err_opt);
                        false
                    }
                } else {
                    true
                }
            };

            if opened_or_clean {
                attempt = 0;
            }
            if self.subscriber_count.load(Ordering::SeqCst) == 0 {
                break;
            }
            let base_delay_ms = (BASE_RECONNECT_MS.saturating_mul(1_u64 << attempt.min(5)))
                .min(MAX_RECONNECT_MS);
            let jitter_ms = (chrono::Utc::now().timestamp_subsec_millis() as u64) % 250;
            attempt = attempt.saturating_add(1);
            tokio::time::sleep(Duration::from_millis(base_delay_ms + jitter_ms)).await;
        }
    }

    async fn connect_native(
        &self,
        ws_url: &str,
        api_key: &str,
        builder_code: Option<&str>,
    ) -> (bool, Option<String>) {
        let mut req = match ws_url.into_client_request() {
            Ok(r) => r,
            Err(e) => return (false, Some(e.to_string())),
        };
        let hdrs = req.headers_mut();
        hdrs.insert("Accept-Language", HeaderValue::from_static("en"));
        if let Ok(v) = HeaderValue::from_str(api_key) {
            hdrs.insert("X-API-Key", v);
        }
        if let Some(bc) = builder_code.filter(|s| !s.is_empty()) {
            if let Ok(v) = HeaderValue::from_str(bc) {
                hdrs.insert("X-Builder-Code", v);
            }
        }

        let connect_res =
            tokio::time::timeout(Duration::from_secs(10), tokio_tungstenite::connect_async(req))
                .await;
        let mut ws_stream = match connect_res {
            Ok(Ok((ws, _))) => ws,
            Ok(Err(e)) => return (false, Some(e.to_string())),
            Err(_) => return (false, Some("WebSocket handshake timed out".into())),
        };

        self.handle_open();
        let mut stale_tick = tokio::time::interval(Duration::from_secs(10));
        stale_tick.tick().await;
        let mut disconnect_reason = None;

        loop {
            if self.subscriber_count.load(Ordering::SeqCst) == 0 {
                break;
            }
            tokio::select! {
                _ = stale_tick.tick() => {
                    let last_msg = *self.last_message_at.lock();
                    if last_msg > 0 && chrono::Utc::now().timestamp_millis() - last_msg > WS_STALE_TIMEOUT_MS {
                        disconnect_reason = Some(format!("WS stalled for >{WS_STALE_TIMEOUT_MS}ms"));
                        break;
                    }
                }
                msg_opt = ws_stream.next() => {
                    match msg_opt {
                        Some(Ok(Message::Text(txt))) => {
                            self.ingest_raw_message(txt.as_str());
                        }
                        Some(Ok(Message::Binary(bin))) => {
                            if let Ok(txt) = String::from_utf8(bin.to_vec()) {
                                self.ingest_raw_message(&txt);
                            }
                        }
                        Some(Ok(Message::Ping(_))) | Some(Ok(Message::Pong(_))) => {
                            *self.last_message_at.lock() = chrono::Utc::now().timestamp_millis();
                        }
                        Some(Ok(Message::Close(_))) | None => break,
                        Some(Ok(Message::Frame(_))) => {}
                        Some(Err(e)) => {
                            disconnect_reason = Some(e.to_string());
                            break;
                        }
                    }
                }
            }
        }

        let _ = ws_stream.close(None).await;
        self.handle_disconnected(disconnect_reason);
        (true, None)
    }

    async fn connect_via_bridge(
        &self,
        ws_url: &str,
        api_key: &str,
        builder_code: Option<&str>,
    ) -> bool {
        let Some(bridge) = resolve_ws_bridge_command(None) else {
            return false;
        };
        let mut cmd = tokio::process::Command::new(&bridge.cmd);
        cmd.args(&bridge.args)
            .kill_on_drop(true)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        let Ok(mut child) = cmd.spawn() else {
            self.handle_disconnected(Some("Failed to spawn charterm_ws_bridge".into()));
            return false;
        };

        let mut headers = serde_json::Map::new();
        headers.insert("Accept-Language".into(), json!("en"));
        headers.insert("X-API-Key".into(), json!(api_key));
        if let Some(bc) = builder_code.filter(|s| !s.is_empty()) {
            headers.insert("X-Builder-Code".into(), json!(bc));
        }
        let cfg_line = format!(
            "{}\n",
            json!({
                "url": ws_url,
                "headers": headers
            })
        );

        // Keep stdin open for the lifetime of the bridge session: charterm_ws_bridge treats
        // stdin EOF as an idle-shutdown signal and immediately sends a Close(1000) frame.
        let mut stdin_guard = child.stdin.take();
        if let Some(ref mut stdin) = stdin_guard {
            if stdin.write_all(cfg_line.as_bytes()).await.is_err()
                || stdin.flush().await.is_err()
            {
                drop(stdin_guard);
                let _ = child.kill().await;
                self.handle_disconnected(Some("Failed to write config to charterm_ws_bridge".into()));
                return false;
            }
        }

        let mut opened = false;
        let mut err_reason = None;
        if let Some(stdout) = child.stdout.take() {
            let mut lines = BufReader::new(stdout).lines();
            let stale_dur = Duration::from_millis(WS_STALE_TIMEOUT_MS as u64);
            loop {
                if self.subscriber_count.load(Ordering::SeqCst) == 0 {
                    break;
                }
                let next_res = tokio::time::timeout(stale_dur, lines.next_line()).await;
                let line = match next_res {
                    Ok(Ok(Some(line))) => line,
                    Ok(Ok(None)) | Ok(Err(_)) => break,
                    Err(_) => {
                        err_reason = Some(format!("WS bridge stalled for >{WS_STALE_TIMEOUT_MS}ms"));
                        break;
                    }
                };
                let trimmed = line.trim();
                if trimmed.is_empty() {
                    continue;
                }
                if let Ok(evt) = serde_json::from_str::<Value>(trimmed) {
                    match evt.get("type").and_then(|v| v.as_str()).unwrap_or("") {
                        "open" => {
                            opened = true;
                            self.handle_open();
                        }
                        "message" => {
                            if let Some(data_str) = evt.get("data").and_then(|v| v.as_str()) {
                                self.ingest_raw_message(data_str);
                            }
                        }
                        "error" => {
                            if let Some(m) = evt.get("message").and_then(|v| v.as_str()) {
                                err_reason = Some(m.to_string());
                            }
                        }
                        "close" => {
                            if let Some(r) = evt.get("reason").and_then(|v| v.as_str()) {
                                if !r.is_empty() {
                                    err_reason = Some(r.to_string());
                                }
                            }
                            break;
                        }
                        _ => {}
                    }
                }
            }
        }

        drop(stdin_guard);
        let _ = child.kill().await;
        self.handle_disconnected(err_reason);
        opened
    }

    pub fn subscribe_with_state(
        self: &Arc<Self>,
        state: &AppState,
    ) -> (Vec<Value>, broadcast::Receiver<Value>, ProprWsSubscriberGuard) {
        if let Some(prev_idle) = self.idle_task.lock().take() {
            prev_idle.abort();
        }
        self.subscriber_count.fetch_add(1, Ordering::SeqCst);

        let marks = self.latest_marks.lock().clone();
        let is_conn = *self.connected.lock();
        let last_conn = *self.last_connected_at.lock();
        let rx = {
            let mut guard = self.tx.lock();
            match guard.as_ref() {
                Some(tx) => tx.subscribe(),
                None => {
                    let (tx, rx) = broadcast::channel(256);
                    *guard = Some(tx);
                    rx
                }
            }
        };

        let now = chrono::Utc::now().timestamp_millis();
        let mut initial = vec![json!({
            "type": "status",
            "data": {
                "connected": is_conn,
                "lastConnectedAt": last_conn,
                "marksCount": marks.len(),
            },
            "timestamp": now
        })];
        if !marks.is_empty() {
            initial.push(json!({
                "type": "mark.updated",
                "data": {
                    "marks": { "hyperliquid": marks },
                    "timestamp": now
                },
                "timestamp": now
            }));
        }

        self.ensure_connected_for_state(state);
        (initial, rx, ProprWsSubscriberGuard { hub: Arc::clone(self) })
    }

    pub fn subscribe(self: &Arc<Self>) -> (Value, broadcast::Receiver<Value>) {
        let marks_cnt = self.latest_marks.lock().len();
        let is_conn = *self.connected.lock();
        let last_conn = *self.last_connected_at.lock();
        let mut guard = self.tx.lock();
        let rx = match guard.as_ref() {
            Some(tx) => tx.subscribe(),
            None => {
                let (tx, rx) = broadcast::channel(256);
                *guard = Some(tx);
                rx
            }
        };
        let status_evt = json!({
            "type": "status",
            "data": {
                "connected": is_conn,
                "lastConnectedAt": last_conn,
                "marksCount": marks_cnt,
            },
            "timestamp": chrono::Utc::now().timestamp_millis()
        });
        (status_evt, rx)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ingest_preserves_top_level_events_and_hyperliquid_marks() {
        let hub = Arc::new(ProprWsHub::new());
        let (_status, mut rx) = hub.subscribe();
        hub.ingest_raw_message(
            r#"{"type":"mark.updated","data":{"marks":{"hyperliquid":{"xyz:GOLD":"2660.5"}}},"timestamp":1700000000000}"#,
        );
        hub.ingest_raw_message(r#"{"type":"order.filled","data":{"orderId":"o1"}}"#);

        assert_eq!(hub.get_latest_marks().get("xyz:GOLD"), Some(&2660.5));
        let e1 = rx.try_recv().unwrap();
        assert_eq!(e1["type"], "mark.updated");
        let e2 = rx.try_recv().unwrap();
        assert_eq!(e2["type"], "order.filled");
        assert_eq!(e2["data"]["orderId"], "o1");
    }

    #[test]
    fn get_fresh_mark_rejects_disconnected_and_stale_marks_and_clears_on_disconnect() {
        let hub = ProprWsHub::new();
        hub.ingest_raw_message(
            r#"{"type":"mark.updated","data":{"marks":{"hyperliquid":{"xyz:GOLD":"2660.5"}}}}"#,
        );
        let now = chrono::Utc::now().timestamp_millis();
        // Disconnected hub must never return a mark
        assert_eq!(hub.get_fresh_mark(&["xyz:GOLD"], now, 10_000), None);

        // Connected with fresh mark returns price
        hub.handle_open();
        assert_eq!(hub.get_fresh_mark(&["xyz:GOLD"], now + 100, 10_000), Some(2660.5));
        // Stale mark beyond max_age_ms returns None
        assert_eq!(hub.get_fresh_mark(&["xyz:GOLD"], now + 20_000, 10_000), None);
        // Disconnect clears marks and timestamps
        hub.handle_disconnected(Some("closed".into()));
        assert!(hub.get_latest_marks().is_empty());
        assert_eq!(hub.get_fresh_mark(&["xyz:GOLD"], now + 100, 10_000), None);
    }

    #[test]
    fn test_get_fresh_spread_bps_computes_bps_and_rejects_stale_or_crossed() {
        let hub = ProprWsHub::new();
        hub.ingest_raw_message(
            r#"{"type":"quote.updated","data":{"quotes":{"hyperliquid":{"xyz:GOLD":{"bid":"2000.0","ask":"2002.0"}}}}}"#,
        );
        let now = chrono::Utc::now().timestamp_millis();

        // Disconnected hub returns None
        assert_eq!(hub.get_fresh_spread_bps(&["xyz:GOLD"], now, 10_000), None);

        // Connected hub computes ((ask - bid) / mid) * 10_000
        hub.handle_open();
        let spread = hub
            .get_fresh_spread_bps(&["xyz:GOLD"], now + 100, 10_000)
            .expect("expected fresh spread bps");
        let expected = (2.0 / 2001.0) * 10_000.0;
        assert!((spread - expected).abs() < 1e-9, "got {spread}, expected {expected}");

        // Stale quote beyond max_age_ms returns None
        assert_eq!(hub.get_fresh_spread_bps(&["xyz:GOLD"], now + 20_000, 10_000), None);
        // Future timestamp (negative age) returns None
        assert_eq!(hub.get_fresh_spread_bps(&["xyz:GOLD"], now - 5_000, 10_000), None);

        // Crossed quote (ask < bid) via ingest is rejected
        hub.ingest_raw_message(
            r#"{"type":"ticker","data":{"symbol":"xyz:SILVER","bid":"30.5","ask":"30.0"}}"#,
        );
        assert_eq!(hub.get_fresh_spread_bps(&["xyz:SILVER"], now + 100, 10_000), None);

        // Hyperliquid bbo shape works and zero-spread locked book yields 0.0 bps
        hub.ingest_raw_message(
            r#"{"channel":"bbo","data":{"coin":"BTC","bbo":[{"px":"100000","sz":"1"},{"px":"100000","sz":"1"}]}}"#,
        );
        assert_eq!(hub.get_fresh_spread_bps(&["BTC"], now + 100, 10_000), Some(0.0));

        // Direct crossed quote in cache is also rejected
        hub.latest_quotes.lock().insert("CROSSED".to_string(), (101.0, 100.0, now));
        assert_eq!(hub.get_fresh_spread_bps(&["CROSSED"], now + 100, 10_000), None);

        // Hyperliquid l2Book shape parses top-of-book bid/ask
        hub.ingest_raw_message(
            r#"{"channel":"l2Book","data":{"coin":"ETH","levels":[[{"px":"3000","sz":"2"}],[{"px":"3003","sz":"1"}]]}}"#,
        );
        let eth_spread = hub
            .get_fresh_spread_bps(&["ETH"], now + 100, 10_000)
            .expect("expected l2Book spread");
        assert!((eth_spread - ((3.0 / 3001.5) * 10_000.0)).abs() < 1e-9);

        // Disconnect clears quotes
        hub.handle_disconnected(Some("closed".into()));
        assert_eq!(hub.get_fresh_spread_bps(&["xyz:GOLD"], now + 100, 10_000), None);
    }

    #[test]
    fn test_record_reconnect_increments_server_metrics() {
        let metrics = Arc::new(crate::http::metrics::ServerMetrics::new());
        let hub = ProprWsHub::new();
        hub.set_metrics(Arc::clone(&metrics));
        hub.record_reconnect();
        hub.record_reconnect();
        assert_eq!(metrics.ws_reconnects_total.load(Ordering::Relaxed), 2);
    }
}
