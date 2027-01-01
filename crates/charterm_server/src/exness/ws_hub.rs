use crate::exness::account::{
    ExnessAccountInfo, ExnessAccountState, ExnessOperationStatus, ExnessOrder, ExnessPosition,
    ExnessSnapshot,
};
use crate::exness::client::ExnessClient;
use crate::exness::config::load_exness_credentials;
use crate::exness::market::ExnessInstrumentConditions;
use crate::exness::symbol_map::exness_symbol_for;
use chrono::Utc;
use futures_util::{SinkExt, StreamExt};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet, VecDeque};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::http::HeaderValue;
use tokio_tungstenite::tungstenite::Message;

const MAX_RECENT_OPS: usize = 30;
const EXNESS_WS_SUBPROTOCOL: &str = "exness-ws-protocol";

fn apply_ws_headers(req: &mut tokio_tungstenite::tungstenite::http::Request<()>, headers: &reqwest::header::HeaderMap) {
    for (k, v) in headers.iter() {
        req.headers_mut().insert(k.clone(), v.clone());
    }
    req.headers_mut().insert(
        "Sec-WebSocket-Protocol",
        HeaderValue::from_static(EXNESS_WS_SUBPROTOCOL),
    );
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessTick {
    pub instrument: String,
    pub bid: f64,
    pub ask: f64,
    pub spread: f64,
    pub time_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessHmrPeriod {
    pub instrument: String,
    pub start: Option<String>,
    pub end: Option<String>,
    pub margin_percent: Option<String>,
    pub leverage: Option<String>,
    pub raw: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExnessLiveState {
    pub connected_ticks: bool,
    pub connected_events: bool,
    pub account_state: Option<ExnessAccountState>,
    pub positions: Vec<ExnessPosition>,
    pub orders: Vec<ExnessOrder>,
    pub ticks: HashMap<String, ExnessTick>,
    pub hmr_periods: Vec<ExnessHmrPeriod>,
    pub conditions_cache: HashMap<String, ExnessInstrumentConditions>,
    pub recent_operations: Vec<ExnessOperationStatus>,
    pub last_error: Option<String>,
    pub updated_at_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ExnessStreamEvent {
    Tick { tick: ExnessTick },
    AccountState { account_state: ExnessAccountState },
    Snapshot { snapshot: ExnessSnapshot },
    TransactionEvent { event: Value },
    HmrUpdate { periods: Vec<ExnessHmrPeriod> },
    Status { connected_ticks: bool, connected_events: bool, error: Option<String> },
}

struct Inner {
    config_path: Option<PathBuf>,
    http: Option<reqwest::Client>,
    client: Option<Arc<ExnessClient>>,
    client_key_tag: String,
    state: ExnessLiveState,
    recent_ops: VecDeque<ExnessOperationStatus>,
    subscribed_instruments: HashSet<String>,
    ticks_error: Option<String>,
    events_error: Option<String>,
    ticks_started: bool,
    events_started: bool,
    account_info_cache: Option<(ExnessAccountInfo, i64)>,
    conditions_cache_ts: HashMap<String, i64>,
}

impl Default for Inner {
    fn default() -> Self {
        Self {
            config_path: None,
            http: None,
            client: None,
            client_key_tag: String::new(),
            state: ExnessLiveState::default(),
            recent_ops: VecDeque::new(),
            subscribed_instruments: HashSet::new(),
            ticks_error: None,
            events_error: None,
            ticks_started: false,
            events_started: false,
            account_info_cache: None,
            conditions_cache_ts: HashMap::new(),
        }
    }
}

pub struct ExnessWsHub {
    inner: Mutex<Inner>,
    tx: broadcast::Sender<ExnessStreamEvent>,
}

impl Default for ExnessWsHub {
    fn default() -> Self {
        Self::new()
    }
}

impl ExnessWsHub {
    pub fn new() -> Self {
        let (tx, _) = broadcast::channel(256);
        Self {
            inner: Mutex::new(Inner::default()),
            tx,
        }
    }

    pub fn set_defaults(&self, config_path: PathBuf, http: reqwest::Client) {
        let mut g = self.inner.lock();
        g.config_path = Some(config_path);
        g.http = Some(http);
    }

    pub fn invalidate_client(&self) {
        let mut g = self.inner.lock();
        g.client = None;
        g.client_key_tag.clear();
        g.state.last_error = None;
        g.account_info_cache = None;
        g.conditions_cache_ts.clear();
        g.state.conditions_cache.clear();
    }

    pub fn subscribe(&self) -> broadcast::Receiver<ExnessStreamEvent> {
        self.tx.subscribe()
    }

    pub fn get_or_build_client(&self) -> Result<Arc<ExnessClient>, String> {
        let (config_path, http) = {
            let g = self.inner.lock();
            let path = g.config_path.clone().ok_or("Exness config path not initialized")?;
            let http = g.http.clone().ok_or("Exness HTTP client not initialized")?;
            (path, http)
        };
        let (creds, _) =
            load_exness_credentials(&config_path).ok_or("Exness API credentials are not configured")?;
        let key_tag = format!("{}:{}:{}", creds.account_id, creds.api_key, creds.discovery_base_url);

        let mut g = self.inner.lock();
        if let Some(ref existing) = g.client {
            if g.client_key_tag == key_tag {
                return Ok(existing.clone());
            }
        }
        let client = Arc::new(ExnessClient::new(http, creds)?);
        g.client = Some(client.clone());
        g.client_key_tag = key_tag;
        Ok(client)
    }

    pub fn live_state(&self) -> ExnessLiveState {
        let g = self.inner.lock();
        let mut st = g.state.clone();
        st.recent_operations = g.recent_ops.iter().cloned().collect();
        st
    }

    pub fn latest_tick(&self, symbol: &str) -> Option<ExnessTick> {
        let inst = exness_symbol_for(symbol);
        self.inner.lock().state.ticks.get(&inst).cloned()
    }

    pub fn apply_snapshot(&self, snapshot: ExnessSnapshot) {
        self.apply_snapshot_silent(snapshot.clone());
        let _ = self.tx.send(ExnessStreamEvent::Snapshot { snapshot });
    }

    /// Persists an HTTP-fetched snapshot into memory without re-broadcasting an SSE
    /// `snapshot` frame (avoids feedback loops where SSE triggers another HTTP GET).
    pub fn apply_snapshot_silent(&self, snapshot: ExnessSnapshot) {
        let now_ms = Utc::now().timestamp_millis();
        let mut g = self.inner.lock();
        g.state.account_state = Some(snapshot.account_state);
        g.state.positions = snapshot.positions;
        g.state.orders = snapshot.orders;
        g.state.updated_at_ms = now_ms;
    }

    pub fn cached_account_info(&self, max_age_ms: i64) -> Option<ExnessAccountInfo> {
        let now_ms = Utc::now().timestamp_millis();
        let g = self.inner.lock();
        let (info, ts) = g.account_info_cache.as_ref()?;
        if now_ms - *ts <= max_age_ms {
            Some(info.clone())
        } else {
            None
        }
    }

    pub fn cache_account_info(&self, info: ExnessAccountInfo) {
        let now_ms = Utc::now().timestamp_millis();
        self.inner.lock().account_info_cache = Some((info, now_ms));
    }

    pub fn cached_conditions(&self, symbol: &str, max_age_ms: i64) -> Option<ExnessInstrumentConditions> {
        let key = symbol.to_ascii_uppercase();
        let now_ms = Utc::now().timestamp_millis();
        let g = self.inner.lock();
        let ts = g.conditions_cache_ts.get(&key)?;
        if now_ms - *ts <= max_age_ms {
            g.state.conditions_cache.get(&key).cloned()
        } else {
            None
        }
    }

    pub fn record_operation(&self, op: ExnessOperationStatus) {
        let mut g = self.inner.lock();
        if let Some(existing) = g
            .recent_ops
            .iter_mut()
            .find(|x| x.operation_id == op.operation_id)
        {
            *existing = op;
        } else {
            g.recent_ops.push_front(op);
            while g.recent_ops.len() > MAX_RECENT_OPS {
                g.recent_ops.pop_back();
            }
        }
    }

    pub fn cache_conditions(&self, symbol: &str, cond: ExnessInstrumentConditions) {
        let key = symbol.to_ascii_uppercase();
        let now_ms = Utc::now().timestamp_millis();
        let mut g = self.inner.lock();
        g.conditions_cache_ts.insert(key.clone(), now_ms);
        g.state.conditions_cache.insert(key, cond);
    }

    pub fn ensure_started(self: &Arc<Self>, symbol: &str) {
        let inst = exness_symbol_for(symbol);
        let (start_ticks, start_events) = {
            let mut g = self.inner.lock();
            g.subscribed_instruments.insert(inst);
            let st = if !g.ticks_started {
                g.ticks_started = true;
                true
            } else {
                false
            };
            let se = if !g.events_started {
                g.events_started = true;
                true
            } else {
                false
            };
            (st, se)
        };
        if start_ticks {
            let hub = self.clone();
            tokio::spawn(async move {
                hub.run_ticks_loop().await;
            });
        }
        if start_events {
            let hub = self.clone();
            tokio::spawn(async move {
                hub.run_events_loop().await;
            });
        }
    }

    async fn run_ticks_loop(self: Arc<Self>) {
        let mut backoff_secs = 2u64;
        loop {
            let client = match self.get_or_build_client() {
                Ok(c) => c,
                Err(_) => {
                    tokio::time::sleep(Duration::from_secs(5)).await;
                    continue;
                }
            };
            let path = format!("/v1/server-events/accounts/{}/ws/ticks", client.account_id());
            let (url, headers) = match client.build_ws_url_and_headers(&path).await {
                Ok(v) => v,
                Err(e) => {
                    self.set_ticks_status(false, Some(e.to_string()));
                    tokio::time::sleep(Duration::from_secs(backoff_secs)).await;
                    backoff_secs = (backoff_secs * 2).min(60);
                    continue;
                }
            };
            let mut req = match url.into_client_request() {
                Ok(r) => r,
                Err(e) => {
                    self.set_ticks_status(false, Some(e.to_string()));
                    tokio::time::sleep(Duration::from_secs(backoff_secs)).await;
                    continue;
                }
            };
            apply_ws_headers(&mut req, &headers);

            match tokio_tungstenite::connect_async(req).await {
                Ok((ws, _)) => {
                    backoff_secs = 2;
                    self.set_ticks_status(true, None);
                    let (mut write, mut read) = ws.split();
                    let mut sent_subs: HashSet<String> = HashSet::new();
                    let mut tick_timer = tokio::time::interval(Duration::from_secs(2));
                    loop {
                        let missing: Vec<String> = {
                            let g = self.inner.lock();
                            g.subscribed_instruments
                                .iter()
                                .filter(|s| !sent_subs.contains(*s))
                                .cloned()
                                .collect()
                        };
                        if !missing.is_empty() {
                            let sub_msg = json!({
                                "id": format!("ticks-{}", Utc::now().timestamp_millis()),
                                "subscribe": {
                                    "event": "ticks",
                                    "instruments": missing,
                                    "send-last-ticks-on-subscribe": true,
                                }
                            });
                            if write.send(Message::Text(sub_msg.to_string().into())).await.is_err() {
                                break;
                            }
                            for s in missing {
                                sent_subs.insert(s);
                            }
                        }

                        tokio::select! {
                            msg = read.next() => {
                                match msg {
                                    Some(Ok(Message::Text(txt))) => {
                                        if let Ok(v) = serde_json::from_str::<Value>(&txt) {
                                            self.handle_tick_frame(&v);
                                        }
                                    }
                                    Some(Ok(Message::Ping(p))) => {
                                        let _ = write.send(Message::Pong(p)).await;
                                    }
                                    Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                                    _ => {}
                                }
                            }
                            _ = tick_timer.tick() => {
                                // Loop checks newly added subscribed instruments.
                            }
                        }
                    }
                    self.set_ticks_status(false, None);
                }
                Err(e) => {
                    self.set_ticks_status(false, Some(format!("Ticks WS error: {e}")));
                }
            }
            tokio::time::sleep(Duration::from_secs(backoff_secs)).await;
            backoff_secs = (backoff_secs * 2).min(60);
        }
    }

    async fn run_events_loop(self: Arc<Self>) {
        let mut backoff_secs = 2u64;
        loop {
            let client = match self.get_or_build_client() {
                Ok(c) => c,
                Err(_) => {
                    tokio::time::sleep(Duration::from_secs(5)).await;
                    continue;
                }
            };
            let path = format!("/v1/server-events/accounts/{}/ws/events", client.account_id());
            let (url, headers) = match client.build_ws_url_and_headers(&path).await {
                Ok(v) => v,
                Err(e) => {
                    self.set_events_status(false, Some(e.to_string()));
                    tokio::time::sleep(Duration::from_secs(backoff_secs)).await;
                    backoff_secs = (backoff_secs * 2).min(60);
                    continue;
                }
            };
            let mut req = match url.into_client_request() {
                Ok(r) => r,
                Err(e) => {
                    self.set_events_status(false, Some(e.to_string()));
                    tokio::time::sleep(Duration::from_secs(backoff_secs)).await;
                    continue;
                }
            };
            apply_ws_headers(&mut req, &headers);

            match tokio_tungstenite::connect_async(req).await {
                Ok((ws, _)) => {
                    backoff_secs = 2;
                    self.set_events_status(true, None);
                    let (mut write, mut read) = ws.split();
                    let subs = [
                        json!({"id": "sub-tx", "subscribe": {"event": "transactions"}}),
                        json!({"id": "sub-acct", "subscribe": {"event": "account_state"}}),
                    ];
                    let mut sub_ok = true;
                    for msg in subs {
                        if write.send(Message::Text(msg.to_string().into())).await.is_err() {
                            sub_ok = false;
                            break;
                        }
                    }
                    if sub_ok {
                        let mut sent_hmr: HashSet<String> = HashSet::new();
                        let mut hmr_timer = tokio::time::interval(Duration::from_secs(2));
                        loop {
                            let missing_hmr: Vec<String> = {
                                let g = self.inner.lock();
                                g.subscribed_instruments
                                    .iter()
                                    .filter(|s| !sent_hmr.contains(*s))
                                    .cloned()
                                    .collect()
                            };
                            if !missing_hmr.is_empty() {
                                let hmr_msg = json!({
                                    "id": format!("sub-hmr-{}", Utc::now().timestamp_millis()),
                                    "subscribe": {
                                        "event": "hmr",
                                        "instruments": missing_hmr,
                                    }
                                });
                                if write.send(Message::Text(hmr_msg.to_string().into())).await.is_err() {
                                    break;
                                }
                                for s in missing_hmr {
                                    sent_hmr.insert(s);
                                }
                            }
                            tokio::select! {
                                msg = read.next() => {
                                    match msg {
                                        Some(Ok(Message::Text(txt))) => {
                                            if let Ok(v) = serde_json::from_str::<Value>(&txt) {
                                                self.handle_event_frame(&v);
                                            }
                                        }
                                        Some(Ok(Message::Ping(p))) => {
                                            let _ = write.send(Message::Pong(p)).await;
                                        }
                                        Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                                        _ => {}
                                    }
                                }
                                _ = hmr_timer.tick() => {
                                    // Loop checks newly added subscribed instruments for HMR updates.
                                }
                            }
                        }
                    }
                    self.set_events_status(false, None);
                }
                Err(e) => {
                    self.set_events_status(false, Some(format!("Events WS error: {e}")));
                }
            }
            tokio::time::sleep(Duration::from_secs(backoff_secs)).await;
            backoff_secs = (backoff_secs * 2).min(60);
        }
    }

    fn handle_tick_frame(&self, v: &Value) {
        let items: Vec<&Value> = if let Some(arr) = v["ticks"].as_array() {
            arr.iter().collect()
        } else if let Some(arr) = v["data"].as_array() {
            arr.iter().collect()
        } else if v["instrument"].is_string() {
            vec![v]
        } else if v["payload"]["instrument"].is_string() {
            vec![&v["payload"]]
        } else {
            return;
        };

        let now_ms = Utc::now().timestamp_millis();
        for item in items {
            let instrument = item["instrument"].as_str().unwrap_or("").to_ascii_uppercase();
            let bid = item["bid"].as_f64().unwrap_or(0.0);
            let ask = item["ask"].as_f64().unwrap_or(bid);
            if instrument.is_empty() || bid <= 0.0 {
                continue;
            }
            let tick = ExnessTick {
                instrument: instrument.clone(),
                bid,
                ask,
                spread: (ask - bid).max(0.0),
                time_ms: now_ms,
            };
            {
                let mut g = self.inner.lock();
                g.state.ticks.insert(instrument, tick.clone());
                g.state.updated_at_ms = now_ms;
            }
            let _ = self.tx.send(ExnessStreamEvent::Tick { tick });
        }
    }

    fn handle_event_frame(&self, v: &Value) {
        let ev_type = v["event_type"].as_str().unwrap_or("");
        let now_ms = Utc::now().timestamp_millis();
        match ev_type {
            "trading_state_snapshot" => {
                let payload = if v["payload"].is_object() { &v["payload"] } else { v };
                self.apply_snapshot(ExnessSnapshot::from_api_json(payload, now_ms));
            }
            "account_state_event" => {
                let payload = if v["payload"]["account_state"].is_object() {
                    &v["payload"]["account_state"]
                } else if v["payload"].is_object() {
                    &v["payload"]
                } else {
                    v
                };
                let mut st = ExnessAccountState::from_api_json(payload, now_ms);
                {
                    let mut g = self.inner.lock();
                    if st.leverage.is_empty() {
                        if let Some(prev) = g.state.account_state.as_ref() {
                            st.leverage = prev.leverage.clone();
                        }
                    }
                    g.state.account_state = Some(st.clone());
                    g.state.updated_at_ms = now_ms;
                }
                let _ = self.tx.send(ExnessStreamEvent::AccountState { account_state: st });
            }
            "transaction_event" => {
                let op_id = v["operation_id"].as_str().unwrap_or("").to_string();
                if !op_id.is_empty() {
                    self.record_operation(ExnessOperationStatus {
                        operation_id: op_id,
                        client_request_id: v["client_request_id"].as_str().map(ToString::to_string),
                        status: v["status"].as_str().unwrap_or("unknown").to_string(),
                        error_code: v["error_code"].as_i64(),
                        error_message: v["error_message"].as_str().map(ToString::to_string),
                        updated_at_ms: now_ms,
                    });
                }
                let _ = self.tx.send(ExnessStreamEvent::TransactionEvent { event: v.clone() });
            }
            "hmr_snapshot" | "hmr_update" => {
                let periods_val = v["payload"]["periods"]
                    .as_array()
                    .or_else(|| v["periods"].as_array())
                    .cloned()
                    .unwrap_or_default();
                let mut periods: Vec<ExnessHmrPeriod> = Vec::new();
                for p in periods_val {
                    let start = p["start"]
                        .as_str()
                        .or_else(|| p["start_time"].as_str())
                        .map(ToString::to_string);
                    let end = p["end"]
                        .as_str()
                        .or_else(|| p["end_time"].as_str())
                        .map(ToString::to_string);
                    let margin_percent = p["margin_percent"].as_str().map(ToString::to_string);
                    let leverage = p["leverage"].as_str().map(ToString::to_string);
                    if let Some(insts) = p["instruments"].as_array() {
                        for inst in insts.iter().filter_map(|x| x.as_str()) {
                            periods.push(ExnessHmrPeriod {
                                instrument: inst.to_string(),
                                start: start.clone(),
                                end: end.clone(),
                                margin_percent: margin_percent.clone(),
                                leverage: leverage.clone(),
                                raw: p.clone(),
                            });
                        }
                    } else {
                        periods.push(ExnessHmrPeriod {
                            instrument: p["instrument"].as_str().unwrap_or("").to_string(),
                            start,
                            end,
                            margin_percent,
                            leverage,
                            raw: p,
                        });
                    }
                }
                {
                    let mut g = self.inner.lock();
                    g.state.hmr_periods = periods.clone();
                    g.state.updated_at_ms = now_ms;
                }
                let _ = self.tx.send(ExnessStreamEvent::HmrUpdate { periods });
            }
            _ => {}
        }
    }

    fn set_ticks_status(&self, connected: bool, err: Option<String>) {
        let (ce, error) = {
            let mut g = self.inner.lock();
            g.state.connected_ticks = connected;
            if connected && err.is_none() {
                g.ticks_error = None;
            } else if err.is_some() {
                g.ticks_error = err;
            }
            g.state.last_error = g.ticks_error.clone().or_else(|| g.events_error.clone());
            (g.state.connected_events, g.state.last_error.clone())
        };
        let _ = self.tx.send(ExnessStreamEvent::Status {
            connected_ticks: connected,
            connected_events: ce,
            error,
        });
    }

    fn set_events_status(&self, connected: bool, err: Option<String>) {
        let (ct, error) = {
            let mut g = self.inner.lock();
            g.state.connected_events = connected;
            if connected && err.is_none() {
                g.events_error = None;
            } else if err.is_some() {
                g.events_error = err;
            }
            g.state.last_error = g.ticks_error.clone().or_else(|| g.events_error.clone());
            (g.state.connected_ticks, g.state.last_error.clone())
        };
        let _ = self.tx.send(ExnessStreamEvent::Status {
            connected_ticks: ct,
            connected_events: connected,
            error,
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unwraps_nested_account_state_event_and_preserves_leverage() {
        let hub = ExnessWsHub::new();
        hub.apply_snapshot(ExnessSnapshot {
            account_state: ExnessAccountState {
                balance: "100000".into(),
                equity: "100000".into(),
                used_margin: "0".into(),
                leverage: "500".into(),
                updated_at_ms: 1,
            },
            orders: vec![],
            positions: vec![],
        });
        hub.handle_event_frame(&json!({
            "event_type": "account_state_event",
            "payload": {
                "account_state": {
                    "balance": "100250",
                    "equity": "100180",
                    "used_margin": "50"
                }
            }
        }));
        let st = hub.live_state().account_state.unwrap();
        assert_eq!(st.balance, "100250");
        assert_eq!(st.equity, "100180");
        assert_eq!(st.used_margin, "50");
        assert_eq!(st.leverage, "500");
    }

    #[test]
    fn parses_hmr_snapshot_with_instruments_array() {
        let hub = ExnessWsHub::new();
        hub.handle_event_frame(&json!({
            "event_type": "hmr_snapshot",
            "periods": [{
                "period_id": "338592",
                "instruments": ["XAUUSD", "BTCUSD"],
                "leverage": "500",
                "start_time": "Tue, 05:25:00",
                "end_time": "Tue, 05:31:30"
            }]
        }));
        let periods = hub.live_state().hmr_periods;
        assert_eq!(periods.len(), 2);
        assert_eq!(periods[0].instrument, "XAUUSD");
        assert_eq!(periods[0].start.as_deref(), Some("Tue, 05:25:00"));
        assert_eq!(periods[1].instrument, "BTCUSD");
    }

    #[test]
    fn clears_stream_errors_independently_on_reconnect() {
        let hub = ExnessWsHub::new();
        hub.set_ticks_status(false, Some("ticks boom".into()));
        hub.set_events_status(false, Some("events boom".into()));
        hub.set_ticks_status(true, None);
        assert_eq!(hub.live_state().last_error.as_deref(), Some("events boom"));
        hub.set_events_status(true, None);
        assert_eq!(hub.live_state().last_error, None);
    }
}
