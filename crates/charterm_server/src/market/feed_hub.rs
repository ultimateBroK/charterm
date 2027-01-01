use crate::db::candle_db::CandleBar;
use crate::market::aggregator::{
    get_bucket_times_for_source, CandleSource, LiveCandle, LiveCandleAggregator, LiveTick, M1Bar,
};
use crate::market::freshness::{compute_feed_freshness, FeedFreshness, FeedFreshnessInput};
use crate::market::instruments::{canonicalize_gate_symbol, resolve_symbol, GateMarketType};
use crate::market::schedule::{
    is_crypto_symbol, is_symbol_hard_closed, normalize_timeframe, sanitize_ohlc_values,
    to_unix_millis,
};
use crate::exness::ws_hub::{ExnessStreamEvent, ExnessWsHub};
use crate::mt5::worker::Mt5BackgroundWorker;
use crate::propr::symbol_map::resolve_hyperliquid_coin_strict;
use crate::propr::ws_hub::ProprWsHub;
use futures_util::{SinkExt, StreamExt};
use parking_lot::Mutex;
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Weak};
use std::time::{Duration, Instant};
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
    Exness,
    Auto,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum SourceFamily {
    Mt5,
    Gate,
    Propr,
    Exness,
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

pub fn is_plausible_incoming_m1_bar(
    prev_close: Option<f64>,
    bar: &M1Bar,
    symbol: &str,
    elapsed_sec: i64,
) -> bool {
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
        return is_plausible_live_price_move(prev, bar.open, symbol, elapsed_sec)
            && is_plausible_live_price_move(prev, bar.high, symbol, elapsed_sec)
            && is_plausible_live_price_move(prev, bar.low, symbol, elapsed_sec)
            && is_plausible_live_price_move(prev, bar.close, symbol, elapsed_sec);
    }
    true
}

#[derive(Default)]
struct SymbolRegistry {
    subscribers: HashMap<String, usize>,
    tf_counts: HashMap<(String, String), usize>,
    channels: HashMap<(String, String), broadcast::Sender<LiveCandle>>,
    workers: HashMap<String, JoinHandle<()>>,
    worker_source: HashMap<String, Option<PreferredDataSource>>,
    idle_timers: HashMap<String, JoinHandle<()>>,
    last_family: HashMap<String, SourceFamily>,
    last_tick_meta: HashMap<String, (f64, i64)>,
    /// `(vendor_ts_ms, server_rx_ms, is_fallback)` per canonical symbol.
    /// `vendor_ts_ms` stays `None` whenever the upstream feed omits an exchange timestamp.
    last_freshness: HashMap<String, (Option<i64>, i64, bool)>,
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
    propr_ws: Arc<ProprWsHub>,
    exness_ws: Arc<ExnessWsHub>,
    http: reqwest::Client,
    gate_limiter: Arc<TokenBucketLimiter>,
    aggregator: Mutex<LiveCandleAggregator>,
    reg: Mutex<SymbolRegistry>,
    gate_rest_base: String,
    gate_spot_ws_url: String,
    gate_tradfi_ws_url: String,
    metrics: Mutex<Option<Arc<crate::http::metrics::ServerMetrics>>>,
}

