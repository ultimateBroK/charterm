use std::collections::{HashMap, HashSet};
use std::ffi::CString;
use std::os::raw::c_char;

use serde::{Deserialize, Serialize};

use crate::ict_smc::{analyze_ict_smc, IctBar, IctSmcOptions, IctSmcResult};
use crate::price_action::{ny_total_minutes, round_dec};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FingerprintTradeInput {
    pub ticket: i64,
    pub symbol: String,
    #[serde(rename = "type")]
    pub trade_type: String,
    pub volume: f64,
    pub open_price: f64,
    pub close_price: f64,
    #[serde(default)]
    pub sl: f64,
    #[serde(default)]
    pub tp: f64,
    pub open_time_utc_ms: f64,
    pub close_time_utc_ms: f64,
    pub net_pnl: f64,
    pub duration_min: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FingerprintPositionInput {
    pub ticket: i64,
    pub symbol: String,
    #[serde(rename = "type")]
    pub trade_type: String,
    pub volume: f64,
    pub open_price: f64,
    pub current_price: f64,
    #[serde(default)]
    pub sl: f64,
    #[serde(default)]
    pub tp: f64,
    pub open_time_utc_ms: f64,
    pub floating_profit: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FingerprintInputPayload {
    pub dominant_symbol: String,
    pub total_history_count: usize,
    pub dominant_symbol_count: usize,
    pub broker_offset_hours: f64,
    pub history: Vec<FingerprintTradeInput>,
    #[serde(default)]
    pub positions: Vec<FingerprintPositionInput>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TradeStrategyClassification {
    pub ticket: i64,
    pub symbol: String,
    #[serde(rename = "type")]
    pub trade_type: String,
    pub volume: f64,
    pub open_price: f64,
    pub close_price: f64,
    pub sl: f64,
    pub tp: f64,
    pub open_time_utc_ms: f64,
    pub close_time_utc_ms: f64,
    pub net_pnl: f64,
    pub duration_min: f64,
    pub sl_distance: f64,
    pub tp_distance: f64,
    #[serde(rename = "plannedRR")]
    pub planned_rr: f64,
    #[serde(rename = "realizedRR")]
    pub realized_rr: f64,
    pub mae: f64,
    pub mfe: f64,
    pub exit_reason: String,
    pub session_id: String,
    pub killzone_id: String,
    pub h4_bias: String,
    pub h1_bias: String,
    pub m15_bias: String,
    #[serde(rename = "alignedH1")]
    pub aligned_h1: bool,
    #[serde(rename = "alignedH4")]
    pub aligned_h4: bool,
    pub pd_zone: String,
    pub pd_position: Option<f64>,
    pub near_pdhl: bool,
    pub matched_zones: Vec<String>,
    pub candlestick_triggers: Vec<String>,
    pub archetype: String,
    pub archetype_short_tag: String,
    pub archetype_label_vi: String,
    pub archetype_label_en: String,
    pub confidence: u32,
    pub is_re_entry_after_loss: bool,
    pub is_stacked_with_prev: bool,
    pub candle_matched: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenPositionStrategyContext {
    pub ticket: i64,
    pub symbol: String,
    #[serde(rename = "type")]
    pub trade_type: String,
    pub volume: f64,
    pub open_price: f64,
    pub current_price: f64,
    pub sl: f64,
    pub tp: f64,
    pub open_time_utc_ms: f64,
    pub sl_distance: f64,
    pub tp_distance: f64,
    #[serde(rename = "plannedRR")]
    pub planned_rr: f64,
    pub floating_profit: f64,
    pub session_id: String,
    pub killzone_id: String,
    pub h4_bias: String,
    pub h1_bias: String,
    pub m15_bias: String,
    #[serde(rename = "alignedH1")]
    pub aligned_h1: bool,
    #[serde(rename = "alignedH4")]
    pub aligned_h4: bool,
    pub archetype: String,
    pub archetype_label_vi: String,
    pub archetype_label_en: String,
    pub matched_zones: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StrategyClusterSummary {
    pub archetype: String,
    pub short_tag: String,
    pub label_vi: String,
    pub label_en: String,
    pub count: usize,
    pub share_pct: f64,
    pub wins: usize,
    pub losses: usize,
    pub win_rate: f64,
    pub net_pnl: f64,
    pub profit_factor: f64,
    #[serde(rename = "avgPlannedRR")]
    pub avg_planned_rr: f64,
    #[serde(rename = "avgRealizedRR")]
    pub avg_realized_rr: f64,
    pub avg_duration_min: i64,
    pub avg_mae: f64,
    pub avg_mfe: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DimensionBucket {
    pub key: String,
    pub label_vi: String,
    pub label_en: String,
    pub trades: usize,
    pub wins: usize,
    pub win_rate: f64,
    pub net_pnl: f64,
    pub profit_factor: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StrategySizingDna {
    pub dominant_symbol: String,
    pub single_symbol_pct: f64,
    pub dominant_lot: f64,
    pub fixed_lot_pct: f64,
    pub median_sl_distance: f64,
    pub median_tp_distance: f64,
    #[serde(rename = "medianPlannedRR")]
    pub median_planned_rr: f64,
    pub fixed_sl_pct: f64,
    pub trailing_or_be_count: usize,
    pub re_entry_after_loss_count: usize,
    pub re_entry_net_pnl: f64,
    pub fresh_entry_net_pnl: f64,
    pub stacked_count: usize,
    #[serde(rename = "losersReachedOneRCount")]
    pub losers_reached_one_r_count: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DominantStrategyIdentity {
    pub archetype: String,
    pub style_code: String,
    pub title_vi: String,
    pub title_en: String,
    pub subtitle_vi: String,
    pub subtitle_en: String,
    pub confidence: u32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FingerprintDimensions {
    pub by_killzone: Vec<DimensionBucket>,
    #[serde(rename = "byH1Alignment")]
    pub by_h1_alignment: Vec<DimensionBucket>,
    pub by_direction: Vec<DimensionBucket>,
    pub by_exit_reason: Vec<DimensionBucket>,
    pub by_entry_type: Vec<DimensionBucket>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StrategyFingerprintReport {
    pub symbol: String,
    pub broker_offset_hours: f64,
    pub total_trades: usize,
    pub candles_matched_count: usize,
    pub net_pnl: f64,
    pub win_rate: f64,
    pub profit_factor: f64,
    pub dominant_strategy: DominantStrategyIdentity,
    pub sizing_dna: StrategySizingDna,
    pub clusters: Vec<StrategyClusterSummary>,
    pub dimensions: FingerprintDimensions,
    pub strengths_vi: Vec<String>,
    pub strengths_en: Vec<String>,
    pub leaks_vi: Vec<String>,
    pub leaks_en: Vec<String>,
    pub open_positions: Vec<OpenPositionStrategyContext>,
    pub trades: Vec<TradeStrategyClassification>,
}

struct CandlesByTfSlice<'a> {
    m1: &'a [IctBar],
    m5: &'a [IctBar],
    m15: &'a [IctBar],
    h1: &'a [IctBar],
    h4: &'a [IctBar],
    d1: &'a [IctBar],
}

#[inline]
fn fmt_js_num(v: f64) -> String {
    if !v.is_finite() {
        return "0".to_string();
    }
    if (v - v.round()).abs() < 1e-9 {
        return format!("{}", v.round() as i64);
    }
    let s = format!("{:.6}", v);
    let trimmed = s.trim_end_matches('0').trim_end_matches('.');
    if trimmed == "-0" {
        "0".to_string()
    } else {
        trimmed.to_string()
    }
}

#[inline]
fn archetype_meta(id: &str) -> (&'static str, &'static str, &'static str) {
    match id {
        "liquidity_sweep_reversal" => (
            "Sweep",
            "Quét Thanh Khoản & Đảo Chiều (Liquidity Sweep)",
            "Liquidity Sweep Reversal",
        ),
        "smc_breaker_retest" => (
            "SMC/OB",
            "Retest Breaker / OB / FVG (SMC POI)",
            "SMC Breaker / OB / FVG Retest",
        ),
        "trend_pullback_poi" => (
            "Pullback",
            "Hồi Quy Thuận Xu Hướng H1 (Trend Pullback)",
            "H1 Trend Pullback to Discount/Premium",
        ),
        "breakout_retest" => (
            "Retest",
            "Phá Vỡ Cấu Trúc + Retest (BOS Retest)",
            "Structure Break + Retest",
        ),
        "range_fade" => (
            "Fade",
            "Đánh Biên Ngắn Hạn (Range Fade)",
            "Intraday Range Fade",
        ),
        "momentum_breakout" => (
            "Breakout",
            "Đánh Phá Vỡ Xung Lực (Breakout)",
            "Momentum Breakout",
        ),
        _ => (
            "Other",
            "Chưa Rõ Mẫu Hình / Nhiễu",
            "Unclassified / Discretionary",
        ),
    }
}

#[inline]
fn killzone_label(id: &str) -> (&'static str, &'static str) {
    match id {
        "asia" => ("Phiên Á (Asia KZ)", "Asia Killzone"),
        "london_kz" => ("Mở Cửa London (London Open)", "London Open KZ"),
        "ny_am" => ("Mỹ Sáng (NY AM KZ)", "NY AM Killzone"),
        "london_close" => ("Đóng Cửa London (London Close)", "London Close KZ"),
        "ny_lunch" => ("Nghỉ Trưa Mỹ (NY Lunch)", "NY Lunch"),
        "ny_pm" => ("Mỹ Chiều (NY PM KZ)", "NY PM Killzone"),
        "outside_kz" => ("Ngoài Killzone", "Outside Killzones"),
        _ => ("", ""),
    }
}

#[inline]
fn exit_reason_label(id: &str) -> (&'static str, &'static str) {
    match id {
        "TP" => ("Chạm TP", "Hit TP"),
        "SL" => ("Chạm SL gốc", "Hit Initial SL"),
        "TRAILING_OR_BE" => ("Dịch SL / Hòa vốn", "Trailing SL / BE"),
        "MANUAL_PROFIT" => ("Chốt tay có lãi", "Manual Profit"),
        _ => ("Cắt tay lỗ", "Manual Loss"),
    }
}

fn median_sorted(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    let mut sorted = values.to_vec();
    sorted.sort_by(|a, b| a.total_cmp(b));
    let mid = sorted.len() / 2;
    if sorted.len() % 2 == 0 {
        (sorted[mid - 1] + sorted[mid]) / 2.0
    } else {
        sorted[mid]
    }
}

fn mode_number(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    // Preserve first-appearance tie-break semantics
    let mut counts: HashMap<i64, usize> = HashMap::new();
    let mut best = round_dec(values[0], 2);
    let mut best_count = 0usize;
    for &v in values {
        let rounded = round_dec(v, 2);
        let key = (rounded * 100.0).round() as i64;
        let c = *counts.get(&key).unwrap_or(&0) + 1;
        counts.insert(key, c);
        if c > best_count {
            best_count = c;
            best = rounded;
        }
    }
    best
}

fn slice_closed_bars_range(bars: &[IctBar], utc_ms: f64, max_bars: usize) -> (usize, usize) {
    if bars.is_empty() || utc_ms <= 0.0 {
        return (0, 0);
    }
    let end = bars.partition_point(|b| b.timestamp <= utc_ms);
    let closed_end = if end > 1 { end - 1 } else { end };
    let start = closed_end.saturating_sub(max_bars);
    (start, closed_end)
}

fn slice_closed_bars_before(bars: &[IctBar], utc_ms: f64, max_bars: usize) -> &[IctBar] {
    let (start, closed_end) = slice_closed_bars_range(bars, utc_ms, max_bars);
    &bars[start..closed_end]
}

fn slice_bars_in_window(
    bars: &[IctBar],
    start_utc_ms: f64,
    end_utc_ms: f64,
    pad_before_ms: f64,
) -> &[IctBar] {
    if bars.is_empty() || end_utc_ms < start_utc_ms {
        return &[];
    }
    let target_start = start_utc_ms - pad_before_ms;
    let first = bars.partition_point(|b| b.timestamp < target_start);
    if first >= bars.len() {
        return &[];
    }
    let mut last = first;
    while last < bars.len() && bars[last].timestamp <= end_utc_ms {
        last += 1;
    }
    &bars[first..last]
}

fn get_price_tolerance(symbol: &str, price: f64) -> f64 {
    let sym = symbol.to_uppercase();
    if sym.contains("XAU") || sym.contains("GOLD") {
        (2.0_f64).max(price * 0.0008)
    } else if sym.contains("JPY") {
        0.15
    } else if sym.contains("BTC") || sym.contains("ETH") {
        (25.0_f64).max(price * 0.002)
    } else if sym.contains("US30") || sym.contains("NAS") || sym.contains("SPX") {
        15.0
    } else {
        0.0015
    }
}

fn classify_exit_reason(
    open_price: f64,
    close_price: f64,
    sl: f64,
    tp: f64,
    volume: f64,
    net_pnl: f64,
    symbol: &str,
) -> &'static str {
    let tol = (0.5_f64).max(get_price_tolerance(symbol, open_price) * 0.55);
    let hit_sl = sl > 0.0 && (close_price - sl).abs() <= tol;
    let hit_tp = tp > 0.0 && (close_price - tp).abs() <= tol;

    if hit_tp && net_pnl > 0.0 {
        return "TP";
    }
    if hit_sl {
        if net_pnl > -1.0 {
            return "TRAILING_OR_BE";
        }
        return "SL";
    }
    if (close_price - open_price).abs() <= tol * 0.5
        && net_pnl.abs() <= (4.0_f64).max(volume * 100.0)
    {
        return "TRAILING_OR_BE";
    }
    if net_pnl >= 0.0 {
        "MANUAL_PROFIT"
    } else {
        "MANUAL_LOSS"
    }
}

#[inline]
fn utc_minute_of_day(utc_ms: f64) -> i64 {
    let secs = (utc_ms / 1000.0).floor() as i64;
    secs.rem_euclid(86_400) / 60
}

#[inline]
fn in_window(min: i64, start: i64, end: i64) -> bool {
    if start < end {
        min >= start && min < end
    } else {
        min >= start || min < end
    }
}

fn active_session_and_killzone(utc_ms: f64) -> (&'static str, &'static str) {
    let utc_min = utc_minute_of_day(utc_ms);
    let session_id = if in_window(utc_min, 21 * 60, 6 * 60) {
        "sydney"
    } else if in_window(utc_min, 0, 9 * 60) {
        "tokyo"
    } else if in_window(utc_min, 7 * 60, 16 * 60) {
        "london"
    } else if in_window(utc_min, 13 * 60, 22 * 60) {
        "new_york"
    } else {
        "off_hours"
    };

    let ny_min = ny_total_minutes((utc_ms / 1000.0).floor() as i64);
    let kz_id = if in_window(ny_min, 20 * 60, 24 * 60) {
        "asia"
    } else if in_window(ny_min, 2 * 60, 5 * 60) {
        "london_kz"
    } else if in_window(ny_min, 8 * 60 + 30, 11 * 60) {
        "ny_am"
    } else if in_window(ny_min, 10 * 60, 12 * 60) {
        "london_close"
    } else if in_window(ny_min, 12 * 60, 13 * 60) {
        "ny_lunch"
    } else if in_window(ny_min, 13 * 60 + 30, 16 * 60) {
        "ny_pm"
    } else {
        "outside_kz"
    };

    (session_id, kz_id)
}

#[inline]
fn compute_pa_atr14(bars: &[IctBar]) -> f64 {
    if bars.len() < 2 {
        return 0.0;
    }
    let start = bars.len().saturating_sub(15);
    let mut sum = 0.0;
    let mut cnt = 0usize;
    for i in (start + 1)..bars.len() {
        let cur = &bars[i];
        let prev = &bars[i - 1];
        let tr = (cur.high - cur.low)
            .max((cur.high - prev.close).abs())
            .max((cur.low - prev.close).abs());
        sum += tr;
        cnt += 1;
    }
    if cnt > 0 {
        sum / cnt as f64
    } else {
        0.0
    }
}

struct PaExtractResult {
    sweeps: Vec<&'static str>,
    triggers: Vec<(&'static str, bool)>, // (id, is_bullish)
}

fn analyze_pa_sweeps_and_patterns(bars: &[IctBar], decimals: u32) -> Option<PaExtractResult> {
    if bars.len() < 5 {
        return None;
    }
    let n = bars.len();
    let last = &bars[n - 1];
    let prev = &bars[n - 2];

    let range = round_dec(last.high - last.low, decimals);
    let body = round_dec((last.close - last.open).abs(), decimals);
    let upper_shadow = round_dec(last.high - last.open.max(last.close), decimals);
    let lower_shadow = round_dec(last.open.min(last.close) - last.low, decimals);
    let is_bullish = last.close >= last.open;

    let prior = &bars[..n - 1];
    let raw_atr = if prior.len() >= 2 {
        compute_pa_atr14(prior)
    } else {
        compute_pa_atr14(bars)
    };
    let atr = round_dec(raw_atr, decimals);
    let _relative_atr = if atr > 0.0 {
        round_dec(range / atr, 2)
    } else {
        1.0
    };

    let mut triggers: Vec<(&'static str, bool)> = Vec::new();
    let mut sweeps: Vec<&'static str> = Vec::new();

    if range > 0.0 {
        let body_pct = body / range;
        let lower_pct = lower_shadow / range;
        let upper_pct = upper_shadow / range;

        if lower_shadow >= body * 1.6 && upper_pct <= 0.25 {
            triggers.push(("pinbar_bull", true));
        }
        if upper_shadow >= body * 1.6 && lower_pct <= 0.25 {
            triggers.push(("pinbar_bear", false));
        }

        let prev_body = (prev.close - prev.open).abs();
        let prev_is_bearish = prev.close < prev.open;
        if is_bullish
            && prev_is_bearish
            && last.close > prev.open
            && last.open <= prev.close
            && body >= prev_body * 1.05
        {
            triggers.push(("engulfing_bull", true));
        }

        let prev_is_bullish = prev.close > prev.open;
        if !is_bullish
            && prev_is_bullish
            && last.close < prev.open
            && last.open >= prev.close
            && body >= prev_body * 1.05
        {
            triggers.push(("engulfing_bear", false));
        }

        if is_bullish && body_pct >= 0.85 && upper_pct <= 0.08 && lower_pct <= 0.08 {
            triggers.push(("marubozu_bull", true));
        } else if !is_bullish && body_pct >= 0.85 && upper_pct <= 0.08 && lower_pct <= 0.08 {
            triggers.push(("marubozu_bear", false));
        }

        if n >= 3 {
            let b1 = &bars[n - 3];
            let b2 = prev;
            let b3 = last;
            let b1_range = b1.high - b1.low;
            let b1_body = (b1.close - b1.open).abs();
            let b1_is_bear = b1.close < b1.open;
            let b1_is_bull = b1.close > b1.open;

            let b2_range = b2.high - b2.low;
            let b2_body = (b2.close - b2.open).abs();
            let b2_is_small = b2_range > 0.0 && b2_body / b2_range <= 0.45;

            let b3_is_bull = b3.close > b3.open;
            let b3_is_bear = b3.close < b3.open;

            if b1_is_bear
                && b1_range > 0.0
                && b1_body / b1_range >= 0.5
                && b2_is_small
                && b3_is_bull
                && b3.close >= b1.close + b1_body * 0.5
            {
                triggers.push(("morning_star", true));
            }
            if b1_is_bull
                && b1_range > 0.0
                && b1_body / b1_range >= 0.5
                && b2_is_small
                && b3_is_bear
                && b3.close <= b1.close - b1_body * 0.5
            {
                triggers.push(("evening_star", false));
            }
        }
    }

    let recent_start = n.saturating_sub(25);
    let recent = &bars[recent_start..];
    let mut swing_highs: Vec<f64> = Vec::new();
    let mut swing_lows: Vec<f64> = Vec::new();
    if recent.len() >= 5 {
        for i in 2..(recent.len() - 2) {
            let b = &recent[i];
            if b.high > recent[i - 1].high
                && b.high > recent[i - 2].high
                && b.high > recent[i + 1].high
                && b.high > recent[i + 2].high
            {
                swing_highs.push(b.high);
            }
            if b.low < recent[i - 1].low
                && b.low < recent[i - 2].low
                && b.low < recent[i + 1].low
                && b.low < recent[i + 2].low
            {
                swing_lows.push(b.low);
            }
        }
    }

    for &sh in &swing_highs {
        if last.high > sh && last.close < sh {
            sweeps.push("sweep_high");
            triggers.push(("sweep_high", false));
            break;
        }
    }
    for &sl in &swing_lows {
        if last.low < sl && last.close > sl {
            sweeps.push("sweep_low");
            triggers.push(("sweep_low", true));
            break;
        }
    }

    Some(PaExtractResult { sweeps, triggers })
}

struct EntryContext {
    session_id: String,
    killzone_id: String,
    h4_bias: String,
    h1_bias: String,
    m15_bias: String,
    aligned_h1: bool,
    aligned_h4: bool,
    pd_zone: String,
    pd_position: Option<f64>,
    near_pdhl: bool,
    matched_zones: Vec<String>,
    candlestick_triggers: Vec<String>,
    archetype: String,
    confidence: u32,
}

fn push_unique(vec: &mut Vec<String>, seen: &mut HashSet<String>, val: String) {
    if seen.insert(val.clone()) {
        vec.push(val);
    }
}

type SmcSliceCache = HashMap<(u8, usize, usize), Option<IctSmcResult>>;

fn extract_entry_context(
    symbol: &str,
    direction: &str,
    open_price: f64,
    open_utc_ms: f64,
    candles: &CandlesByTfSlice<'_>,
    smc_cache: &mut SmcSliceCache,
) -> EntryContext {
    let tol = get_price_tolerance(symbol, open_price);
    let dir_key = if direction == "BUY" { "bull" } else { "bear" };

    let (h4_s, h4_e) = slice_closed_bars_range(candles.h4, open_utc_ms, 120);
    let (h1_s, h1_e) = slice_closed_bars_range(candles.h1, open_utc_ms, 160);
    let (m15_s, m15_e) = slice_closed_bars_range(candles.m15, open_utc_ms, 160);
    let (m5_s, m5_e) = slice_closed_bars_range(candles.m5, open_utc_ms, 160);
    let h4_bars = &candles.h4[h4_s..h4_e];
    let h1_bars = &candles.h1[h1_s..h1_e];
    let m15_bars = &candles.m15[m15_s..m15_e];
    let m5_bars = &candles.m5[m5_s..m5_e];
    let d1_bars = slice_closed_bars_before(candles.d1, open_utc_ms, 10);

    let decimals: u32 = if symbol.to_uppercase().contains("XAU") {
        2
    } else {
        5
    };

    let get_or_run_smc =
        |cache: &mut SmcSliceCache, tf_id: u8, s: usize, e: usize, bars: &[IctBar], swing: usize| -> Option<IctSmcResult> {
            let key = (tf_id, s, e);
            if let Some(cached) = cache.get(&key) {
                return cached.clone();
            }
            let res = if bars.len() < 20 {
                None
            } else {
                Some(analyze_ict_smc(
                    bars,
                    &IctSmcOptions {
                        swing_length: swing,
                        decimals,
                        close_break: true,
                        include_liquidity: true,
                        include_premium_discount: true,
                        fvg_mitigation_close: false,
                    },
                ))
            };
            cache.insert(key, res.clone());
            res
        };

    let h4_smc = get_or_run_smc(smc_cache, 0, h4_s, h4_e, h4_bars, 5);
    let h1_smc = get_or_run_smc(smc_cache, 1, h1_s, h1_e, h1_bars, 5);
    let m15_smc = get_or_run_smc(smc_cache, 2, m15_s, m15_e, m15_bars, 4);
    let m5_smc = get_or_run_smc(smc_cache, 3, m5_s, m5_e, m5_bars, 3);

    let m15_pa = if m15_bars.len() >= 10 {
        analyze_pa_sweeps_and_patterns(m15_bars, 5)
    } else {
        None
    };
    let m5_pa = if m5_bars.len() >= 10 {
        analyze_pa_sweeps_and_patterns(m5_bars, 5)
    } else {
        None
    };

    let h4_bias = h4_smc
        .as_ref()
        .and_then(|s| s.structure.first())
        .map(|st| st.direction)
        .unwrap_or("none")
        .to_string();
    let h1_bias = h1_smc
        .as_ref()
        .and_then(|s| s.structure.first())
        .map(|st| st.direction)
        .unwrap_or("none")
        .to_string();
    let m15_bias = m15_smc
        .as_ref()
        .and_then(|s| s.structure.first())
        .map(|st| st.direction)
        .unwrap_or("none")
        .to_string();

    let aligned_h1 = h1_bias == dir_key;
    let aligned_h4 = h4_bias == dir_key;

    let pd = m15_smc
        .as_ref()
        .and_then(|s| s.premium_discount.as_ref())
        .or_else(|| h1_smc.as_ref().and_then(|s| s.premium_discount.as_ref()));
    let pd_zone = pd.map(|p| p.zone).unwrap_or("unknown").to_string();
    let pd_position = pd.map(|p| p.position);

    let mut matched_zones: Vec<String> = Vec::new();
    let mut matched_seen: HashSet<String> = HashSet::new();
    let mut candlestick_triggers: Vec<String> = Vec::new();
    let mut trigger_seen: HashSet<String> = HashSet::new();

    let mut has_active_poi = false;
    let mut has_breaker = false;
    let mut has_sweep = false;
    let mut has_bos_retest = false;

    for (tf_label, smc_opt) in [("H1", &h1_smc), ("M15", &m15_smc), ("M5", &m5_smc)] {
        let Some(smc) = smc_opt else {
            continue;
        };
        if let Some(fvg_hit) = smc
            .fvg
            .iter()
            .find(|f| !f.mitigated && open_price >= f.bottom - tol && open_price <= f.top + tol)
        {
            push_unique(
                &mut matched_zones,
                &mut matched_seen,
                format!("{}_FVG({})", tf_label, fvg_hit.direction),
            );
            if fvg_hit.direction == dir_key {
                has_active_poi = true;
            }
        }

        if let Some(ob_hit) = smc.order_blocks.iter().find(|o| {
            (o.status == "active" || o.status == "breaker")
                && open_price >= o.bottom - tol
                && open_price <= o.top + tol
        }) {
            push_unique(
                &mut matched_zones,
                &mut matched_seen,
                format!("{}_OB({}/{})", tf_label, ob_hit.direction, ob_hit.status),
            );
            if ob_hit.status == "breaker" {
                has_breaker = true;
            }
            if ob_hit.direction == dir_key {
                has_active_poi = true;
            }
        }

        if let Some(liq_hit) = smc
            .liquidity
            .iter()
            .find(|l| (open_price - l.level).abs() <= tol * 2.2)
        {
            push_unique(
                &mut matched_zones,
                &mut matched_seen,
                format!("{}_LIQ({})", tf_label, liq_hit.side),
            );
            has_sweep = true;
        }

        if let Some(recent_struct) = smc.structure.first() {
            if recent_struct.direction == dir_key
                && (open_price - recent_struct.level).abs() <= tol * 2.5
            {
                push_unique(
                    &mut matched_zones,
                    &mut matched_seen,
                    format!("{}_{}_RETEST", tf_label, recent_struct.kind.to_uppercase()),
                );
                has_bos_retest = true;
            }
        }
    }

    for (tf_label, pa_opt) in [("M15", &m15_pa), ("M5", &m5_pa)] {
        let Some(pa) = pa_opt else {
            continue;
        };
        for &sw in &pa.sweeps {
            if (direction == "SELL" && sw == "sweep_high")
                || (direction == "BUY" && sw == "sweep_low")
            {
                has_sweep = true;
            }
            push_unique(&mut matched_zones, &mut matched_seen, format!("{}_{}", tf_label, sw));
        }
        for &(id, is_bull) in &pa.triggers {
            if (direction == "BUY" && is_bull) || (direction == "SELL" && !is_bull) {
                push_unique(
                    &mut candlestick_triggers,
                    &mut trigger_seen,
                    format!("{}_{}", tf_label, id),
                );
            }
        }
    }

    let mut near_pdhl = false;
    if d1_bars.len() >= 2 {
        let prev_day = &d1_bars[d1_bars.len() - 2];
        if (open_price - prev_day.high).abs() <= tol * 3.5
            || (open_price - prev_day.low).abs() <= tol * 3.5
        {
            near_pdhl = true;
            push_unique(
                &mut matched_zones,
                &mut matched_seen,
                "PDHL_PROXIMITY".to_string(),
            );
        }
    }

    let mut is_fading_recent_impulse = false;
    let mut is_breakout_momentum = false;
    if m15_bars.len() >= 12 {
        let m15_len = m15_bars.len();
        let prev3 = &m15_bars[m15_len - 3..];
        let move3 = prev3[2].close - prev3[0].open;
        let prev10 = &m15_bars[m15_len - 11..m15_len - 1];
        let hi10 = prev10.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
        let lo10 = prev10.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);

        if (direction == "SELL" && move3 > tol) || (direction == "BUY" && move3 < -tol) {
            is_fading_recent_impulse = true;
        }
        if (direction == "BUY" && open_price >= hi10 - tol * 0.6)
            || (direction == "SELL" && open_price <= lo10 + tol * 0.6)
        {
            is_breakout_momentum = true;
        }
    }

    let mut sc_sweep = 0u32;
    let mut sc_smc = 0u32;
    let mut sc_pullback = 0u32;
    let mut sc_retest = 0u32;
    let mut sc_fade = 0u32;
    let mut sc_breakout = 0u32;
    let sc_unclassified = 10u32;

    if has_sweep {
        sc_sweep += 40;
    }
    if near_pdhl {
        sc_sweep += 18;
    }
    if is_fading_recent_impulse {
        sc_sweep += 16;
    }
    if !candlestick_triggers.is_empty() {
        sc_sweep += 14;
    }

    if has_breaker {
        sc_smc += 34;
    }
    if has_active_poi {
        sc_smc += 34;
    }
    if !candlestick_triggers.is_empty() && (has_breaker || has_active_poi) {
        sc_smc += 12;
    }

    if aligned_h1 {
        sc_pullback += 30;
    }
    if aligned_h4 {
        sc_pullback += 14;
    }
    if let Some(pos) = pd_position {
        let in_favorable_pd =
            (direction == "BUY" && pos <= 0.52) || (direction == "SELL" && pos >= 0.48);
        if in_favorable_pd {
            sc_pullback += 24;
        }
        if (0.55..=0.85).contains(&pos) {
            sc_pullback += 10;
        }
    }
    if has_active_poi && aligned_h1 {
        sc_pullback += 14;
    }

    if has_bos_retest {
        sc_retest += 42;
    }
    if aligned_h1 && !is_breakout_momentum {
        sc_retest += 12;
    }

    if is_breakout_momentum {
        sc_breakout += 48;
    }
    if aligned_h1 && is_breakout_momentum {
        sc_breakout += 18;
    }

    if !aligned_h1 && !has_sweep && !has_active_poi {
        if let Some(pos) = pd_position {
            if (0.25..=0.75).contains(&pos) {
                sc_fade += 38;
            }
        }
    }

    // Iterate in exact TS object key insertion order
    let candidates: [(&'static str, u32); 6] = [
        ("liquidity_sweep_reversal", sc_sweep),
        ("smc_breaker_retest", sc_smc),
        ("trend_pullback_poi", sc_pullback),
        ("breakout_retest", sc_retest),
        ("range_fade", sc_fade),
        ("momentum_breakout", sc_breakout),
    ];
    let mut best_arch = "unclassified";
    let mut best_score = sc_unclassified;
    for (arch, sc) in candidates {
        if sc > best_score {
            best_score = sc;
            best_arch = arch;
        }
    }

    let confidence = best_score.clamp(30, 96);
    let (session_id, killzone_id) = active_session_and_killzone(open_utc_ms);

    EntryContext {
        session_id: session_id.to_string(),
        killzone_id: killzone_id.to_string(),
        h4_bias,
        h1_bias,
        m15_bias,
        aligned_h1,
        aligned_h4,
        pd_zone,
        pd_position,
        near_pdhl,
        matched_zones,
        candlestick_triggers,
        archetype: best_arch.to_string(),
        confidence,
    }
}

fn build_bucket(
    key: String,
    label_vi: String,
    label_en: String,
    items: &[&TradeStrategyClassification],
) -> DimensionBucket {
    let mut wins = 0usize;
    let mut gross_win = 0.0;
    let mut gross_loss = 0.0;
    for t in items {
        if t.net_pnl > 0.01 {
            wins += 1;
            gross_win += t.net_pnl;
        } else if t.net_pnl < -0.01 {
            gross_loss += t.net_pnl.abs();
        }
    }
    let net_pnl = round_dec(gross_win - gross_loss, 2);
    let win_rate = if items.is_empty() {
        0.0
    } else {
        round_dec((wins as f64 / items.len() as f64) * 100.0, 1)
    };
    let profit_factor = if gross_loss > 0.0 {
        round_dec(gross_win / gross_loss, 2)
    } else if gross_win > 0.0 {
        99.99
    } else {
        0.0
    };
    DimensionBucket {
        key,
        label_vi,
        label_en,
        trades: items.len(),
        wins,
        win_rate,
        net_pnl,
        profit_factor,
    }
}

pub fn analyze_strategy_fingerprint(
    payload: &FingerprintInputPayload,
    m1: &[IctBar],
    m5: &[IctBar],
    m15: &[IctBar],
    h1: &[IctBar],
    h4: &[IctBar],
    d1: &[IctBar],
) -> StrategyFingerprintReport {
    let dominant_symbol = payload.dominant_symbol.as_str();
    let candles = CandlesByTfSlice {
        m1,
        m5,
        m15,
        h1,
        h4,
        d1,
    };

    let mut smc_cache: SmcSliceCache = HashMap::new();
    let mut classifications: Vec<TradeStrategyClassification> =
        Vec::with_capacity(payload.history.len());
    let mut candles_matched_count = 0usize;

    for (i, t) in payload.history.iter().enumerate() {
        let open_utc_ms = t.open_time_utc_ms;
        let close_utc_ms = t.close_time_utc_ms;
        let net_pnl = round_dec(t.net_pnl, 2);
        let duration_min = t.duration_min;
        let sl_dist = if t.sl > 0.0 {
            round_dec((t.open_price - t.sl).abs(), 2)
        } else {
            0.0
        };
        let tp_dist = if t.tp > 0.0 {
            round_dec((t.tp - t.open_price).abs(), 2)
        } else {
            0.0
        };
        let planned_rr = if sl_dist > 0.0 && tp_dist > 0.0 {
            round_dec(tp_dist / sl_dist, 2)
        } else {
            0.0
        };
        let move_captured = if t.trade_type == "BUY" {
            t.close_price - t.open_price
        } else {
            t.open_price - t.close_price
        };
        let realized_rr = if sl_dist > 0.0 {
            round_dec(move_captured / sl_dist, 2)
        } else {
            0.0
        };

        let mut exec_bars = slice_bars_in_window(candles.m1, open_utc_ms, close_utc_ms, 60_000.0);
        if exec_bars.is_empty() {
            exec_bars = slice_bars_in_window(candles.m5, open_utc_ms, close_utc_ms, 300_000.0);
        }
        if exec_bars.is_empty() {
            exec_bars = slice_bars_in_window(candles.m15, open_utc_ms, close_utc_ms, 900_000.0);
        }

        let mut max_high = t.open_price.max(t.close_price);
        let mut min_low = t.open_price.min(t.close_price);
        let matched = !exec_bars.is_empty();
        if matched {
            candles_matched_count += 1;
            for b in exec_bars {
                if b.high > max_high {
                    max_high = b.high;
                }
                if b.low < min_low {
                    min_low = b.low;
                }
            }
        }
        let raw_mae = if t.trade_type == "BUY" {
            t.open_price - min_low
        } else {
            max_high - t.open_price
        };
        let raw_mfe = if t.trade_type == "BUY" {
            max_high - t.open_price
        } else {
            t.open_price - min_low
        };
        let mae = round_dec(raw_mae.max(0.0), 2);
        let mfe = round_dec(raw_mfe.max(0.0), 2);

        let exit_reason = classify_exit_reason(
            t.open_price,
            t.close_price,
            t.sl,
            t.tp,
            t.volume,
            net_pnl,
            dominant_symbol,
        );
        let ctx = extract_entry_context(
            dominant_symbol,
            &t.trade_type,
            t.open_price,
            open_utc_ms,
            &candles,
            &mut smc_cache,
        );

        let mut is_re_entry_after_loss = false;
        let mut is_stacked_with_prev = false;
        let mut most_recent_same_dir_close_ms = -1.0_f64;
        let mut most_recent_same_dir_net = 0.0_f64;

        for j in (0..i).rev() {
            let prev = &classifications[j];
            if prev.close_time_utc_ms > open_utc_ms && prev.trade_type == t.trade_type {
                is_stacked_with_prev = true;
            }
            if prev.trade_type == t.trade_type
                && prev.close_time_utc_ms <= open_utc_ms
                && prev.close_time_utc_ms > most_recent_same_dir_close_ms
            {
                most_recent_same_dir_close_ms = prev.close_time_utc_ms;
                most_recent_same_dir_net = prev.net_pnl;
            }
            if open_utc_ms - prev.open_time_utc_ms > 24.0 * 3_600_000.0 {
                break;
            }
        }
        if most_recent_same_dir_close_ms > 0.0 {
            let gap_min = (open_utc_ms - most_recent_same_dir_close_ms) / 60_000.0;
            if (0.0..=120.0).contains(&gap_min) && most_recent_same_dir_net < -0.5 {
                is_re_entry_after_loss = true;
            }
        }

        let (short_tag, label_vi, label_en) = archetype_meta(&ctx.archetype);
        classifications.push(TradeStrategyClassification {
            ticket: t.ticket,
            symbol: t.symbol.clone(),
            trade_type: t.trade_type.clone(),
            volume: t.volume,
            open_price: t.open_price,
            close_price: t.close_price,
            sl: t.sl,
            tp: t.tp,
            open_time_utc_ms: open_utc_ms,
            close_time_utc_ms: close_utc_ms,
            net_pnl,
            duration_min,
            sl_distance: sl_dist,
            tp_distance: tp_dist,
            planned_rr,
            realized_rr,
            mae,
            mfe,
            exit_reason: exit_reason.to_string(),
            session_id: ctx.session_id,
            killzone_id: ctx.killzone_id,
            h4_bias: ctx.h4_bias,
            h1_bias: ctx.h1_bias,
            m15_bias: ctx.m15_bias,
            aligned_h1: ctx.aligned_h1,
            aligned_h4: ctx.aligned_h4,
            pd_zone: ctx.pd_zone,
            pd_position: ctx.pd_position,
            near_pdhl: ctx.near_pdhl,
            matched_zones: ctx.matched_zones,
            candlestick_triggers: ctx.candlestick_triggers,
            archetype: ctx.archetype,
            archetype_short_tag: short_tag.to_string(),
            archetype_label_vi: label_vi.to_string(),
            archetype_label_en: label_en.to_string(),
            confidence: ctx.confidence,
            is_re_entry_after_loss,
            is_stacked_with_prev,
            candle_matched: matched,
        });
    }

    let mut open_positions: Vec<OpenPositionStrategyContext> =
        Vec::with_capacity(payload.positions.len());
    for p in &payload.positions {
        let sl_dist = if p.sl > 0.0 {
            round_dec((p.open_price - p.sl).abs(), 2)
        } else {
            0.0
        };
        let tp_dist = if p.tp > 0.0 {
            round_dec((p.tp - p.open_price).abs(), 2)
        } else {
            0.0
        };
        let planned_rr = if sl_dist > 0.0 && tp_dist > 0.0 {
            round_dec(tp_dist / sl_dist, 2)
        } else {
            0.0
        };
        let ctx = extract_entry_context(
            dominant_symbol,
            &p.trade_type,
            p.open_price,
            p.open_time_utc_ms,
            &candles,
            &mut smc_cache,
        );
        let (_short_tag, label_vi, label_en) = archetype_meta(&ctx.archetype);
        open_positions.push(OpenPositionStrategyContext {
            ticket: p.ticket,
            symbol: p.symbol.clone(),
            trade_type: p.trade_type.clone(),
            volume: p.volume,
            open_price: p.open_price,
            current_price: p.current_price,
            sl: p.sl,
            tp: p.tp,
            open_time_utc_ms: p.open_time_utc_ms,
            sl_distance: sl_dist,
            tp_distance: tp_dist,
            planned_rr,
            floating_profit: p.floating_profit,
            session_id: ctx.session_id,
            killzone_id: ctx.killzone_id,
            h4_bias: ctx.h4_bias,
            h1_bias: ctx.h1_bias,
            m15_bias: ctx.m15_bias,
            aligned_h1: ctx.aligned_h1,
            aligned_h4: ctx.aligned_h4,
            archetype: ctx.archetype,
            archetype_label_vi: label_vi.to_string(),
            archetype_label_en: label_en.to_string(),
            matched_zones: ctx.matched_zones,
        });
    }

    let mut arch_order: Vec<String> = Vec::new();
    let mut by_arch: HashMap<String, Vec<usize>> = HashMap::new();
    for (idx, c) in classifications.iter().enumerate() {
        if !by_arch.contains_key(&c.archetype) {
            arch_order.push(c.archetype.clone());
        }
        by_arch.entry(c.archetype.clone()).or_default().push(idx);
    }

    let mut clusters: Vec<StrategyClusterSummary> = arch_order
        .into_iter()
        .map(|archetype| {
            let idxs = &by_arch[&archetype];
            let (short_tag, label_vi, label_en) = archetype_meta(&archetype);
            let mut wins = 0usize;
            let mut losses = 0usize;
            let mut gross_win = 0.0;
            let mut gross_loss = 0.0;
            let mut sum_planned = 0.0;
            let mut cnt_planned = 0usize;
            let mut sum_realized = 0.0;
            let mut cnt_realized = 0usize;
            let mut sum_dur = 0.0;
            let mut sum_mae = 0.0;
            let mut sum_mfe = 0.0;

            for &idx in idxs {
                let item = &classifications[idx];
                if item.net_pnl > 0.01 {
                    wins += 1;
                    gross_win += item.net_pnl;
                } else if item.net_pnl < -0.01 {
                    losses += 1;
                    gross_loss += item.net_pnl.abs();
                }
                if item.planned_rr > 0.0 && item.planned_rr <= 15.0 {
                    sum_planned += item.planned_rr;
                    cnt_planned += 1;
                }
                if item.realized_rr.abs() <= 15.0 {
                    sum_realized += item.realized_rr;
                    cnt_realized += 1;
                }
                sum_dur += item.duration_min;
                sum_mae += item.mae;
                sum_mfe += item.mfe;
            }
            let n = idxs.len();
            let total_cls = classifications.len().max(1);
            StrategyClusterSummary {
                archetype,
                short_tag: short_tag.to_string(),
                label_vi: label_vi.to_string(),
                label_en: label_en.to_string(),
                count: n,
                share_pct: round_dec((n as f64 / total_cls as f64) * 100.0, 1),
                wins,
                losses,
                win_rate: round_dec((wins as f64 / n.max(1) as f64) * 100.0, 1),
                net_pnl: round_dec(gross_win - gross_loss, 2),
                profit_factor: if gross_loss > 0.0 {
                    round_dec(gross_win / gross_loss, 2)
                } else if gross_win > 0.0 {
                    99.99
                } else {
                    0.0
                },
                avg_planned_rr: round_dec(sum_planned / cnt_planned.max(1) as f64, 2),
                avg_realized_rr: round_dec(sum_realized / cnt_realized.max(1) as f64, 2),
                avg_duration_min: (sum_dur / n.max(1) as f64).round() as i64,
                avg_mae: round_dec(sum_mae / n.max(1) as f64, 2),
                avg_mfe: round_dec(sum_mfe / n.max(1) as f64, 2),
            }
        })
        .collect();

    clusters.sort_by(|a, b| {
        b.count
            .cmp(&a.count)
            .then_with(|| b.net_pnl.total_cmp(&a.net_pnl))
    });

    // Sizing & Risk DNA
    let lots: Vec<f64> = classifications
        .iter()
        .filter(|c| c.volume > 0.0)
        .map(|c| c.volume)
        .collect();
    let dominant_lot = mode_number(&lots);
    let fixed_lot_count = lots
        .iter()
        .filter(|&&l| (l - dominant_lot).abs() < 0.005)
        .count();

    let sl_dists: Vec<f64> = classifications
        .iter()
        .filter(|c| c.sl_distance > 0.0)
        .map(|c| c.sl_distance)
        .collect();
    let tp_dists: Vec<f64> = classifications
        .iter()
        .filter(|c| c.tp_distance > 0.0)
        .map(|c| c.tp_distance)
        .collect();
    let planned_rrs: Vec<f64> = classifications
        .iter()
        .filter(|c| c.planned_rr > 0.0 && c.planned_rr < 20.0)
        .map(|c| c.planned_rr)
        .collect();

    let median_sl_distance = round_dec(median_sorted(&sl_dists), 2);
    let median_tp_distance = round_dec(median_sorted(&tp_dists), 2);
    let median_planned_rr = round_dec(median_sorted(&planned_rrs), 2);
    let fixed_sl_count = sl_dists
        .iter()
        .filter(|&&s| (s - median_sl_distance).abs() <= 1.2)
        .count();

    let mut re_entries: Vec<&TradeStrategyClassification> = Vec::new();
    let mut fresh_entries: Vec<&TradeStrategyClassification> = Vec::new();
    let mut trailing_or_be_count = 0usize;
    let mut stacked_count = 0usize;
    let mut losers_reached_one_r_count = 0usize;
    let mut re_entry_pnl_sum = 0.0;
    let mut fresh_entry_pnl_sum = 0.0;

    for c in &classifications {
        if c.exit_reason == "TRAILING_OR_BE" {
            trailing_or_be_count += 1;
        }
        if c.is_stacked_with_prev {
            stacked_count += 1;
        }
        if c.net_pnl < 0.0 && c.sl_distance > 0.0 && c.mfe >= c.sl_distance {
            losers_reached_one_r_count += 1;
        }
        if c.is_re_entry_after_loss {
            re_entries.push(c);
            re_entry_pnl_sum += c.net_pnl;
        } else {
            fresh_entries.push(c);
            fresh_entry_pnl_sum += c.net_pnl;
        }
    }

    let dom_count = if payload.dominant_symbol_count > 0 {
        payload.dominant_symbol_count
    } else {
        classifications.len()
    };
    let sizing_dna = StrategySizingDna {
        dominant_symbol: dominant_symbol.to_string(),
        single_symbol_pct: round_dec(
            (dom_count as f64 / payload.total_history_count.max(1) as f64) * 100.0,
            1,
        ),
        dominant_lot,
        fixed_lot_pct: round_dec((fixed_lot_count as f64 / lots.len().max(1) as f64) * 100.0, 1),
        median_sl_distance,
        median_tp_distance,
        median_planned_rr,
        fixed_sl_pct: round_dec(
            (fixed_sl_count as f64 / sl_dists.len().max(1) as f64) * 100.0,
            1,
        ),
        trailing_or_be_count,
        re_entry_after_loss_count: re_entries.len(),
        re_entry_net_pnl: round_dec(re_entry_pnl_sum, 2),
        fresh_entry_net_pnl: round_dec(fresh_entry_pnl_sum, 2),
        stacked_count,
        losers_reached_one_r_count,
    };

    // Dimensions
    let mut kz_order: Vec<String> = Vec::new();
    let mut kz_map: HashMap<String, Vec<&TradeStrategyClassification>> = HashMap::new();
    for c in &classifications {
        if !kz_map.contains_key(&c.killzone_id) {
            kz_order.push(c.killzone_id.clone());
        }
        kz_map.entry(c.killzone_id.clone()).or_default().push(c);
    }
    let mut by_killzone: Vec<DimensionBucket> = kz_order
        .into_iter()
        .map(|key| {
            let (vi, en) = killzone_label(&key);
            let label_vi = if vi.is_empty() { key.clone() } else { vi.to_string() };
            let label_en = if en.is_empty() { key.clone() } else { en.to_string() };
            build_bucket(key.clone(), label_vi, label_en, &kz_map[&key])
        })
        .collect();
    by_killzone.sort_by(|a, b| b.net_pnl.total_cmp(&a.net_pnl));

    let aligned_items: Vec<&TradeStrategyClassification> =
        classifications.iter().filter(|c| c.aligned_h1).collect();
    let counter_items: Vec<&TradeStrategyClassification> =
        classifications.iter().filter(|c| !c.aligned_h1).collect();
    let by_h1_alignment = vec![
        build_bucket(
            "aligned".to_string(),
            "Thuận cấu trúc H1".to_string(),
            "Aligned with H1".to_string(),
            &aligned_items,
        ),
        build_bucket(
            "counter".to_string(),
            "Ngược cấu trúc H1".to_string(),
            "Counter H1".to_string(),
            &counter_items,
        ),
    ];

    let sell_items: Vec<&TradeStrategyClassification> = classifications
        .iter()
        .filter(|c| c.trade_type == "SELL")
        .collect();
    let buy_items: Vec<&TradeStrategyClassification> = classifications
        .iter()
        .filter(|c| c.trade_type == "BUY")
        .collect();
    let by_direction = vec![
        build_bucket(
            "SELL".to_string(),
            "SELL (Short)".to_string(),
            "SELL (Short)".to_string(),
            &sell_items,
        ),
        build_bucket(
            "BUY".to_string(),
            "BUY (Long)".to_string(),
            "BUY (Long)".to_string(),
            &buy_items,
        ),
    ];

    let mut exit_order: Vec<String> = Vec::new();
    let mut exit_map: HashMap<String, Vec<&TradeStrategyClassification>> = HashMap::new();
    for c in &classifications {
        if !exit_map.contains_key(&c.exit_reason) {
            exit_order.push(c.exit_reason.clone());
        }
        exit_map.entry(c.exit_reason.clone()).or_default().push(c);
    }
    let mut by_exit_reason: Vec<DimensionBucket> = exit_order
        .into_iter()
        .map(|key| {
            let (vi, en) = exit_reason_label(&key);
            build_bucket(
                key.clone(),
                vi.to_string(),
                en.to_string(),
                &exit_map[&key],
            )
        })
        .collect();
    by_exit_reason.sort_by(|a, b| b.trades.cmp(&a.trades));

    let by_entry_type = vec![
        build_bucket(
            "fresh".to_string(),
            "Lệnh mới (Fresh Setup)".to_string(),
            "Fresh Setup".to_string(),
            &fresh_entries,
        ),
        build_bucket(
            "reentry".to_string(),
            "Vào lại sau SL (<2h)".to_string(),
            "Re-entry Post-SL (<2h)".to_string(),
            &re_entries,
        ),
    ];

    let mut gross_win = 0.0;
    let mut gross_loss = 0.0;
    let mut total_wins = 0usize;
    for c in &classifications {
        if c.net_pnl > 0.01 {
            total_wins += 1;
            gross_win += c.net_pnl;
        } else if c.net_pnl < -0.01 {
            gross_loss += c.net_pnl.abs();
        }
    }
    let net_pnl = round_dec(gross_win - gross_loss, 2);
    let win_rate = round_dec(
        (total_wins as f64 / classifications.len().max(1) as f64) * 100.0,
        1,
    );
    let profit_factor = if gross_loss > 0.0 {
        round_dec(gross_win / gross_loss, 2)
    } else if gross_win > 0.0 {
        99.99
    } else {
        0.0
    };

    // Dominant Strategy Identity
    let non_empty: Vec<&StrategyClusterSummary> = clusters
        .iter()
        .filter(|c| c.archetype != "unclassified")
        .collect();
    let top = non_empty.first().copied().or_else(|| clusters.first());
    let second = non_empty.get(1).copied();

    let with_h1 = &by_h1_alignment[0];
    let counter_h1 = &by_h1_alignment[1];
    let sell_bucket = &by_direction[0];
    let buy_bucket = &by_direction[1];

    let is_asymmetric_rr = sizing_dna.median_planned_rr >= 2.0;
    let is_fixed_risk = sizing_dna.fixed_sl_pct >= 65.0 && sizing_dna.fixed_lot_pct >= 70.0;
    let best_kz = by_killzone.first();

    let h1_edge_vi = if with_h1.net_pnl > counter_h1.net_pnl + 100.0 {
        format!(
            "có lợi thế rõ rệt khi thuận cấu trúc H1 ({}${} vs ngược H1 ${})",
            if with_h1.net_pnl >= 0.0 { "+" } else { "" },
            fmt_js_num(with_h1.net_pnl),
            fmt_js_num(counter_h1.net_pnl)
        )
    } else {
        "đánh hai chiều quanh cấu trúc H1".to_string()
    };
    let h1_edge_en = if with_h1.net_pnl > counter_h1.net_pnl + 100.0 {
        format!(
            "strong edge when aligned with H1 structure ({}${} vs counter-H1 ${})",
            if with_h1.net_pnl >= 0.0 { "+" } else { "" },
            fmt_js_num(with_h1.net_pnl),
            fmt_js_num(counter_h1.net_pnl)
        )
    } else {
        "trading both sides around H1 structure".to_string()
    };

    let dir_bias_vi = if sell_bucket.trades as f64 >= buy_bucket.trades as f64 * 1.6 {
        format!(
            "thiên hướng Short ({}/{} lệnh SELL)",
            sell_bucket.trades,
            sell_bucket.trades + buy_bucket.trades
        )
    } else if buy_bucket.trades as f64 >= sell_bucket.trades as f64 * 1.6 {
        format!(
            "thiên hướng Long ({}/{} lệnh BUY)",
            buy_bucket.trades,
            sell_bucket.trades + buy_bucket.trades
        )
    } else {
        "giao dịch cân bằng cả BUY và SELL".to_string()
    };
    let dir_bias_en = if sell_bucket.trades as f64 >= buy_bucket.trades as f64 * 1.6 {
        format!(
            "short-biased ({}/{} SELL)",
            sell_bucket.trades,
            sell_bucket.trades + buy_bucket.trades
        )
    } else if buy_bucket.trades as f64 >= sell_bucket.trades as f64 * 1.6 {
        format!(
            "long-biased ({}/{} BUY)",
            buy_bucket.trades,
            sell_bucket.trades + buy_bucket.trades
        )
    } else {
        "balanced long/short execution".to_string()
    };

    let rr_label = if is_asymmetric_rr {
        format!("Asymmetric 1:{:.1} Intraday", sizing_dna.median_planned_rr)
    } else {
        format!("Intraday {:.1}R", sizing_dna.median_planned_rr)
    };

    let top_arch = top
        .map(|c| c.archetype.as_str())
        .unwrap_or("liquidity_sweep_reversal");
    let (top_tag, arch_short_vi, arch_short_en) = archetype_meta(top_arch);
    let second_part = match second {
        Some(s) => format!(" + {}", archetype_meta(&s.archetype).0),
        None => String::new(),
    };
    let risk_frag_vi = if is_fixed_risk {
        format!(
            "quản trị rủi ro cố định ({}L · SL ${} · TP ${})",
            fmt_js_num(sizing_dna.dominant_lot),
            fmt_js_num(sizing_dna.median_sl_distance),
            fmt_js_num(sizing_dna.median_tp_distance)
        )
    } else {
        "khối lượng linh hoạt".to_string()
    };
    let risk_frag_en = if is_fixed_risk {
        format!(
            "fixed risk bracket ({}L · SL ${} · TP ${})",
            fmt_js_num(sizing_dna.dominant_lot),
            fmt_js_num(sizing_dna.median_sl_distance),
            fmt_js_num(sizing_dna.median_tp_distance)
        )
    } else {
        "variable sizing".to_string()
    };
    let kz_suffix_vi = match best_kz {
        Some(k) => format!(", phiên hiệu quả nhất: {}", k.label_vi),
        None => String::new(),
    };
    let kz_suffix_en = match best_kz {
        Some(k) => format!(", best window: {}", k.label_en),
        None => String::new(),
    };
    let dom_confidence = match top {
        Some(t) => ((t.share_pct + 45.0).round() as i64).clamp(55, 95) as u32,
        None => 55,
    };

    let dominant_strategy = DominantStrategyIdentity {
        archetype: top_arch.to_string(),
        style_code: format!(
            "{}_{}_{}",
            top_tag.to_uppercase(),
            if is_fixed_risk { "FIXED_RISK" } else { "DYNAMIC" },
            if is_asymmetric_rr { "HIGH_RR" } else { "SCALP" }
        ),
        title_vi: format!("{}{} ({})", arch_short_vi, second_part, rr_label),
        title_en: format!("{}{} ({})", arch_short_en, second_part, rr_label),
        subtitle_vi: format!(
            "Chuyên {} ({}%), {}, {}, win rate {}%, {}{}.",
            sizing_dna.dominant_symbol,
            fmt_js_num(sizing_dna.single_symbol_pct),
            dir_bias_vi,
            risk_frag_vi,
            fmt_js_num(win_rate),
            h1_edge_vi,
            kz_suffix_vi
        ),
        subtitle_en: format!(
            "{} specialist ({}%), {}, {}, {}% win rate, {}{}.",
            sizing_dna.dominant_symbol,
            fmt_js_num(sizing_dna.single_symbol_pct),
            dir_bias_en,
            risk_frag_en,
            fmt_js_num(win_rate),
            h1_edge_en,
            kz_suffix_en
        ),
        confidence: dom_confidence,
    };

    // Strengths & Leaks
    let mut strengths_vi: Vec<String> = Vec::new();
    let mut strengths_en: Vec<String> = Vec::new();
    let mut leaks_vi: Vec<String> = Vec::new();
    let mut leaks_en: Vec<String> = Vec::new();

    if sizing_dna.fixed_lot_pct >= 70.0 && sizing_dna.fixed_sl_pct >= 65.0 {
        strengths_vi.push(format!(
            "Kỷ luật quản trị vốn cực cao: {}% lệnh dùng lot cố định {}L và {}% đặt SL cứng ~${} (tỷ lệ R:R kế hoạch 1:{}).",
            fmt_js_num(sizing_dna.fixed_lot_pct),
            fmt_js_num(sizing_dna.dominant_lot),
            fmt_js_num(sizing_dna.fixed_sl_pct),
            fmt_js_num(sizing_dna.median_sl_distance),
            fmt_js_num(sizing_dna.median_planned_rr)
        ));
        strengths_en.push(format!(
            "High sizing discipline: {}% fixed {}L volume and {}% fixed ~${} SL (planned 1:{} R:R).",
            fmt_js_num(sizing_dna.fixed_lot_pct),
            fmt_js_num(sizing_dna.dominant_lot),
            fmt_js_num(sizing_dna.fixed_sl_pct),
            fmt_js_num(sizing_dna.median_sl_distance),
            fmt_js_num(sizing_dna.median_planned_rr)
        ));
    }

    if with_h1.net_pnl > 0.0 && counter_h1.net_pnl < 0.0 {
        strengths_vi.push(format!(
            "Lợi thế rõ ràng khi đánh thuận cấu trúc H1: {} lệnh thuận H1 tạo ra +${} (PF {}).",
            with_h1.trades,
            fmt_js_num(with_h1.net_pnl),
            fmt_js_num(with_h1.profit_factor)
        ));
        strengths_en.push(format!(
            "Clear H1 structure edge: {} H1-aligned trades generated +${} (PF {}).",
            with_h1.trades,
            fmt_js_num(with_h1.net_pnl),
            fmt_js_num(with_h1.profit_factor)
        ));
        leaks_vi.push(format!(
            "Rò rỉ từ lệnh ngược H1: {} lệnh ngược cấu trúc H1 đang âm ${} (Winrate {}%).",
            counter_h1.trades,
            fmt_js_num(counter_h1.net_pnl),
            fmt_js_num(counter_h1.win_rate)
        ));
        leaks_en.push(format!(
            "Counter-H1 drag: {} counter-H1 trades netted ${} ({}% WR).",
            counter_h1.trades,
            fmt_js_num(counter_h1.net_pnl),
            fmt_js_num(counter_h1.win_rate)
        ));
    }

    if re_entries.len() >= 3 {
        if sizing_dna.re_entry_net_pnl < 0.0 {
            leaks_vi.push(format!(
                "Thói quen \"bắn đúp\" sau SL: {} lệnh vào lại cùng chiều trong 2h sau lệnh thua làm mất ${:.2}, trong khi lệnh mới (Fresh) lãi +${:.2}.",
                re_entries.len(),
                sizing_dna.re_entry_net_pnl.abs(),
                sizing_dna.fresh_entry_net_pnl
            ));
            leaks_en.push(format!(
                "Post-SL re-entry leak: {} same-direction re-entries within 2h after a loss cost ${:.2}, while fresh setups netted +${:.2}.",
                re_entries.len(),
                sizing_dna.re_entry_net_pnl.abs(),
                sizing_dna.fresh_entry_net_pnl
            ));
        } else if sizing_dna.re_entry_net_pnl > 50.0 {
            strengths_vi.push(format!(
                "Kỹ năng \"Sniper Re-entry\" hiệu quả: {} lệnh vào lại sau khi bị quét SL (<2h) đạt Net +${:.2} (cao hơn nhóm lệnh mới +${:.2}).",
                re_entries.len(),
                sizing_dna.re_entry_net_pnl,
                sizing_dna.fresh_entry_net_pnl
            ));
            strengths_en.push(format!(
                "Effective Second-Chance Re-entries: {} post-SL re-entries (<2h) netted +${:.2} (outperforming fresh setups at +${:.2}).",
                re_entries.len(),
                sizing_dna.re_entry_net_pnl,
                sizing_dna.fresh_entry_net_pnl
            ));
        }
    }

    if losers_reached_one_r_count >= 3 {
        leaks_vi.push(format!(
            "Có {} lệnh thua từng chạy đúng hướng >= +1R (MFE >= SL ${}) nhưng không dời BE/chốt bớt nên quay đầu dính SL.",
            losers_reached_one_r_count,
            fmt_js_num(sizing_dna.median_sl_distance)
        ));
        leaks_en.push(format!(
            "{} losing trades reached >= +1R unrealized profit (MFE >= ${} SL) before reversing to a loss.",
            losers_reached_one_r_count,
            fmt_js_num(sizing_dna.median_sl_distance)
        ));
    }

    if let Some(worst_kz) = by_killzone.last() {
        if worst_kz.net_pnl < -40.0 {
            leaks_vi.push(format!(
                "Khung giờ rò rỉ nặng nhất là {}: {} lệnh, Net ${} (WR {}%).",
                worst_kz.label_vi,
                worst_kz.trades,
                fmt_js_num(worst_kz.net_pnl),
                fmt_js_num(worst_kz.win_rate)
            ));
            leaks_en.push(format!(
                "Weakest timing window is {}: {} trades, Net ${} ({}% WR).",
                worst_kz.label_en,
                worst_kz.trades,
                fmt_js_num(worst_kz.net_pnl),
                fmt_js_num(worst_kz.win_rate)
            ));
        }
    }

    StrategyFingerprintReport {
        symbol: dominant_symbol.to_string(),
        broker_offset_hours: payload.broker_offset_hours,
        total_trades: classifications.len(),
        candles_matched_count,
        net_pnl,
        win_rate,
        profit_factor,
        dominant_strategy,
        sizing_dna,
        clusters,
        dimensions: FingerprintDimensions {
            by_killzone,
            by_h1_alignment,
            by_direction,
            by_exit_reason,
            by_entry_type,
        },
        strengths_vi,
        strengths_en,
        leaks_vi,
        leaks_en,
        open_positions,
        trades: classifications,
    }
}

fn decode_ict_bars_range(flat: &[f64], start_bar: usize, bar_count: usize) -> Result<Vec<IctBar>, String> {
    if bar_count == 0 {
        return Ok(Vec::new());
    }
    let start_f64 = start_bar * 6;
    let end_f64 = start_f64 + bar_count * 6;
    if end_f64 > flat.len() {
        return Err("Packed bars slice out of bounds".to_string());
    }
    let mut out = Vec::with_capacity(bar_count);
    for (idx, chunk) in flat[start_f64..end_f64].chunks_exact(6).enumerate() {
        let time = chunk[0];
        let open = chunk[1];
        let high = chunk[2];
        let low = chunk[3];
        let close = chunk[4];
        let volume = chunk[5];
        if !open.is_finite() || !high.is_finite() || !low.is_finite() || !close.is_finite() {
            return Err(format!("Bar {} contains non-finite OHLC value", idx));
        }
        out.push(IctBar {
            timestamp: if time.is_finite() { time } else { idx as f64 },
            open,
            high,
            low,
            close,
            volume: if volume.is_finite() { Some(volume) } else { None },
        });
    }
    Ok(out)
}

#[no_mangle]
pub unsafe extern "C" fn charterm_strategy_fingerprint_binary(
    bars_ptr: *const f64,
    counts_ptr: *const usize,
    input_ptr: *const u8,
    input_len: usize,
) -> *mut c_char {
    let err = |msg: &str| -> *mut c_char {
        let escaped = msg.replace('\\', "\\\\").replace('"', "\\\"");
        let s = format!("{{\"error\":\"{}\"}}", escaped);
        CString::new(s).unwrap_or_default().into_raw()
    };

    if counts_ptr.is_null() || input_ptr.is_null() || input_len == 0 {
        return err("Missing counts or payload");
    }
    let counts = std::slice::from_raw_parts(counts_ptr, 6);
    let Some(total_bars) = counts.iter().try_fold(0usize, |acc, &c| acc.checked_add(c)) else {
        return err("Bar count sum overflow");
    };
    let flat = if total_bars > 0 {
        if bars_ptr.is_null() {
            return err("Null bars pointer with non-zero counts");
        }
        let Some(total_f64) = total_bars.checked_mul(6) else {
            return err("Total bars buffer overflow");
        };
        if total_f64
            .checked_mul(std::mem::size_of::<f64>())
            .is_none_or(|bytes| bytes > isize::MAX as usize)
        {
            return err("Fingerprint bar buffer exceeds addressable limit");
        }
        std::slice::from_raw_parts(bars_ptr, total_f64)
    } else {
        &[]
    };

    let payload_slice = std::slice::from_raw_parts(input_ptr, input_len);
    let payload: FingerprintInputPayload = match serde_json::from_slice(payload_slice) {
        Ok(p) => p,
        Err(e) => return err(&format!("Invalid fingerprint payload JSON: {}", e)),
    };

    let mut offset = 0usize;
    let m1 = match decode_ict_bars_range(flat, offset, counts[0]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[0];
    let m5 = match decode_ict_bars_range(flat, offset, counts[1]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[1];
    let m15 = match decode_ict_bars_range(flat, offset, counts[2]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[2];
    let h1 = match decode_ict_bars_range(flat, offset, counts[3]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[3];
    let h4 = match decode_ict_bars_range(flat, offset, counts[4]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };
    offset += counts[4];
    let d1 = match decode_ict_bars_range(flat, offset, counts[5]) {
        Ok(v) => v,
        Err(e) => return err(&e),
    };

    let report = analyze_strategy_fingerprint(&payload, &m1, &m5, &m15, &h1, &h4, &d1);
    match serde_json::to_string(&report) {
        Ok(json) => match CString::new(json) {
            Ok(cstr) => cstr.into_raw(),
            Err(_) => err("Nul byte in serialized fingerprint report"),
        },
        Err(e) => err(&format!("Failed to serialize fingerprint report: {}", e)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn handles_empty_history() {
        let payload = FingerprintInputPayload {
            dominant_symbol: "XAUUSD".to_string(),
            total_history_count: 0,
            dominant_symbol_count: 0,
            broker_offset_hours: 2.0,
            history: vec![],
            positions: vec![],
        };
        let rpt = analyze_strategy_fingerprint(&payload, &[], &[], &[], &[], &[], &[]);
        assert_eq!(rpt.total_trades, 0);
        assert_eq!(rpt.net_pnl, 0.0);
        assert!(rpt.clusters.is_empty());
    }
}
