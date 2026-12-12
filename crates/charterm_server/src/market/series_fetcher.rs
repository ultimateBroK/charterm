use crate::db::candle_db::{CandleBar, CandleDb, QueryCandlesFilter};
use crate::market::cache::{now_ms, ttl_for_timeframe_ms, ForexCache};
use crate::market::gate_client::GateRestClient;
use crate::market::instruments::{pair_info, resolve_symbol, round_dec};
use crate::market::schedule::{normalize_timeframe, timeframe_ms};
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

pub fn aggregate_bars(bars: &[CandleBar], target_tf: &str) -> Vec<CandleBar> {
    let step = timeframe_ms(&normalize_timeframe(target_tf));
    if step <= 0 {
        return bars.to_vec();
    }
    let mut buckets: BTreeMap<i64, CandleBar> = BTreeMap::new();
    for bar in bars {
        let bucket_ts = bar.timestamp - bar.timestamp.rem_euclid(step);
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

fn resample_source_tf(tf: &str) -> Option<&'static str> {
    match normalize_timeframe(tf).as_str() {
        "m2" | "m10" => Some("m1"),
        "m45" => Some("m15"),
        "h3" => Some("h1"),
        _ => None,
    }
}

pub async fn fetch_forex_series(
    cache: &ForexCache,
    candle_db: &CandleDb,
    gate: &GateRestClient,
    params: FetchSeriesParams,
) -> Result<ForexSeriesData, String> {
    let symbol = resolve_symbol(&params.symbol)
        .ok_or_else(|| format!("Invalid symbol: {}", params.symbol))?;
    let info = pair_info(&symbol);
    let tf = normalize_timeframe(&params.timeframe);
    let source = params.source.unwrap_or_else(|| "gate".to_string());
    let lookback_days = params
        .lookback_days
        .unwrap_or_else(|| default_lookback_days(&tf))
        .clamp(1, 3650);
    let limit = params.limit.unwrap_or(500).clamp(20, 5000);
    let cache_key = format!(
        "series:{}:{}:{}:{}:{}",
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
    let start_ms = end_ms - lookback_days * 86_400_000;

    let mut bars = candle_db
        .query_historical_candles(&QueryCandlesFilter {
            symbol: &symbol,
            timeframe: &tf,
            from_ts: Some(start_ms),
            to_ts: None,
            before_ts: params.before_ts,
            limit: Some(limit),
            now_ms: now,
        })
        .unwrap_or_default();

    let mut was_cached = !bars.is_empty();
    let stale_threshold_ms = ttl_for_timeframe_ms(&tf) * 2;
    let needs_refresh = params.bypass_cache
        || bars.len() < 30
        || (params.before_ts.is_none()
            && bars
                .last()
                .map(|b| now - b.timestamp > stale_threshold_ms)
                .unwrap_or(true));

    if needs_refresh {
        let fetched_res = if let Some(base_tf) = resample_source_tf(&tf) {
            gate.fetch_klines(&symbol, base_tf, Some(start_ms), Some(end_ms), limit * 3)
                .await
                .map(|base_bars| aggregate_bars(&base_bars, &tf))
        } else {
            gate.fetch_klines(&symbol, &tf, Some(start_ms), Some(end_ms), limit)
                .await
        };
        match fetched_res {
            Ok(fetched) if !fetched.is_empty() => {
                let _ = candle_db.save_candles_batch(&symbol, &tf, &fetched, now);
                bars = if fetched.len() > limit {
                    fetched[fetched.len() - limit..].to_vec()
                } else {
                    fetched
                };
                was_cached = false;
            }
            Ok(_) => {}
            Err(err) => {
                if bars.len() < 20 || params.bypass_cache {
                    return Err(err);
                }
                was_cached = true;
            }
        }
    }

    if bars.is_empty() {
        return Err(format!("No market candles available for {symbol} {tf}"));
    }

    let from = format_iso_ms(bars.first().map(|b| b.timestamp).unwrap_or(start_ms));
    let to = format_iso_ms(bars.last().map(|b| b.timestamp).unwrap_or(end_ms));
    let analysis = analyze_series(&bars, info.decimals);
    let data = ForexSeriesData {
        symbol: info.symbol,
        label: info.label,
        timeframe: tf.clone(),
        decimals: info.decimals,
        source,
        from,
        to,
        cached: was_cached,
        bars,
        analysis,
    };
    if let Ok(v) = serde_json::to_value(&data) {
        cache.set(cache_key, v, ttl_for_timeframe_ms(&tf));
    }
    Ok(data)
}
