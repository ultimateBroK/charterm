use crate::db::candle_db::{CandleBar, CandleDb, QueryCandlesFilter};
use crate::market::aggregator::{get_bucket_times, get_bucket_times_for_source, CandleSource};
use crate::market::cache::{now_ms, ttl_for_timeframe_ms, ForexCache};
use crate::market::catalog::ensure_source_catalog_loaded;
use crate::market::gate_client::GateRestClient;
use crate::market::instruments::{get_dynamic_instrument, pair_info, resolve_symbol, round_dec};
use crate::market::schedule::{
    is_candle_interval_hard_closed, is_crypto_symbol, is_symbol_hard_closed, normalize_timeframe,
    timeframe_ms,
};
use crate::propr::symbol_map::resolve_hyperliquid_coin_strict;
use crate::state::AppState;
use chrono::DateTime;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SeriesAnalysis {
    pub bars: usize,
    pub last: f64,
    pub change_pct: f64,
    pub range_pct: f64,
    pub volatility_pct: f64,
    pub trend: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForexSeriesData {
    pub symbol: String,
    pub label: String,
    pub timeframe: String,
    pub decimals: u32,
    pub source: String,
    pub from: String,
    pub to: String,
    pub cached: bool,
    pub bars: Vec<CandleBar>,
    pub analysis: SeriesAnalysis,
}

#[derive(Debug, Clone)]
pub struct FetchSeriesParams {
    pub symbol: String,
    pub timeframe: String,
    pub lookback_days: Option<i64>,
    pub limit: Option<usize>,
    pub before_ts: Option<i64>,
    pub source: Option<String>,
    pub bypass_cache: bool,
}

pub fn default_lookback_days(tf: &str) -> i64 {
    match normalize_timeframe(tf).as_str() {
        "m1" => 2,
        "m2" | "m3" | "m5" => 5,
        "m10" | "m15" => 12,
        "m30" | "m45" => 20,
        "h1" => 45,
        "h2" | "h3" | "h4" => 90,
        "h8" | "h12" => 180,
        "d1" => 365,
        "w1" => 1095,
        "mn" => 2555,
        _ => 45,
    }
}

pub fn format_iso_ms(ts_ms: i64) -> String {
    DateTime::from_timestamp_millis(ts_ms)
        .map(|d| d.to_rfc3339())
        .unwrap_or_default()
}

pub fn aggregate_bars(bars: &[CandleBar], target_tf: &str, symbol: Option<&str>) -> Vec<CandleBar> {
    let tf = normalize_timeframe(target_tf);
    let mut buckets: BTreeMap<i64, CandleBar> = BTreeMap::new();
    for bar in bars {
        let (bucket_ts, _) = get_bucket_times(bar.timestamp, &tf, symbol);
        buckets
            .entry(bucket_ts)
            .and_modify(|acc| {
                acc.high = acc.high.max(bar.high);
                acc.low = acc.low.min(bar.low);
                acc.close = bar.close;
                acc.volume += bar.volume;
            })
            .or_insert_with(|| CandleBar {
                timestamp: bucket_ts,
                open: bar.open,
                high: bar.high,
                low: bar.low,
                close: bar.close,
                volume: bar.volume,
            });
    }
    buckets.into_values().collect()
}

pub fn analyze_series(bars: &[CandleBar], decimals: u32) -> SeriesAnalysis {
    if bars.is_empty() {
        return SeriesAnalysis {
            bars: 0,
            last: 0.0,
            change_pct: 0.0,
            range_pct: 0.0,
            volatility_pct: 0.0,
            trend: "sideways".to_string(),
        };
    }
    let first = bars[0].open.max(1e-12);
    let last = bars[bars.len() - 1].close;
    let hi = bars.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let lo = bars.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);
    let change_pct = round2(((last - first) / first) * 100.0);
    let range_pct = round2(((hi - lo) / lo.max(1e-12)) * 100.0);

    let mut rets = Vec::with_capacity(bars.len().saturating_sub(1));
    for w in bars.windows(2) {
        if w[0].close > 0.0 && w[1].close > 0.0 {
            rets.push((w[1].close / w[0].close).ln());
        }
    }
    let volatility_pct = if rets.len() >= 2 {
        let mean = rets.iter().sum::<f64>() / rets.len() as f64;
        let var = rets
            .iter()
            .map(|r| {
                let d = r - mean;
                d * d
            })
            .sum::<f64>()
            / (rets.len() - 1) as f64;
        round2(var.sqrt() * 100.0)
    } else {
        0.0
    };

    let trend = if change_pct > 0.15 {
        "up"
    } else if change_pct < -0.15 {
        "down"
    } else {
        "sideways"
    };

    SeriesAnalysis {
        bars: bars.len(),
        last: round_dec(last, decimals),
        change_pct,
        range_pct,
        volatility_pct,
        trend: trend.to_string(),
    }
}

fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

pub(crate) fn resample_source_tf(tf: &str) -> Option<(&'static str, usize)> {
    match normalize_timeframe(tf).as_str() {
        "m2" => Some(("m1", 2)),
        "m10" => Some(("m5", 2)),
        "m45" => Some(("m15", 3)),
        "h2" => Some(("h1", 2)),
        "h3" => Some(("h1", 3)),
        "h8" => Some(("h4", 2)),
        "h12" => Some(("h4", 3)),
        _ => None,
    }
}

fn build_series_payload(
    symbol: &str,
    tf: &str,
    source: &str,
    bars: Vec<CandleBar>,
    cached: bool,
    start_ms: i64,
    end_ms: i64,
) -> ForexSeriesData {
    let info = pair_info(symbol);
    let from = format_iso_ms(bars.first().map(|b| b.timestamp).unwrap_or(start_ms));
    let to = format_iso_ms(bars.last().map(|b| b.timestamp).unwrap_or(end_ms));
    let analysis = analyze_series(&bars, info.decimals);
    ForexSeriesData {
        symbol: info.symbol,
        label: info.label,
        timeframe: tf.to_string(),
        decimals: info.decimals,
        source: source.to_string(),
        from,
        to,
        cached,
        bars,
        analysis,
    }
}

fn overlay_live_price(bars: &mut Vec<CandleBar>, live_px: f64, tf: &str, symbol: &str, now_ms: i64) {
    if !live_px.is_finite() || live_px <= 0.0 || bars.is_empty() {
        return;
    }
    let step_ms = timeframe_ms(tf).max(60_000);
    let last = bars.last_mut().expect("non-empty bars");
    // Hyperliquid candles sit on their own UTC grid: if "now" is still inside the last bar's
    // window the live price belongs to it, whatever the session-aligned grid would say.
    if now_ms >= last.timestamp && now_ms < last.timestamp + step_ms {
        last.close = live_px;
        last.high = last.high.max(live_px);
        last.low = last.low.min(live_px);
        return;
    }
    let canon_tf = normalize_timeframe(tf);
    if canon_tf == "w1" || canon_tf == "mn" {
        return;
    }
    let (live_bucket_ms, _) =
        get_bucket_times_for_source(now_ms, tf, Some(symbol), Some(CandleSource::ProprWs));
    if live_bucket_ms > last.timestamp {
        let prev_close = last.close;
        bars.push(CandleBar {
            timestamp: live_bucket_ms,
            open: prev_close,
            high: prev_close.max(live_px),
            low: prev_close.min(live_px),
            close: live_px,
            volume: 0.0,
        });
    }
}

pub(crate) async fn fetch_gate_klines_resampled(
    gate: &GateRestClient,
    symbol: &str,
    tf: &str,
    from_ms: Option<i64>,
    to_ms: Option<i64>,
    limit: usize,
) -> Result<Vec<CandleBar>, String> {
    if let Some((base_tf, mult)) = resample_source_tf(tf) {
        let req_limit = if from_ms.is_some() && to_ms.is_some() {
            limit.saturating_mul(mult)
        } else {
            limit.saturating_mul(mult).min(1000)
        };
        let base_bars = gate
            .fetch_klines(symbol, base_tf, from_ms, to_ms, req_limit)
            .await?;
        let mut aggregated = aggregate_bars(&base_bars, tf, Some(symbol));
        if aggregated.len() > 1 && !base_bars.is_empty() && base_bars[0].timestamp > aggregated[0].timestamp {
            let base_step_ms = timeframe_ms(base_tf).max(60_000);
            if !is_candle_interval_hard_closed(symbol, aggregated[0].timestamp, base_step_ms) {
                aggregated.remove(0);
            }
        }
        Ok(aggregated)
    } else {
        gate.fetch_klines(symbol, tf, from_ms, to_ms, limit).await
    }
}

