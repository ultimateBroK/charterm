use std::cmp::Ordering;
use std::collections::HashSet;
use std::ffi::CString;
use std::os::raw::c_char;

use serde::Serialize;

use crate::ffi_binary::BAR_STRIDE;
use crate::market_structure::round_dec;

#[derive(Debug, Clone, Copy)]
pub struct SrBar {
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SrMethod {
    AioPattern,
    SwingCluster,
}

#[derive(Debug, Clone, Copy)]
pub struct SrOptions {
    pub swing_length: usize,
    pub decimals: u32,
    pub max_levels: usize,
    pub cluster_pct: f64,
    pub method: SrMethod,
}

impl Default for SrOptions {
    fn default() -> Self {
        Self {
            swing_length: 5,
            decimals: 5,
            max_levels: 3,
            cluster_pct: 0.0008,
            method: SrMethod::AioPattern,
        }
    }
}

#[derive(Debug, Clone, Copy)]
pub struct SrReactionMetrics {
    pub reaction_count: usize,
    pub opposite_count: usize,
    pub is_flip: bool,
    pub has_strong_wick: bool,
    pub max_wick_ratio: f64,
    pub departure_atr: f64,
    pub slice_through_count: usize,
    pub recency_bars: usize,
    pub first_reaction_index: usize,
    pub chopped: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SupportResistanceLevel {
    pub price: f64,
    pub kind: &'static str,
    pub touches: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub zone_high: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub zone_low: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub index: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pattern: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_flip: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_major_swing: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_strong_wick: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub departure_atr: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub slice_through_count: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chopped: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SupportResistanceResult {
    pub supports: Vec<f64>,
    pub resistances: Vec<f64>,
    pub method: &'static str,
    pub swing_length: usize,
    pub levels: Vec<SupportResistanceLevel>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum LevelKind {
    Support,
    Resistance,
}

impl LevelKind {
    fn as_str(self) -> &'static str {
        match self {
            LevelKind::Support => "support",
            LevelKind::Resistance => "resistance",
        }
    }
}

#[inline]
fn cmp_f64_asc(a: f64, b: f64) -> Ordering {
    a.total_cmp(&b)
}

#[inline]
fn cmp_f64_desc(a: f64, b: f64) -> Ordering {
    b.total_cmp(&a)
}

pub fn compute_local_atr(bars: &[SrBar], period: usize) -> f64 {
    let n = bars.len();
    if n < 2 || period == 0 {
        return 0.0;
    }
    let start = n.saturating_sub(period.saturating_mul(3)).max(1);
    let mut trs = Vec::with_capacity(n - start);
    for i in start..n {
        let cur = bars[i];
        let prev = bars[i - 1];
        let tr = (cur.high - cur.low)
            .max((cur.high - prev.close).abs())
            .max((cur.low - prev.close).abs());
        if tr.is_finite() && tr > 0.0 {
            trs.push(tr);
        }
    }
    if trs.is_empty() {
        return 0.0;
    }
    let slice_start = trs.len().saturating_sub(period);
    let slice = &trs[slice_start..];
    slice.iter().sum::<f64>() / slice.len() as f64
}

pub fn evaluate_sr_zone_reactions(
    bars: &[SrBar],
    zone_low: f64,
    zone_high: f64,
    kind: &str,
    atr_ref: Option<f64>,
    origin_index: usize,
) -> SrReactionMetrics {
    let n = bars.len();
    if n < 5 {
        return SrReactionMetrics {
            reaction_count: 0,
            opposite_count: 0,
            is_flip: false,
            has_strong_wick: false,
            max_wick_ratio: 0.0,
            departure_atr: 0.0,
            slice_through_count: 0,
            recency_bars: 0,
            first_reaction_index: origin_index,
            chopped: false,
        };
    }

    let lo = zone_low.min(zone_high);
    let hi = zone_low.max(zone_high);
    let raw_last_close = bars[n - 1].close;
    let last_close = if raw_last_close != 0.0 {
        raw_last_close
    } else {
        1.0
    };
    let local_atr = compute_local_atr(bars, 14);
    let atr = match atr_ref {
        Some(v) if v.is_finite() && v > 0.0 => v,
        _ if local_atr > 0.0 => local_atr,
        _ => ((hi - lo) * 1.5).max(last_close * 0.001),
    };

    let touch_tol = atr * 0.16;
    let break_pad = atr * 0.18;
    let cooldown: isize = 4;
    let start_idx = n.saturating_sub(320);

    let mut slice_through_count = 0usize;
    let mut last_slice_idx: isize = -1;
    let mut last_res_idx: isize = -cooldown;
    let mut last_sup_idx: isize = -cooldown;

    let mut res_count = 0usize;
    let mut sup_count = 0usize;
    let mut res_strong_wick = false;
    let mut sup_strong_wick = false;
    let mut res_max_wick_ratio = 0.0f64;
    let mut sup_max_wick_ratio = 0.0f64;
    let mut res_max_dep = 0.0f64;
    let mut sup_max_dep = 0.0f64;
    let mut first_res_idx: isize = -1;
    let mut first_sup_idx: isize = -1;
    let mut last_res_react_idx: isize = -1;
    let mut last_sup_react_idx: isize = -1;

    for i in start_idx..n {
        let b = bars[i];
        let prev_close = if i > start_idx {
            bars[i - 1].close
        } else {
            b.open
        };
        let crossed_up =
            (prev_close < lo - break_pad || b.open < lo - break_pad * 0.5) && b.close > hi + break_pad;
        let crossed_down =
            (prev_close > hi + break_pad || b.open > hi + break_pad * 0.5) && b.close < lo - break_pad;
        if crossed_up || crossed_down {
            slice_through_count += 1;
            last_slice_idx = i as isize;
        }

        let bar_range = b.high - b.low;

        // Resistance test
        if b.high >= lo - touch_tol
            && b.low <= hi + touch_tol
            && b.close <= hi + break_pad
            && (i as isize) - last_res_idx >= cooldown
        {
            let upper_wick = b.high - b.open.max(b.close);
            let wick_ratio = if bar_range > 0.0 {
                upper_wick / bar_range
            } else {
                0.0
            };
            let is_wick_reject = bar_range > 0.0
                && wick_ratio >= 0.35
                && upper_wick >= atr * 0.25
                && b.close <= hi + touch_tol * 0.5;
            let mut max_drop = 0.0f64;
            let pivot_top = b.high.min(hi);
            let end_k = (n - 1).min(i + 14);
            for fk in &bars[(i + 1)..=end_k] {
                if fk.close > hi + break_pad {
                    break;
                }
                let drop = (pivot_top - fk.low) / atr;
                if drop > max_drop {
                    max_drop = drop;
                }
            }
            if max_drop >= 0.65 || is_wick_reject {
                last_res_idx = i as isize;
                res_count += 1;
                if is_wick_reject {
                    res_strong_wick = true;
                }
                if wick_ratio > res_max_wick_ratio {
                    res_max_wick_ratio = wick_ratio;
                }
                if max_drop > res_max_dep {
                    res_max_dep = max_drop;
                }
                if first_res_idx == -1 {
                    first_res_idx = i as isize;
                }
                last_res_react_idx = i as isize;
            }
        }

        // Support test
        if b.low <= hi + touch_tol
            && b.high >= lo - touch_tol
            && b.close >= lo - break_pad
            && (i as isize) - last_sup_idx >= cooldown
        {
            let lower_wick = b.open.min(b.close) - b.low;
            let wick_ratio = if bar_range > 0.0 {
                lower_wick / bar_range
            } else {
                0.0
            };
            let is_wick_reject = bar_range > 0.0
                && wick_ratio >= 0.35
                && lower_wick >= atr * 0.25
                && b.close >= lo - touch_tol * 0.5;
            let mut max_rally = 0.0f64;
            let pivot_bot = b.low.max(lo);
            let end_k = (n - 1).min(i + 14);
            for fk in &bars[(i + 1)..=end_k] {
                if fk.close < lo - break_pad {
                    break;
                }
                let rally = (fk.high - pivot_bot) / atr;
                if rally > max_rally {
                    max_rally = rally;
                }
            }
            if max_rally >= 0.65 || is_wick_reject {
                last_sup_idx = i as isize;
                sup_count += 1;
                if is_wick_reject {
                    sup_strong_wick = true;
                }
                if wick_ratio > sup_max_wick_ratio {
                    sup_max_wick_ratio = wick_ratio;
                }
                if max_rally > sup_max_dep {
                    sup_max_dep = max_rally;
                }
                if first_sup_idx == -1 {
                    first_sup_idx = i as isize;
                }
                last_sup_react_idx = i as isize;
            }
        }
    }

    let is_res = kind == "resistance";
    let reaction_count = if is_res { res_count } else { sup_count };
    let opposite_count = if is_res { sup_count } else { res_count };
    let has_strong_wick = if is_res {
        res_strong_wick
    } else {
        sup_strong_wick
    };
    let max_wick_ratio = round_dec(
        if is_res {
            res_max_wick_ratio
        } else {
            sup_max_wick_ratio
        },
        3,
    );
    let departure_atr = round_dec(if is_res { res_max_dep } else { sup_max_dep }, 2);
    let last_active_idx = if is_res {
        last_res_react_idx
    } else {
        last_sup_react_idx
    };
    let last_opp_idx = if is_res {
        last_sup_react_idx
    } else {
        last_res_react_idx
    };
    let first_active_idx = if is_res { first_res_idx } else { first_sup_idx };
    let first_opp_idx = if is_res { first_sup_idx } else { first_res_idx };

    let is_flip = opposite_count >= 1
        && (reaction_count >= 1
            || (last_slice_idx > last_opp_idx && slice_through_count <= 2));
    let first_reaction_index = if first_active_idx >= 0 {
        first_active_idx as usize
    } else if first_opp_idx >= 0 {
        first_opp_idx as usize
    } else {
        origin_index
    };
    let recency_bars = if last_active_idx >= 0 {
        n - 1 - last_active_idx as usize
    } else {
        n - 1 - origin_index.min(n - 1)
    };
    let chopped = (slice_through_count >= 3 && reaction_count <= slice_through_count)
        || (slice_through_count >= 2 && reaction_count == 0 && !is_flip);

    SrReactionMetrics {
        reaction_count,
        opposite_count,
        is_flip,
        has_strong_wick,
        max_wick_ratio,
        departure_atr,
        slice_through_count,
        recency_bars,
        first_reaction_index,
        chopped,
    }
}

#[derive(Debug, Clone, Copy)]
struct SrSwingPoint {
    index: usize,
    is_high: bool,
    level: f64,
}

fn find_swing_points(bars: &[SrBar], swing_length: usize) -> Vec<SrSwingPoint> {
    let n = bars.len();
    let span = swing_length.saturating_mul(2).saturating_add(1);
    if swing_length == 0 || n < span {
        return Vec::new();
    }

    let mut out = Vec::new();
    for i in swing_length..(n - swing_length) {
        let bar = bars[i];
        let mut is_high = true;
        let mut is_low = true;
        for j in (i - swing_length)..=(i + swing_length) {
            if j == i {
                continue;
            }
            if bars[j].high >= bar.high {
                is_high = false;
            }
            if bars[j].low <= bar.low {
                is_low = false;
            }
        }
        if is_high {
            out.push(SrSwingPoint {
                index: i,
                is_high: true,
                level: bar.high,
            });
        } else if is_low {
            out.push(SrSwingPoint {
                index: i,
                is_high: false,
                level: bar.low,
            });
        }
    }
    out
}

#[derive(Debug, Clone, Copy)]
struct SwingClusterInput {
    level: f64,
    band_low: f64,
    band_high: f64,
    index: usize,
    is_major: bool,
}

#[derive(Debug, Clone, Copy)]
struct SwingClusterOutput {
    price: f64,
    touches: usize,
    zone_low: f64,
    zone_high: f64,
    first_index: usize,
    is_major_swing: bool,
}

fn cluster_levels(
    points: &[SwingClusterInput],
    threshold: f64,
    is_high_side: bool,
    max_band_width: f64,
) -> Vec<SwingClusterOutput> {
    if points.is_empty() {
        return Vec::new();
    }
    let mut sorted = points.to_vec();
    sorted.sort_by(|a, b| cmp_f64_asc(a.level, b.level));

    struct ClusterAcc {
        sum: f64,
        count: usize,
        anchor: f64,
        min_band_low: f64,
        max_band_high: f64,
        first_index: usize,
        is_major_swing: bool,
    }

    let mut clusters: Vec<ClusterAcc> = Vec::new();
    for pt in sorted {
        let matched = clusters.last_mut().filter(|last| {
            (pt.level - last.sum / last.count as f64).abs() <= threshold
                && (pt.level - last.anchor).abs() <= threshold * 1.6
        });
        if let Some(last) = matched {
            last.sum += pt.level;
            last.count += 1;
            if pt.band_low < last.min_band_low {
                last.min_band_low = pt.band_low;
            }
            if pt.band_high > last.max_band_high {
                last.max_band_high = pt.band_high;
            }
            if pt.index < last.first_index {
                last.first_index = pt.index;
            }
            if pt.is_major {
                last.is_major_swing = true;
            }
        } else {
            clusters.push(ClusterAcc {
                sum: pt.level,
                count: 1,
                anchor: pt.level,
                min_band_low: pt.band_low,
                max_band_high: pt.band_high,
                first_index: pt.index,
                is_major_swing: pt.is_major,
            });
        }
    }

    let mut out: Vec<SwingClusterOutput> = clusters
        .into_iter()
        .map(|c| {
            let zone_high = if is_high_side {
                c.max_band_high
            } else {
                c.max_band_high.min(c.min_band_low + max_band_width)
            };
            let zone_low = if !is_high_side {
                c.min_band_low
            } else {
                c.min_band_low.max(c.max_band_high - max_band_width)
            };
            SwingClusterOutput {
                price: c.sum / c.count as f64,
                touches: c.count,
                zone_low: zone_low.min(zone_high),
                zone_high: zone_low.max(zone_high),
                first_index: c.first_index,
                is_major_swing: c.is_major_swing,
            }
        })
        .collect();
    out.sort_by(|a, b| b.touches.cmp(&a.touches));
    out
}

#[inline]
fn no_recent_in(flags: &[bool], end_inclusive: usize, lookback: usize) -> bool {
    let start = end_inclusive.saturating_sub(lookback.saturating_sub(1));
    for flag in &flags[start..=end_inclusive] {
        if *flag {
            return false;
        }
    }
    true
}

#[derive(Debug, Clone, Copy)]
struct AioZone {
    index: usize,
    kind: LevelKind,
    pattern: &'static str,
    zone_high: f64,
    zone_low: f64,
    cross_level: f64,
}

fn detect_aio_sr_zones(bars: &[SrBar]) -> Vec<AioZone> {
    let n = bars.len();
    if n < 5 {
        return Vec::new();
    }
    let mut r2_flags = vec![false; n];
    let mut s2_flags = vec![false; n];
    let mut zones = Vec::new();

    for i in 4..n {
        let b0 = bars[i];
        let b1 = bars[i - 1];
        let b2 = bars[i - 2];
        let b3 = bars[i - 3];
        let b4 = bars[i - 4];

        let range2 = b2.high - b2.low;
        let body1 = (b1.close - b1.open).abs();
        let max_h34 = b3.high.max(b4.high);
        let min_l34 = b3.low.min(b4.low);
        let range34 = max_h34 - min_l34;
        let body_open2 = (b1.close - b2.open).abs();

        // Resistance
        let raw_r2 = range34 > 0.0 && b0.high < min_l34 - range34 && body_open2 > range34 * 2.0;
        let r2 = raw_r2 && no_recent_in(&r2_flags, i - 1, 4);
        r2_flags[i] = r2;

        let raw_r1 = range2 > 0.0 && b0.high < b2.low - range2 && body1 > range2 * 2.0;
        let r1 = raw_r1 && no_recent_in(&r2_flags, i, 4);

        // Support
        let raw_s2 = range34 > 0.0 && b0.low > max_h34 + range34 && body_open2 > range34 * 2.0;
        let s2 = raw_s2 && no_recent_in(&s2_flags, i - 1, 4);
        s2_flags[i] = s2;

        let raw_s1 = range2 > 0.0 && b0.low > b2.high - range2 && body1 > range2 * 2.0;
        let s1 = raw_s1 && no_recent_in(&s2_flags, i, 4);

        if r1 {
            zones.push(AioZone {
                index: i,
                kind: LevelKind::Resistance,
                pattern: "r1",
                zone_high: b2.high,
                zone_low: b2.low,
                cross_level: b2.high,
            });
        }
        if r2 {
            zones.push(AioZone {
                index: i,
                kind: LevelKind::Resistance,
                pattern: "r2",
                zone_high: max_h34,
                zone_low: min_l34,
                cross_level: max_h34,
            });
        }
        if s1 {
            zones.push(AioZone {
                index: i,
                kind: LevelKind::Support,
                pattern: "s1",
                zone_high: b2.high,
                zone_low: b2.low,
                cross_level: b2.low,
            });
        }
        if s2 {
            zones.push(AioZone {
                index: i,
                kind: LevelKind::Support,
                pattern: "s2",
                zone_high: max_h34,
                zone_low: min_l34,
                cross_level: min_l34,
            });
        }
    }

    zones
}

fn is_zone_active(zone: &AioZone, bars: &[SrBar]) -> bool {
    for b in bars.iter().skip(zone.index + 1) {
        if zone.kind == LevelKind::Resistance && b.close > zone.cross_level {
            return false;
        }
        if zone.kind == LevelKind::Support && b.close < zone.cross_level {
            return false;
        }
    }
    true
}

fn compute_aio_sr(
    bars: &[SrBar],
    decimals: u32,
    max_levels: usize,
    active_only: bool,
) -> SupportResistanceResult {
    let last = bars.last().map(|b| b.close).unwrap_or(0.0);
    let atr = compute_local_atr(bars, 14);
    let max_band = if atr > 0.0 { atr * 1.15 } else { f64::INFINITY };

    let mut zones = detect_aio_sr_zones(bars);
    if active_only {
        zones.retain(|z| is_zone_active(z, bars));
    }

    struct AuditedAio {
        z: AioZone,
        zone_low: f64,
        zone_high: f64,
        price: f64,
        metrics: Option<SrReactionMetrics>,
        rank_score: f64,
    }

    let audit_and_rank = |kind: LevelKind| -> Vec<AuditedAio> {
        let mut filtered: Vec<AuditedAio> = zones
            .iter()
            .copied()
            .filter(|z| z.kind == kind)
            .filter(|z| match kind {
                LevelKind::Resistance => z.zone_high >= last * 0.998,
                LevelKind::Support => z.zone_low <= last * 1.002,
            })
            .filter_map(|z| {
                let span = z.zone_high - z.zone_low;
                let zone_high = if kind == LevelKind::Resistance || span <= max_band {
                    z.zone_high
                } else {
                    z.zone_low + max_band
                };
                let zone_low = if kind == LevelKind::Support || span <= max_band {
                    z.zone_low
                } else {
                    z.zone_high - max_band
                };
                let metrics = if bars.len() >= 15 {
                    Some(evaluate_sr_zone_reactions(
                        bars,
                        zone_low,
                        zone_high,
                        kind.as_str(),
                        Some(atr),
                        z.index,
                    ))
                } else {
                    None
                };
                let price = if kind == LevelKind::Resistance {
                    zone_high
                } else {
                    zone_low
                };
                let dist_atr = if atr > 0.0 {
                    (price - last).abs() / atr
                } else {
                    (price - last).abs()
                };
                let rank_score = match metrics {
                    Some(m) => {
                        m.reaction_count as f64 * 22.0
                            + if m.is_flip { 16.0 } else { 0.0 }
                            + if m.has_strong_wick { 10.0 } else { 0.0 }
                            + (m.departure_atr * 5.0).min(18.0)
                            - m.slice_through_count as f64 * 8.0
                            - dist_atr * 1.2
                    }
                    None => z.index as f64,
                };
                if metrics.is_some_and(|m| m.chopped && (last < zone_low || last > zone_high)) {
                    return None;
                }
                Some(AuditedAio {
                    z,
                    zone_low,
                    zone_high,
                    price,
                    metrics,
                    rank_score,
                })
            })
            .collect();

        filtered.sort_by(|a, b| cmp_f64_desc(a.rank_score, b.rank_score));
        filtered.truncate(max_levels);
        filtered.sort_by(|a, b| match kind {
            LevelKind::Resistance => cmp_f64_asc(a.price, b.price),
            LevelKind::Support => cmp_f64_desc(a.price, b.price),
        });
        filtered
    };

    let resistances = audit_and_rank(LevelKind::Resistance);
    let supports = audit_and_rank(LevelKind::Support);

    let to_level = |item: &AuditedAio, kind: LevelKind| -> SupportResistanceLevel {
        SupportResistanceLevel {
            price: round_dec(item.price, decimals),
            kind: kind.as_str(),
            touches: item.metrics.map(|m| m.reaction_count).unwrap_or(1).max(1),
            zone_high: Some(round_dec(item.zone_high, decimals)),
            zone_low: Some(round_dec(item.zone_low, decimals)),
            index: Some(
                item.metrics
                    .map(|m| m.first_reaction_index)
                    .unwrap_or(item.z.index),
            ),
            pattern: Some(item.z.pattern),
            is_flip: item.metrics.map(|m| m.is_flip),
            is_major_swing: None,
            has_strong_wick: item.metrics.map(|m| m.has_strong_wick),
            departure_atr: item.metrics.map(|m| m.departure_atr),
            slice_through_count: item.metrics.map(|m| m.slice_through_count),
            chopped: item.metrics.map(|m| m.chopped),
        }
    };

    let mut levels = Vec::with_capacity(supports.len() + resistances.len());
    let mut sup_prices = Vec::with_capacity(supports.len());
    let mut res_prices = Vec::with_capacity(resistances.len());

    for s in &supports {
        sup_prices.push(round_dec(s.price, decimals));
        levels.push(to_level(s, LevelKind::Support));
    }
    for r in &resistances {
        res_prices.push(round_dec(r.price, decimals));
        levels.push(to_level(r, LevelKind::Resistance));
    }

    SupportResistanceResult {
        supports: sup_prices,
        resistances: res_prices,
        method: "aio_pattern",
        swing_length: 0,
        levels,
    }
}

fn compute_swing_cluster_sr(
    bars: &[SrBar],
    swing_length: usize,
    decimals: u32,
    max_levels: usize,
    cluster_pct: f64,
) -> SupportResistanceResult {
    let n = bars.len();
    let last = bars.last().map(|b| b.close).unwrap_or(0.0);
    let last_nz = if last != 0.0 { last } else { 1.0 };
    let atr = compute_local_atr(bars, 14);
    let threshold = if atr > 0.0 {
        (atr * 0.55)
            .max(last * cluster_pct * 0.5)
            .max(last_nz * 0.0001)
    } else {
        (last * cluster_pct).max(last_nz * 0.0001)
    };
    let max_band_width = if atr > 0.0 {
        atr * 0.9
    } else {
        (threshold * 1.4).max(last_nz * 0.001)
    };
    let single_bar_max_band = if atr > 0.0 {
        atr * 0.65
    } else {
        max_band_width
    };
    let min_band = if atr > 0.0 {
        atr * 0.16
    } else {
        (last_nz * 0.0004).max(1e-6)
    };

    let swings = find_swing_points(bars, swing_length);
    let major_len = swing_length
        .saturating_add(4)
        .max((swing_length as f64 * 1.6).round() as usize);
    let major_swings = if n >= major_len.saturating_mul(2).saturating_add(1) {
        find_swing_points(bars, major_len)
    } else {
        Vec::new()
    };
    let major_key_set: HashSet<(bool, usize)> =
        major_swings.into_iter().map(|s| (s.is_high, s.index)).collect();

    let mut highs = Vec::new();
    let mut lows = Vec::new();
    for s in swings {
        let b = bars[s.index];
        let is_major = major_key_set.contains(&(s.is_high, s.index));
        if s.is_high {
            let body_top = b.open.max(b.close);
            let band_high = b.high;
            let band_low = (band_high - min_band)
                .min(body_top.max(band_high - single_bar_max_band))
                .max(0.0);
            highs.push(SwingClusterInput {
                level: s.level,
                band_low,
                band_high,
                index: s.index,
                is_major,
            });
        } else {
            let body_bot = b.open.min(b.close);
            let band_low = b.low;
            let band_high = (band_low + min_band).max(body_bot.min(band_low + single_bar_max_band));
            lows.push(SwingClusterInput {
                level: s.level,
                band_low,
                band_high,
                index: s.index,
                is_major,
            });
        }
    }

    let high_clusters = cluster_levels(&highs, threshold, true, max_band_width);
    let low_clusters = cluster_levels(&lows, threshold, false, max_band_width);

    struct AuditedSwing {
        cluster: SwingClusterOutput,
        metrics: Option<SrReactionMetrics>,
        effective_touches: usize,
        reaction_score: f64,
    }

    let audit_swing_candidates = |kind: LevelKind| -> Vec<AuditedSwing> {
        let primary = if kind == LevelKind::Resistance {
            &high_clusters
        } else {
            &low_clusters
        };
        let flipped_source = if kind == LevelKind::Resistance {
            &low_clusters
        } else {
            &high_clusters
        };
        let retest_pad = if atr > 0.0 {
            atr * 0.25
        } else {
            last * 0.001
        };

        let mut candidates: Vec<(SwingClusterOutput, bool)> = Vec::new();
        for c in primary {
            let valid_side = if kind == LevelKind::Resistance {
                c.zone_high >= last - retest_pad
            } else {
                c.zone_low <= last + retest_pad
            };
            if valid_side {
                candidates.push((*c, false));
            }
        }
        for c in flipped_source {
            let valid_flip_side = if kind == LevelKind::Resistance {
                c.zone_low > last + retest_pad * 0.6
            } else {
                c.zone_high < last - retest_pad * 0.6
            };
            if valid_flip_side {
                candidates.push((*c, true));
            }
        }

        let mut audited: Vec<AuditedSwing> = candidates
            .into_iter()
            .filter_map(|(cluster, from_opposite)| {
                let metrics = if n >= 15 {
                    Some(evaluate_sr_zone_reactions(
                        bars,
                        cluster.zone_low,
                        cluster.zone_high,
                        kind.as_str(),
                        Some(atr),
                        cluster.first_index,
                    ))
                } else {
                    None
                };
                if metrics.is_some_and(|m| m.chopped && (last < cluster.zone_low || last > cluster.zone_high)) {
                    return None;
                }
                if from_opposite && metrics.is_some_and(|m| !m.is_flip && m.reaction_count < 1) {
                    return None;
                }
                let effective_touches = metrics
                    .map(|m| cluster.touches.max(m.reaction_count))
                    .unwrap_or(cluster.touches);
                let dist_atr = if atr > 0.0 {
                    (cluster.price - last).abs() / atr
                } else {
                    (cluster.price - last).abs()
                };
                let reaction_score = effective_touches as f64 * 18.0
                    + if metrics.is_some_and(|m| m.is_flip) {
                        14.0
                    } else {
                        0.0
                    }
                    + if cluster.is_major_swing { 10.0 } else { 0.0 }
                    + if metrics.is_some_and(|m| m.has_strong_wick) {
                        8.0
                    } else {
                        0.0
                    }
                    + (metrics.map(|m| m.departure_atr).unwrap_or(0.0) * 5.0).min(18.0)
                    - metrics.map(|m| m.slice_through_count).unwrap_or(0) as f64 * 6.0
                    - dist_atr * 1.2;

                Some(AuditedSwing {
                    cluster,
                    metrics,
                    effective_touches,
                    reaction_score,
                })
            })
            .collect();

        audited.sort_by(|a, b| cmp_f64_desc(a.reaction_score, b.reaction_score));
        let mut deduped: Vec<AuditedSwing> = Vec::with_capacity(max_levels.min(audited.len()));
        let min_gap = if atr > 0.0 { atr * 0.75 } else { threshold };
        for item in audited {
            let overlaps = deduped.iter().any(|ex| {
                (ex.cluster.price - item.cluster.price).abs() <= min_gap
                    || (item.cluster.zone_low <= ex.cluster.zone_high
                        && item.cluster.zone_high >= ex.cluster.zone_low)
            });
            if !overlaps {
                deduped.push(item);
            }
            if deduped.len() >= max_levels {
                break;
            }
        }

        deduped.sort_by(|a, b| match kind {
            LevelKind::Resistance => cmp_f64_asc(a.cluster.price, b.cluster.price),
            LevelKind::Support => cmp_f64_desc(a.cluster.price, b.cluster.price),
        });
        deduped
    };

    let res_clusters = audit_swing_candidates(LevelKind::Resistance);
    let sup_clusters = audit_swing_candidates(LevelKind::Support);

    let to_level = |item: &AuditedSwing, kind: LevelKind| -> SupportResistanceLevel {
        SupportResistanceLevel {
            price: round_dec(item.cluster.price, decimals),
            kind: kind.as_str(),
            touches: item.effective_touches,
            zone_high: Some(round_dec(item.cluster.zone_high, decimals)),
            zone_low: Some(round_dec(item.cluster.zone_low, decimals)),
            index: Some(
                item.metrics
                    .map(|m| m.first_reaction_index)
                    .unwrap_or(item.cluster.first_index),
            ),
            pattern: None,
            is_flip: item.metrics.map(|m| m.is_flip),
            is_major_swing: Some(item.cluster.is_major_swing),
            has_strong_wick: item.metrics.map(|m| m.has_strong_wick),
            departure_atr: item.metrics.map(|m| m.departure_atr),
            slice_through_count: item.metrics.map(|m| m.slice_through_count),
            chopped: item.metrics.map(|m| m.chopped),
        }
    };

    let mut levels = Vec::with_capacity(sup_clusters.len() + res_clusters.len());
    let mut supports = Vec::with_capacity(sup_clusters.len());
    let mut resistances = Vec::with_capacity(res_clusters.len());

    for c in &sup_clusters {
        supports.push(round_dec(c.cluster.price, decimals));
        levels.push(to_level(c, LevelKind::Support));
    }
    for c in &res_clusters {
        resistances.push(round_dec(c.cluster.price, decimals));
        levels.push(to_level(c, LevelKind::Resistance));
    }

    SupportResistanceResult {
        supports,
        resistances,
        method: "swing_cluster",
        swing_length,
        levels,
    }
}

pub fn compute_support_resistance(bars: &[SrBar], opts: &SrOptions) -> SupportResistanceResult {
    let swing_length = opts.swing_length.max(1);
    let decimals = opts.decimals.min(10);
    let max_levels = opts.max_levels.max(1);
    let cluster_pct = if opts.cluster_pct.is_finite() && opts.cluster_pct > 0.0 {
        opts.cluster_pct
    } else {
        0.0008
    };

    if opts.method == SrMethod::SwingCluster {
        return compute_swing_cluster_sr(bars, swing_length, decimals, max_levels, cluster_pct);
    }

    let aio = compute_aio_sr(bars, decimals, max_levels, true);
    if aio.supports.is_empty() && aio.resistances.is_empty() {
        return compute_swing_cluster_sr(bars, swing_length, decimals, max_levels, cluster_pct);
    }

    if aio.supports.len() < max_levels || aio.resistances.len() < max_levels {
        let swing =
            compute_swing_cluster_sr(bars, swing_length, decimals, max_levels, cluster_pct);
        let atr = compute_local_atr(bars, 14);
        let last = bars.last().map(|b| b.close).unwrap_or(0.0);
        let dup_tol = if atr > 0.0 {
            atr * 0.75
        } else {
            (last * cluster_pct).max(1e-6)
        };

        let merge_side = |kind_str: &str| -> Vec<SupportResistanceLevel> {
            let mut merged: Vec<SupportResistanceLevel> = aio
                .levels
                .iter()
                .filter(|l| l.kind == kind_str)
                .cloned()
                .collect();
            let base_len = merged.len();
            for l in &swing.levels {
                if merged.len() >= max_levels {
                    break;
                }
                if l.kind == kind_str
                    && !merged[..base_len]
                        .iter()
                        .any(|b| (b.price - l.price).abs() <= dup_tol)
                {
                    merged.push(l.clone());
                }
            }
            merged.sort_by(|a, b| {
                if kind_str == "resistance" {
                    cmp_f64_asc(a.price, b.price)
                } else {
                    cmp_f64_desc(a.price, b.price)
                }
            });
            merged
        };

        let merged_sup = merge_side("support");
        let merged_res = merge_side("resistance");
        let supports = merged_sup.iter().map(|l| l.price).collect();
        let resistances = merged_res.iter().map(|l| l.price).collect();
        let mut levels = Vec::with_capacity(merged_sup.len() + merged_res.len());
        levels.extend(merged_sup);
        levels.extend(merged_res);

        return SupportResistanceResult {
            supports,
            resistances,
            method: "aio_pattern",
            swing_length,
            levels,
        };
    }

    aio
}

/// Binary FFI export for Support/Resistance analysis from a packed 6-lane `Float64Array`
/// (`[time, open, high, low, close, volume]` per bar). Lane 0 & lane 5 are ignored.
/// `method_flag`: `0 = aio_pattern`, `1 = swing_cluster`.
///
/// # Safety
/// `bars_ptr` must be null or point to `bar_count * 6` readable `f64` values.
#[no_mangle]
pub unsafe extern "C" fn charterm_support_resistance_binary(
    bars_ptr: *const f64,
    bar_count: usize,
    swing_length: usize,
    decimals: u32,
    max_levels: usize,
    cluster_pct: f64,
    method_flag: u32,
) -> *mut c_char {
    if bars_ptr.is_null() {
        return CString::new("{\"error\":\"Null bars buffer\"}")
            .unwrap_or_default()
            .into_raw();
    }

    let opts = SrOptions {
        swing_length: if swing_length == 0 { 5 } else { swing_length },
        decimals: decimals.min(10),
        max_levels: if max_levels == 0 { 3 } else { max_levels },
        cluster_pct: if cluster_pct.is_finite() && cluster_pct > 0.0 {
            cluster_pct
        } else {
            0.0008
        },
        method: if method_flag == 1 {
            SrMethod::SwingCluster
        } else {
            SrMethod::AioPattern
        },
    };

    let bars = if bar_count == 0 {
        Vec::new()
    } else {
        let total = match bar_count.checked_mul(BAR_STRIDE) {
            Some(n)
                if n.checked_mul(std::mem::size_of::<f64>())
                    .is_some_and(|bytes| bytes <= isize::MAX as usize) =>
            {
                n
            }
            _ => {
                return CString::new("{\"error\":\"Bar count overflow\"}")
                    .unwrap_or_default()
                    .into_raw();
            }
        };
        let flat = std::slice::from_raw_parts(bars_ptr, total);
        let mut out = Vec::with_capacity(bar_count);
        for c in flat.chunks_exact(BAR_STRIDE) {
            if !c[1].is_finite() || !c[2].is_finite() || !c[3].is_finite() || !c[4].is_finite() {
                return CString::new("{\"error\":\"Non-finite OHLC value\"}")
                    .unwrap_or_default()
                    .into_raw();
            }
            out.push(SrBar {
                open: c[1],
                high: c[2],
                low: c[3],
                close: c[4],
            });
        }
        out
    };

    let res = compute_support_resistance(&bars, &opts);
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

    #[test]
    fn detects_aio_r1_and_s1_on_displacement_bars() {
        let bars = vec![
            SrBar { open: 100.0, high: 100.5, low: 99.5, close: 100.0 },
            SrBar { open: 100.0, high: 100.5, low: 99.5, close: 100.0 },
            SrBar { open: 100.2, high: 101.0, low: 100.0, close: 100.5 },
            SrBar { open: 100.0, high: 103.5, low: 99.5, close: 103.0 },
            SrBar { open: 98.0, high: 98.5, low: 97.0, close: 97.5 },
            SrBar { open: 97.5, high: 98.0, low: 97.0, close: 97.2 },
            SrBar { open: 97.2, high: 97.5, low: 96.5, close: 97.0 },
        ];
        let res = compute_support_resistance(&bars, &SrOptions::default());
        assert!(!res.resistances.is_empty());
        assert_eq!(res.method, "aio_pattern");
    }

    #[test]
    fn computes_swing_cluster_with_flips_and_major_swings() {
        let path = [
            10.0, 11.0, 12.0, 11.0, 10.0, 9.0, 10.0, 11.0, 12.0, 13.0, 12.0, 11.0, 10.0, 9.0, 8.0,
            9.0, 10.0, 11.0, 12.0, 11.0, 10.0,
        ];
        let bars: Vec<SrBar> = path
            .iter()
            .map(|&c| SrBar { open: c, high: c + 0.2, low: c - 0.2, close: c })
            .collect();
        let res = compute_support_resistance(
            &bars,
            &SrOptions {
                swing_length: 2,
                decimals: 2,
                max_levels: 3,
                cluster_pct: 0.0008,
                method: SrMethod::SwingCluster,
            },
        );
        assert_eq!(res.method, "swing_cluster");
        assert!(!res.levels.is_empty());
        assert!(res.levels.iter().all(|l| l.is_major_swing.is_some()));
    }

    #[test]
    fn handles_empty_flat_and_overflow_guards_without_panic() {
        let flat = vec![SrBar { open: 1.1, high: 1.1, low: 1.1, close: 1.1 }; 20];
        let res = compute_support_resistance(&flat, &SrOptions::default());
        assert!(res.levels.is_empty());

        unsafe {
            let null_ptr = charterm_support_resistance_binary(
                std::ptr::null(),
                0,
                5,
                2,
                3,
                0.0008,
                0,
            );
            let s = CStr::from_ptr(null_ptr).to_string_lossy().into_owned();
            charterm_free_string(null_ptr);
            assert!(s.contains("Null bars buffer"));

            let dummy = [0.0f64; 6];
            let ov_ptr = charterm_support_resistance_binary(
                dummy.as_ptr(),
                usize::MAX,
                usize::MAX / 2 + 10,
                2,
                3,
                0.0008,
                0,
            );
            let ov_s = CStr::from_ptr(ov_ptr).to_string_lossy().into_owned();
            charterm_free_string(ov_ptr);
            assert!(ov_s.contains("overflow"));
        }
    }

    #[test]
    fn bounds_huge_max_levels_and_swing_length_without_panic() {
        let bars = vec![
            SrBar { open: 10.0, high: 11.0, low: 9.0, close: 10.0 },
            SrBar { open: 10.0, high: 12.0, low: 9.5, close: 11.5 },
            SrBar { open: 11.5, high: 13.0, low: 10.5, close: 12.0 },
            SrBar { open: 12.0, high: 12.5, low: 10.0, close: 10.5 },
            SrBar { open: 10.5, high: 11.0, low: 9.0, close: 9.5 },
        ];
        let res = compute_support_resistance(
            &bars,
            &SrOptions {
                swing_length: usize::MAX - 1,
                decimals: 2,
                max_levels: usize::MAX / 2,
                cluster_pct: 0.0008,
                method: SrMethod::SwingCluster,
            },
        );
        assert_eq!(res.method, "swing_cluster");
    }
}
