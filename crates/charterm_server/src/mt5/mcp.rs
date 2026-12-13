use crate::db::candle_db::CandleBar;
use crate::market::instruments::resolve_symbol;
use crate::market::schedule::{normalize_timeframe, sanitize_ohlc_values, timeframe_ms, to_unix_millis};
use crate::mt5::counterfactual::{default_eet_offset_hours, parse_trade_date_ms};
use crate::mt5::types::{
    McpEndpointStatus, Mt5AccountSummary, Mt5FetchResult, Mt5HistoryTrade, Mt5Position,
};
use parking_lot::Mutex;
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::Mutex as AsyncMutex;

pub struct Mt5McpClient {
    http: reqwest::Client,
    sessions: Mutex<HashMap<String, String>>,
    handshake_locks: Mutex<HashMap<String, Arc<AsyncMutex<()>>>>,
    broker_symbols: Mutex<HashMap<(String, String), String>>,
}

const DEFAULT_PORTS: &[u16] = &[22345, 22346, 22347, 22348, 22349, 22350];

pub fn parse_port_from_endpoint(endpoint: &str) -> Option<u16> {
    let after_scheme = endpoint.split("://").nth(1)?;
    let host_port = after_scheme.split('/').next()?;
    host_port.rsplit(':').next()?.parse::<u16>().ok()
}

pub fn build_candidate_endpoints(custom: &str) -> Vec<String> {
    let mut list = Vec::new();
    let trimmed = custom.trim();
    if !trimmed.is_empty() {
        list.push(trimmed.to_string());
    }
    for port in DEFAULT_PORTS {
        let u = format!("http://127.0.0.1:{}/mcp", port);
        if !list.contains(&u) {
            list.push(u);
        }
    }
    list
}

fn val_f64(v: &serde_json::Value) -> f64 {
    v.as_f64()
        .or_else(|| v.as_str().and_then(|s| s.parse().ok()))
        .unwrap_or(0.0)
}

fn val_i64(v: &serde_json::Value, fallback: i64) -> i64 {
    v.as_i64()
        .or_else(|| v.as_str().and_then(|s| s.parse().ok()))
        .unwrap_or(fallback)
}

fn parse_mt5_side(v: &serde_json::Value) -> String {
    if let Some(n) = v["action"].as_i64().or_else(|| v["type"].as_i64()) {
        return if n == 0 { "BUY" } else { "SELL" }.to_string();
    }
    let raw = v["action"].as_str().or(v["type"].as_str()).unwrap_or("BUY").trim().to_uppercase();
    if raw.contains("BUY") || raw == "0" {
        "BUY".to_string()
    } else {
        "SELL".to_string()
    }
}

fn extract_mcp_result(val: &serde_json::Value) -> Result<serde_json::Value, (bool, String)> {
    if let Some(msg) = val["error"]["message"].as_str() {
        let lower = msg.to_ascii_lowercase();
        let is_session = lower.contains("session") || lower.contains("invalid") || lower.contains("expired");
        return Err((is_session, msg.to_string()));
    }
    if val["result"]["isError"].as_bool() == Some(true) {
        let msg = val["result"]["content"][0]["text"]
            .as_str()
            .unwrap_or("MT5 MCP tool reported error")
            .to_string();
        let lower = msg.to_ascii_lowercase();
        return Err((lower.contains("session"), msg));
    }
    let Some(txt) = val["result"]["content"][0]["text"].as_str() else {
        return Err((false, "Empty MT5 MCP tool payload".to_string()));
    };
    serde_json::from_str(txt).map_err(|e| (false, e.to_string()))
}

fn parse_mcp_response_body(content_type: &str, raw_text: &str) -> serde_json::Value {
    let ct = content_type.to_ascii_lowercase();
    let trimmed = raw_text.trim();
    if trimmed.is_empty() {
        return serde_json::Value::Null;
    }
    if !ct.contains("text/event-stream") && (trimmed.starts_with('{') || trimmed.starts_with('[')) {
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(trimmed) {
            return v;
        }
    }
    let mut last_json = serde_json::Value::Null;
    let normalized = trimmed.replace("\r\n", "\n");
    for block in normalized.split("\n\n") {
        let data_lines: Vec<&str> = block
            .lines()
            .filter_map(|line| {
                let l = line.trim_start();
                l.strip_prefix("data:").map(str::trim)
            })
            .collect();
        if data_lines.is_empty() {
            continue;
        }
        let payload = data_lines.join("\n");
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&payload) {
            if v.get("result").is_some() || v.get("error").is_some() {
                return v;
            }
            last_json = v;
        }
    }
    if !last_json.is_null() {
        return last_json;
    }
    serde_json::from_str(trimmed).unwrap_or(serde_json::Value::Null)
}