/// Detects open-market internal gaps of 3+ missing bars in an ascending bar slice
/// while ignoring scheduled market breaks (CME daily break, weekends, exchange closures).
pub fn find_open_market_gaps(
    symbol: &str,
    tf: &str,
    bars: &[CandleBar],
    step_ms: i64,
) -> Vec<(i64, i64)> {
    let canon_tf = normalize_timeframe(tf);
    if bars.len() < 2 || step_ms <= 0 || canon_tf == "w1" || canon_tf == "mn" {
        return Vec::new();
    }
    let gap_threshold = step_ms.saturating_mul(3);
    let probe_step = step_ms.clamp(60_000, 3_600_000);
    let mut gaps = Vec::new();
    for pair in bars.windows(2) {
        let prev_ts = pair[0].timestamp;
        let curr_ts = pair[1].timestamp;
        if curr_ts - prev_ts <= gap_threshold {
            continue;
        }
        let mut cursor = prev_ts + step_ms;
        let mut open_slots = 0usize;
        let mut first_open: Option<i64> = None;
        let mut last_open: Option<i64> = None;
        while cursor < curr_ts {
            if !is_candle_interval_hard_closed(symbol, cursor, step_ms) {
                open_slots += 1;
                if first_open.is_none() {
                    first_open = Some(cursor);
                }
                last_open = Some(cursor);
            }
            cursor += probe_step;
        }
        if open_slots >= 3 {
            if let (Some(f), Some(l)) = (first_open, last_open) {
                let from_ms = (f - step_ms).max(prev_ts);
                let to_ms = (l + step_ms * 2).min(curr_ts);
                if to_ms > from_ms {
                    gaps.push((from_ms, to_ms));
                }
            }
        }
    }
    gaps
}

async fn backfill_gate_internal_gaps(
    cache: &ForexCache,
    candle_db: &CandleDb,
    gate: &GateRestClient,
    symbol: &str,
    tf: &str,
    bars: &[CandleBar],
    step_ms: i64,
    now: i64,
    bypass_cache: bool,
) -> bool {
    let gaps = find_open_market_gaps(symbol, tf, bars, step_ms);
    if gaps.is_empty() {
        return false;
    }
    let mut filled_any = false;
    for &(gap_from, gap_to) in gaps.iter().rev().take(4) {
        let neg_key = format!("gap_empty:gate:{symbol}:{tf}:{gap_from}:{gap_to}");
        if !bypass_cache && cache.get(&neg_key).is_some() {
            continue;
        }
        let gap_limit = (((gap_to - gap_from) / step_ms).max(1) as usize)
            .saturating_add(32)
            .clamp(20, 5000);
        match fetch_gate_klines_resampled(gate, symbol, tf, Some(gap_from), Some(gap_to), gap_limit).await {
            Ok(fetched) => {
                let interior_count = fetched
                    .iter()
                    .filter(|b| b.timestamp > gap_from && b.timestamp < gap_to)
                    .count();
                if !fetched.is_empty() {
                    if let Ok(saved) =
                        candle_db.save_candles_batch_for_source(symbol, tf, "gate", &fetched, now)
                    {
                        if saved > 0 && interior_count > 0 {
                            filled_any = true;
                        }
                    }
                }
                if interior_count == 0 {
                    cache.set(neg_key, serde_json::Value::Bool(true), 30 * 60_000);
                }
            }
            Err(_) => {}
        }
    }
    filled_any
}

pub async fn fetch_forex_series_for_state(
    state: &AppState,
    params: FetchSeriesParams,
) -> Result<ForexSeriesData, String> {
    fetch_series_with_preview(state, params, None).await
}

