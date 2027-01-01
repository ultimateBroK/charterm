use crate::db::candle_db::CandleBar;
use crate::market::instruments::{canonicalize_gate_symbol, pair_info, GateMarketType};
use crate::market::schedule::{
    is_candle_interval_hard_closed, normalize_timeframe, sanitize_ohlc_values, timeframe_ms,
    to_unix_millis,
};
use serde::Deserialize;
use std::collections::HashMap;
use std::sync::{Arc, Weak};
use std::time::Duration;
use tokio::sync::{OnceCell, Semaphore};

type KlineRequest = OnceCell<Result<Vec<CandleBar>, String>>;
type PendingKlines = parking_lot::Mutex<HashMap<String, Weak<KlineRequest>>>;

pub const DEFAULT_GATE_BASE: &str = "https://api.gateio.ws/api/v4";

#[derive(Clone)]
pub struct GateRestClient {
    http: reqwest::Client,
    base_url: String,
    tradfi_sem: Arc<Semaphore>,
    pending: Arc<PendingKlines>,
}

#[derive(Deserialize)]
struct TradFiKlineItem {
    #[serde(default, alias = "t")]
    time: i64,
    #[serde(default, alias = "o")]
    open: ValueOrNum,
    #[serde(default, alias = "h")]
    high: ValueOrNum,
    #[serde(default, alias = "l")]
    low: ValueOrNum,
    #[serde(default, alias = "c")]
    close: ValueOrNum,
    #[serde(default, alias = "v")]
    volume: Option<ValueOrNum>,
}

#[derive(Deserialize, Default)]
#[serde(untagged)]
enum ValueOrNum {
    Num(f64),
    Str(String),
    #[default]
    None,
}

impl ValueOrNum {
    fn as_f64(&self) -> Option<f64> {
        match self {
            ValueOrNum::Num(v) => Some(*v),
            ValueOrNum::Str(s) => s.trim().parse::<f64>().ok(),
            ValueOrNum::None => None,
        }
    }
}

fn kline_retry_backoff(attempt: u64, rate_limited: bool) -> Duration {
    let base_ms: u64 = if rate_limited { 450 } else { 150 };
    let exp_ms = base_ms.saturating_mul(1_u64 << attempt.min(3)).min(2_000);
    let jitter_ms = (chrono::Utc::now().timestamp_subsec_millis() as u64) % 100;
    Duration::from_millis(exp_ms + jitter_ms)
}

pub fn gate_interval(tf: &str) -> &'static str {
    match normalize_timeframe(tf).as_str() {
        "m1" => "1m",
        "m3" => "3m",
        "m5" => "5m",
        "m15" => "15m",
        "m30" => "30m",
        "h1" => "1h",
        "h2" => "2h",
        "h4" => "4h",
        "h8" => "8h",
        "h12" => "12h",
        "d1" => "1d",
        "w1" => "7d",
        "mn" => "30d",
        _ => "1h",
    }
}

fn chunk_is_hard_closed(symbol: &str, start_ms: i64, end_ms: i64, step_ms: i64) -> bool {
    if end_ms <= start_ms || step_ms > 14_400_000 {
        return false;
    }
    let probe_step = step_ms.clamp(60_000, 3_600_000);
    let mut cursor = start_ms;
    while cursor < end_ms {
        if !is_candle_interval_hard_closed(symbol, cursor, step_ms) {
            return false;
        }
        cursor += probe_step;
    }
    true
}