fn mt5_symbol_aliases(canonical: &str) -> &'static [&'static str] {
    match canonical {
        "XAUUSD" => &["XAUUSD", "GOLD"],
        "XAGUSD" => &["XAGUSD", "SILVER"],
        "XTIUSD" => &["XTIUSD", "USOIL", "WTI"],
        "XBRUSD" => &["XBRUSD", "UKOIL", "BRENT"],
        "NAS100" => &["NAS100", "US100", "USTEC", "NDX"],
        "US500" => &["US500", "SPX500", "SP500"],
        "GER40" => &["GER40", "DE40", "DAX"],
        "UK100" => &["UK100", "FTSE"],
        "JPN225" => &["JPN225", "JP225", "NIKKEI"],
        "USIDX" => &["USIDX", "DXY", "USDX"],
        _ => &[],
    }
}

fn match_broker_symbol<'a>(candidates: &'a [String], symbol: &str) -> Option<&'a str> {
    let upper = symbol.trim().to_ascii_uppercase();
    let canonical = resolve_symbol(&upper).unwrap_or_else(|| upper.clone());
    if let Some(exact) = candidates
        .iter()
        .find(|c| c.trim().eq_ignore_ascii_case(&upper) || c.trim().eq_ignore_ascii_case(&canonical))
    {
        return Some(exact.trim());
    }

    let mut targets: Vec<&str> = vec![canonical.as_str()];
    for &alias in mt5_symbol_aliases(&canonical) {
        if !targets.contains(&alias) {
            targets.push(alias);
        }
    }

    for candidate in candidates {
        let cu = candidate.trim().to_ascii_uppercase();
        if resolve_symbol(&cu).as_deref() == Some(canonical.as_str()) {
            return Some(candidate.trim());
        }
        let base = cu.split('.').next().unwrap_or(&cu);
        let stripped = base
            .strip_suffix("RAW")
            .or_else(|| base.strip_suffix("PRO"))
            .or_else(|| base.strip_suffix("ECN"))
            .or_else(|| base.strip_suffix('#'))
            .or_else(|| {
                if base.len() > 6 && (base.ends_with('M') || base.ends_with('C') || base.ends_with('I')) {
                    Some(&base[..base.len() - 1])
                } else {
                    None
                }
            })
            .unwrap_or(base);
        if targets.contains(&stripped) {
            return Some(candidate.trim());
        }
    }
    None
}

impl Mt5McpClient {
    pub fn new(http: reqwest::Client) -> Self {
        Self {
            http,
            sessions: Mutex::new(HashMap::new()),
            handshake_locks: Mutex::new(HashMap::new()),
            broker_symbols: Mutex::new(HashMap::new()),
        }
    }

    fn endpoint_lock(&self, ep: &str) -> Arc<AsyncMutex<()>> {
        self.handshake_locks
            .lock()
            .entry(ep.to_string())
            .or_insert_with(|| Arc::new(AsyncMutex::new(())))
            .clone()
    }