pub(crate) async fn fetch_series_with_preview(
    state: &AppState,
    mut params: FetchSeriesParams,
    preview: Option<tokio::sync::oneshot::Sender<ForexSeriesData>>,
) -> Result<ForexSeriesData, String> {
    let raw_upper = params.symbol.trim().to_uppercase();
    let norm_src = params
        .source
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "auto".to_string());

    let needs_catalog = get_dynamic_instrument(&raw_upper).is_none()
        && !crate::market::instruments::all_known_pairs()
            .iter()
            .any(|p| p.symbol == raw_upper);
    if needs_catalog {
        let catalog_src = match norm_src.as_str() {
            "propr" => "propr",
            "mt5" => "mt5",
            _ => "gate",
        };
        ensure_source_catalog_loaded(state, catalog_src).await;
    }

    let symbol = resolve_symbol(&params.symbol)
        .ok_or_else(|| format!("Invalid symbol: {}", params.symbol))?;
    params.symbol = symbol.clone();

    let tf = normalize_timeframe(&params.timeframe);
    let explicit_lookback = params.lookback_days.map(|d| d.clamp(1, 3650));
    let lookback_days = explicit_lookback.unwrap_or_else(|| default_lookback_days(&tf));
    let limit = params.limit.unwrap_or(500).clamp(20, 5000);
    let now = now_ms();
    let end_ms = params.before_ts.unwrap_or(now);
    let step_ms = timeframe_ms(&tf).max(60_000);
    let start_ms = end_ms - lookback_days * 86_400_000;

    // 1. Explicit Propr (Hyperliquid candleSnapshot + live mark + CandleDb 'propr' cache)
    if norm_src == "propr" && resolve_hyperliquid_coin_strict(&symbol).is_some() {
        let propr_key = format!(
            "series:propr:{}:{}:{}:{}",
            symbol,
            tf,
            limit,
            params.before_ts.unwrap_or(0)
        );
        if !params.bypass_cache {
            if let Some(hit) = state.forex_cache.get(&propr_key) {
                if let Ok(mut parsed) = serde_json::from_value::<ForexSeriesData>(hit) {
                    parsed.cached = true;
                    return Ok(parsed);
                }
            }
        }
        if let Some(before_ts) = params.before_ts {
            let mut bars = state
                .candle_db
                .query_historical_candles_for_source(
                    &QueryCandlesFilter {
                        symbol: &symbol,
                        timeframe: &tf,
                        from_ts: None,
                        to_ts: None,
                        before_ts: Some(before_ts),
                        limit: Some(limit),
                        now_ms: now,
                    },
                    Some("propr"),
                )
                .unwrap_or_default();
            let mut was_cached = bars.len() >= limit;
            if bars.len() < limit {
                if let Ok(fetched) = crate::propr::fetch_hyperliquid_klines(
                    state,
                    &symbol,
                    &tf,
                    5000,
                    Some(before_ts),
                )
                .await
                {
                    if !fetched.is_empty() {
                        let _ = state.candle_db.save_candles_batch_for_source(
                            &symbol,
                            &tf,
                            "propr",
                            &fetched,
                            now,
                        );
                        let requeried = state
                            .candle_db
                            .query_historical_candles_for_source(
                                &QueryCandlesFilter {
                                    symbol: &symbol,
                                    timeframe: &tf,
                                    from_ts: None,
                                    to_ts: None,
                                    before_ts: Some(before_ts),
                                    limit: Some(limit),
                                    now_ms: now,
                                },
                                Some("propr"),
                            )
                            .unwrap_or_default();
                        if !requeried.is_empty() {
                            bars = requeried;
                            was_cached = false;
                        } else if bars.is_empty() {
                            bars = if fetched.len() > limit {
                                fetched[fetched.len() - limit..].to_vec()
                            } else {
                                fetched
                            };
                            was_cached = false;
                        }
                    }
                }
            }
            if !bars.is_empty() {
                let data = build_series_payload(&symbol, &tf, "propr", bars, was_cached, start_ms, end_ms);
                if let Ok(v) = serde_json::to_value(&data) {
                    state.forex_cache.set(propr_key, v, 6 * 3_600_000);
                }
                return Ok(data);
            }
            return Err(format!("No older Propr candles available for {symbol} {tf}"));
        }

        match crate::propr::fetch_hyperliquid_klines(
            state,
            &symbol,
            &tf,
            limit,
            None,
        )
        .await
        {
            Ok(mut bars) if !bars.is_empty() => {
                if let Some(live_px) = crate::propr::fetch_propr_live_mark(state, &symbol).await {
                    overlay_live_price(&mut bars, live_px, &tf, &symbol, now);
                }
                if let Some(last_bar) = bars.last() {
                    state.feed_hub.seed_from_series_bar(
                        &symbol,
                        &tf,
                        last_bar,
                        CandleSource::ProprWs,
                    );
                }
                let _ = state.candle_db.save_candles_batch_for_source(
                    &symbol,
                    &tf,
                    "propr",
                    &bars,
                    now,
                );
                if bars.len() < limit && explicit_lookback.is_none() {
                    let latest_bar = bars.last().cloned();
                    let requeried = state
                        .candle_db
                        .query_historical_candles_for_source(
                            &QueryCandlesFilter {
                                symbol: &symbol,
                                timeframe: &tf,
                                from_ts: None,
                                to_ts: latest_bar.as_ref().map(|b| b.timestamp),
                                before_ts: None,
                                limit: Some(limit),
                                now_ms: now,
                            },
                            Some("propr"),
                        )
                        .unwrap_or_default();
                    if requeried.len() > bars.len() {
                        bars = requeried;
                        if let Some(lb) = latest_bar {
                            if let Some(last) = bars.last_mut() {
                                if last.timestamp == lb.timestamp {
                                    *last = lb;
                                }
                            }
                        }
                    }
                }
                let data = build_series_payload(&symbol, &tf, "propr", bars, false, start_ms, end_ms);
                if let Ok(v) = serde_json::to_value(&data) {
                    state.forex_cache.set(propr_key, v, 8_000);
                }
                return Ok(data);
            }
            Ok(_) | Err(_) => {
                // Never silently fall back to Gate TradFi CFD bars for an explicit Propr request:
                // serve cached `propr` CandleDb bars (with live mark overlay if available) or error.
                let mut cached_bars = state
                    .candle_db
                    .query_historical_candles_for_source(
                        &QueryCandlesFilter {
                            symbol: &symbol,
                            timeframe: &tf,
                            from_ts: None,
                            to_ts: None,
                            before_ts: None,
                            limit: Some(limit),
                            now_ms: now,
                        },
                        Some("propr"),
                    )
                    .unwrap_or_default();
                if !cached_bars.is_empty() {
                    if let Some(live_px) = crate::propr::fetch_propr_live_mark(state, &symbol).await {
                        overlay_live_price(&mut cached_bars, live_px, &tf, &symbol, now);
                    }
                    if let Some(last_bar) = cached_bars.last() {
                        state.feed_hub.seed_from_series_bar(
                            &symbol,
                            &tf,
                            last_bar,
                            CandleSource::ProprWs,
                        );
                    }
                    return Ok(build_series_payload(
                        &symbol,
                        &tf,
                        "propr",
                        cached_bars,
                        true,
                        start_ms,
                        end_ms,
                    ));
                }
                return Err(format!("No Propr candles available for {symbol} {tf}"));
            }
        }
    }

    // 1b. Explicit Exness Trader API candles (`price_type=bid`, CandleDb 'exness' cache)
    if norm_src == "exness" {
        let exn_key = format!(
            "series:exness:{}:{}:{}:{}",
            symbol,
            tf,
            limit,
            params.before_ts.unwrap_or(0)
        );
        if !params.bypass_cache {
            if let Some(hit) = state.forex_cache.get(&exn_key) {
                if let Ok(mut parsed) = serde_json::from_value::<ForexSeriesData>(hit) {
                    parsed.cached = true;
                    return Ok(parsed);
                }
            }
        }
        let client = state
            .exness_ws
            .get_or_build_client()
            .map_err(|e| format!("Exness unavailable: {e}"))?;
        let exn_tf = crate::exness::market::map_timeframe_to_exness(&tf);
        let req_count = -(limit.min(1000) as i64);
        let fetched = crate::exness::market::fetch_candles(
            &client,
            &symbol,
            exn_tf,
            "bid",
            end_ms,
            req_count,
        )
        .await;
        match fetched {
            Ok(rows) if !rows.is_empty() => {
                let mut bars: Vec<CandleBar> = rows
                    .into_iter()
                    .map(|c| CandleBar {
                        timestamp: c.time_ms,
                        open: c.open,
                        high: c.high,
                        low: c.low,
                        close: c.close,
                        volume: c.volume,
                    })
                    .collect();
                if params.before_ts.is_none() {
                    if let Some(tick) = state.exness_ws.latest_tick(&symbol) {
                        overlay_live_price(&mut bars, tick.bid, &tf, &symbol, now);
                    }
                }
                if let Some(last_bar) = bars.last() {
                    state.feed_hub.seed_from_series_bar(
                        &symbol,
                        &tf,
                        last_bar,
                        CandleSource::ExnessWs,
                    );
                }
                let _ = state.candle_db.save_candles_batch_for_source(
                    &symbol,
                    &tf,
                    "exness",
                    &bars,
                    now,
                );
                let payload = build_series_payload(&symbol, &tf, "exness", bars, false, start_ms, end_ms);
                if let Ok(val) = serde_json::to_value(&payload) {
                    state.forex_cache.set(exn_key, val, 8_000);
                }
                return Ok(payload);
            }
            Ok(_) | Err(_) => {
                let cached_bars = state
                    .candle_db
                    .query_historical_candles_for_source(
                        &QueryCandlesFilter {
                            symbol: &symbol,
                            timeframe: &tf,
                            from_ts: None,
                            to_ts: None,
                            before_ts: params.before_ts,
                            limit: Some(limit),
                            now_ms: now,
                        },
                        Some("exness"),
                    )
                    .unwrap_or_default();
                if !cached_bars.is_empty() {
                    return Ok(build_series_payload(
                        &symbol,
                        &tf,
                        "exness",
                        cached_bars,
                        true,
                        start_ms,
                        end_ms,
                    ));
                }
                return Err(format!("No Exness candles available for {symbol} {tf}"));
            }
        }
    }

    // 2. MT5 primary (explicit `mt5`, or `auto` when MT5 connected for non-crypto)
    let want_mt5 = !is_crypto_symbol(&symbol)
        && (norm_src == "mt5" || (norm_src == "auto" && state.mt5_worker.is_connected()));
    if want_mt5 {
        let mt5_key = format!(
            "series:mt5:{}:{}:{}:{}",
            symbol,
            tf,
            limit,
            params.before_ts.unwrap_or(0)
        );
        if !params.bypass_cache {
            if let Some(hit) = state.forex_cache.get(&mt5_key) {
                if let Ok(mut parsed) = serde_json::from_value::<ForexSeriesData>(hit) {
                    parsed.cached = true;
                    return Ok(parsed);
                }
            }
        }
        let mt5_lookback_ms = if explicit_lookback.is_some() {
            lookback_days * 86_400_000
        } else {
            ((step_ms as f64) * (limit as f64) * 2.5)
                .max((lookback_days * 86_400_000) as f64)
                .max(60.0 * 86_400_000.0)
                .min(10.0 * 365.0 * 86_400_000.0) as i64
        };
        let mt5_start_ms = end_ms - mt5_lookback_ms;

        if let Some(before_ts) = params.before_ts {
            let mut bars = state
                .candle_db
                .query_historical_candles_for_source(
                    &QueryCandlesFilter {
                        symbol: &symbol,
                        timeframe: &tf,
                        from_ts: None,
                        to_ts: None,
                        before_ts: Some(before_ts),
                        limit: Some(limit),
                        now_ms: now,
                    },
                    Some("mt5"),
                )
                .unwrap_or_default();
            let mut was_cached = bars.len() >= limit;
            if bars.len() < limit {
                if let Some((ep, key)) = state.mt5_worker.active_endpoint() {
                    let fetched = state
                        .mt5_worker
                        .mcp_client()
                        .fetch_mt5_klines_before(
                            &ep,
                            &key,
                            &symbol,
                            &tf,
                            mt5_start_ms,
                            before_ts,
                            limit,
                        )
                        .await;
                    if !fetched.is_empty() {
                        let _ = state.candle_db.save_candles_batch_for_source(
                            &symbol,
                            &tf,
                            "mt5",
                            &fetched,
                            now,
                        );
                        let requeried = state
                            .candle_db
                            .query_historical_candles_for_source(
                                &QueryCandlesFilter {
                                    symbol: &symbol,
                                    timeframe: &tf,
                                    from_ts: None,
                                    to_ts: None,
                                    before_ts: Some(before_ts),
                                    limit: Some(limit),
                                    now_ms: now,
                                },
                                Some("mt5"),
                            )
                            .unwrap_or_default();
                        if !requeried.is_empty() {
                            bars = requeried;
                            was_cached = false;
                        } else if bars.is_empty() {
                            bars = fetched;
                            was_cached = false;
                        }
                    }
                }
            }
            if !bars.is_empty() {
                let data = build_series_payload(&symbol, &tf, "mt5", bars, was_cached, mt5_start_ms, end_ms);
                if let Ok(v) = serde_json::to_value(&data) {
                    state.forex_cache.set(mt5_key, v, 24 * 3_600_000);
                }
                return Ok(data);
            }
            if norm_src == "mt5" {
                return Err(format!("No older MT5 candles available for {symbol} {tf}"));
            }
        } else if let Some((ep, key)) = state.mt5_worker.active_endpoint() {
            let mut bars = state
                .mt5_worker
                .mcp_client()
                .fetch_mt5_klines(&ep, &key, &symbol, &tf, mt5_start_ms, end_ms, limit)
                .await;
            if !bars.is_empty() {
                if let Some((_, live_px)) = state
                    .mt5_worker
                    .mcp_client()
                    .fetch_live_tick(&ep, &key, &symbol)
                    .await
                {
                    overlay_live_price(&mut bars, live_px, &tf, &symbol, now);
                }
                let _ = state.candle_db.save_candles_batch_for_source(
                    &symbol,
                    &tf,
                    "mt5",
                    &bars,
                    now,
                );
                if bars.len() < limit && explicit_lookback.is_none() {
                    let latest_bar = bars.last().cloned();
                    let requeried = state
                        .candle_db
                        .query_historical_candles_for_source(
                            &QueryCandlesFilter {
                                symbol: &symbol,
                                timeframe: &tf,
                                from_ts: None,
                                to_ts: latest_bar.as_ref().map(|b| b.timestamp),
                                before_ts: None,
                                limit: Some(limit),
                                now_ms: now,
                            },
                            Some("mt5"),
                        )
                        .unwrap_or_default();
                    if requeried.len() > bars.len() {
                        bars = requeried;
                        if let Some(lb) = latest_bar {
                            if let Some(last) = bars.last_mut() {
                                if last.timestamp == lb.timestamp {
                                    *last = lb;
                                }
                            }
                        }
                    }
                }
                let data = build_series_payload(&symbol, &tf, "mt5", bars, false, mt5_start_ms, end_ms);
                if let Ok(v) = serde_json::to_value(&data) {
                    state.forex_cache.set(mt5_key, v, 5_000);
                }
                return Ok(data);
            }
        }
    }

    // 3. Gate TradFi / Spot (primary or fallback)
    fetch_gate_series(&state.forex_cache, &state.candle_db, &state.gate_rest, params, preview).await
}

