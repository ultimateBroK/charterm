use crate::market::aggregator::{CandleSource, LiveCandle, LiveCandleAggregator, LiveTick, M1Bar};
use crate::market::schedule::{is_crypto_symbol, is_symbol_hard_closed, normalize_timeframe};
use crate::mt5::worker::Mt5BackgroundWorker;
use futures_util::{SinkExt, StreamExt};
use parking_lot::Mutex;
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Weak};
use std::time::{Duration, Instant};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::Command;
use tokio::sync::{broadcast, Mutex as AsyncMutex};
use tokio::task::JoinHandle;
use tokio_tungstenite::tungstenite::Message;

const IDLE_SHUTDOWN_DELAY_MS: u64 = 15_000;
const STALE_MOVE_WINDOW_SEC: i64 = 900;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PreferredDataSource {
    Mt5,
    Gate,
    Propr,
    Auto,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum SourceFamily {
    Mt5,
    Gate,
    Propr,
}

struct BucketState {
    tokens: f64,
    last_refill: Instant,
}

pub struct TokenBucketLimiter {
    capacity: f64,
    refill_per_sec: f64,
    inner: AsyncMutex<BucketState>,
}

impl TokenBucketLimiter {
    pub fn new(capacity: f64, refill_per_sec: f64) -> Self {
        Self {
            capacity,
            refill_per_sec,
            inner: AsyncMutex::new(BucketState {
                tokens: capacity,
                last_refill: Instant::now(),
            }),
        }
    }

    pub async fn acquire(&self) {
        loop {
            let wait_dur = {
                let mut guard = self.inner.lock().await;
                let now = Instant::now();
                let elapsed = now.duration_since(guard.last_refill).as_secs_f64();
                guard.tokens = (guard.tokens + elapsed * self.refill_per_sec).min(self.capacity);
                guard.last_refill = now;
                if guard.tokens >= 1.0 {
                    guard.tokens -= 1.0;
                    return;
                }
                let deficit = 1.0 - guard.tokens;
                Duration::from_secs_f64((deficit / self.refill_per_sec).max(0.005))
            };
            tokio::time::sleep(wait_dur).await;
        }
    }
}

pub fn is_plausible_live_price_move(
    prev_close: f64,
    next_price: f64,
    symbol: &str,
    elapsed_sec: i64,
) -> bool {
    if !prev_close.is_finite() || !next_price.is_finite() || prev_close <= 0.0 || next_price <= 0.0 {
        return false;
    }
    if elapsed_sec > STALE_MOVE_WINDOW_SEC {
        return true;
    }
    let ratio = (next_price - prev_close).abs() / prev_close;
    let limit = if is_crypto_symbol(symbol) { 0.15 } else { 0.025 };
    ratio <= limit
}

pub fn is_plausible_incoming_m1_bar(prev_close: Option<f64>, bar: &M1Bar, symbol: &str) -> bool {
    if !bar.open.is_finite()
        || !bar.high.is_finite()
        || !bar.low.is_finite()
        || !bar.close.is_finite()
        || bar.open <= 0.0
        || bar.low <= 0.0
    {
        return false;
    }
    let bar_range = (bar.high - bar.low).abs() / bar.open;
    let max_range = if is_crypto_symbol(symbol) { 0.20 } else { 0.035 };
    if bar_range > max_range {
        return false;
    }
    if let Some(prev) = prev_close {
        return is_plausible_live_price_move(prev, bar.close, symbol, 60);
    }
    true
}

#[derive(Default)]
struct SymbolRegistry {
    subscribers: HashMap<String, usize>,
    tf_counts: HashMap<(String, String), usize>,
    channels: HashMap<(String, String), broadcast::Sender<LiveCandle>>,
    workers: HashMap<String, JoinHandle<()>>,
    idle_timers: HashMap<String, JoinHandle<()>>,
    last_family: HashMap<String, SourceFamily>,
    last_tick_meta: HashMap<String, (f64, i64)>,
}

pub struct SubscriptionGuard {
    hub: Weak<MarketFeedHub>,
    symbol: String,
    timeframe: String,
}

impl Drop for SubscriptionGuard {
    fn drop(&mut self) {
        if let Some(hub) = self.hub.upgrade() {
            hub.release_subscription(&self.symbol, &self.timeframe);
        }
    }
}

pub struct HubSubscription {
    pub initial_candle: Option<LiveCandle>,
    pub rx: broadcast::Receiver<LiveCandle>,
    pub guard: Arc<SubscriptionGuard>,
}

pub struct MarketFeedHub {
    mt5_worker: Arc<Mt5BackgroundWorker>,
    http: reqwest::Client,
    gate_limiter: Arc<TokenBucketLimiter>,
    aggregator: Mutex<LiveCandleAggregator>,
    reg: Mutex<SymbolRegistry>,
}

fn source_family(src: CandleSource) -> SourceFamily {
    match src {
        CandleSource::Mt5 => SourceFamily::Mt5,
        CandleSource::Gate | CandleSource::GateWs | CandleSource::GateTradFiWs => SourceFamily::Gate,
        CandleSource::ProprWs => SourceFamily::Propr,
    }
}

fn gate_spot_pair(symbol: &str) -> String {
    let s = symbol.trim().to_uppercase();
    if let Some(base) = s.strip_suffix("USDT").or_else(|| s.strip_suffix("USD")) {
        format!("{}_USDT", base)
    } else {
        format!("{}_USDT", s)
    }
}

fn gate_tradfi_symbol(symbol: &str) -> String {
    symbol.trim().to_uppercase()
}

fn propr_bridge_binary() -> Option<String> {
    std::env::var("CHARTERM_WS_BRIDGE")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| {
            let candidate = std::path::Path::new("target/release/charterm_ws_bridge");
            candidate.exists().then(|| candidate.to_string_lossy().into_owned())
        })
}