    async fn perform_handshake(&self, endpoint: &str, api_key: &str, timeout_ms: u64) -> Result<Option<String>, String> {
        let dur = std::time::Duration::from_millis(timeout_ms);
        let mut req = self.http.post(endpoint).timeout(dur).json(&serde_json::json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2025-06-18",
                "capabilities": {},
                "clientInfo": { "name": "charterm-mt5", "version": "1.0.0" }
            }
        }));
        if !api_key.is_empty() {
            req = req.header("Authorization", format!("Bearer {}", api_key));
        }
        let res = req.send().await.map_err(|e| format!("MCP init failed: {}", e))?;
        if !res.status().is_success() {
            return Err(format!("MT5 MCP initialize failed HTTP {}", res.status().as_u16()));
        }
        let sid = res
            .headers()
            .get("mcp-session-id")
            .and_then(|v| v.to_str().ok())
            .map(|s| s.to_string());
        if let Some(ref id) = sid {
            self.sessions.lock().insert(endpoint.to_string(), id.clone());
        }

        let mut notif = self.http.post(endpoint).timeout(dur).json(&serde_json::json!({
            "jsonrpc": "2.0",
            "method": "notifications/initialized"
        }));
        if !api_key.is_empty() {
            notif = notif.header("Authorization", format!("Bearer {}", api_key));
        }
        if let Some(ref id) = sid {
            notif = notif.header("Mcp-Session-Id", id);
        }
        let _ = notif.send().await;
        Ok(sid)
    }

    async fn send_tool_raw(
        &self,
        endpoint: &str,
        api_key: &str,
        sid: Option<&str>,
        tool: &str,
        args: serde_json::Value,
        timeout_ms: u64,
    ) -> Result<(u16, serde_json::Value), String> {
        let mut req = self
            .http
            .post(endpoint)
            .timeout(std::time::Duration::from_millis(timeout_ms))
            .header("Accept", "application/json, text/event-stream")
            .json(&serde_json::json!({
                "jsonrpc": "2.0",
                "id": 2,
                "method": "tools/call",
                "params": { "name": tool, "arguments": args }
            }));
        if !api_key.is_empty() {
            req = req.header("Authorization", format!("Bearer {}", api_key));
        }
        if let Some(id) = sid {
            req = req.header("Mcp-Session-Id", id);
        }
        let resp = req.send().await.map_err(|e| e.to_string())?;
        let status = resp.status().as_u16();
        let content_type = resp
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .to_string();
        let raw_text = resp.text().await.unwrap_or_default();
        let body = parse_mcp_response_body(&content_type, &raw_text);
        Ok((status, body))
    }

    pub async fn call_tool(
        &self,
        endpoint: &str,
        api_key: &str,
        tool: &str,
        args: serde_json::Value,
        timeout_ms: u64,
    ) -> Result<serde_json::Value, String> {
        let ep = endpoint.trim();
        let key = api_key.trim();
        let sid = self.sessions.lock().get(ep).cloned();
        if let Some(ref s) = sid {
            if let Ok((status, val)) = self.send_tool_raw(ep, key, Some(s), tool, args.clone(), timeout_ms).await {
                if (200..300).contains(&status) {
                    match extract_mcp_result(&val) {
                        Ok(parsed) => return Ok(parsed),
                        Err((false, msg)) => return Err(msg),
                        Err((true, _)) => {}
                    }
                } else if status != 400 && status != 404 {
                    return Err(format!("MT5 MCP HTTP {}", status));
                }
            }
            self.sessions.lock().remove(ep);
        }

        let lock = self.endpoint_lock(ep);
        let active_sid = {
            let _guard = lock.lock().await;
            let existing = self.sessions.lock().get(ep).cloned();
            if let Some(s) = existing {
                Some(s)
            } else {
                self.perform_handshake(ep, key, timeout_ms).await?
            }
        };

        let (status, val) = self
            .send_tool_raw(ep, key, active_sid.as_deref(), tool, args, timeout_ms)
            .await?;
        if !(200..300).contains(&status) {
            return Err(format!("MT5 MCP tool error HTTP {}", status));
        }
        extract_mcp_result(&val).map_err(|(_, msg)| msg)
    }

    pub async fn fetch_mt5_snapshot(
        &self,
        endpoint: &str,
        api_key: &str,
        include_history: bool,
        timeout_ms: u64,
    ) -> Mt5FetchResult {
        if endpoint.trim().is_empty() {
            return Mt5FetchResult {
                success: false, account: None, positions: vec![], history: vec![], history_fetched: false,
                error: Some("MT5 MCP endpoint URL missing".into()),
            };
        }
        let acc_fut = self.call_tool(endpoint, api_key, "get_trading_account_info", serde_json::json!({}), timeout_ms);
        let pos_fut = self.call_tool(endpoint, api_key, "get_trading_open_positions", serde_json::json!({}), timeout_ms);
        let (acc_res, pos_res) = tokio::join!(acc_fut, pos_fut);
        let acc_val = match acc_res {
            Ok(v) => v,
            Err(e) => {
                return Mt5FetchResult {
                    success: false, account: None, positions: vec![], history: vec![], history_fetched: false, error: Some(e),
                };
            }
        };
        let raw_acc = if acc_val["account"].is_object() {
            &acc_val["account"]
        } else if acc_val.is_object() && !acc_val["login"].is_null() {
            &acc_val
        } else {
            return Mt5FetchResult {
                success: false, account: None, positions: vec![], history: vec![], history_fetched: false,
                error: Some("Missing MT5 account object in MCP response".into()),
            };
        };
        let equity = val_f64(&raw_acc["equity"]);
        let margin = val_f64(&raw_acc["margin"]);
        let margin_level = if margin > 0.0 {
            ((equity / margin) * 100.0 * 100.0).round() / 100.0
        } else if equity > 0.0 {
            9999.0
        } else {
            0.0
        };
        let balance = val_f64(&raw_acc["balance"]);
        let mut account = Mt5AccountSummary {
            login: val_i64(&raw_acc["login"], 0),
            name: raw_acc["name"].as_str().map(|s| s.to_string()).or_else(|| Some("MT5 Account".into())),
            broker: raw_acc["broker"].as_str().unwrap_or("MetaTrader 5 Broker").to_string(),
            server: raw_acc["server"].as_str().unwrap_or("MT5 Live Server").to_string(),
            currency: raw_acc["currency"].as_str().unwrap_or("USD").to_string(),
            balance,
            equity,
            margin,
            free_margin: val_f64(&raw_acc["margin_free"]),
            margin_level,
            floating_profit: val_f64(&raw_acc["profit"]),
            leverage: val_i64(&raw_acc["leverage"], 100),
            is_live: raw_acc["type"].as_str() != Some("demo"),
            initial_balance: None,
            total_realized_profit: None,
            last_updated: chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
        };

        let mut positions = Vec::new();
        if let Ok(pos_val) = pos_res {
            let arr = pos_val.as_array().cloned()
                .or_else(|| pos_val["positions"].as_array().cloned())
                .or_else(|| pos_val["open_positions"].as_array().cloned())
                .unwrap_or_default();
            for (idx, p) in arr.iter().enumerate() {
                let side = parse_mt5_side(p);
                let ticket = val_i64(&p["position_id"], val_i64(&p["ticket"], (idx + 1) as i64));
                positions.push(Mt5Position {
                    ticket,
                    symbol: p["symbol"].as_str().unwrap_or("").to_string(),
                    side,
                    volume: val_f64(&p["volume"]).max(val_f64(&p["open_volume"])),
                    open_price: val_f64(&p["price_open"]).max(val_f64(&p["open_price"])),
                    current_price: val_f64(&p["price_last"]).max(val_f64(&p["price_current"])),
                    sl: val_f64(&p["stop_loss"]).max(val_f64(&p["sl"])),
                    tp: val_f64(&p["take_profit"]).max(val_f64(&p["tp"])),
                    profit: val_f64(&p["profit"]),
                    swap: val_f64(&p["swap"]),
                    commission: val_f64(&p["commission"]),
                    open_time: p["create_time"].as_str().or(p["open_time"].as_str()).unwrap_or("").to_string(),
                    comment: p["comment"].as_str().map(|s| s.to_string()),
                });
            }
        }

        let mut history = Vec::new();
        let h_opt = if include_history {
            self.call_tool(endpoint, api_key, "get_trading_history_positions", serde_json::json!({}), timeout_ms)
                .await
                .ok()
        } else {
            None
        };
        let history_fetched = h_opt.is_some();
        if let Some(h_val) = h_opt {
            let arr = h_val.as_array().cloned()
                .or_else(|| h_val["positions"].as_array().cloned())
                .or_else(|| h_val["history"].as_array().cloned())
                .unwrap_or_default();
            for (idx, h) in arr.iter().enumerate() {
                let open_t = h["open_time"].as_str().or(h["create_time"].as_str()).unwrap_or("");
                let close_t = h["close_time"].as_str().unwrap_or("");
                let close_px = val_f64(&h["close_price"]);
                if close_t.is_empty() || close_t == open_t || close_px <= 0.0 {
                    continue;
                }
                let side = parse_mt5_side(h);
                history.push(Mt5HistoryTrade {
                    ticket: val_i64(&h["position_id"], val_i64(&h["ticket"], (idx + 1) as i64)),
                    symbol: h["symbol"].as_str().unwrap_or("").to_string(),
                    side,
                    volume: val_f64(&h["close_volume"]).max(val_f64(&h["volume"])),
                    open_price: val_f64(&h["open_price"]),
                    close_price: close_px,
                    sl: Some(val_f64(&h["stop_loss"]).max(val_f64(&h["sl"]))).filter(|&v| v > 0.0),
                    tp: Some(val_f64(&h["take_profit"]).max(val_f64(&h["tp"]))).filter(|&v| v > 0.0),
                    profit: val_f64(&h["profit"]),
                    swap: val_f64(&h["swap"]),
                    commission: val_f64(&h["commission"]),
                    open_time: Some(open_t.to_string()),
                    close_time: close_t.to_string(),
                    comment: h["comment"].as_str().map(|s| s.to_string()),
                });
            }
        }

        if !history.is_empty() {
            let realized: f64 = history.iter().map(|h| h.profit + h.swap + h.commission).sum();
            let rounded = (realized * 100.0).round() / 100.0;
            account.total_realized_profit = Some(rounded);
            account.initial_balance = Some(((balance - rounded) * 100.0).round() / 100.0);
        }

        Mt5FetchResult { success: true, account: Some(account), positions, history, history_fetched, error: None }
    }

    pub async fn resolve_broker_symbol(&self, endpoint: &str, api_key: &str, symbol: &str) -> String {
        let ep = endpoint.trim().to_string();
        let canonical = resolve_symbol(symbol).unwrap_or_else(|| symbol.trim().to_ascii_uppercase());
        let cache_key = (ep.clone(), canonical.clone());
        if let Some(cached) = self.broker_symbols.lock().get(&cache_key).cloned() {
            return cached;
        }
        let mw = self.get_marketwatch_symbols(&ep, api_key).await;
        if let Some(matched) = match_broker_symbol(&mw, &canonical) {
            let resolved = matched.to_string();
            self.broker_symbols.lock().insert(cache_key, resolved.clone());
            return resolved;
        }
        symbol.trim().to_string()
    }

    pub async fn fetch_live_tick(&self, endpoint: &str, api_key: &str, symbol: &str) -> Option<(String, f64)> {
        let broker_sym = self.resolve_broker_symbol(endpoint, api_key, symbol).await;
        let raw = self.call_tool(endpoint, api_key, "get_marketwatch_symbols", serde_json::json!({ "symbol": broker_sym }), 1500).await.ok()?;
        let arr = raw.as_array().cloned().or_else(|| raw["symbols"].as_array().cloned())?;
        let candidate_names: Vec<String> = arr
            .iter()
            .filter_map(|s| s["symbol"].as_str().map(str::trim).filter(|n| !n.is_empty()).map(str::to_string))
            .collect();
        let matched_name = match_broker_symbol(&candidate_names, symbol).map(str::to_string);
        let entry = if let Some(ref target) = matched_name {
            arr.iter().find(|s| s["symbol"].as_str().map(|sym| sym.trim().eq_ignore_ascii_case(target)).unwrap_or(false))
        } else if arr.len() == 1 && arr[0]["symbol"].is_null() {
            arr.first()
        } else {
            None
        }?;
        let sym_name = entry["symbol"].as_str().unwrap_or(&broker_sym).to_string();
        let bid = val_f64(&entry["bid"]);
        let ask = val_f64(&entry["ask"]);
        let px = if bid > 0.0 { bid } else { ask };
        if px > 0.0 { Some((sym_name, px)) } else { None }
    }

    #[allow(clippy::too_many_arguments)]
    pub async fn fetch_mt5_klines(
        &self,
        endpoint: &str,
        api_key: &str,
        symbol: &str,
        timeframe: &str,
        from_ms: i64,
        to_ms: i64,
        limit: usize,
    ) -> Vec<CandleBar> {
        self.fetch_mt5_klines_internal(endpoint, api_key, symbol, timeframe, from_ms, to_ms, limit, false)
            .await
    }

    #[allow(clippy::too_many_arguments)]
    pub async fn fetch_mt5_klines_before(
        &self,
        endpoint: &str,
        api_key: &str,
        symbol: &str,
        timeframe: &str,
        from_ms: i64,
        before_ms: i64,
        limit: usize,
    ) -> Vec<CandleBar> {
        self.fetch_mt5_klines_internal(endpoint, api_key, symbol, timeframe, from_ms, before_ms, limit, true)
            .await
    }

    #[allow(clippy::too_many_arguments)]
    async fn fetch_mt5_klines_internal(
        &self,
        endpoint: &str,
        api_key: &str,
        symbol: &str,
        timeframe: &str,
        from_ms: i64,
        to_ms: i64,
        limit: usize,
        strict_before: bool,
    ) -> Vec<CandleBar> {
        let broker_symbol = self.resolve_broker_symbol(endpoint, api_key, symbol).await;
        let tf = normalize_timeframe(timeframe);
        let period = match tf.as_str() {
            "m1" => "M1",
            "m2" => "M2",
            "m3" => "M3",
            "m5" => "M5",
            "m10" => "M10",
            "m15" => "M15",
            "m30" => "M30",
            "h1" => "H1",
            "h2" => "H2",
            "h3" => "H3",
            "h4" => "H4",
            "h6" => "H6",
            "h8" => "H8",
            "h12" => "H12",
            "d1" => "D1",
            "w1" => "W1",
            "mn" => "MN1",
            _ => "M1",
        };
        let step_ms = timeframe_ms(&tf).max(60_000);
        let lo = from_ms.min(to_ms);
        let hi = to_ms.max(from_ms);
        let offset_ms = (default_eet_offset_hours(hi) * 3_600_000.0).round() as i64;
        let from_iso = chrono::DateTime::from_timestamp_millis(lo + offset_ms)
            .map(|d| d.to_rfc3339())
            .unwrap_or_default();
        let end_pad = if strict_before { 0 } else { step_ms * 4 };
        let to_iso = chrono::DateTime::from_timestamp_millis(hi + offset_ms + end_pad)
            .map(|d| d.to_rfc3339())
            .unwrap_or_default();
        let args = serde_json::json!({
            "symbol": broker_symbol,
            "period": period,
            "datetime_from": from_iso,
            "datetime_to": to_iso,
            "limit": limit.max(50),
        });
        let timeout_ms = if limit >= 1000 { 8000 } else { 4000 };
        let Ok(raw) = self
            .call_tool(endpoint, api_key, "get_chart_history", args, timeout_ms)
            .await
        else {
            return Vec::new();
        };
        let arr = raw
            .as_array()
            .cloned()
            .or_else(|| raw["bars"].as_array().cloned())
            .or_else(|| raw["history"].as_array().cloned())
            .unwrap_or_default();
        let mut out = Vec::with_capacity(arr.len());
        for b in arr {
            let ts = if let Some(n) = b["time"].as_i64() {
                to_unix_millis(n)
            } else if let Some(s) = b["time"].as_str() {
                parse_trade_date_ms(s, None)
            } else {
                0
            };
            if ts <= 0 {
                continue;
            }
            if strict_before && ts >= hi {
                continue;
            }
            let o = val_f64(&b["open"]);
            let h = val_f64(&b["high"]);
            let l = val_f64(&b["low"]);
            let c = val_f64(&b["close"]);
            let v = val_f64(&b["tick_volume"]).max(val_f64(&b["volume"]));
            if let Some((open, high, low, close)) = sanitize_ohlc_values(o, h, l, c) {
                out.push(CandleBar {
                    timestamp: ts,
                    open,
                    high,
                    low,
                    close,
                    volume: v,
                });
            }
        }
        out.sort_by_key(|b| b.timestamp);
        out.dedup_by_key(|b| b.timestamp);
        out
    }

    pub async fn get_marketwatch_symbols(&self, endpoint: &str, api_key: &str) -> Vec<String> {
        let Ok(raw) = self
            .call_tool(endpoint, api_key, "get_marketwatch_symbols", serde_json::json!({}), 2500)
            .await
        else {
            return Vec::new();
        };
        let arr = if let Some(a) = raw.as_array() {
            Some(a)
        } else {
            raw.get("symbols")
                .or_else(|| raw.get("items"))
                .or_else(|| raw.get("marketwatch"))
                .and_then(|v| v.as_array())
        };
        let Some(list) = arr else {
            return Vec::new();
        };
        list.iter()
            .filter_map(|item| {
                item.as_str()
                    .or_else(|| item.get("symbol").and_then(|v| v.as_str()))
                    .or_else(|| item.get("name").and_then(|v| v.as_str()))
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string)
            })
            .collect()
    }

    pub async fn probe_endpoint(&self, endpoint: &str, api_key: &str) -> McpEndpointStatus {
        let port = parse_port_from_endpoint(endpoint);
        let now = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let res = self.fetch_mt5_snapshot(endpoint, api_key, false, 2000).await;
        if let Some(acc) = res.account.filter(|_| res.success) {
            McpEndpointStatus {
                endpoint: endpoint.to_string(), port, online: true, error: None,
                account_login: Some(acc.login), broker: Some(acc.broker), server: Some(acc.server), last_checked: now,
            }
        } else {
            McpEndpointStatus {
                endpoint: endpoint.to_string(), port, online: false, error: res.error,
                account_login: None, broker: None, server: None, last_checked: now,
            }
        }
    }

    pub async fn detect_active_endpoint(
        &self,
        custom_endpoint: &str,
        default_api_key: &str,
        port_keys: &HashMap<String, String>,
    ) -> (Option<String>, Vec<McpEndpointStatus>) {
        let candidates = build_candidate_endpoints(custom_endpoint);
        let futs = candidates.into_iter().map(|ep| {
            let key = parse_port_from_endpoint(&ep)
                .and_then(|p| port_keys.get(&p.to_string()).cloned())
                .unwrap_or_else(|| default_api_key.to_string());
            async move { self.probe_endpoint(&ep, &key).await }
        });
        let statuses = futures_util::future::join_all(futs).await;
        let active = statuses.iter().find(|s| s.online).map(|s| s.endpoint.clone());
        (active, statuses)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::{HeaderMap, StatusCode};
    use axum::response::IntoResponse;
    use axum::routing::post;
    use axum::{Json, Router};
    use serde_json::json;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn test_mcp_handshake_404_rehandshake_and_snapshot_parse() {
        let calls = Arc::new(AtomicUsize::new(1));
        let calls_ref = calls.clone();
        let app = Router::new().route(
            "/mcp",
            post(move |headers: HeaderMap, Json(body): Json<serde_json::Value>| {
                let c = calls_ref.clone();
                async move {
                    let method = body["method"].as_str().unwrap_or("");
                    if method == "initialize" {
                        let sid = format!("sess-{}", c.fetch_add(1, Ordering::SeqCst) + 1);
                        return (StatusCode::OK, [("Mcp-Session-Id", sid)], Json(json!({"jsonrpc":"2.0","id":1,"result":{}}))).into_response();
                    }
                    if method == "notifications/initialized" {
                        return StatusCode::OK.into_response();
                    }
                    let sid = headers.get("mcp-session-id").and_then(|v| v.to_str().ok()).unwrap_or("");
                    if sid == "sess-1" {
                        return (StatusCode::NOT_FOUND, "session expired").into_response();
                    }
                    let tool = body["params"]["name"].as_str().unwrap_or("");
                    let text = match tool {
                        "get_trading_account_info" => r#"{"account":{"login":12345,"broker":"Exness","balance":10000,"equity":10050,"margin":100,"margin_free":9950,"profit":50,"leverage":400,"type":"real"}}"#,
                        "get_trading_open_positions" => r#"{"positions":[{"position_id":101,"symbol":"XAUUSD.x","action":"BUY","volume":0.5,"price_open":3200,"price_current":3210,"stop_loss":3190,"take_profit":3230,"profit":50,"open_time":"2026-12-12T10:00:00Z"}]}"#,
                        "get_trading_history_positions" => r#"{"positions":[{"position_id":99,"symbol":"EURUSD","action":"SELL","volume":1.0,"open_price":1.10,"close_price":1.095,"profit":500,"open_time":"2026-12-12T08:00:00Z","close_time":"2026-12-12T09:00:00Z","comment":"[tp]"},{"position_id":100,"symbol":"EURUSD","action":"BUY","volume":1.0,"open_price":1.10,"close_price":0,"profit":0,"open_time":"2026-12-12T09:30:00Z","close_time":""}]}"#,
                        _ => "{}",
                    };
                    (StatusCode::OK, Json(json!({"jsonrpc":"2.0","id":2,"result":{"content":[{"type":"text","text":text}]}}))).into_response()
                }
            }),
        );
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        let endpoint = format!("http://{}/mcp", addr);

        let client = Mt5McpClient::new(reqwest::Client::builder().no_proxy().build().unwrap());
        client.sessions.lock().insert(endpoint.clone(), "sess-1".into());

        let snap = client.fetch_mt5_snapshot(&endpoint, "", true, 3000).await;
        assert!(snap.success, "expected snapshot recovery: {:?}", snap.error);
        let acc = snap.account.unwrap();
        assert_eq!(acc.login, 12345);
        assert!(acc.is_live);
        assert_eq!(snap.positions.len(), 1);
        assert_eq!(snap.positions[0].ticket, 101);
        assert_eq!(snap.history.len(), 1);
        assert_eq!(snap.history[0].ticket, 99);
    }

    #[tokio::test]
    async fn test_mcp_jsonrpc_error_and_strict_tick_symbol_match() {
        let app = Router::new().route(
            "/mcp",
            post(|headers: HeaderMap, Json(body): Json<serde_json::Value>| async move {
                let method = body["method"].as_str().unwrap_or("");
                if method == "initialize" {
                    return (StatusCode::OK, [("Mcp-Session-Id", "s-ok")], Json(json!({"jsonrpc":"2.0","id":1,"result":{}}))).into_response();
                }
                if method == "notifications/initialized" {
                    return StatusCode::OK.into_response();
                }
                let sid = headers.get("mcp-session-id").and_then(|v| v.to_str().ok()).unwrap_or("");
                if sid == "s-bad" {
                    return (StatusCode::OK, Json(json!({"jsonrpc":"2.0","id":2,"error":{"code":-32000,"message":"Invalid session"}}))).into_response();
                }
                let tool = body["params"]["name"].as_str().unwrap_or("");
                let text = match tool {
                    "get_trading_account_info" => r#"{"account":{"login":555,"broker":"B","balance":100,"equity":100,"margin":0,"margin_free":100,"profit":0,"leverage":100,"type":"demo"}}"#,
                    "get_trading_open_positions" => r#"{"positions":[{"position_id":7,"symbol":"XAUUSD","type":1,"volume":0.1,"price_open":3200,"price_current":3199,"stop_loss":3210,"take_profit":3180,"profit":10,"open_time":"2026-12-12T10:00:00Z"}]}"#,
                    _ => r#"[{"symbol":"EURUSD","bid":1.085,"ask":1.0852}]"#,
                };
                (StatusCode::OK, Json(json!({"jsonrpc":"2.0","id":2,"result":{"content":[{"type":"text","text":text}]}}))).into_response()
            }),
        );
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        let endpoint = format!("http://{}/mcp", addr);

        let client = Mt5McpClient::new(reqwest::Client::builder().no_proxy().build().unwrap());
        client.sessions.lock().insert(endpoint.clone(), "s-bad".into());

        // HTTP 200 JSON-RPC "Invalid session" must recover instead of parsing null account as login=0
        let snap = client.fetch_mt5_snapshot(&endpoint, "", false, 3000).await;
        assert!(snap.success, "expected session error recovery: {:?}", snap.error);
        assert_eq!(snap.account.unwrap().login, 555);
        assert_eq!(snap.positions[0].side, "SELL");

        // MarketWatch missing XAUUSD must return None instead of EURUSD 1.085
        assert_eq!(client.fetch_live_tick(&endpoint, "", "XAUUSD").await, None);
    }
}