impl GateRestClient {
    pub fn new(http: reqwest::Client) -> Self {
        let base = std::env::var("CHARTERM_GATE_BASE")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| DEFAULT_GATE_BASE.to_string());
        Self::with_base(http, base)
    }

    pub fn with_base(http: reqwest::Client, base_url: String) -> Self {
        Self {
            http,
            base_url: base_url.trim_end_matches('/').to_string(),
            tradfi_sem: Arc::new(Semaphore::new(3)),
            pending: Arc::default(),
        }
    }

    pub async fn fetch_klines(
        &self,
        symbol: &str,
        timeframe: &str,
        from_ms: Option<i64>,
        to_ms: Option<i64>,
        limit: usize,
    ) -> Result<Vec<CandleBar>, String> {
        self.fetch_klines_with_chunks(symbol, timeframe, from_ms, to_ms, limit, 12)
            .await
    }

    /// Fetches klines from Gate Spot or TradFi with caller-controlled chunk count
    /// so long multi-week backfills (e.g. 65-day ORB) are not capped at 8 chunks.
    pub async fn fetch_klines_with_chunks(
        &self,
        symbol: &str,
        timeframe: &str,
        from_ms: Option<i64>,
        to_ms: Option<i64>,
        limit: usize,
        max_chunks: usize,
    ) -> Result<Vec<CandleBar>, String> {
        let info = pair_info(symbol);
        let (market_type, gate_sym) = canonicalize_gate_symbol(&info.symbol).unwrap_or_else(|| {
            if info.is_crypto {
                (
                    GateMarketType::Spot,
                    info.gate_spot_pair
                        .clone()
                        .unwrap_or_else(|| format!("{}_USDT", info.symbol)),
                )
            } else {
                (GateMarketType::TradFi, info.symbol.clone())
            }
        });
        let tf = normalize_timeframe(timeframe);
        let step_ms = timeframe_ms(&tf).max(60_000);

        if let (Some(f), Some(t)) = (from_ms, to_ms) {
            if t > f {
                let max_bars_per_chunk: i64 = if market_type == GateMarketType::Spot {
                    900
                } else {
                    450
                };
                let span_ms = step_ms.saturating_mul(max_bars_per_chunk);
                if t - f > span_ms {
                    let chunk_budget = max_chunks.max(1);
                    let mut windows = Vec::new();
                    let mut cursor_end = t;
                    while cursor_end > f && windows.len() < chunk_budget {
                        let chunk_start = (cursor_end - span_ms).max(f);
                        if market_type == GateMarketType::TradFi
                            && chunk_is_hard_closed(&info.symbol, chunk_start, cursor_end, step_ms)
                        {
                            cursor_end = chunk_start;
                            continue;
                        }
                        windows.push((chunk_start, cursor_end));
                        cursor_end = chunk_start;
                    }

                    let mut all = Vec::new();
                    let mut last_err: Option<String> = None;
                    let mut remaining = windows.as_slice();
                    while !remaining.is_empty() {
                        // Only start as many windows as needed. Weekends and gaps may
                        // require a follow-up, so count unique timestamps after each batch.
                        let desired = if limit == 0 {
                            3
                        } else {
                            limit.saturating_sub(all.len()).div_ceil(max_bars_per_chunk as usize).clamp(1, 3)
                        };
                        let (batch, rest) = remaining.split_at(desired.min(remaining.len()));
                        remaining = rest;
                        let futs = batch.iter().map(|&(chunk_start, chunk_end)| {
                            self.fetch_chunk(
                                &info.symbol, &gate_sym, &tf, Some(chunk_start), Some(chunk_end),
                                limit, market_type == GateMarketType::Spot,
                            )
                        });
                        let results = futures_util::future::join_all(futs).await;
                        let mut batch_had_err = false;
                        for res in results {
                            match res {
                                Ok(chunk) => all.extend(chunk),
                                Err(e) => {
                                    last_err = Some(e);
                                    batch_had_err = true;
                                }
                            }
                        }
                        all.sort_by_key(|b| b.timestamp);
                        all.dedup_by_key(|b| b.timestamp);
                        if (limit > 0 && all.len() >= limit) || (batch_had_err && !all.is_empty()) {
                            break;
                        }
                    }
                    if all.is_empty() {
                        if let Some(err) = last_err {
                            return Err(err);
                        }
                    }
                    if limit > 0 && all.len() > limit {
                        all = all.split_off(all.len() - limit);
                    }
                    return Ok(all);
                }
            }
        }

        self.fetch_chunk(
            &info.symbol, &gate_sym, &tf, from_ms, to_ms, limit, market_type == GateMarketType::Spot,
        ).await
    }

    // The terminal, SMC and HTF anchors often ask for the same upstream window.
    // Share only overlapping requests. No TTL or retained prices after the last reader.
    async fn fetch_chunk(
        &self,
        symbol: &str,
        gate_sym: &str,
        tf: &str,
        from_ms: Option<i64>,
        to_ms: Option<i64>,
        limit: usize,
        spot: bool,
    ) -> Result<Vec<CandleBar>, String> {
        let range = match (from_ms, to_ms) {
            (Some(f), Some(t)) => format!("{}-{}", f / 1000, t / 1000),
            _ => format!("latest-{limit}"),
        };
        let key = format!("{spot}:{symbol}:{gate_sym}:{tf}:{range}");
        let request = {
            let mut pending = self.pending.lock();
            pending.retain(|_, req| req.strong_count() > 0);
            if let Some(req) = pending.get(&key).and_then(Weak::upgrade) {
                req
            } else {
                let req = Arc::new(OnceCell::new());
                pending.insert(key, Arc::downgrade(&req));
                req
            }
        };
        request.get_or_init(|| async {
            if spot {
                self.fetch_spot_klines(gate_sym, tf, from_ms, to_ms, limit).await
            } else {
                self.fetch_tradfi_klines(symbol, gate_sym, tf, from_ms, to_ms, limit).await
            }
        }).await.clone()
    }

    async fn fetch_spot_klines(
        &self,
        currency_pair: &str,
        timeframe: &str,
        from_ms: Option<i64>,
        to_ms: Option<i64>,
        limit: usize,
    ) -> Result<Vec<CandleBar>, String> {
        let iv = gate_interval(timeframe);
        let mut params = vec![
            ("currency_pair", currency_pair.to_string()),
            ("interval", iv.to_string()),
        ];
        if let (Some(f), Some(t)) = (from_ms, to_ms) {
            params.push(("from", (f / 1000).to_string()));
            params.push(("to", (t / 1000).to_string()));
        } else {
            params.push(("limit", limit.clamp(10, 1000).to_string()));
        }
        let url = format!("{}/spot/candlesticks", self.base_url);
        let mut last_err = String::new();
        let mut rows_opt = None;
        for attempt in 0..3u64 {
            let resp = match self.http.get(&url).query(&params).send().await {
                Ok(r) => r,
                Err(e) => {
                    last_err = format!("Gate Spot request failed: {e}");
                    if attempt < 2 {
                        tokio::time::sleep(kline_retry_backoff(attempt, false)).await;
                        continue;
                    }
                    return Err(last_err);
                }
            };
            let status = resp.status();
            let code = status.as_u16();
            if matches!(code, 429 | 502 | 503 | 504) && attempt < 2 {
                last_err = format!("Gate Spot HTTP {status}");
                tokio::time::sleep(kline_retry_backoff(attempt, code == 429)).await;
                continue;
            }
            if !status.is_success() {
                return Err(format!("Gate Spot HTTP {status}"));
            }
            let val: serde_json::Value = resp
                .json()
                .await
                .map_err(|e| format!("Gate Spot parse failed: {e}"))?;
            if let Some(label) = val.get("label").and_then(|v| v.as_str()) {
                if !label.is_empty() {
                    if label.eq_ignore_ascii_case("TOO_MANY_REQUESTS") && attempt < 2 {
                        last_err = format!("Gate Spot API error: {label}");
                        tokio::time::sleep(kline_retry_backoff(attempt, true)).await;
                        continue;
                    }
                    return Err(format!("Gate Spot API error: {label}"));
                }
            }
            let parsed: Vec<Vec<serde_json::Value>> = serde_json::from_value(val)
                .map_err(|e| format!("Gate Spot parse failed: {e}"))?;
            rows_opt = Some(parsed);
            break;
        }
        let rows = rows_opt.ok_or_else(|| {
            if last_err.is_empty() {
                "Gate Spot request exhausted retries".to_string()
            } else {
                last_err
            }
        })?;
        let mut out = Vec::with_capacity(rows.len());
        for row in rows {
            if row.len() < 6 {
                continue;
            }
            let ts_raw = row[0]
                .as_str()
                .and_then(|s| s.parse::<i64>().ok())
                .or_else(|| row[0].as_i64());
            let vol = parse_json_f64(&row[1]).unwrap_or(0.0);
            let close = parse_json_f64(&row[2]);
            let high = parse_json_f64(&row[3]);
            let low = parse_json_f64(&row[4]);
            let open = parse_json_f64(&row[5]);
            if let (Some(ts), Some(o), Some(h), Some(l), Some(c)) =
                (ts_raw, open, high, low, close)
            {
                if ts <= 0 {
                    continue;
                }
                if let Some((ro, rh, rl, rc)) = sanitize_ohlc_values(o, h, l, c) {
                    out.push(CandleBar {
                        timestamp: to_unix_millis(ts),
                        open: ro,
                        high: rh,
                        low: rl,
                        close: rc,
                        volume: vol.max(0.0),
                    });
                }
            }
        }
        out.sort_by_key(|b| b.timestamp);
        out.dedup_by_key(|b| b.timestamp);
        Ok(out)
    }

    pub(crate) async fn fetch_tradfi_klines(
        &self,
        canonical_symbol: &str,
        gate_sym: &str,
        timeframe: &str,
        from_ms: Option<i64>,
        to_ms: Option<i64>,
        limit: usize,
    ) -> Result<Vec<CandleBar>, String> {
        let tf = normalize_timeframe(timeframe);
        let step_ms = timeframe_ms(&tf);
        if let (Some(f), Some(t)) = (from_ms, to_ms) {
            if chunk_is_hard_closed(canonical_symbol, f, t, step_ms) {
                return Ok(Vec::new());
            }
        }

        let _permit = self
            .tradfi_sem
            .acquire()
            .await
            .map_err(|e| format!("tradfi semaphore closed: {e}"))?;

        let iv = gate_interval(&tf);
        let mut params = vec![("kline_type", iv.to_string())];
        if let (Some(f), Some(t)) = (from_ms, to_ms) {
            params.push(("begin_time", (f / 1000).to_string()));
            params.push(("end_time", (t / 1000).to_string()));
        } else {
            params.push(("limit", limit.clamp(10, 500).to_string()));
        }

        let url = format!("{}/tradfi/symbols/{gate_sym}/klines", self.base_url);
        let mut last_err = String::new();
        let mut val_opt = None;
        for attempt in 0..3u64 {
            let resp = match self.http.get(&url).query(&params).send().await {
                Ok(r) => r,
                Err(e) => {
                    last_err = format!("Gate TradFi request failed: {e}");
                    if attempt < 2 {
                        tokio::time::sleep(kline_retry_backoff(attempt, false)).await;
                        continue;
                    }
                    return Err(last_err);
                }
            };
            let status = resp.status();
            let code = status.as_u16();
            if matches!(code, 429 | 502 | 503 | 504) && attempt < 2 {
                last_err = format!("Gate TradFi HTTP {status}");
                tokio::time::sleep(kline_retry_backoff(attempt, code == 429)).await;
                continue;
            }
            if !status.is_success() {
                let text = resp.text().await.unwrap_or_default();
                return Err(format!("Gate TradFi HTTP {status}: {text}"));
            }
            let val: serde_json::Value = resp
                .json()
                .await
                .map_err(|e| format!("Gate TradFi parse failed: {e}"))?;
            if let Some(label) = val.get("label").and_then(|v| v.as_str()) {
                if !label.is_empty() {
                    if label == "TOO_MANY_REQUESTS" && attempt < 2 {
                        last_err = format!("Gate TradFi API error: {label}");
                        tokio::time::sleep(kline_retry_backoff(attempt, true)).await;
                        continue;
                    }
                    return Err(format!("Gate TradFi API error: {label}"));
                }
            }
            val_opt = Some(val);
            break;
        }
        let val = val_opt.ok_or_else(|| {
            if last_err.is_empty() {
                "Gate TradFi request exhausted retries".to_string()
            } else {
                last_err
            }
        })?;
        let items_val = if val.is_array() {
            val
        } else if let Some(list) = val.get("list") {
            list.clone()
        } else if let Some(data) = val.get("data").and_then(|d| d.get("list").or(Some(d))) {
            data.clone()
        } else {
            serde_json::Value::Array(Vec::new())
        };
        let items: Vec<TradFiKlineItem> = serde_json::from_value(items_val)
            .map_err(|e| format!("Gate TradFi items decode failed: {e}"))?;
        let mut out = Vec::with_capacity(items.len());
        for item in items {
            if item.time <= 0 {
                continue;
            }
            if let (Some(o), Some(h), Some(l), Some(c)) = (
                item.open.as_f64(),
                item.high.as_f64(),
                item.low.as_f64(),
                item.close.as_f64(),
            ) {
                if let Some((ro, rh, rl, rc)) = sanitize_ohlc_values(o, h, l, c) {
                    out.push(CandleBar {
                        timestamp: to_unix_millis(item.time),
                        open: ro,
                        high: rh,
                        low: rl,
                        close: rc,
                        volume: item.volume.and_then(|v| v.as_f64()).unwrap_or(0.0).max(0.0),
                    });
                }
            }
        }
        out.sort_by_key(|b| b.timestamp);
        out.dedup_by_key(|b| b.timestamp);
        Ok(out)
    }

    /// Best-effort single-shot live ticker price lookup from Gate Spot or TradFi.
    pub async fn fetch_ticker_price(&self, symbol: &str) -> Result<f64, String> {
        let info = pair_info(symbol);
        let (market_type, gate_sym) = canonicalize_gate_symbol(&info.symbol).unwrap_or_else(|| {
            if info.is_crypto {
                (
                    GateMarketType::Spot,
                    info.gate_spot_pair
                        .clone()
                        .unwrap_or_else(|| format!("{}_USDT", info.symbol)),
                )
            } else {
                (GateMarketType::TradFi, info.symbol.clone())
            }
        });

        if market_type == GateMarketType::Spot {
            let url = format!("{}/spot/tickers", self.base_url);
            let resp = self
                .http
                .get(&url)
                .query(&[("currency_pair", gate_sym.as_str())])
                .timeout(Duration::from_secs(3))
                .send()
                .await
                .map_err(|e| format!("Gate Spot ticker request failed: {e}"))?;
            if !resp.status().is_success() {
                return Err(format!("Gate Spot ticker HTTP {}", resp.status()));
            }
            let val: serde_json::Value = resp
                .json()
                .await
                .map_err(|e| format!("Gate Spot ticker parse failed: {e}"))?;
            let px = val
                .as_array()
                .and_then(|arr| arr.first())
                .and_then(|row| parse_json_f64(&row["last"]))
                .filter(|p| p.is_finite() && *p > 0.0)
                .ok_or_else(|| "Missing Gate Spot ticker price".to_string())?;
            return Ok(px);
        }

        let val = self.fetch_tradfi_ticker(&gate_sym).await?;
        let data = val.get("data").unwrap_or(&val);
        let px = ["last_price", "bid_price", "ask_price"]
            .iter()
            .find_map(|k| parse_json_f64(&data[*k]).filter(|p| p.is_finite() && *p > 0.0))
            .ok_or_else(|| "Missing Gate TradFi ticker price".to_string())?;
        Ok(px)
    }

    pub(crate) async fn fetch_tradfi_ticker(&self, gate_sym: &str) -> Result<serde_json::Value, String> {
        let _permit = self
            .tradfi_sem
            .acquire()
            .await
            .map_err(|e| format!("tradfi semaphore closed: {e}"))?;
        let url = format!("{}/tradfi/symbols/{gate_sym}/tickers", self.base_url);
        let resp = self
            .http
            .get(&url)
            .timeout(Duration::from_secs(3))
            .send()
            .await
            .map_err(|e| format!("Gate TradFi ticker request failed: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Gate TradFi ticker HTTP {}", resp.status()));
        }
        resp
            .json()
            .await
            .map_err(|e| format!("Gate TradFi ticker parse failed: {e}"))
    }

    pub(crate) async fn fetch_futures_contracts(&self) -> Result<Vec<serde_json::Value>, String> {
        let url = format!("{}/futures/usdt/contracts", self.base_url);
        let resp = self
            .http
            .get(&url)
            .header("Accept", "application/json")
            .timeout(Duration::from_secs(10))
            .send()
            .await
            .map_err(|e| format!("Gate Futures contracts request failed: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Gate Futures contracts HTTP {}", resp.status()));
        }
        resp.json::<Vec<serde_json::Value>>()
            .await
            .map_err(|e| format!("Gate Futures contracts parse failed: {e}"))
    }

    pub(crate) async fn fetch_futures_contract(&self, contract: &str) -> Result<serde_json::Value, String> {
        let url = format!("{}/futures/usdt/contracts/{contract}", self.base_url);
        let resp = self
            .http
            .get(&url)
            .header("Accept", "application/json")
            .timeout(Duration::from_secs(4))
            .send()
            .await
            .map_err(|e| format!("Gate Futures contract request failed: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Gate Futures contract HTTP {}", resp.status()));
        }
        resp.json::<serde_json::Value>()
            .await
            .map_err(|e| format!("Gate Futures contract parse failed: {e}"))
    }

    pub(crate) async fn fetch_futures_ticker(&self, contract: &str) -> Result<serde_json::Value, String> {
        let url = format!("{}/futures/usdt/tickers", self.base_url);
        let resp = self
            .http
            .get(&url)
            .query(&[("contract", contract)])
            .header("Accept", "application/json")
            .timeout(Duration::from_secs(3))
            .send()
            .await
            .map_err(|e| format!("Gate Futures ticker request failed: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Gate Futures ticker HTTP {}", resp.status()));
        }
        let val: serde_json::Value = resp
            .json()
            .await
            .map_err(|e| format!("Gate Futures ticker parse failed: {e}"))?;
        if let Some(first) = val.as_array().and_then(|arr| arr.first()) {
            Ok(first.clone())
        } else if val.is_object() {
            Ok(val)
        } else {
            Err("Missing Gate Futures ticker payload".to_string())
        }
    }

    pub(crate) async fn fetch_futures_klines(
        &self,
        contract: &str,
        timeframe: &str,
        from_ms: Option<i64>,
        to_ms: Option<i64>,
        limit: usize,
    ) -> Result<Vec<CandleBar>, String> {
        let tf = normalize_timeframe(timeframe);
        let iv = gate_interval(&tf);
        let mut params = vec![
            ("contract", contract.to_string()),
            ("interval", iv.to_string()),
        ];
        if let (Some(f), Some(t)) = (from_ms, to_ms) {
            params.push(("from", (f / 1000).to_string()));
            params.push(("to", (t / 1000).to_string()));
        } else {
            params.push(("limit", limit.clamp(10, 2000).to_string()));
        }
        let url = format!("{}/futures/usdt/candlesticks", self.base_url);
        let mut last_err = String::new();
        let mut val_opt = None;
        for attempt in 0..3u64 {
            let resp = match self.http.get(&url).query(&params).send().await {
                Ok(r) => r,
                Err(e) => {
                    last_err = format!("Gate Futures klines request failed: {e}");
                    if attempt < 2 {
                        tokio::time::sleep(kline_retry_backoff(attempt, false)).await;
                        continue;
                    }
                    return Err(last_err);
                }
            };
            let status = resp.status();
            let code = status.as_u16();
            if matches!(code, 429 | 502 | 503 | 504) && attempt < 2 {
                last_err = format!("Gate Futures klines HTTP {status}");
                tokio::time::sleep(kline_retry_backoff(attempt, code == 429)).await;
                continue;
            }
            if !status.is_success() {
                let text = resp.text().await.unwrap_or_default();
                return Err(format!("Gate Futures klines HTTP {status}: {text}"));
            }
            let val: serde_json::Value = resp
                .json()
                .await
                .map_err(|e| format!("Gate Futures klines parse failed: {e}"))?;
            if let Some(label) = val.get("label").and_then(|v| v.as_str()) {
                if !label.is_empty() {
                    if label.eq_ignore_ascii_case("TOO_MANY_REQUESTS") && attempt < 2 {
                        last_err = format!("Gate Futures API error: {label}");
                        tokio::time::sleep(kline_retry_backoff(attempt, true)).await;
                        continue;
                    }
                    return Err(format!("Gate Futures API error: {label}"));
                }
            }
            val_opt = Some(val);
            break;
        }
        let val = val_opt.ok_or_else(|| {
            if last_err.is_empty() {
                "Gate Futures klines exhausted retries".to_string()
            } else {
                last_err
            }
        })?;
        let items: Vec<TradFiKlineItem> = serde_json::from_value(val)
            .map_err(|e| format!("Gate Futures klines decode failed: {e}"))?;
        let mut out = Vec::with_capacity(items.len());
        for item in items {
            if item.time <= 0 {
                continue;
            }
            if let (Some(o), Some(h), Some(l), Some(c)) = (
                item.open.as_f64(),
                item.high.as_f64(),
                item.low.as_f64(),
                item.close.as_f64(),
            ) {
                if let Some((ro, rh, rl, rc)) = sanitize_ohlc_values(o, h, l, c) {
                    out.push(CandleBar {
                        timestamp: to_unix_millis(item.time),
                        open: ro,
                        high: rh,
                        low: rl,
                        close: rc,
                        volume: item.volume.and_then(|v| v.as_f64()).unwrap_or(0.0).max(0.0),
                    });
                }
            }
        }
        out.sort_by_key(|b| b.timestamp);
        out.dedup_by_key(|b| b.timestamp);
        Ok(out)
    }
}