fn parse_json_num(v: &serde_json::Value) -> Option<f64> {
    v.as_str().and_then(|s| s.parse::<f64>().ok()).or_else(|| v.as_f64())
}

impl MarketFeedHub {
    pub fn new(mt5_worker: Arc<Mt5BackgroundWorker>, http: reqwest::Client) -> Arc<Self> {
        Arc::new(Self {
            mt5_worker,
            http,
            gate_limiter: Arc::new(TokenBucketLimiter::new(2.0, 2.0)),
            aggregator: Mutex::new(LiveCandleAggregator::new()),
            reg: Mutex::new(SymbolRegistry::default()),
        })
    }

    pub fn get_subscriber_count(&self, symbol: &str) -> usize {
        let sym = symbol.trim().to_uppercase();
        self.reg.lock().subscribers.get(&sym).copied().unwrap_or(0)
    }

    pub fn subscribe(
        self: &Arc<Self>,
        symbol: &str,
        timeframe: &str,
        preferred: Option<PreferredDataSource>,
    ) -> HubSubscription {
        let sym = symbol.trim().to_uppercase();
        let tf = normalize_timeframe(timeframe);
        let rx = {
            let mut reg = self.reg.lock();
            if let Some(timer) = reg.idle_timers.remove(&sym) {
                timer.abort();
            }
            *reg.subscribers.entry(sym.clone()).or_insert(0) += 1;
            *reg.tf_counts.entry((sym.clone(), tf.clone())).or_insert(0) += 1;
            let tx = reg
                .channels
                .entry((sym.clone(), tf.clone()))
                .or_insert_with(|| broadcast::channel(64).0);
            let rx = tx.subscribe();

            let has_worker = reg
                .workers
                .get(&sym)
                .map(|h| !h.is_finished())
                .unwrap_or(false);
            if !has_worker {
                let hub_clone = Arc::clone(self);
                let sym_clone = sym.clone();
                let handle = tokio::spawn(async move {
                    hub_clone.run_symbol_worker(sym_clone, preferred).await;
                });
                reg.workers.insert(sym.clone(), handle);
            }
            rx
        };

        let initial_candle = self.aggregator.lock().get_candle(&sym, &tf);
        HubSubscription {
            initial_candle,
            rx,
            guard: Arc::new(SubscriptionGuard {
                hub: Arc::downgrade(self),
                symbol: sym,
                timeframe: tf,
            }),
        }
    }

    fn release_subscription(self: &Arc<Self>, symbol: &str, timeframe: &str) {
        let sym = symbol.trim().to_uppercase();
        let tf = normalize_timeframe(timeframe);
        let mut reg = self.reg.lock();
        if let Some(c) = reg.tf_counts.get_mut(&(sym.clone(), tf.clone())) {
            *c = c.saturating_sub(1);
            if *c == 0 {
                reg.tf_counts.remove(&(sym.clone(), tf.clone()));
                reg.channels.remove(&(sym.clone(), tf));
            }
        }
        if let Some(total) = reg.subscribers.get_mut(&sym) {
            *total = total.saturating_sub(1);
            if *total == 0 {
                reg.subscribers.remove(&sym);
                let hub_weak = Arc::downgrade(self);
                let sym_idle = sym.clone();
                let handle = tokio::spawn(async move {
                    tokio::time::sleep(Duration::from_millis(IDLE_SHUTDOWN_DELAY_MS)).await;
                    if let Some(hub) = hub_weak.upgrade() {
                        let mut r = hub.reg.lock();
                        if r.subscribers.get(&sym_idle).copied().unwrap_or(0) == 0 {
                            if let Some(worker) = r.workers.remove(&sym_idle) {
                                worker.abort();
                            }
                            r.idle_timers.remove(&sym_idle);
                        }
                    }
                });
                reg.idle_timers.insert(sym, handle);
            }
        }
    }