pub async fn fetch_forex_series(
    cache: &ForexCache,
    candle_db: &CandleDb,
    gate: &GateRestClient,
    params: FetchSeriesParams,
) -> Result<ForexSeriesData, String> {
    fetch_gate_series(cache, candle_db, gate, params, None).await
}

async fn fetch_gate_series(
    cache: &ForexCache,
    candle_db: &CandleDb,
    gate: &GateRestClient,
    params: FetchSeriesParams,
    preview: Option<tokio::sync::oneshot::Sender<ForexSeriesData>>,
) -> Result<ForexSeriesData, String> {
    let symbol = resolve_symbol(&params.symbol)
        .ok_or_else(|| format!("Invalid symbol: {}", params.symbol))?;
    let tf = normalize_timeframe(&params.timeframe);
    let explicit_lookback = params.lookback_days.map(|d| d.clamp(1, 3650));
    let lookback_days = explicit_lookback.unwrap_or_else(|| default_lookback_days(&tf));
    let limit = params.limit.unwrap_or(500).clamp(20, 5000);
    let cache_key = format!(
        "series:gate:{}:{}:{}:{}:{}",
        symbol,
        tf,
        lookback_days,
        limit,
        params.before_ts.unwrap_or(0)
    );

    if !params.bypass_cache {
        if let Some(hit) = cache.get(&cache_key) {
            if let Ok(mut parsed) = serde_json::from_value::<ForexSeriesData>(hit) {
                parsed.cached = true;
                return Ok(parsed);
            }
        }
    }

    let now = now_ms();
    let end_ms = params.before_ts.unwrap_or(now);
    let step_ms = timeframe_ms(&tf).max(60_000);
    let lookback_ms = if let Some(days) = explicit_lookback {
        days * 86_400_000
    } else {
        let default_ms = lookback_days * 86_400_000;
        let limit_span_ms = (step_ms as f64 * limit as f64 * 2.0).ceil() as i64;
        let min_weekend_span_ms = if !is_crypto_symbol(&symbol) && step_ms < 86_400_000 {
            4 * 86_400_000
        } else {
            0
        };
        default_ms.max(limit_span_ms).max(min_weekend_span_ms)
    };
    let start_ms = end_ms - lookback_ms;
    let query_from_ts = explicit_lookback.map(|_| start_ms);

    let mut bars: Vec<CandleBar>;
    let mut was_cached = false;
    let mut degraded_fallback = false;

    if params.before_ts.is_some() {
        // Historical pagination
        bars = candle_db
            .query_historical_candles_for_source(
                &QueryCandlesFilter {
                    symbol: &symbol,
                    timeframe: &tf,
                    from_ts: None,
                    to_ts: None,
                    before_ts: params.before_ts,
                    limit: Some(limit),
                    now_ms: now,
                },
                Some("gate"),
            )
            .unwrap_or_default();

        if bars.len() < limit {
            match fetch_gate_klines_resampled(gate, &symbol, &tf, Some(start_ms), Some(end_ms), limit).await {
                Ok(fetched) if !fetched.is_empty() => {
                    let _ = candle_db.save_candles_batch_for_source(&symbol, &tf, "gate", &fetched, now);
                    let requeried = candle_db
                        .query_historical_candles_for_source(
                            &QueryCandlesFilter {
                                symbol: &symbol,
                                timeframe: &tf,
                                from_ts: None,
                                to_ts: None,
                                before_ts: params.before_ts,
                                limit: Some(limit),
                                now_ms: now,
                            },
                            Some("gate"),
                        )
                        .unwrap_or_default();
                    bars = if requeried.is_empty() { fetched } else { requeried };
                }
                Ok(_) => {}
                Err(err) => {
                    if bars.is_empty() {
                        return Err(err);
                    }
                    was_cached = true;
                    degraded_fallback = true;
                }
            }
        } else {
            was_cached = true;
        }

        if !degraded_fallback
            && backfill_gate_internal_gaps(
                cache,
                candle_db,
                gate,
                &symbol,
                &tf,
                &bars,
                step_ms,
                now,
                params.bypass_cache,
            )
            .await
        {
            let requeried = candle_db
                .query_historical_candles_for_source(
                    &QueryCandlesFilter {
                        symbol: &symbol,
                        timeframe: &tf,
                        from_ts: None,
                        to_ts: None,
                        before_ts: params.before_ts,
                        limit: Some(limit),
                        now_ms: now,
                    },
                    Some("gate"),
                )
                .unwrap_or_default();
            if !requeried.is_empty() {
                bars = requeried;
                was_cached = false;
            }
        }
    } else {
        // Recent / live series: always fetch latest live bars (gated by RAM cache TTL)
        let mut latest_gate_ts: Option<i64> = None;
        let mut live_err: Option<String> = None;
        match fetch_gate_klines_resampled(gate, &symbol, &tf, None, None, limit.min(450)).await {
            Ok(live_bars) if !live_bars.is_empty() => {
                latest_gate_ts = live_bars.last().map(|b| b.timestamp);
                let _ = candle_db.save_candles_batch_for_source(&symbol, &tf, "gate", &live_bars, now);
            }
            Ok(_) => {}
            Err(e) => {
                live_err = Some(e);
            }
        }

        bars = candle_db
            .query_historical_candles_for_source(
                &QueryCandlesFilter {
                    symbol: &symbol,
                    timeframe: &tf,
                    from_ts: query_from_ts,
                    to_ts: latest_gate_ts,
                    before_ts: None,
                    limit: Some(limit),
                    now_ms: now,
                },
                Some("gate"),
            )
            .unwrap_or_default();

        let closed_now = is_symbol_hard_closed(&symbol, now);
        let stale_window_ms = if closed_now {
            step_ms.saturating_mul(12).max(48 * 3_600_000)
        } else {
            step_ms.saturating_mul(2)
        };
        let is_head_stale = latest_gate_ts.is_none()
            && bars
                .last()
                .map(|b| now - b.timestamp > stale_window_ms)
                .unwrap_or(true);
        let needs_more_history = bars.len() < limit
            && bars
                .first()
                .map(|b| b.timestamp > start_ms + step_ms * 2)
                .unwrap_or(true);

        // Only publish a confirmed live head, never stale DB fallback or a partial cache entry.
        if needs_more_history && latest_gate_ts.is_some() && !bars.is_empty() {
            if let Some(tx) = preview {
                let _ = tx.send(build_series_payload(
                    &symbol, &tf, "gate", bars.clone(), false, start_ms, end_ms,
                ));
            }
        }

        if needs_more_history || is_head_stale {
            let deep_end = if !is_head_stale && latest_gate_ts.is_some() && !bars.is_empty() {
                bars[0].timestamp
            } else {
                end_ms
            };
            if deep_end > start_ms {
                match fetch_gate_klines_resampled(
                    gate,
                    &symbol,
                    &tf,
                    Some(start_ms),
                    Some(deep_end),
                    // The oldest live bar may be included at the range boundary.
                    if deep_end < end_ms { limit.saturating_sub(bars.len()) + 1 } else { limit },
                )
                .await
                {
                    Ok(deep_bars) if !deep_bars.is_empty() => {
                        let _ = candle_db.save_candles_batch_for_source(&symbol, &tf, "gate", &deep_bars, now);
                        let effective_to = latest_gate_ts.or_else(|| deep_bars.last().map(|b| b.timestamp));
                        let requeried = candle_db
                            .query_historical_candles_for_source(
                                &QueryCandlesFilter {
                                    symbol: &symbol,
                                    timeframe: &tf,
                                    from_ts: query_from_ts,
                                    to_ts: effective_to,
                                    before_ts: None,
                                    limit: Some(limit),
                                    now_ms: now,
                                },
                                Some("gate"),
                            )
                            .unwrap_or_default();
                        if !requeried.is_empty() {
                            bars = requeried;
                        } else if bars.is_empty() {
                            bars = if deep_bars.len() > limit {
                                deep_bars[deep_bars.len() - limit..].to_vec()
                            } else {
                                deep_bars
                            };
                        }
                    }
                    Ok(_) => {}
                    Err(e) => {
                        if bars.len() < 20 || params.bypass_cache {
                            return Err(e);
                        }
                        was_cached = true;
                        degraded_fallback = true;
                    }
                }
            }
        }

        if !degraded_fallback
            && backfill_gate_internal_gaps(
                cache,
                candle_db,
                gate,
                &symbol,
                &tf,
                &bars,
                step_ms,
                now,
                params.bypass_cache,
            )
            .await
        {
            let effective_to = latest_gate_ts.or_else(|| bars.last().map(|b| b.timestamp));
            let requeried = candle_db
                .query_historical_candles_for_source(
                    &QueryCandlesFilter {
                        symbol: &symbol,
                        timeframe: &tf,
                        from_ts: query_from_ts,
                        to_ts: effective_to,
                        before_ts: None,
                        limit: Some(limit),
                        now_ms: now,
                    },
                    Some("gate"),
                )
                .unwrap_or_default();
            if !requeried.is_empty() {
                bars = requeried;
            }
        }

        if bars.is_empty() {
            if let Some(err) = live_err {
                return Err(err);
            }
        } else if live_err.is_some() {
            was_cached = true;
            degraded_fallback = true;
        }
    }

    if bars.is_empty() {
        return Err(format!("No market candles available for {symbol} {tf}"));
    }

    let data = build_series_payload(&symbol, &tf, "gate", bars, was_cached, start_ms, end_ms);
    if !degraded_fallback {
        let ttl = if params.before_ts.is_some() {
            24 * 3_600_000
        } else {
            ttl_for_timeframe_ms(&tf)
        };
        if let Ok(v) = serde_json::to_value(&data) {
            cache.set(cache_key, v, ttl);
        }
    }
    Ok(data)
}