pub(crate) fn parse_json_f64(v: &serde_json::Value) -> Option<f64> {
    v.as_f64()
        .or_else(|| v.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{routing::get, Json, Router};
    use serde_json::json;
    use std::sync::atomic::{AtomicUsize, Ordering};

    #[tokio::test]
    async fn test_fetch_spot_klines_retries_on_429_and_503() {
        let hits = Arc::new(AtomicUsize::new(0));
        let hits_srv = Arc::clone(&hits);
        let app = Router::new().route(
            "/spot/candlesticks",
            get(move || {
                let h = Arc::clone(&hits_srv);
                async move {
                    let n = h.fetch_add(1, Ordering::SeqCst);
                    match n {
                        0 => (axum::http::StatusCode::TOO_MANY_REQUESTS, Json(json!({ "label": "TOO_MANY_REQUESTS" }))),
                        1 => (axum::http::StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "label": "TEMP" }))),
                        _ => (axum::http::StatusCode::OK, Json(json!([["1700000000", "12.5", "105", "110", "95", "100"]]))),
                    }
                }
            }),
        );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

        let http = reqwest::Client::builder().no_proxy().build().unwrap();
        let client = GateRestClient::with_base(http, format!("http://{addr}"));
        let bars = client
            .fetch_klines("BTCUSD", "h1", None, None, 10)
            .await
            .expect("spot klines should succeed after retries");
        assert_eq!(hits.load(Ordering::SeqCst), 3);
        assert_eq!(bars.len(), 1);
        assert_eq!(bars[0].close, 105.0);
    }
}
