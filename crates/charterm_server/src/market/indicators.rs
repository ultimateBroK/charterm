use crate::db::candle_db::CandleBar;
use crate::market::instruments::round_dec;
use charterm_core::support_resistance::{
    compute_local_atr, compute_support_resistance, SrBar, SrMethod, SrOptions,
    SupportResistanceResult,
};
use chrono::DateTime;
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AtrOverlayPoint {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub atr: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AtrBlock {
    pub value: Option<f64>,
    pub pct: Option<f64>,
    pub overlay: Vec<AtrOverlayPoint>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PivotBasis {
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub period: String,
    pub period_key: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PivotLevels {
    pub pivot: f64,
    pub r1: f64,
    pub r2: f64,
    pub r3: f64,
    pub s1: f64,
    pub s2: f64,
    pub s3: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PivotHistorySegment {
    pub period_key: String,
    pub start_ts: i64,
    pub end_ts: i64,
    pub levels: PivotLevels,
    pub basis: PivotHistoryBasis,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PivotHistoryBasis {
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub from_key: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PivotBlock {
    pub method: &'static str,
    pub anchor: String,
    pub pivot: f64,
    pub r1: f64,
    pub r2: f64,
    pub r3: f64,
    pub s1: f64,
    pub s2: f64,
    pub s3: f64,
    pub basis: PivotBasis,
    pub history: Vec<PivotHistorySegment>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TimeValuePoint {
    pub time: i64,
    pub value: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayVwapBlock {
    pub vwap: Vec<TimeValuePoint>,
    pub upper_band: Vec<TimeValuePoint>,
    pub lower_band: Vec<TimeValuePoint>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayEmaBlock {
    pub ema89: Vec<TimeValuePoint>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskIndicatorSuite {
    pub vwap: DisplayVwapBlock,
    pub ema: DisplayEmaBlock,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskSeriesIndicators {
    pub atr: AtrBlock,
    pub pivot: Option<PivotBlock>,
    pub sr: SupportResistanceResult,
    pub suite: DeskIndicatorSuite,
}

/// Mirrors `resolvePivotAnchor` (lib/forex/indicators/pivot-points.ts) / Pine Auto:
/// <=15m -> daily, other intraday -> weekly, d1 -> monthly.
fn auto_pivot_anchor(timeframe: &str) -> &'static str {
    match timeframe {
        "m1" | "m2" | "m3" | "m5" | "m10" | "m15" => "daily",
        "m30" | "m45" | "h1" | "h2" | "h3" | "h4" => "weekly",
        _ => "monthly",
    }
}

/// Period key with the same +2h session shift as the TS `dayKey`/`weekKey`/`monthKey`
/// (22:00 UTC = NY 17:00 close rolls into the next period), so server and client
/// pivot segments share identical `periodKey` values.
fn period_key_for_ts(ts_ms: i64, anchor: &str) -> String {
    let Some(dt) = DateTime::from_timestamp_millis(ts_ms + 2 * 3_600_000) else {
        return "unknown".to_string();
    };
    match anchor {
        "weekly" => {
            use chrono::Datelike;
            let iso = dt.iso_week();
            format!("{:04}-W{:02}", iso.year(), iso.week())
        }
        "monthly" => dt.format("%Y-%m").to_string(),
        _ => dt.format("%Y-%m-%d").to_string(),
    }
}

fn compute_fib_levels(high: f64, low: f64, close: f64, decimals: u32) -> PivotLevels {
    let p = (high + low + close) / 3.0;
    let range = (high - low).max(0.0);
    PivotLevels {
        pivot: round_dec(p, decimals),
        r1: round_dec(p + 0.382 * range, decimals),
        r2: round_dec(p + 0.618 * range, decimals),
        r3: round_dec(p + 1.000 * range, decimals),
        s1: round_dec(p - 0.382 * range, decimals),
        s2: round_dec(p - 0.618 * range, decimals),
        s3: round_dec(p - 1.000 * range, decimals),
    }
}

struct PeriodOhlc {
    start_ts: i64,
    end_ts: i64,
    high: f64,
    low: f64,
    close: f64,
}

fn compute_fibonacci_pivots(
    bars: &[CandleBar],
    timeframe: &str,
    decimals: u32,
) -> Option<PivotBlock> {
    if bars.len() < 4 {
        return None;
    }
    let anchor = auto_pivot_anchor(timeframe);
    let mut grouped: BTreeMap<String, PeriodOhlc> = BTreeMap::new();
    for bar in bars {
        let key = period_key_for_ts(bar.timestamp, anchor);
        grouped
            .entry(key)
            .and_modify(|e| {
                e.start_ts = e.start_ts.min(bar.timestamp);
                e.end_ts = e.end_ts.max(bar.timestamp);
                e.high = e.high.max(bar.high);
                e.low = e.low.min(bar.low);
                e.close = bar.close;
            })
            .or_insert(PeriodOhlc {
                start_ts: bar.timestamp,
                end_ts: bar.timestamp,
                high: bar.high,
                low: bar.low,
                close: bar.close,
            });
    }
    let entries: Vec<(String, PeriodOhlc)> = grouped.into_iter().collect();
    if entries.len() < 2 {
        return None;
    }
    let mut history = Vec::new();
    for pair in entries.windows(2) {
        let (prev_key, prev) = &pair[0];
        let (curr_key, curr) = &pair[1];
        let levels = compute_fib_levels(prev.high, prev.low, prev.close, decimals);
        history.push(PivotHistorySegment {
            period_key: curr_key.clone(),
            start_ts: curr.start_ts / 1000,
            end_ts: curr.end_ts / 1000,
            levels,
            basis: PivotHistoryBasis {
                high: round_dec(prev.high, decimals),
                low: round_dec(prev.low, decimals),
                close: round_dec(prev.close, decimals),
                from_key: prev_key.clone(),
            },
        });
    }
    let latest = history.last()?.clone();
    Some(PivotBlock {
        method: "fibonacci",
        anchor: anchor.to_string(),
        pivot: latest.levels.pivot,
        r1: latest.levels.r1,
        r2: latest.levels.r2,
        r3: latest.levels.r3,
        s1: latest.levels.s1,
        s2: latest.levels.s2,
        s3: latest.levels.s3,
        basis: PivotBasis {
            high: latest.basis.high,
            low: latest.basis.low,
            close: latest.basis.close,
            period: anchor.to_string(),
            period_key: latest.basis.from_key,
        },
        history,
    })
}

fn compute_display_ema89(bars: &[CandleBar], decimals: u32) -> DisplayEmaBlock {
    const PERIOD: usize = 89;
    let mut out = Vec::new();
    if bars.len() < PERIOD {
        return DisplayEmaBlock { ema89: out };
    }
    let k = 2.0 / (PERIOD as f64 + 1.0);
    let mut ema = bars[..PERIOD].iter().map(|b| b.close).sum::<f64>() / PERIOD as f64;
    out.push(TimeValuePoint {
        time: bars[PERIOD - 1].timestamp / 1000,
        value: round_dec(ema, decimals),
    });
    for b in &bars[PERIOD..] {
        ema = (b.close - ema) * k + ema;
        out.push(TimeValuePoint {
            time: b.timestamp / 1000,
            value: round_dec(ema, decimals),
        });
    }
    DisplayEmaBlock { ema89: out }
}

fn compute_daily_anchored_vwap(bars: &[CandleBar], decimals: u32) -> DisplayVwapBlock {
    let mut vwap = Vec::with_capacity(bars.len());
    let mut upper_band = Vec::with_capacity(bars.len());
    let mut lower_band = Vec::with_capacity(bars.len());

    let mut cur_day = String::new();
    let mut sum_pv = 0.0;
    let mut sum_v = 0.0;
    let mut sum_pv2 = 0.0;

    for b in bars {
        let day = period_key_for_ts(b.timestamp, "daily");
        if day != cur_day {
            cur_day = day;
            sum_pv = 0.0;
            sum_v = 0.0;
            sum_pv2 = 0.0;
        }
        let tp = (b.high + b.low + b.close) / 3.0;
        let v = if b.volume > 0.0 { b.volume } else { 1.0 };
        sum_pv += tp * v;
        sum_pv2 += tp * tp * v;
        sum_v += v;
        let mean = sum_pv / sum_v.max(1e-9);
        let variance = (sum_pv2 / sum_v.max(1e-9) - mean * mean).max(0.0);
        let std_dev = variance.sqrt();
        let t_sec = b.timestamp / 1000;
        vwap.push(TimeValuePoint {
            time: t_sec,
            value: round_dec(mean, decimals),
        });
        upper_band.push(TimeValuePoint {
            time: t_sec,
            value: round_dec(mean + std_dev, decimals),
        });
        lower_band.push(TimeValuePoint {
            time: t_sec,
            value: round_dec(mean - std_dev, decimals),
        });
    }
    DisplayVwapBlock {
        vwap,
        upper_band,
        lower_band,
    }
}

pub fn build_desk_series_indicators(
    bars: &[CandleBar],
    timeframe: &str,
    decimals: u32,
) -> DeskSeriesIndicators {
    let sr_bars: Vec<SrBar> = bars
        .iter()
        .map(|b| SrBar {
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
        })
        .collect();

    let mut overlay = Vec::with_capacity(bars.len());
    let mut latest_atr = None;
    for i in 0..sr_bars.len() {
        let a = if i >= 14 {
            Some(round_dec(compute_local_atr(&sr_bars[..=i], 14), decimals))
        } else {
            None
        };
        if a.is_some() {
            latest_atr = a;
        }
        overlay.push(AtrOverlayPoint { atr: a });
    }
    let last_close = bars.last().map(|b| b.close).unwrap_or(0.0);
    let pct = match (latest_atr, last_close > 0.0) {
        (Some(a), true) => Some(((a / last_close) * 10_000.0).round() / 100.0),
        _ => None,
    };

    let sr = compute_support_resistance(
        &sr_bars,
        &SrOptions {
            swing_length: 5,
            decimals,
            max_levels: 3,
            cluster_pct: 0.0008,
            method: SrMethod::AioPattern,
        },
    );
    let pivot = compute_fibonacci_pivots(bars, timeframe, decimals);

    DeskSeriesIndicators {
        atr: AtrBlock {
            value: latest_atr,
            pct,
            overlay,
        },
        pivot,
        sr,
        suite: DeskIndicatorSuite {
            vwap: compute_daily_anchored_vwap(bars, decimals),
            ema: compute_display_ema89(bars, decimals),
        },
    }
}
