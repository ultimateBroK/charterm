use crate::db::candle_db::CandleBar;
use crate::market::aggregator::get_bucket_times;
use crate::market::schedule::{
    normalize_timeframe, sanitize_ohlc_values, timeframe_ms, to_unix_millis,
};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const SNAPSHOT_MILESTONE_ORDER: [&str; 4] = ["TP1_HIT", "SL_HIT", "BE_HIT", "TP2_HIT"];
pub const SNAPSHOT_TF_LADDER: [&str; 7] = ["m1", "m5", "m15", "m30", "h1", "h4", "d1"];
pub const SNAPSHOT_PRE_BARS: usize = 10;
pub const SNAPSHOT_POST_BARS: usize = 6;
pub const SNAPSHOT_MAX_TRADE_BARS: usize = 48;
pub const SNAPSHOT_MAX_AUTO_BARS: usize = 72;
pub const SNAPSHOT_MAX_MANUAL_BARS: usize = 140;

pub type CompactCandleTuple = [f64; 5]; // [time_sec, open, high, low, close]

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TradingCandle {
    pub time: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SignalMilestoneSnapshot {
    pub milestone: String,
    pub captured_at: i64,
    pub base_timeframe: String,
    pub timeframe: String,
    pub auto_upgraded: bool,
    pub hold_duration_ms: i64,
    pub milestone_price: f64,
    pub realized_rr: f64,
    pub bars: Vec<CompactCandleTuple>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SignalSnapshotBundle {
    pub version: u32,
    pub latest_milestone: String,
    pub updated_at: i64,
    pub captures: BTreeMap<String, SignalMilestoneSnapshot>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SignalSnapshotSummary {
    pub latest_milestone: String,
    pub captured_milestones: Vec<String>,
    pub timeframe: String,
    pub base_timeframe: String,
    pub auto_upgraded: bool,
    pub updated_at: i64,
    pub bar_count: usize,
}

#[derive(Debug, Clone, PartialEq)]
pub struct SlicePanoramicResult {
    pub candles: Vec<TradingCandle>,
    pub truncated_start: bool,
}

pub fn to_unix_seconds(ts: i64) -> i64 {
    if ts >= 100_000_000_000 {
        ts / 1000
    } else {
        ts
    }
}

pub fn parse_timestamp_any(v: &serde_json::Value) -> Option<i64> {
    if let Some(n) = v.as_f64().filter(|x| x.is_finite() && *x > 0.0) {
        return Some(to_unix_millis(n.round() as i64));
    }
    if let Some(s) = v.as_str() {
        if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(s) {
            return Some(dt.timestamp_millis());
        }
        if let Some(n) = s.trim().parse::<f64>().ok().filter(|x| x.is_finite() && *x > 0.0) {
            return Some(to_unix_millis(n.round() as i64));
        }
    }
    None
}

pub fn is_plausible_candle(
    open: f64,
    high: f64,
    low: f64,
    close: f64,
    reference_price: Option<f64>,
) -> bool {
    let Some((o, h, l, c)) = sanitize_ohlc_values(open, high, low, close) else {
        return false;
    };
    if h < l || !(o > 0.0 && c > 0.0) {
        return false;
    }
    if let Some(ref_px) = reference_price.filter(|p| p.is_finite() && *p > 0.0) {
        if l < ref_px * 0.25 || h > ref_px * 4.0 {
            return false;
        }
    }
    true
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PanoramicSelection {
    pub base_timeframe: String,
    pub timeframe: String,
    pub auto_upgraded: bool,
    pub available_timeframes: Vec<String>,
}

pub fn select_panoramic_timeframe(
    base_tf: &str,
    anchor_start_ms: i64,
    anchor_end_ms: i64,
) -> PanoramicSelection {
    let norm_base = normalize_timeframe(if base_tf.trim().is_empty() { "m5" } else { base_tf });
    let base_ms = timeframe_ms(&norm_base).max(60_000);
    let mut ladder: Vec<String> = vec![norm_base.clone()];
    for tf in SNAPSHOT_TF_LADDER {
        if timeframe_ms(tf) > base_ms {
            ladder.push(tf.to_string());
        }
    }
    let end_ms = anchor_end_ms.max(anchor_start_ms);
    let span_ms = (end_ms - anchor_start_ms).max(0);
    let mut chosen_idx = 0usize;
    for (idx, tf) in ladder.iter().enumerate() {
        let tf_ms = timeframe_ms(tf).max(60_000);
        let trade_bars = if span_ms == 0 {
            1
        } else {
            (span_ms as f64 / tf_ms as f64).ceil() as usize
        }
        .max(1);
        chosen_idx = idx;
        if trade_bars <= SNAPSHOT_MAX_TRADE_BARS {
            break;
        }
    }
    let chosen_tf = ladder[chosen_idx].clone();
    let mut available: Vec<String> = ladder.iter().take(5).cloned().collect();
    if !available.contains(&chosen_tf) {
        if let Some(last) = available.last_mut() {
            *last = chosen_tf.clone();
        }
    }
    PanoramicSelection {
        base_timeframe: norm_base,
        timeframe: chosen_tf,
        auto_upgraded: chosen_idx > 0,
        available_timeframes: available,
    }
}

pub fn resample_ohlc_bars(bars: &[CandleBar], target_tf: &str, symbol: &str) -> Vec<CandleBar> {
    let canon_tf = normalize_timeframe(target_tf);
    let mut sorted: Vec<CandleBar> = bars
        .iter()
        .filter_map(|b| {
            let ts = to_unix_millis(b.timestamp);
            let (o, h, l, c) = sanitize_ohlc_values(b.open, b.high, b.low, b.close)?;
            if ts <= 0 {
                return None;
            }
            Some(CandleBar {
                timestamp: ts,
                open: o,
                high: h,
                low: l,
                close: c,
                volume: b.volume.max(0.0),
            })
        })
        .collect();
    sorted.sort_by_key(|b| b.timestamp);
    if sorted.is_empty() {
        return Vec::new();
    }
    let mut buckets: BTreeMap<i64, CandleBar> = BTreeMap::new();
    for bar in sorted {
        let (bucket_ms, _) = get_bucket_times(bar.timestamp, &canon_tf, Some(symbol));
        buckets
            .entry(bucket_ms)
            .and_modify(|prev| {
                prev.high = prev.high.max(bar.high);
                prev.low = prev.low.min(bar.low);
                prev.close = bar.close;
                prev.volume += bar.volume;
            })
            .or_insert(CandleBar {
                timestamp: bucket_ms,
                ..bar
            });
    }
    buckets.into_values().collect()
}

pub fn find_bar_index_for_timestamp(
    candles: &[TradingCandle],
    raw_ts_ms: i64,
    timeframe: Option<&str>,
) -> Option<usize> {
    if candles.is_empty() || raw_ts_ms <= 0 {
        return None;
    }
    let target_sec = to_unix_seconds(to_unix_millis(raw_ts_ms));
    let tf_sec = timeframe
        .map(|tf| (timeframe_ms(&normalize_timeframe(tf)) / 1000).max(60))
        .unwrap_or(0);
    if target_sec < candles[0].time - tf_sec.max(300) {
        return None;
    }
    if target_sec < candles[0].time {
        return Some(0);
    }
    let last_idx = candles.len() - 1;
    if target_sec >= candles[last_idx].time {
        return Some(last_idx);
    }
    let mut lo = 0usize;
    let mut hi = last_idx;
    while lo < hi {
        let mid = (lo + hi).div_ceil(2);
        if candles[mid].time <= target_sec {
            lo = mid;
        } else {
            hi = mid - 1;
        }
    }
    if lo + 1 < candles.len() && tf_sec > 0 {
        let curr = &candles[lo];
        let next = &candles[lo + 1];
        if target_sec >= curr.time + tf_sec && (next.time - target_sec) < (target_sec - curr.time) {
            return Some(lo + 1);
        }
    }
    Some(lo)
}

#[allow(clippy::too_many_arguments)]
pub fn slice_panoramic_window(
    candles: &[TradingCandle],
    anchor_start_ms: i64,
    anchor_end_ms: Option<i64>,
    is_frozen_end: bool,
    timeframe: Option<&str>,
    pre_bars: usize,
    post_bars: usize,
    max_bars: usize,
) -> SlicePanoramicResult {
    if candles.is_empty() {
        return SlicePanoramicResult {
            candles: Vec::new(),
            truncated_start: false,
        };
    }
    let start_idx = find_bar_index_for_timestamp(candles, anchor_start_ms, timeframe)
        .unwrap_or_else(|| candles.len().saturating_sub(30));
    let mut exit_idx = candles.len() - 1;
    let mut end_exclusive = candles.len();
    if is_frozen_end {
        if let Some(end_ms) = anchor_end_ms.filter(|t| *t > 0) {
            if let Some(found_exit) = find_bar_index_for_timestamp(candles, end_ms, timeframe) {
                exit_idx = found_exit.max(start_idx);
                end_exclusive = candles.len().min(exit_idx + 1 + post_bars);
            }
        }
    }
    let mut window_start = start_idx.saturating_sub(pre_bars);
    let mut truncated_start = false;
    if end_exclusive.saturating_sub(window_start) > max_bars {
        let min_end = if is_frozen_end {
            candles.len().min(exit_idx + 3)
        } else {
            end_exclusive
        };
        end_exclusive = min_end.max(end_exclusive.min(window_start + max_bars));
    }
    if end_exclusive.saturating_sub(window_start) > max_bars {
        let min_pre = start_idx.saturating_sub(2);
        window_start = min_pre.min(end_exclusive.saturating_sub(max_bars));
    }
    if end_exclusive.saturating_sub(window_start) > max_bars {
        window_start = end_exclusive.saturating_sub(max_bars);
        truncated_start = window_start > start_idx;
    }
    if end_exclusive.saturating_sub(window_start) < 18 && end_exclusive >= 18 {
        window_start = end_exclusive.saturating_sub(24);
    }
    SlicePanoramicResult {
        candles: candles[window_start..end_exclusive].to_vec(),
        truncated_start,
    }
}

pub fn ohlc_bars_to_trading_candles(
    bars: &[CandleBar],
    reference_price: Option<f64>,
) -> Vec<TradingCandle> {
    let mut out: Vec<TradingCandle> = bars
        .iter()
        .filter_map(|b| {
            let ms = to_unix_millis(b.timestamp);
            if ms <= 0 || !is_plausible_candle(b.open, b.high, b.low, b.close, reference_price) {
                return None;
            }
            let (o, h, l, c) = sanitize_ohlc_values(b.open, b.high, b.low, b.close)?;
            Some(TradingCandle {
                time: to_unix_seconds(ms),
                open: o,
                high: h,
                low: l,
                close: c,
            })
        })
        .collect();
    out.sort_by_key(|c| c.time);
    out
}

pub fn to_compact_candle_tuples(candles: &[TradingCandle]) -> Vec<CompactCandleTuple> {
    candles
        .iter()
        .map(|c| [c.time as f64, c.open, c.high, c.low, c.close])
        .collect()
}

pub fn from_compact_candle_tuples(tuples: &[CompactCandleTuple]) -> Vec<TradingCandle> {
    tuples
        .iter()
        .filter_map(|t| {
            if !t[0].is_finite() || t[0] <= 0.0 {
                return None;
            }
            let (o, h, l, c) = sanitize_ohlc_values(t[1], t[2], t[3], t[4])?;
            Some(TradingCandle {
                time: to_unix_seconds(t[0].round() as i64),
                open: o,
                high: h,
                low: l,
                close: c,
            })
        })
        .collect()
}

#[allow(clippy::too_many_arguments)]
pub fn build_milestone_snapshot(
    milestone: &str,
    captured_at_ms: i64,
    base_timeframe: &str,
    timeframe: &str,
    auto_upgraded: bool,
    anchor_start_ms: i64,
    hold_start_ms: i64,
    milestone_price: f64,
    realized_rr: f64,
    candles: &[TradingCandle],
    post_bars_override: Option<usize>,
) -> Option<SignalMilestoneSnapshot> {
    let post_bars = post_bars_override.unwrap_or(if milestone == "TP1_HIT" {
        2
    } else {
        SNAPSHOT_POST_BARS
    });
    let sliced = slice_panoramic_window(
        candles,
        anchor_start_ms,
        Some(captured_at_ms),
        true,
        Some(timeframe),
        SNAPSHOT_PRE_BARS,
        post_bars,
        SNAPSHOT_MAX_AUTO_BARS,
    );
    if sliced.candles.is_empty() {
        return None;
    }
    let cap_ms = to_unix_millis(captured_at_ms);
    Some(SignalMilestoneSnapshot {
        milestone: milestone.to_string(),
        captured_at: cap_ms,
        base_timeframe: normalize_timeframe(base_timeframe),
        timeframe: normalize_timeframe(timeframe),
        auto_upgraded,
        hold_duration_ms: (cap_ms - to_unix_millis(hold_start_ms)).max(0),
        milestone_price,
        realized_rr,
        bars: to_compact_candle_tuples(&sliced.candles),
    })
}

pub fn merge_snapshot_into_bundle(
    existing: Option<SignalSnapshotBundle>,
    capture: SignalMilestoneSnapshot,
) -> SignalSnapshotBundle {
    let mut captures = existing
        .as_ref()
        .map(|b| b.captures.clone())
        .unwrap_or_default();
    let prev_updated = existing.as_ref().map(|b| b.updated_at).unwrap_or(0);
    let updated_at = prev_updated.max(capture.captured_at);
    let fallback_latest = capture.milestone.clone();
    captures.insert(capture.milestone.clone(), capture);
    let latest_milestone = if captures.contains_key("TP2_HIT") {
        "TP2_HIT".to_string()
    } else if captures.contains_key("BE_HIT") {
        "BE_HIT".to_string()
    } else if captures.contains_key("SL_HIT") {
        "SL_HIT".to_string()
    } else if captures.contains_key("TP1_HIT") {
        "TP1_HIT".to_string()
    } else {
        fallback_latest
    };
    SignalSnapshotBundle {
        version: 1,
        latest_milestone,
        updated_at,
        captures,
    }
}

pub fn parse_snapshot_bundle(raw: Option<&str>) -> Option<SignalSnapshotBundle> {
    let s = raw.filter(|v| !v.is_empty())?;
    let mut parsed: SignalSnapshotBundle = serde_json::from_str(s).ok()?;
    if parsed.version != 1 {
        return None;
    }
    parsed
        .captures
        .retain(|k, v| SNAPSHOT_MILESTONE_ORDER.contains(&k.as_str()) && !v.bars.is_empty());
    if parsed.captures.is_empty() {
        return None;
    }
    if !parsed.captures.contains_key(&parsed.latest_milestone) {
        parsed.latest_milestone = SNAPSHOT_MILESTONE_ORDER
            .iter()
            .rfind(|m| parsed.captures.contains_key(**m))
            .map(|s| (*s).to_string())?;
    }
    Some(parsed)
}

pub fn summarize_snapshot_bundle(raw: Option<&str>) -> Option<SignalSnapshotSummary> {
    let bundle = parse_snapshot_bundle(raw)?;
    let latest = bundle.captures.get(&bundle.latest_milestone)?;
    let captured_milestones = SNAPSHOT_MILESTONE_ORDER
        .iter()
        .filter(|m| bundle.captures.contains_key(**m))
        .map(|s| (*s).to_string())
        .collect();
    Some(SignalSnapshotSummary {
        latest_milestone: bundle.latest_milestone,
        captured_milestones,
        timeframe: latest.timeframe.clone(),
        base_timeframe: latest.base_timeframe.clone(),
        auto_upgraded: latest.auto_upgraded,
        updated_at: bundle.updated_at,
        bar_count: latest.bars.len(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mk_bars(start_ms: i64, step_ms: i64, count: usize, base: f64) -> Vec<CandleBar> {
        (0..count)
            .map(|i| {
                let ts = start_ms + (i as i64) * step_ms;
                let o = base + (i as f64) * 0.5;
                CandleBar {
                    timestamp: ts,
                    open: o,
                    high: o + 1.2,
                    low: o - 0.8,
                    close: o + 0.4,
                    volume: 100.0,
                }
            })
            .collect()
    }

    #[test]
    fn test_panoramic_tf_upgrades_for_long_hold_and_preserves_short_hold() {
        let anchor = 1_735_689_600_000_i64; // 2025-01-01T00:00:00Z
        let short_res = select_panoramic_timeframe("m5", anchor, anchor + 20 * 300_000);
        assert_eq!(short_res.timeframe, "m5");
        assert!(!short_res.auto_upgraded);

        // 100 M5 bars > SNAPSHOT_MAX_TRADE_BARS (48) -> upgrades to m15 (34 bars <= 48)
        let med_res = select_panoramic_timeframe("m5", anchor, anchor + 100 * 300_000);
        assert_eq!(med_res.timeframe, "m15");
        assert!(med_res.auto_upgraded);

        // 400 M5 bars (33h) -> m15 is 134 (>48), m30 is 67 (>48), upgrades to h1 (34 <= 48)
        let long_res = select_panoramic_timeframe("m5", anchor, anchor + 400 * 300_000);
        assert_eq!(long_res.timeframe, "h1");
        assert!(long_res.auto_upgraded);
        assert!(long_res.available_timeframes.contains(&"m30".to_string()));

        // m1 trade lasting 20 minutes stays m1; 90 minutes upgrades to m5
        let m1_short = select_panoramic_timeframe("m1", anchor, anchor + 20 * 60_000);
        assert_eq!(m1_short.timeframe, "m1");
        assert!(!m1_short.auto_upgraded);
        let m1_med = select_panoramic_timeframe("m1", anchor, anchor + 90 * 60_000);
        assert_eq!(m1_med.timeframe, "m5");
        assert!(m1_med.auto_upgraded);
    }

    #[test]
    fn test_slice_panoramic_keeps_entry_anchor_before_trimming() {
        let start = 1_735_689_600_000_i64;
        let step = 300_000_i64;
        let trading: Vec<TradingCandle> =
            ohlc_bars_to_trading_candles(&mk_bars(start, step, 100, 2600.0), Some(2620.0));
        assert_eq!(trading.len(), 100);

        let anchor_start = start + 20 * step;
        let anchor_end = start + 60 * step;
        let res = slice_panoramic_window(
            &trading,
            anchor_start,
            Some(anchor_end),
            true,
            Some("m5"),
            SNAPSHOT_PRE_BARS,
            SNAPSHOT_POST_BARS,
            SNAPSHOT_MAX_AUTO_BARS,
        );
        assert!(res.candles.len() <= SNAPSHOT_MAX_AUTO_BARS);
        assert!(!res.truncated_start);
        assert!(res.candles.first().unwrap().time <= anchor_start / 1000);
    }

    #[test]
    fn test_bundle_merge_and_rejects_cross_symbol_outliers() {
        let anchor = 1_735_689_600_000_i64;
        let step = 300_000_i64;
        let mut raw = mk_bars(anchor, step, 30, 2650.0);
        raw.push(CandleBar {
            timestamp: anchor + 31 * step,
            open: 1.08,
            high: 1.09,
            low: 1.07,
            close: 1.085,
            volume: 10.0,
        });
        let filtered = ohlc_bars_to_trading_candles(&raw, Some(2650.0));
        assert_eq!(filtered.len(), 30);

        let snap1 = build_milestone_snapshot(
            "TP1_HIT",
            anchor + 15 * step,
            "m5",
            "m5",
            false,
            anchor + 5 * step,
            anchor + 6 * step,
            2670.0,
            2.0,
            &filtered,
            Some(2),
        )
        .unwrap();
        let snap2 = build_milestone_snapshot(
            "TP2_HIT",
            anchor + 25 * step,
            "m5",
            "m5",
            false,
            anchor + 5 * step,
            anchor + 6 * step,
            2690.0,
            2.5,
            &filtered,
            None,
        )
        .unwrap();
        let bundle =
            merge_snapshot_into_bundle(Some(merge_snapshot_into_bundle(None, snap1)), snap2);
        let raw_json = serde_json::to_string(&bundle).unwrap();
        let summary = summarize_snapshot_bundle(Some(&raw_json)).unwrap();
        assert_eq!(summary.latest_milestone, "TP2_HIT");
        assert_eq!(summary.captured_milestones, vec!["TP1_HIT", "TP2_HIT"]);
    }
}