fn source_family(src: CandleSource) -> SourceFamily {
    match src {
        CandleSource::Mt5 => SourceFamily::Mt5,
        CandleSource::Gate | CandleSource::GateWs | CandleSource::GateTradFiWs => SourceFamily::Gate,
        CandleSource::ProprWs => SourceFamily::Propr,
        CandleSource::ExnessWs => SourceFamily::Exness,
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
    let clean: String = symbol
        .trim()
        .to_uppercase()
        .chars()
        .filter(|c| !matches!(c, '.' | '_' | '-' | '/'))
        .collect();
    for suffix in ["RAW", "PRO", "ECN", "M"] {
        if clean.len() > suffix.len() && clean.ends_with(suffix) {
            return clean[..clean.len() - suffix.len()].to_string();
        }
    }
    clean
}

fn parse_json_num(v: &serde_json::Value) -> Option<f64> {
    v.as_str().and_then(|s| s.parse::<f64>().ok()).or_else(|| v.as_f64())
}

fn extract_gate_rest_price(v: &serde_json::Value, crypto: bool) -> Option<f64> {
    if crypto {
        let first = v.as_array().and_then(|a| a.first())?;
        parse_json_num(&first["last"])
    } else {
        parse_json_num(&v["data"]["last_price"]).or_else(|| parse_json_num(&v["data"]["last"]))
    }
}

fn resolve_hyperliquid_coin(symbol: &str) -> Option<String> {
    resolve_hyperliquid_coin_strict(symbol)
}

fn canonical_feed_symbol(symbol: &str) -> String {
    resolve_symbol(symbol).unwrap_or_else(|| symbol.trim().to_uppercase())
}

impl MarketFeedHub {
    pub fn new(mt5_worker: Arc<Mt5BackgroundWorker>, http: reqwest::Client) -> Arc<Self> {
        Self::with_propr_ws(mt5_worker, http, Arc::new(ProprWsHub::new()))
    }

    pub fn with_propr_ws(
        mt5_worker: Arc<Mt5BackgroundWorker>,
        http: reqwest::Client,
        propr_ws: Arc<ProprWsHub>,
    ) -> Arc<Self> {
        Self::with_propr_and_exness(mt5_worker, http, propr_ws, Arc::new(ExnessWsHub::new()))
    }

    pub fn with_propr_and_exness(
        mt5_worker: Arc<Mt5BackgroundWorker>,
        http: reqwest::Client,
        propr_ws: Arc<ProprWsHub>,
        exness_ws: Arc<ExnessWsHub>,
    ) -> Arc<Self> {
        Arc::new(Self {
            mt5_worker,
            propr_ws,
            exness_ws,
            http,
            gate_limiter: Arc::new(TokenBucketLimiter::new(2.0, 2.0)),
            aggregator: Mutex::new(LiveCandleAggregator::new()),
            reg: Mutex::new(SymbolRegistry::default()),
            gate_rest_base: std::env::var("CHARTERM_GATE_BASE")
                .ok()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| "https://api.gateio.ws/api/v4".to_string()),
            gate_spot_ws_url: "wss://api.gateio.ws/ws/v4/".to_string(),
            gate_tradfi_ws_url: "wss://fx-ws.gateio.ws/v4/ws/tradfi".to_string(),
            metrics: Mutex::new(None),
        })
    }

    pub fn set_metrics(&self, metrics: Arc<crate::http::metrics::ServerMetrics>) {
        *self.metrics.lock() = Some(metrics);
    }

    fn record_ws_reconnect(&self) {
        if let Some(m) = self.metrics.lock().as_ref() {
            m.ws_reconnects_total.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        }
    }

    fn record_gate_rest_fallback_ms(&self, elapsed_ms: u64) {
        if let Some(m) = self.metrics.lock().as_ref() {
            m.gate_rest_fallback_ms_total.fetch_add(elapsed_ms, std::sync::atomic::Ordering::Relaxed);
        }
    }

    pub fn with_gate_endpoints(
        mt5_worker: Arc<Mt5BackgroundWorker>,
        http: reqwest::Client,
        propr_ws: Arc<ProprWsHub>,
        gate_rest_base: String,
        gate_spot_ws_url: String,
        gate_tradfi_ws_url: String,
    ) -> Arc<Self> {
        Arc::new(Self {
            mt5_worker,
            propr_ws,
            exness_ws: Arc::new(ExnessWsHub::new()),
            http,
            gate_limiter: Arc::new(TokenBucketLimiter::new(2.0, 2.0)),
            aggregator: Mutex::new(LiveCandleAggregator::new()),
            reg: Mutex::new(SymbolRegistry::default()),
            gate_rest_base: gate_rest_base.trim_end_matches('/').to_string(),
            gate_spot_ws_url,
            gate_tradfi_ws_url,
            metrics: Mutex::new(None),
        })
    }

    pub fn active_candle_close(&self, symbol: &str, tf: &str) -> Option<(i64, f64)> {
        let sym = canonical_feed_symbol(symbol);
        let c = self.aggregator.lock().get_candle(&sym, tf)?;
        (c.timestamp > 0 && c.close > 0.0).then_some((c.timestamp, c.close))
    }

    pub fn get_feed_freshness(&self, symbol: &str, now_ms: i64) -> FeedFreshness {
        let sym = canonical_feed_symbol(symbol);
        let (vendor_ts_ms, server_rx_ms, is_fallback, has_propr) = {
            let reg = self.reg.lock();
            let entry = reg.last_freshness.get(&sym).copied();
            let is_propr = reg.last_family.get(&sym) == Some(&SourceFamily::Propr);
            match entry {
                Some((vt, rt, fb)) => (vt, Some(rt), fb, is_propr),
                None => (None, None, false, is_propr),
            }
        };
        let is_market_closed = !has_propr && is_symbol_hard_closed(&sym, now_ms);
        compute_feed_freshness(FeedFreshnessInput {
            now_ms,
            vendor_ts_ms,
            server_rx_ms,
            is_market_closed,
            is_fallback,
            is_connected: server_rx_ms.is_some(),
            is_replay: false,
        })
    }

    /// Seeds the live aggregator with an authoritative historical/forming bar for the active bucket
    /// so mid-candle subscribers never render a synthetic 1-tick doji (`open = close = mark`).
    pub fn seed_from_series_bar(&self, symbol: &str, tf: &str, bar: &CandleBar, source: CandleSource) {
        let Some((open, high, low, close)) =
            sanitize_ohlc_values(bar.open, bar.high, bar.low, bar.close)
        else {
            return;
        };
        let sym = canonical_feed_symbol(symbol);
        let canon_tf = normalize_timeframe(tf);
        let now_ms = chrono::Utc::now().timestamp_millis();
        let (_, cur_bucket_sec) =
            get_bucket_times_for_source(now_ms, &canon_tf, Some(&sym), Some(source));
        let bar_sec = to_unix_millis(bar.timestamp).div_euclid(1000);
        if bar_sec != cur_bucket_sec {
            return;
        }
        self.switch_family_if_needed(&sym, source);
        let bar_vol = if bar.volume.is_finite() { bar.volume.max(0.0) } else { 0.0 };
        let seeded = {
            let mut agg = self.aggregator.lock();
            if let Some(cur) = agg.get_candle(&sym, &canon_tf) {
                if cur.time == bar_sec && source_family(cur.source) == source_family(source) {
                    let merged = LiveCandle {
                        symbol: sym.clone(),
                        timeframe: canon_tf.clone(),
                        time: bar_sec,
                        open,
                        high: cur.high.max(high),
                        low: cur.low.min(low),
                        close: if cur.close > 0.0 { cur.close } else { close },
                        volume: cur.volume.max(bar_vol),
                        is_closed: false,
                        timestamp: cur.timestamp.max(now_ms),
                        source: cur.source,
                    };
                    agg.set_candle(merged.clone());
                    Some(merged)
                } else if cur.time < bar_sec {
                    Some(agg.seed_from_history(
                        &sym,
                        &canon_tf,
                        &M1Bar {
                            time: bar_sec,
                            open,
                            high,
                            low,
                            close,
                            volume: Some(bar_vol),
                            source: Some(source),
                            is_closed: Some(false),
                        },
                        now_ms,
                    ))
                } else {
                    None
                }
            } else {
                Some(agg.seed_from_history(
                    &sym,
                    &canon_tf,
                    &M1Bar {
                        time: bar_sec,
                        open,
                        high,
                        low,
                        close,
                        volume: Some(bar_vol),
                        source: Some(source),
                        is_closed: Some(false),
                    },
                    now_ms,
                ))
            }
        };
        if let Some(candle) = seeded {
            self.fan_out(&sym, vec![(canon_tf, candle)]);
        }
    }

    pub fn get_subscriber_count(&self, symbol: &str) -> usize {
        let sym = canonical_feed_symbol(symbol);
        self.reg.lock().subscribers.get(&sym).copied().unwrap_or(0)
    }

    pub fn subscribe(
        self: &Arc<Self>,
        symbol: &str,
        timeframe: &str,
        preferred: Option<PreferredDataSource>,
    ) -> HubSubscription {
        let sym = resolve_symbol(symbol).unwrap_or_else(|| symbol.trim().to_uppercase());
        let tf = normalize_timeframe(timeframe);
        let mut switched_source = false;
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

            let running_src = reg.worker_source.get(&sym).copied().flatten();
            let wants_switch = preferred.is_some()
                && preferred != Some(PreferredDataSource::Auto)
                && running_src != preferred;
            let has_worker = reg.workers.get(&sym).map(|h| !h.is_finished()).unwrap_or(false);

            if !has_worker || wants_switch {
                if let Some(old) = reg.workers.remove(&sym) {
                    old.abort();
                }
                if wants_switch {
                    reg.last_tick_meta.remove(&sym);
                    reg.last_family.remove(&sym);
                    switched_source = true;
                }
                reg.worker_source.insert(sym.clone(), preferred);
                let hub_clone = Arc::clone(self);
                let sym_clone = sym.clone();
                let handle = tokio::spawn(async move {
                    hub_clone.run_symbol_worker(sym_clone, preferred).await;
                });
                reg.workers.insert(sym.clone(), handle);
            }
            rx
        };

        if switched_source {
            self.aggregator.lock().clear(Some(&sym));
        }

        let bucket_source = (preferred == Some(PreferredDataSource::Propr)).then_some(CandleSource::ProprWs);
        let (_, cur_bucket_sec) = get_bucket_times_for_source(
            chrono::Utc::now().timestamp_millis(),
            &tf,
            Some(&sym),
            bucket_source,
        );
        let initial_candle = self
            .aggregator
            .lock()
            .get_candle(&sym, &tf)
            .filter(|c| c.time == cur_bucket_sec);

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
                if let Ok(rt) = tokio::runtime::Handle::try_current() {
                    let handle = rt.spawn(async move {
                        tokio::time::sleep(Duration::from_millis(IDLE_SHUTDOWN_DELAY_MS)).await;
                        if let Some(hub) = hub_weak.upgrade() {
                            let mut r = hub.reg.lock();
                            if r.subscribers.get(&sym_idle).copied().unwrap_or(0) == 0 {
                                if let Some(worker) = r.workers.remove(&sym_idle) {
                                    worker.abort();
                                }
                                r.worker_source.remove(&sym_idle);
                                r.last_family.remove(&sym_idle);
                                r.last_tick_meta.remove(&sym_idle);
                                r.idle_timers.remove(&sym_idle);
                                drop(r);
                                hub.aggregator.lock().clear(Some(&sym_idle));
                            }
                        }
                    });
                    reg.idle_timers.insert(sym, handle);
                }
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
            reg.last_tick_meta.remove(symbol);
            drop(reg);
            self.aggregator.lock().clear(Some(symbol));
        }
    }

    pub fn ingest_tick(&self, symbol: &str, price: f64, timestamp_ms: i64, source: CandleSource) {
        self.ingest_tick_with_meta(symbol, price, timestamp_ms, None, false, source);
    }

    pub fn ingest_tick_with_meta(
        &self,
        symbol: &str,
        price: f64,
        server_rx_ms: i64,
        vendor_ts_ms: Option<i64>,
        is_fallback: bool,
        source: CandleSource,
    ) {
        if !price.is_finite() || price <= 0.0 {
            return;
        }
        let timestamp_ms = vendor_ts_ms.unwrap_or(server_rx_ms);
        let sym = canonical_feed_symbol(symbol);
        if source != CandleSource::ProprWs && is_symbol_hard_closed(&sym, timestamp_ms) {
            return;
        }
        self.switch_family_if_needed(&sym, source);
        {
            let mut reg = self.reg.lock();
            if let Some(&(prev_px, prev_ms)) = reg.last_tick_meta.get(&sym) {
                let dt_sec = (timestamp_ms - prev_ms).div_euclid(1000).max(0);
                if !is_plausible_live_price_move(prev_px, price, &sym, dt_sec) {
                    return;
                }
            }
            reg.last_tick_meta.insert(sym.clone(), (price, timestamp_ms));
            reg.last_freshness
                .insert(sym.clone(), (vendor_ts_ms, server_rx_ms, is_fallback));
        }

        let tfs = self.active_timeframes(&sym);
        let tick = LiveTick {
            symbol: sym.clone(),
            price,
            // A mark or REST quote is not a fill. Only MT5 uses tick counts.
            volume: Some(if source == CandleSource::Mt5 { 1.0 } else { 0.0 }),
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
        let sym = canonical_feed_symbol(symbol);
        let ts_ms = to_unix_millis(bar.time);
        if source != CandleSource::ProprWs && is_symbol_hard_closed(&sym, ts_ms) {
            return;
        }
        self.switch_family_if_needed(&sym, source);
        let server_rx_ms = chrono::Utc::now().timestamp_millis();
        self.reg
            .lock()
            .last_freshness
            .insert(sym.clone(), (None, server_rx_ms, false));
        let meta = self.reg.lock().last_tick_meta.get(&sym).copied();
        let (prev_close, elapsed_sec) = match meta {
            Some((px, prev_ms)) => (Some(px), (ts_ms - prev_ms).div_euclid(1000).max(0)),
            None => (None, 60),
        };
        if !is_plausible_incoming_m1_bar(prev_close, &bar, &sym, elapsed_sec) {
            return;
        }
        self.reg.lock().last_tick_meta.insert(sym.clone(), (bar.close, ts_ms));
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
            PreferredDataSource::Exness => self.run_exness_ws_loop(&symbol).await,
            PreferredDataSource::Gate => self.run_gate_ws_loop(&symbol, false).await,
            _ if is_crypto_symbol(&symbol) && src != PreferredDataSource::Mt5 => {
                self.run_gate_ws_loop(&symbol, false).await
            }
            _ => self.run_mt5_with_gate_failover(&symbol).await,
        }
    }

    async fn run_exness_ws_loop(&self, symbol: &str) {
        self.exness_ws.ensure_started(symbol);
        let target_inst = crate::exness::symbol_map::exness_symbol_for(symbol);
        let mut rx = self.exness_ws.subscribe();
        if let Some(tick) = self.exness_ws.latest_tick(symbol) {
            self.ingest_tick(symbol, tick.bid, tick.time_ms, CandleSource::ExnessWs);
        }
        loop {
            match rx.recv().await {
                Ok(ExnessStreamEvent::Tick { tick })
                    if tick.instrument.eq_ignore_ascii_case(&target_inst) =>
                {
                    self.ingest_tick(symbol, tick.bid, tick.time_ms, CandleSource::ExnessWs);
                }
                Ok(_) => {}
                Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => continue,
                Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
            }
        }
    }

    async fn try_mt5_tick(&self, symbol: &str) -> Option<f64> {
        let (ep, key) = self.mt5_worker.active_endpoint()?;
        let (_, px) = self.mt5_worker.mcp_client().fetch_live_tick(&ep, &key, symbol).await?;
        Some(px)
    }

    async fn run_mt5_with_gate_failover(&self, symbol: &str) {
        let mut grace = 0u32;
        while !self.mt5_worker.has_resolved_startup() && grace < 16 {
            tokio::time::sleep(Duration::from_millis(250)).await;
            grace += 1;
        }
        let mut fails = 0u32;
        let mut last_px: Option<f64> = None;
        loop {
            if is_symbol_hard_closed(symbol, chrono::Utc::now().timestamp_millis()) {
                tokio::time::sleep(Duration::from_secs(5)).await;
                continue;
            }
            if self.mt5_worker.has_resolved_startup() && self.mt5_worker.active_endpoint().is_none() {
                self.run_gate_ws_loop(symbol, true).await;
                fails = 0;
                last_px = None;
                continue;
            }
            if let Some(px) = self.try_mt5_tick(symbol).await {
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
                self.run_gate_ws_loop(symbol, true).await;
                fails = 0;
                last_px = None;
            } else {
                tokio::time::sleep(Duration::from_millis(750)).await;
            }
        }
    }

    fn process_gate_ws_payload(&self, symbol: &str, txt: &str, src: CandleSource) {
        let Ok(v) = serde_json::from_str::<serde_json::Value>(txt) else { return };
        let result = &v["result"];
        let items: Vec<&serde_json::Value> = if let Some(arr) = result.as_array() {
            arr.iter().collect()
        } else if result.is_object() {
            vec![result]
        } else {
            return;
        };
        for r in items {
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

    async fn run_gate_ws_loop(&self, symbol: &str, stop_when_mt5_recovers: bool) {
        let mut reconnect_attempt: u32 = 0;
        let mut first_attempt = true;
        loop {
            if !first_attempt {
                self.record_ws_reconnect();
            }
            first_attempt = false;
            if stop_when_mt5_recovers {
                if let Some(px) = self.try_mt5_tick(symbol).await {
                    self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::Mt5);
                    return;
                }
            }
            let (market_type, pair) = canonicalize_gate_symbol(symbol).unwrap_or_else(|| {
                if is_crypto_symbol(symbol) {
                    (GateMarketType::Spot, gate_spot_pair(symbol))
                } else {
                    (GateMarketType::TradFi, gate_tradfi_symbol(symbol))
                }
            });
            let crypto = market_type == GateMarketType::Spot;
            if !crypto && is_symbol_hard_closed(symbol, chrono::Utc::now().timestamp_millis()) {
                tokio::time::sleep(Duration::from_secs(5)).await;
                continue;
            }
            let url = if crypto {
                self.gate_spot_ws_url.as_str()
            } else {
                self.gate_tradfi_ws_url.as_str()
            };
            if let Ok(Ok((mut ws, _))) = tokio::time::timeout(
                Duration::from_secs(10),
                tokio_tungstenite::connect_async(url),
            )
            .await
            {
                let channel = if crypto { "spot.candlesticks" } else { "tradfi.candlesticks" };
                let ping_channel = if crypto { "spot.ping" } else { "tradfi.ping" };
                let sub = serde_json::json!({
                    "time": chrono::Utc::now().timestamp(),
                    "channel": channel,
                    "event": "subscribe",
                    "payload": ["1m", pair],
                });
                if ws.send(Message::Text(sub.to_string().into())).await.is_ok() {
                    let src = if crypto { CandleSource::GateWs } else { CandleSource::GateTradFiWs };
                    let mut ping_iv = tokio::time::interval(Duration::from_secs(12));
                    let mut health_iv = tokio::time::interval(Duration::from_secs(15));
                    ping_iv.tick().await;
                    health_iv.tick().await;
                    let mut last_frame_at = Instant::now();
                    loop {
                        tokio::select! {
                            _ = ping_iv.tick() => {
                                if !crypto && is_symbol_hard_closed(symbol, chrono::Utc::now().timestamp_millis()) {
                                    break;
                                }
                                if last_frame_at.elapsed() > Duration::from_secs(45) {
                                    break;
                                }
                                let ping_msg = serde_json::json!({ "time": chrono::Utc::now().timestamp(), "channel": ping_channel });
                                if ws.send(Message::Text(ping_msg.to_string().into())).await.is_err() {
                                    break;
                                }
                            }
                            _ = health_iv.tick(), if stop_when_mt5_recovers => {
                                if let Some(px) = self.try_mt5_tick(symbol).await {
                                    self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::Mt5);
                                    return;
                                }
                            }
                            frame = ws.next() => {
                                match frame {
                                    Some(Ok(Message::Text(txt))) => {
                                        last_frame_at = Instant::now();
                                        reconnect_attempt = 0;
                                        self.process_gate_ws_payload(symbol, &txt, src);
                                    }
                                    Some(Ok(Message::Binary(bin))) => {
                                        last_frame_at = Instant::now();
                                        reconnect_attempt = 0;
                                        if let Ok(txt) = String::from_utf8(bin.to_vec()) {
                                            self.process_gate_ws_payload(symbol, &txt, src);
                                        }
                                    }
                                    Some(Ok(Message::Ping(p))) => {
                                        last_frame_at = Instant::now();
                                        reconnect_attempt = 0;
                                        let _ = ws.send(Message::Pong(p)).await;
                                    }
                                    Some(Ok(Message::Pong(_))) | Some(Ok(Message::Frame(_))) => {
                                        last_frame_at = Instant::now();
                                        reconnect_attempt = 0;
                                    }
                                    Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                                }
                            }
                        }
                    }
                }
            }
            if stop_when_mt5_recovers {
                if let Some(px) = self.try_mt5_tick(symbol).await {
                    self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::Mt5);
                    return;
                }
            }
            if crypto || !is_symbol_hard_closed(symbol, chrono::Utc::now().timestamp_millis()) {
                self.poll_gate_rest_ticker(symbol).await;
            }
            let base_ms = 2_000_u64.saturating_mul(1_u64 << reconnect_attempt.min(4)).min(30_000);
            let jitter_ms = (chrono::Utc::now().timestamp_subsec_millis() as u64) % 250;
            reconnect_attempt = reconnect_attempt.saturating_add(1);
            tokio::time::sleep(Duration::from_millis(base_ms + jitter_ms)).await;
        }
    }

    async fn poll_gate_rest_ticker(&self, symbol: &str) {
        let t0 = Instant::now();
        self.gate_limiter.acquire().await;
        let (market_type, pair) = canonicalize_gate_symbol(symbol).unwrap_or_else(|| {
            if is_crypto_symbol(symbol) {
                (GateMarketType::Spot, gate_spot_pair(symbol))
            } else {
                (GateMarketType::TradFi, gate_tradfi_symbol(symbol))
            }
        });
        let crypto = market_type == GateMarketType::Spot;
        let base = self.gate_rest_base.trim_end_matches('/');
        let url = if crypto {
            format!("{base}/spot/tickers?currency_pair={pair}")
        } else {
            format!("{base}/tradfi/symbols/{pair}/tickers")
        };
        let resp = self.http.get(&url).send().await;
        self.record_gate_rest_fallback_ms(t0.elapsed().as_millis() as u64);
        let Ok(resp) = resp else { return };
        let Ok(v) = resp.json::<serde_json::Value>().await else { return };
        if let Some(px) = extract_gate_rest_price(&v, crypto) {
            self.ingest_tick_with_meta(
                symbol,
                px,
                chrono::Utc::now().timestamp_millis(),
                None,
                true,
                CandleSource::Gate,
            );
        }
    }

    async fn run_propr_or_hyperliquid(&self, symbol: &str) {
        let Some(target_coin) = resolve_hyperliquid_coin(symbol) else {
            self.run_gate_ws_loop(symbol, false).await;
            return;
        };
        let target_base = target_coin.split(':').next_back().unwrap_or(&target_coin).to_string();
        let (initial, mut rx, _ws_guard) = self.propr_ws.subscribe_managed();

        let extract_mark = |evt: &serde_json::Value| -> Option<f64> {
            if evt.get("type").and_then(|v| v.as_str()) != Some("mark.updated") {
                return None;
            }
            let hl = &evt["data"]["marks"]["hyperliquid"];
            hl.get(&target_coin)
                .or_else(|| hl.get(&target_base))
                .and_then(parse_json_num)
                .filter(|px| px.is_finite() && *px > 0.0)
        };

        let mut last_ws_mark_at: Option<Instant> = None;
        for evt in &initial {
            if let Some(px) = extract_mark(evt) {
                last_ws_mark_at = Some(Instant::now());
                self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::ProprWs);
            }
        }

        let body = if let Some((dex, _)) = target_coin.split_once(':') {
            serde_json::json!({ "type": "allMids", "dex": dex })
        } else {
            serde_json::json!({ "type": "allMids" })
        };
        let mut fallback_iv = tokio::time::interval(Duration::from_secs(2));
        fallback_iv.tick().await;

        loop {
            tokio::select! {
                evt = rx.recv() => {
                    match evt {
                        Ok(val) => {
                            if let Some(px) = extract_mark(&val) {
                                last_ws_mark_at = Some(Instant::now());
                                self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::ProprWs);
                            }
                        }
                        Err(broadcast::error::RecvError::Lagged(_)) => continue,
                        Err(broadcast::error::RecvError::Closed) => break,
                    }
                }
                _ = fallback_iv.tick() => {
                    let ws_stale = last_ws_mark_at
                        .map(|t| t.elapsed() > Duration::from_secs(4))
                        .unwrap_or(true);
                    if ws_stale {
                        if let Ok(resp) = self
                            .http
                            .post("https://api.hyperliquid.xyz/info")
                            .json(&body)
                            .send()
                            .await
                        {
                            let mids: HashMap<String, serde_json::Value> = resp.json().await.unwrap_or_default();
                            if let Some(px) = mids
                                .get(&target_coin)
                                .or_else(|| mids.get(&target_base))
                                .and_then(parse_json_num)
                            {
                                self.ingest_tick(symbol, px, chrono::Utc::now().timestamp_millis(), CandleSource::ProprWs);
                            }
                        }
                    }
                }
            }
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

    #[test]
    fn test_m1_post_gap_jump_and_gate_tradfi_last_price_parse() {
        // Friday 3200 -> Monday >3% gap to 3320 after >15m (901s) must be accepted for M1 bar too
        let fri_ms = 1_781_200_000_000_i64;
        let mon_sec = (fri_ms / 1000) + 1200;
        let bar = M1Bar {
            time: mon_sec,
            open: 3320.0,
            high: 3325.0,
            low: 3315.0,
            close: 3322.0,
            volume: Some(10.0),
            source: Some(CandleSource::GateTradFiWs),
            is_closed: Some(false),
        };
        assert!(is_plausible_incoming_m1_bar(Some(3200.0), &bar, "XAUUSD", 1200));

        // TradFi REST extracts data.last_price cleanly
        let tradfi_json = serde_json::json!({ "data": { "last_price": "3255.75" } });
        assert_eq!(extract_gate_rest_price(&tradfi_json, false), Some(3255.75));
        assert_eq!(gate_tradfi_symbol("XAUUSD.m"), "XAUUSD");
    }

    #[tokio::test]
    async fn test_initial_candle_stale_check_and_source_family_switch() {
        let dir = std::env::temp_dir().join(format!("charterm_feed_stale_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let http = reqwest::Client::builder().no_proxy().build().unwrap();
        let worker = Arc::new(Mt5BackgroundWorker::new(dir, http.clone()));
        let hub = MarketFeedHub::new(worker, http);

        // Seed an old-bucket candle (>2h ago)
        hub.ingest_tick("BTCUSD", 88000.0, 1_700_000_000_000, CandleSource::GateWs);
        let sub_stale = hub.subscribe("BTCUSD", "m1", Some(PreferredDataSource::Gate));
        assert!(sub_stale.initial_candle.is_none(), "stale old-bucket initial_candle must not be pushed");

        // Weekend tick via ProprWs must not be rejected as hard-closed on XAUUSD
        let sat_ms = 1_797_076_800_000_i64;
        let mut s_propr = hub.subscribe("XAUUSD", "m1", Some(PreferredDataSource::Propr));
        hub.ingest_tick("XAUUSD", 3300.0, sat_ms, CandleSource::ProprWs);
        let c = tokio::time::timeout(Duration::from_secs(1), s_propr.rx.recv()).await.unwrap().unwrap();
        assert_eq!(c.close, 3300.0);
    }

    #[tokio::test]
    async fn test_seed_from_series_bar_preserves_propr_open_high_low_against_ticks() {
        let dir = std::env::temp_dir().join(format!("charterm_feed_seed_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let http = reqwest::Client::builder().no_proxy().build().unwrap();
        let worker = Arc::new(Mt5BackgroundWorker::new(dir, http.clone()));
        let hub = MarketFeedHub::new(worker, http);

        let now_ms = chrono::Utc::now().timestamp_millis();
        let (bucket_ms, bucket_sec) = crate::market::aggregator::get_bucket_times_for_source(
            now_ms,
            "h4",
            Some("XYZ100"),
            Some(CandleSource::ProprWs),
        );

        let mut sub = hub.subscribe("XYZ100", "h4", Some(PreferredDataSource::Propr));
        // Seed authoritative forming bar from Hyperliquid series fetch
        hub.seed_from_series_bar(
            "XYZ100",
            "h4",
            &CandleBar {
                timestamp: bucket_ms,
                open: 26350.0,
                high: 26560.0,
                low: 26320.0,
                close: 26540.0,
                volume: 1200.0,
            },
            CandleSource::ProprWs,
        );
        let seeded = tokio::time::timeout(Duration::from_secs(1), sub.rx.recv())
            .await
            .unwrap()
            .unwrap();
        assert_eq!(seeded.time, bucket_sec);
        assert_eq!(seeded.open, 26350.0);

        // Subsequent live tick must update close without collapsing open/low to tick price
        hub.ingest_tick("XYZ100", 26548.5, now_ms, CandleSource::ProprWs);
        let updated = tokio::time::timeout(Duration::from_secs(1), sub.rx.recv())
            .await
            .unwrap()
            .unwrap();
        assert_eq!(updated.time, bucket_sec);
        assert_eq!(updated.open, 26350.0);
        assert_eq!(updated.high, 26560.0);
        assert_eq!(updated.low, 26320.0);
        assert_eq!(updated.close, 26548.5);
        assert_eq!(updated.volume, 1200.0);
    }
}
