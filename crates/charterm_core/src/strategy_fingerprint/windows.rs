use std::collections::HashMap;

use crate::ict_smc::IctBar;
use crate::price_action::{ny_total_minutes, round_dec};

#[inline]
pub(super) fn fmt_js_num(v: f64) -> String {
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
pub(super) fn archetype_meta(id: &str) -> (&'static str, &'static str, &'static str) {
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
pub(super) fn killzone_label(id: &str) -> (&'static str, &'static str) {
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
pub(super) fn exit_reason_label(id: &str) -> (&'static str, &'static str) {
    match id {
        "TP" => ("Chạm TP", "Hit TP"),
        "SL" => ("Chạm SL gốc", "Hit Initial SL"),
        "TRAILING_OR_BE" => ("Dịch SL / Hòa vốn", "Trailing SL / BE"),
        "MANUAL_PROFIT" => ("Chốt tay có lãi", "Manual Profit"),
        _ => ("Cắt tay lỗ", "Manual Loss"),
    }
}

pub(super) fn median_sorted(values: &[f64]) -> f64 {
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

pub(super) fn mode_number(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    let max_abs = values.iter().fold(0.0_f64, |acc, &v| acc.max(v.abs()));
    let (decimals, scale) = if max_abs > 0.0 && max_abs < 0.1 {
        (4u32, 10_000.0)
    } else {
        (2u32, 100.0)
    };
    // Preserve first-appearance tie-break semantics
    let mut counts: HashMap<i64, usize> = HashMap::new();
    let mut best = round_dec(values[0], decimals);
    let mut best_count = 0usize;
    for &v in values {
        let rounded = round_dec(v, decimals);
        let key = (rounded * scale).round() as i64;
        let c = *counts.get(&key).unwrap_or(&0) + 1;
        counts.insert(key, c);
        if c > best_count {
            best_count = c;
            best = rounded;
        }
    }
    best
}

pub(super) fn slice_closed_bars_range(bars: &[IctBar], utc_ms: f64, max_bars: usize) -> (usize, usize) {
    if bars.is_empty() || utc_ms <= 0.0 {
        return (0, 0);
    }
    let end = bars.partition_point(|b| b.timestamp <= utc_ms);
    let closed_end = if end > 1 { end - 1 } else { end };
    let start = closed_end.saturating_sub(max_bars);
    (start, closed_end)
}

pub(super) fn slice_closed_bars_before(bars: &[IctBar], utc_ms: f64, max_bars: usize) -> &[IctBar] {
    let (start, closed_end) = slice_closed_bars_range(bars, utc_ms, max_bars);
    &bars[start..closed_end]
}

pub(super) fn slice_bars_in_window(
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

pub(super) fn get_price_tolerance(symbol: &str, price: f64) -> f64 {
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

pub(super) fn classify_exit_reason(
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

pub(super) fn active_session_and_killzone(utc_ms: f64) -> (&'static str, &'static str) {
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
