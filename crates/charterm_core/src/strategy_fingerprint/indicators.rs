use std::collections::{HashMap, HashSet};

use crate::ict_smc::{analyze_ict_smc, IctBar, IctSmcOptions, IctSmcResult};
use crate::price_action::round_dec;

use super::types::{CandlesByTfSlice, DimensionBucket, TradeStrategyClassification};
use super::windows::{
    active_session_and_killzone, get_price_tolerance, slice_closed_bars_before,
    slice_closed_bars_range,
};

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

pub(super) struct EntryContext {
    pub(super) session_id: String,
    pub(super) killzone_id: String,
    pub(super) h4_bias: String,
    pub(super) h1_bias: String,
    pub(super) m15_bias: String,
    pub(super) aligned_h1: bool,
    pub(super) aligned_h4: bool,
    pub(super) pd_zone: String,
    pub(super) pd_position: Option<f64>,
    pub(super) near_pdhl: bool,
    pub(super) matched_zones: Vec<String>,
    pub(super) candlestick_triggers: Vec<String>,
    pub(super) archetype: String,
    pub(super) confidence: u32,
}

fn push_unique(vec: &mut Vec<String>, seen: &mut HashSet<String>, val: String) {
    if seen.insert(val.clone()) {
        vec.push(val);
    }
}

pub(super) type SmcSliceCache = HashMap<(u8, usize, usize), Option<IctSmcResult>>;

pub(super) fn extract_entry_context(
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

pub(super) fn build_bucket(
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