    fn active_timeframes(&self, symbol: &str) -> Vec<String> {
        let reg = self.reg.lock();
        let mut out: HashSet<String> = reg
            .tf_counts
            .iter()
            .filter(|((s, _), c)| s == symbol && **c > 0)
            .map(|((_, tf), _)| tf.clone())
            .collect();
        if out.is_empty() {
            out.insert("m1".into());
        }
        out.into_iter().collect()
    }

    fn switch_family_if_needed(&self, symbol: &str, src: CandleSource) {
        let fam = source_family(src);
        let mut reg = self.reg.lock();
        if reg.last_family.get(symbol) != Some(&fam) {
            reg.last_family.insert(symbol.to_string(), fam);
            drop(reg);
            self.aggregator.lock().clear(Some(symbol));
        }
    }

    pub fn ingest_tick(&self, symbol: &str, price: f64, timestamp_ms: i64, source: CandleSource) {
        if !price.is_finite() || price <= 0.0 {
            return;
        }
        let sym = symbol.trim().to_uppercase();
        if is_symbol_hard_closed(&sym, timestamp_ms) {
            return;
        }
        {
            let mut reg = self.reg.lock();
            if let Some(&(prev_px, prev_ms)) = reg.last_tick_meta.get(&sym) {
                let dt_sec = (timestamp_ms - prev_ms) / 1000;
                if !is_plausible_live_price_move(prev_px, price, &sym, dt_sec.max(0)) {
                    return;
                }
            }
            reg.last_tick_meta.insert(sym.clone(), (price, timestamp_ms));
        }
        self.switch_family_if_needed(&sym, source);

        let tfs = self.active_timeframes(&sym);
        let tick = LiveTick {
            symbol: sym.clone(),
            price,
            volume: Some(1.0),
            timestamp: Some(timestamp_ms),
            source: Some(source),
        };

        let mut broadcasts: Vec<(String, LiveCandle)> = Vec::new();
        {
            let mut agg = self.aggregator.lock();
            for tf in tfs {
                let res = agg.process_tick(&sym, &tf, &tick, timestamp_ms);
                if let Some(closed) = res.closed {
                    broadcasts.push((tf.clone(), closed));
                }
                agg.set_candle(res.current.clone());
                broadcasts.push((tf, res.current));
            }
        }
        self.fan_out(&sym, broadcasts);
    }

    pub fn ingest_m1_bar(&self, symbol: &str, mut bar: M1Bar, source: CandleSource) {
        let sym = symbol.trim().to_uppercase();
        let ts_ms = bar.time * 1000;
        if is_symbol_hard_closed(&sym, ts_ms) {
            return;
        }
        let prev_close = self
            .reg
            .lock()
            .last_tick_meta
            .get(&sym)
            .map(|(px, _)| *px);
        if !is_plausible_incoming_m1_bar(prev_close, &bar, &sym) {
            return;
        }
        self.reg
            .lock()
            .last_tick_meta
            .insert(sym.clone(), (bar.close, chrono::Utc::now().timestamp_millis()));
        self.switch_family_if_needed(&sym, source);
        bar.source = Some(source);

        let tfs = self.active_timeframes(&sym);
        let now_ms = chrono::Utc::now().timestamp_millis();
        let mut broadcasts: Vec<(String, LiveCandle)> = Vec::new();
        {
            let mut agg = self.aggregator.lock();
            for tf in tfs {
                let res = agg.process_m1_bar(&sym, &tf, &bar, now_ms);
                if let Some(closed) = res.closed {
                    broadcasts.push((tf.clone(), closed));
                }
                agg.set_candle(res.current.clone());
                broadcasts.push((tf, res.current));
            }
        }
        self.fan_out(&sym, broadcasts);
    }

    fn fan_out(&self, symbol: &str, items: Vec<(String, LiveCandle)>) {
        let reg = self.reg.lock();
        for (tf, candle) in items {
            if let Some(tx) = reg.channels.get(&(symbol.to_string(), tf)) {
                let _ = tx.send(candle);
            }
        }
    }

