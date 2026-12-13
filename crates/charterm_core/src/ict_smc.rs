use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::ffi::CString;
use std::os::raw::c_char;

use crate::ffi_binary::BAR_STRIDE;

#[derive(Debug, Clone)]
pub struct IctBar {
    pub timestamp: f64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: Option<f64>,
}

#[derive(Debug, Clone)]
pub struct IctSmcOptions {
    pub swing_length: usize,
    pub decimals: u32,
    pub close_break: bool,
    pub include_liquidity: bool,
    pub include_premium_discount: bool,
    pub fvg_mitigation_close: bool,
}

impl Default for IctSmcOptions {
    fn default() -> Self {
        Self {
            swing_length: 5,
            decimals: 5,
            close_break: true,
            include_liquidity: true,
            include_premium_discount: true,
            fvg_mitigation_close: false,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctSwingPoint {
    pub index: usize,
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub level: f64,
    pub time: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctStructureEvent {
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub direction: &'static str,
    pub level: f64,
    pub swing_index: usize,
    pub broken_index: usize,
    pub displacement: bool,
    pub has_fvg: bool,
    pub time: String,
    pub broken_time: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctFvgZone {
    pub direction: &'static str,
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub top: f64,
    pub bottom: f64,
    pub ce: f64,
    pub index: usize,
    pub mitigated: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mitigated_index: Option<usize>,
    pub inversion: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub inversion_index: Option<usize>,
    pub qualified: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gap_atr: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub impulse_atr: Option<f64>,
    pub time: String,
    pub timestamp: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mitigated_time: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mitigated_timestamp: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctOrderBlockZone {
    pub direction: &'static str,
    pub top: f64,
    pub bottom: f64,
    pub mean_threshold: f64,
    pub body_top: f64,
    pub body_bottom: f64,
    pub index: usize,
    pub status: &'static str,
    pub is_breaker: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub strength_pct: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mitigated_index: Option<usize>,
    pub time: String,
    pub timestamp: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mitigated_time: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mitigated_timestamp: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctLiquidityPool {
    pub direction: &'static str,
    pub side: &'static str,
    pub pattern: &'static str,
    pub level: f64,
    pub start_index: usize,
    pub end_index: usize,
    pub swept: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub swept_index: Option<usize>,
    pub time: String,
    pub timestamp: f64,
    pub end_time: String,
    pub end_timestamp: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub swept_time: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub swept_timestamp: Option<f64>,
    pub members: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctDrawOnLiquidityItem {
    pub side: &'static str,
    pub level: f64,
    pub description: String,
    pub distance_pct: f64,
}

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct IctDrawOnLiquidity {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bsl: Option<IctDrawOnLiquidityItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ssl: Option<IctDrawOnLiquidityItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctPremiumDiscountLevels {
    pub ote618: f64,
    pub ote705: f64,
    pub ote79: f64,
    pub fib382: f64,
    pub fib50: f64,
    pub fib618: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctPremiumDiscount {
    pub dealing_range_high: f64,
    pub dealing_range_low: f64,
    pub equilibrium: f64,
    pub position: f64,
    pub zone: &'static str,
    pub impulse: &'static str,
    pub levels: IctPremiumDiscountLevels,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub high_swing_index: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub low_swing_index: Option<usize>,
    pub method: &'static str,
}

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct IctNearestLevels {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub support: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resistance: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctExtremes {
    pub low: f64,
    pub high: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IctSmcResult {
    pub swings: Vec<IctSwingPoint>,
    pub structure: Vec<IctStructureEvent>,
    pub fvg: Vec<IctFvgZone>,
    pub order_blocks: Vec<IctOrderBlockZone>,
    pub nearest_levels: IctNearestLevels,
    pub draw_on_liquidity: IctDrawOnLiquidity,
    pub swing_length: usize,
    pub bars: usize,
    pub liquidity: Vec<IctLiquidityPool>,
    pub premium_discount: Option<IctPremiumDiscount>,
    pub extremes: IctExtremes,
}

/// Hardware fast rounding to `decimals` (clamped 0..=10).
/// Guards against non-finite inputs and `val * 10^d` overflow. Note: rare
/// exact `.xx5` IEEE-754 float midpoints can differ by 1 ULP-step vs JS `toFixed`.
#[inline]
pub(crate) fn round_dec(val: f64, decimals: u32) -> f64 {
    if !val.is_finite() {
        return val;
    }
    let factor = 10f64.powi(decimals.min(10) as i32);
    let scaled = val * factor;
    if !scaled.is_finite() {
        return val;
    }
    let r = scaled.round() / factor;
    if r == 0.0 {
        0.0
    } else {
        r
    }
}

pub fn format_iso_utc(ts_ms: f64) -> String {
    let ms = if ts_ms.is_finite() {
        ts_ms.trunc().clamp(-8.64e15, 8.64e15) as i64
    } else {
        0
    };
    let total_secs = ms.div_euclid(1000);
    let millis = ms.rem_euclid(1000);
    let days = total_secs.div_euclid(86_400);
    let sec_of_day = total_secs.rem_euclid(86_400);
    let hour = sec_of_day / 3600;
    let minute = (sec_of_day % 3600) / 60;
    let second = sec_of_day % 60;

    // Howard Hinnant civil_from_days
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if month <= 2 { y + 1 } else { y };

    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        year, month, day, hour, minute, second, millis
    )
}

fn detect_swings_ict(bars: &[IctBar], swing_length: usize) -> Vec<IctSwingPoint> {
    let l = swing_length.max(1);
    let n = bars.len();
    if n <= l.saturating_mul(2) {
        return Vec::new();
    }

    let mut points: Vec<IctSwingPoint> = Vec::new();
    for i in l..(n - l) {
        let bar = &bars[i];
        let mut is_high = true;
        let mut is_low = true;
        for j in (i - l)..=(i + l) {
            if j == i {
                continue;
            }
            if bars[j].high > bar.high {
                is_high = false;
            }
            if bars[j].low < bar.low {
                is_low = false;
            }
        }

        let candidate = if is_high {
            Some(IctSwingPoint {
                index: i,
                kind: "high",
                level: bar.high,
                time: format_iso_utc(bar.timestamp),
            })
        } else if is_low {
            Some(IctSwingPoint {
                index: i,
                kind: "low",
                level: bar.low,
                time: format_iso_utc(bar.timestamp),
            })
        } else {
            None
        };

        if let Some(p) = candidate {
            if let Some(last) = points.last_mut() {
                if last.kind == p.kind {
                    if (p.kind == "high" && p.level >= last.level)
                        || (p.kind == "low" && p.level <= last.level)
                    {
                        *last = p;
                    }
                    continue;
                }
            }
            points.push(p);
        }
    }

    points
}

fn find_break(
    bars: &[IctBar],
    from_index: usize,
    level: f64,
    dir_up: bool,
    close_break: bool,
) -> Option<usize> {
    for (i, b) in bars.iter().enumerate().skip(from_index + 1) {
        if dir_up {
            let v = if close_break { b.close } else { b.high };
            if v > level {
                return Some(i);
            }
        } else {
            let v = if close_break { b.close } else { b.low };
            if v < level {
                return Some(i);
            }
        }
    }
    None
}

fn check_displacement_and_fvg(
    bars: &[IctBar],
    break_index: usize,
    ranges: &[f64],
    bull: bool,
) -> (bool, bool) {
    let Some(b) = bars.get(break_index) else {
        return (false, false);
    };

    let lookback_start = break_index.saturating_sub(10);
    let lookback_slice = &ranges[lookback_start..break_index];
    let avg_range = if !lookback_slice.is_empty() {
        lookback_slice.iter().sum::<f64>() / (lookback_slice.len() as f64)
    } else {
        ranges[break_index]
    };

    let bar_range = b.high - b.low;
    let bar_body = (b.close - b.open).abs();
    let body_ratio = if bar_range > 0.0 {
        bar_body / bar_range
    } else {
        0.0
    };

    let is_displacement = if avg_range > 0.0 {
        bar_range >= avg_range * 1.25 && body_ratio >= 0.5
    } else {
        body_ratio >= 0.6
    };

    let mut has_fvg = false;
    if break_index >= 1 && break_index + 1 < bars.len() {
        let prev = &bars[break_index - 1];
        let next = &bars[break_index + 1];
        if (bull && prev.high < next.low) || (!bull && prev.low > next.high) {
            has_fvg = true;
        }
    }
    if !has_fvg && break_index >= 2 {
        let prev = &bars[break_index - 2];
        let next = &bars[break_index];
        if (bull && prev.high < next.low) || (!bull && prev.low > next.high) {
            has_fvg = true;
        }
    }

    (is_displacement, has_fvg)
}

fn detect_bos_choch_ict(
    bars: &[IctBar],
    swings: &[IctSwingPoint],
    close_break: bool,
    decimals: u32,
) -> Vec<IctStructureEvent> {
    if swings.len() < 4 || bars.len() < 4 {
        return Vec::new();
    }

    let ranges: Vec<f64> = bars.iter().map(|b| b.high - b.low).collect();
    let mut events: Vec<IctStructureEvent> = Vec::new();
    let mut key_to_idx: HashMap<String, usize> = HashMap::new();

    let mut push_dedup = |evt: IctStructureEvent| {
        let key = format!("{}:{}:{}", evt.kind, evt.direction, evt.level);
        if let Some(&idx) = key_to_idx.get(&key) {
            if evt.broken_index > events[idx].broken_index {
                events[idx] = evt;
            }
        } else {
            let idx = events.len();
            key_to_idx.insert(key, idx);
            events.push(evt);
        }
    };

    for i in 3..swings.len() {
        let s0 = &swings[i - 3];
        let s1 = &swings[i - 2];
        let s2 = &swings[i - 1];
        let s3 = &swings[i];

        if s0.kind == "low" && s1.kind == "high" && s2.kind == "low" && s3.kind == "high" {
            if s0.level < s2.level && s1.level < s3.level {
                let level = s1.level;
                if let Some(broken) = find_break(bars, s2.index, level, true, close_break) {
                    let (displacement, has_fvg) =
                        check_displacement_and_fvg(bars, broken, &ranges, true);
                    push_dedup(IctStructureEvent {
                        kind: "bos",
                        direction: "bull",
                        level: round_dec(level, decimals),
                        swing_index: s1.index,
                        broken_index: broken,
                        displacement,
                        has_fvg,
                        time: s1.time.clone(),
                        broken_time: format_iso_utc(bars[broken].timestamp),
                    });
                }
            }
            if s3.level > s1.level && s2.level < s0.level {
                let level = s1.level;
                if let Some(broken) = find_break(bars, s2.index, level, true, close_break) {
                    let (displacement, has_fvg) =
                        check_displacement_and_fvg(bars, broken, &ranges, true);
                    let kind = if displacement && has_fvg {
                        "mss"
                    } else {
                        "choch"
                    };
                    push_dedup(IctStructureEvent {
                        kind,
                        direction: "bull",
                        level: round_dec(level, decimals),
                        swing_index: s1.index,
                        broken_index: broken,
                        displacement,
                        has_fvg,
                        time: s1.time.clone(),
                        broken_time: format_iso_utc(bars[broken].timestamp),
                    });
                }
            }
        }

        if s0.kind == "high" && s1.kind == "low" && s2.kind == "high" && s3.kind == "low" {
            if s0.level > s2.level && s1.level > s3.level {
                let level = s1.level;
                if let Some(broken) = find_break(bars, s2.index, level, false, close_break) {
                    let (displacement, has_fvg) =
                        check_displacement_and_fvg(bars, broken, &ranges, false);
                    push_dedup(IctStructureEvent {
                        kind: "bos",
                        direction: "bear",
                        level: round_dec(level, decimals),
                        swing_index: s1.index,
                        broken_index: broken,
                        displacement,
                        has_fvg,
                        time: s1.time.clone(),
                        broken_time: format_iso_utc(bars[broken].timestamp),
                    });
                }
            }
            if s3.level < s1.level && s2.level > s0.level {
                let level = s1.level;
                if let Some(broken) = find_break(bars, s2.index, level, false, close_break) {
                    let (displacement, has_fvg) =
                        check_displacement_and_fvg(bars, broken, &ranges, false);
                    let kind = if displacement && has_fvg {
                        "mss"
                    } else {
                        "choch"
                    };
                    push_dedup(IctStructureEvent {
                        kind,
                        direction: "bear",
                        level: round_dec(level, decimals),
                        swing_index: s1.index,
                        broken_index: broken,
                        displacement,
                        has_fvg,
                        time: s1.time.clone(),
                        broken_time: format_iso_utc(bars[broken].timestamp),
                    });
                }
            }
        }
    }

    events.sort_by(|a, b| b.broken_index.cmp(&a.broken_index));
    events.truncate(12);
    events
}

fn compute_causal_atr_series(bars: &[IctBar], period: usize) -> Vec<f64> {
    let n = bars.len();
    let mut out = vec![0.0; n];
    if n == 0 {
        return out;
    }
    let mut rolling = (bars[0].high - bars[0].low).max(0.0);
    out[0] = rolling;
    for i in 1..n {
        let c = &bars[i];
        let prev_close = bars[i - 1].close;
        let tr = (c.high - c.low)
            .max((c.high - prev_close).abs())
            .max((c.low - prev_close).abs());
        rolling = if i < period {
            (rolling * (i as f64) + tr) / ((i + 1) as f64)
        } else {
            (rolling * ((period - 1) as f64) + tr) / (period as f64)
        };
        out[i] = rolling;
    }
    out
}

fn detect_fvg_ict(bars: &[IctBar], decimals: u32, close_method: bool) -> Vec<IctFvgZone> {
    if bars.len() < 3 {
        return Vec::new();
    }
    let atr_series = compute_causal_atr_series(bars, 14);
    let mut zones: Vec<IctFvgZone> = Vec::new();

    for i in 1..(bars.len() - 1) {
        let prev = &bars[i - 1];
        let cur = &bars[i];
        let next = &bars[i + 1];
        let bullish = cur.close > cur.open;
        let bearish = cur.close < cur.open;
        let atr = atr_series[i];
        let mid_range = cur.high - cur.low;
        let mid_body_ratio = if mid_range > 0.0 {
            (cur.close - cur.open).abs() / mid_range
        } else {
            0.0
        };

        if bullish && prev.high < next.low {
            let top = next.low;
            let bottom = prev.high;
            let gap = top - bottom;
            let ce = (top + bottom) * 0.5;
            let qualified = bars.len() >= 14
                && atr > 0.0
                && gap >= 0.25 * atr
                && mid_range >= 0.85 * atr
                && mid_body_ratio >= 0.5;
            let mut mitigated = false;
            let mut mitigated_index: Option<usize> = None;
            let mut inversion = false;
            let mut inversion_index: Option<usize> = None;

            for (j, b) in bars.iter().enumerate().skip(i + 2) {
                if !mitigated {
                    let hit = if close_method {
                        b.close <= top
                    } else {
                        b.low <= top
                    };
                    if hit {
                        mitigated = true;
                        mitigated_index = Some(j);
                    }
                }
                if b.close < bottom {
                    inversion = true;
                    inversion_index = Some(j);
                    break;
                }
            }

            zones.push(IctFvgZone {
                direction: "bull",
                kind: "bisi",
                top: round_dec(top, decimals),
                bottom: round_dec(bottom, decimals),
                ce: round_dec(ce, decimals),
                index: i,
                mitigated,
                mitigated_index,
                inversion,
                inversion_index,
                qualified,
                gap_atr: if atr > 0.0 {
                    Some(round_dec(gap / atr, 2))
                } else {
                    None
                },
                impulse_atr: if atr > 0.0 {
                    Some(round_dec(mid_range / atr, 2))
                } else {
                    None
                },
                time: format_iso_utc(cur.timestamp),
                timestamp: cur.timestamp,
                mitigated_time: mitigated_index.map(|idx| format_iso_utc(bars[idx].timestamp)),
                mitigated_timestamp: mitigated_index.map(|idx| bars[idx].timestamp),
            });
        } else if bearish && prev.low > next.high {
            let top = prev.low;
            let bottom = next.high;
            let gap = top - bottom;
            let ce = (top + bottom) * 0.5;
            let qualified = bars.len() >= 14
                && atr > 0.0
                && gap >= 0.25 * atr
                && mid_range >= 0.85 * atr
                && mid_body_ratio >= 0.5;
            let mut mitigated = false;
            let mut mitigated_index: Option<usize> = None;
            let mut inversion = false;
            let mut inversion_index: Option<usize> = None;

            for (j, b) in bars.iter().enumerate().skip(i + 2) {
                if !mitigated {
                    let hit = if close_method {
                        b.close >= bottom
                    } else {
                        b.high >= bottom
                    };
                    if hit {
                        mitigated = true;
                        mitigated_index = Some(j);
                    }
                }
                if b.close > top {
                    inversion = true;
                    inversion_index = Some(j);
                    break;
                }
            }

            zones.push(IctFvgZone {
                direction: "bear",
                kind: "sibi",
                top: round_dec(top, decimals),
                bottom: round_dec(bottom, decimals),
                ce: round_dec(ce, decimals),
                index: i,
                mitigated,
                mitigated_index,
                inversion,
                inversion_index,
                qualified,
                gap_atr: if atr > 0.0 {
                    Some(round_dec(gap / atr, 2))
                } else {
                    None
                },
                impulse_atr: if atr > 0.0 {
                    Some(round_dec(mid_range / atr, 2))
                } else {
                    None
                },
                time: format_iso_utc(cur.timestamp),
                timestamp: cur.timestamp,
                mitigated_time: mitigated_index.map(|idx| format_iso_utc(bars[idx].timestamp)),
                mitigated_timestamp: mitigated_index.map(|idx| bars[idx].timestamp),
            });
        }
    }

    zones.sort_by(|a, b| {
        a.mitigated
            .cmp(&b.mitigated)
            .then_with(|| {
                if !a.mitigated {
                    b.qualified.cmp(&a.qualified)
                } else {
                    std::cmp::Ordering::Equal
                }
            })
            .then_with(|| b.index.cmp(&a.index))
    });
    zones.truncate(14);
    zones
}

fn find_opposing_candle_index(
    bars: &[IctBar],
    swing_index: usize,
    break_index: usize,
    opposing_bear: bool,
) -> usize {
    for j in (swing_index + 1..break_index).rev() {
        let c = &bars[j];
        if opposing_bear && c.close < c.open {
            return j;
        }
        if !opposing_bear && c.close > c.open {
            return j;
        }
    }

    if opposing_bear {
        let mut ob_index = break_index - 1;
        let mut min_low = f64::INFINITY;
        for (j, c) in bars
            .iter()
            .enumerate()
            .take(break_index)
            .skip(swing_index + 1)
        {
            if c.low < min_low {
                min_low = c.low;
                ob_index = j;
            }
        }
        return ob_index;
    }

    let mut ob_index = break_index - 1;
    let mut max_high = f64::NEG_INFINITY;
    for (j, c) in bars
        .iter()
        .enumerate()
        .take(break_index)
        .skip(swing_index + 1)
    {
        if c.high > max_high {
            max_high = c.high;
            ob_index = j;
        }
    }
    ob_index
}

fn resolve_ob_status(
    bars: &[IctBar],
    from: usize,
    bull: bool,
    top: f64,
    bottom: f64,
    mean_threshold: f64,
) -> (&'static str, bool, Option<usize>) {
    let mut touched = false;
    let mut mitigated_index: Option<usize> = None;

    for (i, b) in bars.iter().enumerate().skip(from + 1) {
        if bull {
            if b.low <= top {
                touched = true;
                if mitigated_index.is_none() {
                    mitigated_index = Some(i);
                }
            }
            if b.close < mean_threshold {
                return ("breaker", true, Some(i));
            }
        } else {
            if b.high >= bottom {
                touched = true;
                if mitigated_index.is_none() {
                    mitigated_index = Some(i);
                }
            }
            if b.close > mean_threshold {
                return ("breaker", true, Some(i));
            }
        }
    }

    (
        if touched { "mitigated" } else { "active" },
        false,
        mitigated_index,
    )
}

fn volume_strength(bars: &[IctBar], break_index: usize) -> Option<f64> {
    let lookback = 10usize.min(break_index);
    if lookback < 1 {
        return None;
    }
    let break_vol = bars[break_index].volume.unwrap_or(0.0);
    if !break_vol.is_finite() || break_vol <= 0.0 {
        return None;
    }
    let mut sum = 0.0;
    let mut count = 0usize;
    for b in &bars[(break_index - lookback)..break_index] {
        if let Some(v) = b.volume {
            if v.is_finite() && v > 0.0 {
                sum += v;
                count += 1;
            }
        }
    }
    if count == 0 {
        return None;
    }
    let avg = sum / (count as f64);
    Some(round_dec((break_vol / avg) * 100.0, 1))
}

fn detect_order_blocks_ict(
    bars: &[IctBar],
    swings: &[IctSwingPoint],
    decimals: u32,
) -> Vec<IctOrderBlockZone> {
    let mut blocks: Vec<IctOrderBlockZone> = Vec::new();
    let mut seen_ob_index: HashSet<usize> = HashSet::new();

    for sh in swings.iter().filter(|s| s.kind == "high") {
        for i in (sh.index + 1)..bars.len() {
            if bars[i].close > sh.level {
                let ob_index = find_opposing_candle_index(bars, sh.index, i, true);
                if ob_index >= bars.len() {
                    break;
                }
                let ob = &bars[ob_index];
                let top = ob.high;
                let bottom = ob.low;
                let body_top = ob.open.max(ob.close);
                let body_bottom = ob.open.min(ob.close);
                let mean_threshold = (ob.open + ob.close) * 0.5;
                let (status, is_breaker, mitigated_index) =
                    resolve_ob_status(bars, i, true, top, bottom, mean_threshold);

                if seen_ob_index.insert(ob_index) {
                    blocks.push(IctOrderBlockZone {
                        direction: "bull",
                        top: round_dec(top, decimals),
                        bottom: round_dec(bottom, decimals),
                        mean_threshold: round_dec(mean_threshold, decimals),
                        body_top: round_dec(body_top, decimals),
                        body_bottom: round_dec(body_bottom, decimals),
                        index: ob_index,
                        status,
                        is_breaker,
                        strength_pct: volume_strength(bars, i),
                        mitigated_index,
                        time: format_iso_utc(ob.timestamp),
                        timestamp: ob.timestamp,
                        mitigated_time: mitigated_index
                            .map(|idx| format_iso_utc(bars[idx].timestamp)),
                        mitigated_timestamp: mitigated_index.map(|idx| bars[idx].timestamp),
                    });
                }
                break;
            }
        }
    }

    for sl in swings.iter().filter(|s| s.kind == "low") {
        for i in (sl.index + 1)..bars.len() {
            if bars[i].close < sl.level {
                let ob_index = find_opposing_candle_index(bars, sl.index, i, false);
                if ob_index >= bars.len() {
                    break;
                }
                let ob = &bars[ob_index];
                let top = ob.high;
                let bottom = ob.low;
                let body_top = ob.open.max(ob.close);
                let body_bottom = ob.open.min(ob.close);
                let mean_threshold = (ob.open + ob.close) * 0.5;
                let (status, is_breaker, mitigated_index) =
                    resolve_ob_status(bars, i, false, top, bottom, mean_threshold);

                if seen_ob_index.insert(ob_index) {
                    blocks.push(IctOrderBlockZone {
                        direction: "bear",
                        top: round_dec(top, decimals),
                        bottom: round_dec(bottom, decimals),
                        mean_threshold: round_dec(mean_threshold, decimals),
                        body_top: round_dec(body_top, decimals),
                        body_bottom: round_dec(body_bottom, decimals),
                        index: ob_index,
                        status,
                        is_breaker,
                        strength_pct: volume_strength(bars, i),
                        mitigated_index,
                        time: format_iso_utc(ob.timestamp),
                        timestamp: ob.timestamp,
                        mitigated_time: mitigated_index
                            .map(|idx| format_iso_utc(bars[idx].timestamp)),
                        mitigated_timestamp: mitigated_index.map(|idx| bars[idx].timestamp),
                    });
                }
                break;
            }
        }
    }

    let rank = |s: &str| match s {
        "active" => 0u8,
        "breaker" => 1,
        "mitigated" => 2,
        _ => 3,
    };
    blocks.sort_by(|a, b| rank(a.status).cmp(&rank(b.status)).then_with(|| b.index.cmp(&a.index)));
    blocks.truncate(10);
    blocks
}

fn detect_liquidity_ict(
    bars: &[IctBar],
    swings: &[IctSwingPoint],
    decimals: u32,
) -> Vec<IctLiquidityPool> {
    if bars.len() < 2 || swings.len() < 2 {
        return Vec::new();
    }
    let max_h = bars.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let min_l = bars.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);
    let total_range = max_h - min_l;
    let pip_range = total_range * 0.01;
    if !(pip_range > 0.0) {
        return Vec::new();
    }

    let mut pools: Vec<IctLiquidityPool> = Vec::new();
    let mut used: HashSet<usize> = HashSet::new();

    for kind in ["high", "low"] {
        let candidates: Vec<&IctSwingPoint> = swings.iter().filter(|s| s.kind == kind).collect();
        for i in 0..candidates.len() {
            let a = candidates[i];
            if used.contains(&a.index) {
                continue;
            }
            let mut group = vec![a];
            for &b in candidates.iter().skip(i + 1) {
                if used.contains(&b.index) {
                    continue;
                }
                if (b.level - a.level).abs() <= pip_range {
                    group.push(b);
                }
            }
            if group.len() < 2 {
                continue;
            }
            for g in &group {
                used.insert(g.index);
            }

            let avg = group.iter().map(|g| g.level).sum::<f64>() / (group.len() as f64);
            let start_index = group.iter().map(|g| g.index).min().unwrap_or(0);
            let end_index = group.iter().map(|g| g.index).max().unwrap_or(0);
            let mut swept = false;
            let mut swept_index: Option<usize> = None;

            for (k, b) in bars.iter().enumerate().skip(end_index + 1) {
                if (kind == "high" && b.high >= avg) || (kind == "low" && b.low <= avg) {
                    swept = true;
                    swept_index = Some(k);
                    break;
                }
            }

            pools.push(IctLiquidityPool {
                direction: if kind == "high" { "bear" } else { "bull" },
                side: if kind == "high" { "buy_side" } else { "sell_side" },
                pattern: if kind == "high" { "eqh" } else { "eql" },
                level: round_dec(avg, decimals),
                start_index,
                end_index,
                swept,
                swept_index,
                time: format_iso_utc(bars[start_index].timestamp),
                timestamp: bars[start_index].timestamp,
                end_time: format_iso_utc(bars[end_index].timestamp),
                end_timestamp: bars[end_index].timestamp,
                swept_time: swept_index.map(|idx| format_iso_utc(bars[idx].timestamp)),
                swept_timestamp: swept_index.map(|idx| bars[idx].timestamp),
                members: group.len(),
            });
        }
    }

    pools.sort_by(|a, b| a.swept.cmp(&b.swept).then_with(|| b.end_index.cmp(&a.end_index)));
    pools.truncate(10);
    pools
}

fn identify_draw_on_liquidity(
    last_price: f64,
    pools: &[IctLiquidityPool],
    decimals: u32,
) -> IctDrawOnLiquidity {
    if !(last_price > 0.0) {
        return IctDrawOnLiquidity::default();
    }

    let mut bsl_pools: Vec<&IctLiquidityPool> = pools
        .iter()
        .filter(|p| !p.swept && p.side == "buy_side" && p.level > last_price)
        .collect();
    bsl_pools.sort_by(|a, b| a.level.total_cmp(&b.level));

    let mut ssl_pools: Vec<&IctLiquidityPool> = pools
        .iter()
        .filter(|p| !p.swept && p.side == "sell_side" && p.level < last_price)
        .collect();
    ssl_pools.sort_by(|a, b| b.level.total_cmp(&a.level));

    let prec = decimals.min(10) as usize;
    let bsl = bsl_pools.first().map(|p| IctDrawOnLiquidityItem {
        side: "buy_side",
        level: p.level,
        description: format!(
            "BSL ({} ×{}) @ {:.prec$}",
            p.pattern.to_uppercase(),
            p.members,
            p.level,
            prec = prec
        ),
        distance_pct: round_dec(((p.level - last_price) / last_price) * 100.0, 3),
    });

    let ssl = ssl_pools.first().map(|p| IctDrawOnLiquidityItem {
        side: "sell_side",
        level: p.level,
        description: format!(
            "SSL ({} ×{}) @ {:.prec$}",
            p.pattern.to_uppercase(),
            p.members,
            p.level,
            prec = prec
        ),
        distance_pct: round_dec(((last_price - p.level) / last_price) * 100.0, 3),
    });

    IctDrawOnLiquidity { bsl, ssl }
}

fn compute_premium_discount(
    bars: &[IctBar],
    swings: &[IctSwingPoint],
    decimals: u32,
) -> Option<IctPremiumDiscount> {
    if bars.is_empty() {
        return None;
    }
    let last = bars[bars.len() - 1].close;
    let last_high = swings.iter().rfind(|s| s.kind == "high");
    let last_low = swings.iter().rfind(|s| s.kind == "low");

    let mut high: f64;
    let mut low: f64;
    let mut high_swing_index: Option<usize> = None;
    let mut low_swing_index: Option<usize> = None;
    let mut method: &'static str = "lookback_hl";
    let impulse: &'static str;

    if let (Some(lh), Some(ll)) = (last_high, last_low) {
        high = lh.level;
        low = ll.level;
        high_swing_index = Some(lh.index);
        low_swing_index = Some(ll.index);
        impulse = if lh.index > ll.index { "up" } else { "down" };
        if high < low {
            std::mem::swap(&mut high, &mut low);
            std::mem::swap(&mut high_swing_index, &mut low_swing_index);
        }
        if high > low {
            method = "recent_swings";
        }
    } else {
        high = bars.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
        low = bars.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);
        let mid = bars[bars.len() / 2].close;
        impulse = if last >= mid { "up" } else { "down" };
    }

    if !(high > low) {
        return None;
    }

    let range = high - low;
    let eq = low + range * 0.5;
    let position = (last - low) / range;
    let zone = if last > eq + range * 0.02 {
        "premium"
    } else if last < eq - range * 0.02 {
        "discount"
    } else {
        "equilibrium"
    };

    let from_low = |pct: f64| low + range * pct;
    let ote = |pct: f64| {
        if impulse == "up" {
            high - range * pct
        } else {
            low + range * pct
        }
    };

    Some(IctPremiumDiscount {
        dealing_range_high: round_dec(high, decimals),
        dealing_range_low: round_dec(low, decimals),
        equilibrium: round_dec(eq, decimals),
        position: round_dec(position, 4),
        zone,
        impulse,
        levels: IctPremiumDiscountLevels {
            ote618: round_dec(ote(0.618), decimals),
            ote705: round_dec(ote(0.705), decimals),
            ote79: round_dec(ote(0.79), decimals),
            fib382: round_dec(from_low(0.382), decimals),
            fib50: round_dec(eq, decimals),
            fib618: round_dec(from_low(0.618), decimals),
        },
        high_swing_index,
        low_swing_index,
        method,
    })
}

pub fn analyze_ict_smc(bars: &[IctBar], opts: &IctSmcOptions) -> IctSmcResult {
    let highest_high = if bars.is_empty() {
        0.0
    } else {
        bars.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max)
    };
    let lowest_low = if bars.is_empty() {
        0.0
    } else {
        bars.iter().map(|b| b.low).fold(f64::INFINITY, f64::min)
    };

    let swings = detect_swings_ict(bars, opts.swing_length);
    let structure = detect_bos_choch_ict(bars, &swings, opts.close_break, opts.decimals);
    let fvg = detect_fvg_ict(bars, opts.decimals, opts.fvg_mitigation_close);
    let order_blocks = detect_order_blocks_ict(bars, &swings, opts.decimals);
    let liquidity = if opts.include_liquidity {
        detect_liquidity_ict(bars, &swings, opts.decimals)
    } else {
        Vec::new()
    };
    let premium_discount = if opts.include_premium_discount {
        compute_premium_discount(bars, &swings, opts.decimals)
    } else {
        None
    };

    let last = bars.last().map(|b| b.close).unwrap_or(0.0);
    let mut supports: Vec<f64> = Vec::new();
    let mut resistances: Vec<f64> = Vec::new();

    for o in order_blocks.iter().filter(|o| o.status != "invalidated") {
        if o.direction == "bull" && o.bottom < last {
            supports.push(o.bottom);
            supports.push(o.mean_threshold);
        }
        if o.direction == "bear" && o.top > last {
            resistances.push(o.top);
            resistances.push(o.mean_threshold);
        }
    }

    for z in &fvg {
        if !z.mitigated {
            if z.direction == "bull" && z.bottom < last {
                supports.push(z.bottom);
                supports.push(z.ce);
            }
            if z.direction == "bear" && z.top > last {
                resistances.push(z.top);
                resistances.push(z.ce);
            }
        } else if z.inversion {
            if z.direction == "bear" && z.top < last {
                supports.push(z.top);
            }
            if z.direction == "bull" && z.bottom > last {
                resistances.push(z.bottom);
            }
        }
    }

    for liq in liquidity.iter().filter(|l| !l.swept) {
        if liq.side == "sell_side" && liq.level < last {
            supports.push(liq.level);
        }
        if liq.side == "buy_side" && liq.level > last {
            resistances.push(liq.level);
        }
    }

    supports.sort_by(|a, b| b.total_cmp(a));
    resistances.sort_by(|a, b| a.total_cmp(b));

    let draw_on_liquidity = identify_draw_on_liquidity(last, &liquidity, opts.decimals);
    let swing_start = swings.len().saturating_sub(20);

    IctSmcResult {
        swings: swings[swing_start..].to_vec(),
        structure,
        fvg,
        order_blocks,
        nearest_levels: IctNearestLevels {
            support: supports.first().copied(),
            resistance: resistances.first().copied(),
        },
        draw_on_liquidity,
        swing_length: opts.swing_length,
        bars: bars.len(),
        liquidity,
        premium_discount,
        extremes: IctExtremes {
            low: lowest_low,
            high: highest_high,
        },
    }
}

#[no_mangle]
pub unsafe extern "C" fn charterm_ict_smc_binary(
    bars_ptr: *const f64,
    bar_count: usize,
    swing_length: usize,
    decimals: u32,
    flags: u32,
) -> *mut c_char {
    if bars_ptr.is_null() {
        return CString::new("{\"error\":\"Null bars buffer\"}")
            .unwrap_or_default()
            .into_raw();
    }
    let opts = IctSmcOptions {
        swing_length: if swing_length == 0 { 5 } else { swing_length },
        decimals: decimals.min(10),
        close_break: (flags & 1) != 0,
        include_liquidity: (flags & 2) != 0,
        include_premium_discount: (flags & 4) != 0,
        fvg_mitigation_close: (flags & 8) != 0,
    };
    let bars = if bar_count == 0 {
        Vec::new()
    } else {
        let total = match bar_count.checked_mul(BAR_STRIDE) {
            Some(n) if n.checked_mul(std::mem::size_of::<f64>()).is_some_and(|b| b <= isize::MAX as usize) => n,
            _ => {
                return CString::new("{\"error\":\"Bar count overflow\"}")
                    .unwrap_or_default()
                    .into_raw()
            }
        };
        let flat = std::slice::from_raw_parts(bars_ptr, total);
        let mut out = Vec::with_capacity(bar_count);
        for (idx, c) in flat.chunks_exact(BAR_STRIDE).enumerate() {
            if !c[1].is_finite() || !c[2].is_finite() || !c[3].is_finite() || !c[4].is_finite() {
                return CString::new("{\"error\":\"Non-finite OHLC value\"}")
                    .unwrap_or_default()
                    .into_raw();
            }
            out.push(IctBar {
                timestamp: if c[0].is_finite() { c[0] } else { idx as f64 },
                open: c[1],
                high: c[2],
                low: c[3],
                close: c[4],
                volume: if c[5].is_finite() { Some(c[5]) } else { None },
            });
        }
        out
    };
    let res = analyze_ict_smc(&bars, &opts);
    match serde_json::to_string(&res) {
        Ok(s) => CString::new(s)
            .unwrap_or_else(|_| {
                CString::new("{\"error\":\"Interior NUL byte in serialized result\"}")
                    .unwrap_or_default()
            })
            .into_raw(),
        Err(e) => {
            let err =
                serde_json::json!({ "error": format!("Serialization failed: {}", e) }).to_string();
            CString::new(err).unwrap_or_default().into_raw()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::charterm_free_string;
    use std::ffi::CStr;

    fn zigzag_bars(n: usize) -> Vec<IctBar> {
        let base_ts = 1_782_864_000_000.0; // 2026-07-01T00:00:00.000Z
        let mut bars = Vec::with_capacity(n);
        let mut c = 10.0;
        for i in 0..n {
            c += if i % 8 < 4 { 0.15 } else { -0.12 };
            if i == 10 || i == 18 {
                c = 11.5;
            }
            if i == 12 || i == 20 {
                c = 9.5;
            }
            bars.push(IctBar {
                timestamp: base_ts + (i as f64) * 3_600_000.0,
                open: c - 0.05,
                high: c + 0.2,
                low: c - 0.2,
                close: c,
                volume: Some(100.0),
            });
        }
        bars
    }

    #[test]
    fn formats_iso_utc_timestamps_accurately() {
        assert_eq!(
            format_iso_utc(1_782_864_000_000.0),
            "2026-07-01T00:00:00.000Z"
        );
        assert_eq!(format_iso_utc(0.0), "1970-01-01T00:00:00.000Z");
        assert_eq!(format_iso_utc(f64::NAN), "1970-01-01T00:00:00.000Z");
    }

    #[test]
    fn detects_swings_fvg_ob_liquidity_and_pd_on_zigzag() {
        let bars = zigzag_bars(50);
        let opts = IctSmcOptions {
            swing_length: 2,
            decimals: 2,
            ..Default::default()
        };
        let res = analyze_ict_smc(&bars, &opts);
        assert_eq!(res.bars, 50);
        assert!(!res.swings.is_empty());
        assert!(res.extremes.high > res.extremes.low);
        assert!(res.premium_discount.is_some());
    }

    #[test]
    fn handles_empty_and_flat_bars_and_binary_ffi_rejects_null() {
        let empty = analyze_ict_smc(&[], &IctSmcOptions::default());
        assert_eq!(empty.bars, 0);
        assert!(empty.premium_discount.is_none());

        let flat = vec![
            IctBar {
                timestamp: 1_700_000_000_000.0,
                open: 1.1,
                high: 1.1,
                low: 1.1,
                close: 1.1,
                volume: None,
            };
            20
        ];
        let flat_res = analyze_ict_smc(&flat, &IctSmcOptions::default());
        assert_eq!(flat_res.bars, 20);
        assert!(flat_res.premium_discount.is_none());
        assert!(flat_res.liquidity.is_empty());

        let null_ptr = unsafe { charterm_ict_smc_binary(std::ptr::null(), 10, 5, 5, 0b111) };
        let null_json = unsafe { CStr::from_ptr(null_ptr).to_str().unwrap().to_owned() };
        unsafe { charterm_free_string(null_ptr) };
        assert!(null_json.contains("\"error\""));
    }
}