    async fn run_symbol_worker(self: Arc<Self>, symbol: String, preferred: Option<PreferredDataSource>) {
        let src = preferred.unwrap_or(PreferredDataSource::Auto);
        match src {
            PreferredDataSource::Propr => self.run_propr_or_hyperliquid(&symbol).await,
            PreferredDataSource::Gate => self.run_gate_ws_with_rest_fallback(&symbol).await,
            _ if is_crypto_symbol(&symbol) && src != PreferredDataSource::Mt5 => {
                self.run_gate_ws_with_rest_fallback(&symbol).await
            }
            _ => self.run_mt5_with_gate_failover(&symbol).await,
        }
    }

    async fn run_mt5_with_gate_failover(&self, symbol: &str) {
        let mut fails = 0u32;
        let mut last_px: Option<f64> = None;
        loop {
            if is_symbol_hard_closed(symbol, chrono::Utc::now().timestamp_millis()) {
                tokio::time::sleep(Duration::from_secs(5)).await;
                continue;
            }
            let tick = match self.mt5_worker.active_endpoint() {
                Some((ep, key)) => self.mt5_worker.mcp_client().fetch_live_tick(&ep, &key, symbol).await,
                None => None,
            };
            if let Some((_, px)) = tick {
                fails = 0;
                let changed = last_px.map(|p| (p - px).abs() > f64::EPSILON).unwrap_or(true);
                last_px = Some(px);
                self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::Mt5);
                let delay = if changed { 50 } else { 750 };
                tokio::time::sleep(Duration::from_millis(delay)).await;
                continue;
            }
            fails += 1;
            if fails >= 3 {
                self.run_gate_ws_with_rest_fallback(symbol).await;
                fails = 0;
            } else {
                tokio::time::sleep(Duration::from_millis(750)).await;
            }
        }
    }

    async fn run_gate_ws_with_rest_fallback(&self, symbol: &str) {
        loop {
            let crypto = is_crypto_symbol(symbol);
            let url = if crypto {
                "wss://api.gateio.ws/ws/v4/"
            } else {
                "wss://fx-ws.gateio.ws/v4/ws/tradfi"
            };
            if let Ok((mut ws, _)) = tokio_tungstenite::connect_async(url).await {
                let channel = if crypto { "spot.candlesticks" } else { "tradfi.candlesticks" };
                let pair = if crypto { gate_spot_pair(symbol) } else { gate_tradfi_symbol(symbol) };
                let sub = serde_json::json!({
                    "time": chrono::Utc::now().timestamp(),
                    "channel": channel,
                    "event": "subscribe",
                    "payload": ["1m", pair],
                });
                if ws.send(Message::Text(sub.to_string().into())).await.is_ok() {
                    let src = if crypto { CandleSource::GateWs } else { CandleSource::GateTradFiWs };
                    while let Some(Ok(msg)) = ws.next().await {
                        let Message::Text(txt) = msg else { continue };
                        let Ok(v) = serde_json::from_str::<serde_json::Value>(&txt) else { continue };
                        let r = &v["result"];
                        let t = r["t"].as_str().and_then(|s| s.parse::<i64>().ok()).or_else(|| r["t"].as_i64());
                        let (Some(t), Some(o), Some(h), Some(l), Some(c)) = (
                            t,
                            parse_json_num(&r["o"]),
                            parse_json_num(&r["h"]),
                            parse_json_num(&r["l"]),
                            parse_json_num(&r["c"]),
                        ) else {
                            continue;
                        };
                        self.ingest_m1_bar(
                            symbol,
                            M1Bar {
                                time: t,
                                open: o,
                                high: h,
                                low: l,
                                close: c,
                                volume: parse_json_num(&r["v"]),
                                source: Some(src),
                                is_closed: r["w"].as_bool(),
                            },
                            src,
                        );
                    }
                }
            }
            self.poll_gate_rest_ticker(symbol).await;
            tokio::time::sleep(Duration::from_secs(2)).await;
        }
    }

    async fn poll_gate_rest_ticker(&self, symbol: &str) {
        self.gate_limiter.acquire().await;
        let crypto = is_crypto_symbol(symbol);
        let url = if crypto {
            format!("https://api.gateio.ws/api/v4/spot/tickers?currency_pair={}", gate_spot_pair(symbol))
        } else {
            format!("https://api.gateio.ws/api/v4/tradfi/symbols/{}/tickers", gate_tradfi_symbol(symbol))
        };
        let Ok(resp) = self.http.get(&url).send().await else { return };
        let Ok(v) = resp.json::<serde_json::Value>().await else { return };
        let last_str = v.as_array().and_then(|a| a.first()).and_then(|o| o["last"].as_str())
            .or_else(|| v["data"]["last"].as_str());
        if let Some(px) = last_str.and_then(|s| s.parse::<f64>().ok()) {
            self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::Gate);
        }
    }

    async fn run_propr_or_hyperliquid(&self, symbol: &str) {
        let child_opt = propr_bridge_binary().and_then(|bin| {
            Command::new(&bin)
                .stdin(std::process::Stdio::piped())
                .stdout(std::process::Stdio::piped())
                .spawn()
                .ok()
        });
        if let Some(mut child) = child_opt {
            if let (Some(mut stdin), Some(stdout)) = (child.stdin.take(), child.stdout.take()) {
                let init = serde_json::json!({ "symbols": [symbol] }).to_string();
                let _ = stdin.write_all(init.as_bytes()).await;
                let _ = stdin.write_all(b"\n").await;
                let _ = stdin.shutdown().await;
                let mut lines = BufReader::new(stdout).lines();
                while let Ok(Some(line)) = lines.next_line().await {
                    let Ok(v) = serde_json::from_str::<serde_json::Value>(&line) else { continue };
                    if let Some(px) = v["price"].as_f64() {
                        self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::ProprWs);
                    }
                }
            }
            let _ = child.kill().await;
        }

        loop {
            let res = self
                .http
                .post("https://api.hyperliquid.xyz/info")
                .json(&serde_json::json!({ "type": "allMids" }))
                .send()
                .await;
            if let Ok(resp) = res {
                let mids: HashMap<String, String> = resp.json().await.unwrap_or_default();
                let key = symbol.trim_end_matches("USDT").trim_end_matches("USD");
                if let Some(px) = mids.get(key).and_then(|s| s.parse::<f64>().ok()) {
                    self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::ProprWs);
                }
            }
            tokio::time::sleep(Duration::from_secs(2)).await;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::market::aggregator::M1Bar;

    #[tokio::test]
    async fn test_spike_guards_and_token_bucket() {
        assert!(!is_plausible_live_price_move(3200.0, 3400.0, "XAUUSD", 10));
        assert!(is_plausible_live_price_move(3200.0, 3400.0, "XAUUSD", 1200));
        assert!(is_plausible_live_price_move(90000.0, 99000.0, "BTCUSD", 10));
        assert!(!is_plausible_live_price_move(90000.0, 120000.0, "BTCUSD", 10));

        let limiter = TokenBucketLimiter::new(2.0, 2.0);
        let t0 = std::time::Instant::now();
        limiter.acquire().await;
        limiter.acquire().await;
        limiter.acquire().await;
        assert!(t0.elapsed().as_millis() >= 400, "elapsed={:?}", t0.elapsed());
    }

    #[tokio::test]
    async fn test_raii_subscription_refcount_and_fanout() {
        let dir = std::env::temp_dir().join(format!("charterm_feed_hub_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let http = reqwest::Client::builder().no_proxy().build().unwrap();
        let worker = Arc::new(Mt5BackgroundWorker::new(dir, http.clone()));
        let hub = MarketFeedHub::new(worker, http);

        let mut s_m1 = hub.subscribe("XAUUSD", "m1", Some(PreferredDataSource::Gate));
        let mut s_h1 = hub.subscribe("XAUUSD", "h1", Some(PreferredDataSource::Gate));
        assert_eq!(hub.get_subscriber_count("XAUUSD"), 2);

        hub.ingest_m1_bar(
            "XAUUSD",
            M1Bar {
                time: 1_781_215_200, // 2026-06-11 22:00:00Z (18:00 EDT, CME reopen)
                open: 3200.0,
                high: 3205.0,
                low: 3198.0,
                close: 3204.0,
                volume: Some(15.0),
                source: Some(CandleSource::GateWs),
                is_closed: Some(false),
            },
            CandleSource::GateWs,
        );

        let c_m1 = tokio::time::timeout(std::time::Duration::from_secs(1), s_m1.rx.recv())
            .await
            .unwrap()
            .unwrap();
        let c_h1 = tokio::time::timeout(std::time::Duration::from_secs(1), s_h1.rx.recv())
            .await
            .unwrap()
            .unwrap();
        assert_eq!(c_m1.close, 3204.0);
        assert_eq!(c_h1.high, 3205.0);

        drop(s_m1);
        drop(s_h1);
        assert_eq!(hub.get_subscriber_count("XAUUSD"), 0);
    }
}
