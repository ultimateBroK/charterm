//! Pure Price Action Signal Engine & Rolling No-Lookahead Backtester (2026 Playbook).
//! Reuses `crate::ict_smc::analyze_ict_smc` cleanly in memory with zero JSON overhead per bar.

use crate::ffi_binary::BAR_STRIDE;
use crate::ict_smc::{analyze_ict_smc, IctBar, IctSmcOptions};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::ffi::CString;
use std::os::raw::c_char;

#[derive(Clone, Copy)]
pub struct PaBar {
    pub ts_ms: f64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum CloseThird {
    TopThird,
    BottomThird,
    MiddleThird,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum StructureBias {
    Bullish,
    Bearish,
    Neutral,
}

#[derive(Clone, Copy, PartialEq, Eq, Hash)]
pub enum PaSetupType {
    SmcASequence,
    LiquiditySweepReversal,
    TrendPullback,
    FalseBreakout,
    BreakoutRetest,
    RangeFade,
    None,
}

impl PaSetupType {
    fn as_str(self) -> &'static str {
        match self {
            PaSetupType::SmcASequence => "smc_a_sequence",
            PaSetupType::LiquiditySweepReversal => "liquidity_sweep_reversal",
            PaSetupType::TrendPullback => "trend_pullback",
            PaSetupType::FalseBreakout => "false_breakout",
            PaSetupType::BreakoutRetest => "breakout_retest",
            PaSetupType::RangeFade => "range_fade",
            PaSetupType::None => "none",
        }
    }

    fn priority(self) -> i32 {
        match self {
            PaSetupType::SmcASequence => 6,
            PaSetupType::LiquiditySweepReversal => 5,
            PaSetupType::TrendPullback => 4,
            PaSetupType::FalseBreakout => 3,
            PaSetupType::BreakoutRetest => 2,
            PaSetupType::RangeFade => 1,
            PaSetupType::None => 0,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ExecModel {
    Confirmation,
    Retest,
    LimitCe,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Direction {
    Buy,
    Sell,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum ZoneFreshness {
    Untested,
    TestedOnce,
    TestedMultiple,
}

pub struct PaBacktestConfig {
    pub symbol_class: u32, // 0=FX, 1=XAU, 2=JPY, 3=BTC/ETH
    pub decimals: u32,
    pub pip_size: f64,
    pub spread_points: f64,
    pub slippage_points: f64,
    pub initial_balance: f64,
    pub risk_percent: f64,
    pub exec_model: ExecModel,
    pub min_window_size: usize,
    pub max_trades: usize,
    pub max_pending_bars: usize,
    pub early_be_r: f64, // <= 0.0 disables
    pub require_killzone: bool,
    pub ltf_swing_len: usize,
    pub is_intraday_tf: bool,
    pub htf_tf_ms: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaBacktestTradeOut {
    pub id: usize,
    pub setup: &'static str,
    pub direction: &'static str,
    pub entry_index: usize,
    pub entry_timestamp: f64,
    pub entry_price: f64,
    pub stop_loss: f64,
    pub take_profit1: f64,
    pub take_profit2: f64,
    pub planned_rr: f64,
    pub lot_size: f64,
    pub risk_usd: f64,
    pub exit_index: usize,
    pub exit_timestamp: f64,
    pub exit_price: f64,
    pub exit_reason: &'static str,
    pub tp1_hit: bool,
    pub pnl_r: f64,
    pub pnl_usd: f64,
    pub mae_points: f64,
    pub mfe_points: f64,
    pub initial_risk_dist: f64,
    pub mae_r: f64,
    pub mfe_r: f64,
    pub entry_session: &'static str,
    pub balance_after: f64,
    pub bars_held: usize,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaSetupStatOut {
    pub setup: &'static str,
    pub trades_count: usize,
    pub win_count: usize,
    pub loss_count: usize,
    pub win_rate: f64,
    pub total_pnl_r: f64,
    pub total_pnl_usd: f64,
    pub expectancy_r: f64,
    pub profit_factor: f64,
    pub avg_hold_bars: i64,
    pub avg_mae_r: f64,
    pub avg_mfe_r: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaEquityPointOut {
    pub timestamp: f64,
    pub balance: f64,
    pub drawdown_pct: f64,
    pub pnl_r: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaGradeDistOut {
    pub grade_a: usize,
    pub grade_b: usize,
    pub grade_c: usize,
    pub skipped_trades: usize,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaBacktestResultOut {
    pub total_candles: usize,
    pub initial_balance: f64,
    pub final_balance: f64,
    pub total_pnl_usd: f64,
    pub total_pnl_r: f64,
    pub return_pct: f64,
    pub total_trades: usize,
    pub win_trades: usize,
    pub loss_trades: usize,
    pub win_rate: f64,
    pub loss_rate: f64,
    pub avg_win_r: f64,
    pub avg_loss_r: f64,
    pub expectancy_r: f64,
    pub profit_factor: f64,
    pub max_drawdown_pct: f64,
    pub max_drawdown_usd: f64,
    pub avg_mae_points: f64,
    pub avg_mfe_points: f64,
    pub avg_stop_distance: f64,
    pub avg_tp1_distance: f64,
    pub avg_bars_held: i64,
    pub grade_distribution: PaGradeDistOut,
    pub executable_grade_a_count: usize,
    pub end_of_data_count: usize,
    pub setup_breakdown: Vec<PaSetupStatOut>,
    pub equity_curve: Vec<PaEquityPointOut>,
    pub trades: Vec<PaBacktestTradeOut>,
    pub pending_orders_count: usize,
    pub filled_orders_count: usize,
    pub invalidated_orders_count: usize,
    pub chased_orders_count: usize,
    pub expired_orders_count: usize,
    pub tp1_reached_count: usize,
    pub tp2_hit_count: usize,
    pub be_hit_count: usize,
    pub sl_hit_count: usize,
    pub tp1_hit_rate_pct: f64,
    pub tp2_hit_rate_pct: f64,
    pub be_hit_rate_pct: f64,
    pub sl_hit_rate_pct: f64,
    pub fill_rate_pct: f64,
}

#[inline]
pub(crate) fn round_dec(v: f64, decimals: u32) -> f64 {
    if !v.is_finite() {
        return 0.0;
    }
    let scale = 10_f64.powi(decimals.min(10) as i32);
    let r = (v * scale).round() / scale;
    if r == 0.0 { 0.0 } else { r }
}

#[inline]
fn classify_session_utc(ts_ms: f64) -> &'static str {
    let secs = (ts_ms / 1000.0).floor() as i64;
    let hour = secs.div_euclid(3600).rem_euclid(24);
    if hour < 7 {
        "asia"
    } else if hour < 12 {
        "london"
    } else if hour < 17 {
        "ny_am"
    } else {
        "ny_pm"
    }
}

#[inline]
pub(crate) fn ny_total_minutes(t_sec: i64) -> i64 {
    // Guard against i64 overflow on extreme timestamps (outside ~1970..9999 CE)
    let clamped_sec = t_sec.clamp(-62_167_219_200, 253_402_300_799);
    // Civil date to check US DST (2nd Sun of Mar 07:00 UTC .. 1st Sun of Nov 06:00 UTC)
    let days = clamped_sec.div_euclid(86_400);
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as i64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let mut year = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    if m <= 2 {
        year += 1;
    }
    // Days from epoch to Jan 1 of `year`
    let days_from_civil = |y: i64, mo: i64, da: i64| -> i64 {
        let yy = if mo <= 2 { y - 1 } else { y };
        let e = if yy >= 0 { yy } else { yy - 399 } / 400;
        let yo = yy - e * 400;
        let do_y = (153 * (mo + if mo > 2 { -3 } else { 9 }) + 2) / 5 + da - 1;
        let do_e = yo * 365 + yo / 4 - yo / 100 + do_y;
        e * 146_097 + do_e - 719_468
    };
    let mar1 = days_from_civil(year, 3, 1);
    let mar1_dow = (mar1 + 4).rem_euclid(7); // 0=Sun
    let second_sun_mar = mar1 + ((7 - mar1_dow) % 7) + 7;
    let dst_start_sec = second_sun_mar * 86_400 + 7 * 3600;

    let nov1 = days_from_civil(year, 11, 1);
    let nov1_dow = (nov1 + 4).rem_euclid(7);
    let first_sun_nov = nov1 + ((7 - nov1_dow) % 7);
    let dst_end_sec = first_sun_nov * 86_400 + 6 * 3600;

    let offset_min = if clamped_sec >= dst_start_sec && clamped_sec < dst_end_sec {
        -240
    } else {
        -300
    };
    let utc_min = (clamped_sec.rem_euclid(86_400)) / 60;
    (utc_min + offset_min).rem_euclid(1440)
}

#[inline]
fn vn_day_and_week(t_sec: i64) -> (i64, i64) {
    let day_id = t_sec.saturating_add(7 * 3600).div_euclid(86_400);
    let week_id = day_id.saturating_add(3).div_euclid(7);
    (day_id, week_id)
}

struct PaSummary {
    bias: StructureBias,
    has_pinbar_bull: bool,
    has_pinbar_bear: bool,
    has_sweep_low: bool,
    has_sweep_high: bool,
    close_third: CloseThird,
    atr: f64,
    relative_atr: f64,
    is_displacement: bool,
}

fn compute_atr14(bars: &[PaBar]) -> f64 {
    if bars.len() < 2 {
        return bars.first().map(|b| b.high - b.low).unwrap_or(0.0);
    }
    let start = bars.len().saturating_sub(15);
    let mut sum = 0.0;
    let mut cnt = 0usize;
    for i in (start + 1)..bars.len() {
        let cur = bars[i];
        let prev = bars[i - 1];
        let tr = (cur.high - cur.low)
            .max((cur.high - prev.close).abs())
            .max((cur.low - prev.close).abs());
        sum += tr;
        cnt += 1;
    }
    if cnt > 0 { sum / cnt as f64 } else { 0.0 }
}

fn analyze_pa_bars(bars: &[PaBar], decimals: u32) -> Option<PaSummary> {
    if bars.len() < 5 {
        return None;
    }
    let last = bars[bars.len() - 1];
    let range = round_dec(last.high - last.low, decimals);
    let body = round_dec((last.close - last.open).abs(), decimals);
    let upper_shadow = round_dec(last.high - last.open.max(last.close), decimals);
    let lower_shadow = round_dec(last.open.min(last.close) - last.low, decimals);

    let close_third = if range > 0.0 {
        if last.close >= last.low + (range * 2.0) / 3.0 {
            CloseThird::TopThird
        } else if last.close <= last.low + range / 3.0 {
            CloseThird::BottomThird
        } else {
            CloseThird::MiddleThird
        }
    } else {
        CloseThird::MiddleThird
    };

    let prior = &bars[..bars.len() - 1];
    let raw_atr = if prior.len() >= 2 {
        compute_atr14(prior)
    } else {
        compute_atr14(bars)
    };
    let atr = round_dec(raw_atr, decimals);
    let relative_atr = if atr > 0.0 { round_dec(range / atr, 2) } else { 1.0 };
    let is_displacement = relative_atr >= 1.2;

    let mut has_pinbar_bull = false;
    let mut has_pinbar_bear = false;
    if range > 0.0 {
        let upper_pct = upper_shadow / range;
        let lower_pct = lower_shadow / range;
        if lower_shadow >= body * 1.6 && upper_pct <= 0.25 {
            has_pinbar_bull = true;
        }
        if upper_shadow >= body * 1.6 && lower_pct <= 0.25 {
            has_pinbar_bear = true;
        }
    }

    let recent_start = bars.len().saturating_sub(25);
    let recent = &bars[recent_start..];
    let mut swing_highs: Vec<f64> = Vec::new();
    let mut swing_lows: Vec<f64> = Vec::new();
    if recent.len() >= 5 {
        for i in 2..(recent.len() - 2) {
            let b = recent[i];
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

    let mut hh = false;
    let mut lh = false;
    if swing_highs.len() >= 2 {
        let last_h = swing_highs[swing_highs.len() - 1];
        let prev_h = swing_highs[swing_highs.len() - 2];
        if last_h > prev_h { hh = true; }
        if last_h < prev_h { lh = true; }
    }
    let mut hl = false;
    let mut ll = false;
    if swing_lows.len() >= 2 {
        let last_l = swing_lows[swing_lows.len() - 1];
        let prev_l = swing_lows[swing_lows.len() - 2];
        if last_l > prev_l { hl = true; }
        if last_l < prev_l { ll = true; }
    }

    let mut has_sweep_high = false;
    for &sh in &swing_highs {
        if last.high > sh && last.close < sh {
            has_sweep_high = true;
            break;
        }
    }
    let mut has_sweep_low = false;
    for &sl in &swing_lows {
        if last.low < sl && last.close > sl {
            has_sweep_low = true;
            break;
        }
    }

    let mut bias = StructureBias::Neutral;
    if hh || hl {
        bias = StructureBias::Bullish;
    }
    if lh || ll {
        bias = if bias == StructureBias::Bullish {
            StructureBias::Neutral
        } else {
            StructureBias::Bearish
        };
    }

    Some(PaSummary {
        bias,
        has_pinbar_bull,
        has_pinbar_bear,
        has_sweep_low,
        has_sweep_high,
        close_third,
        atr,
        relative_atr,
        is_displacement,
    })
}

struct SuiteSweepsSummary {
    has_recent_low_sweep: bool,
    has_recent_high_sweep: bool,
    latest_low_sweep_extreme: Option<f64>,
    latest_high_sweep_extreme: Option<f64>,
}

fn compute_suite_sweeps_pa(
    bars: &[PaBar],
    swing_len: usize,
    decimals: u32,
    fallback_atr: f64,
    is_intraday: bool,
) -> SuiteSweepsSummary {
    let n = bars.len();
    if n < 6 {
        return SuiteSweepsSummary {
            has_recent_low_sweep: false,
            has_recent_high_sweep: false,
            latest_low_sweep_extreme: None,
            latest_high_sweep_extreme: None,
        };
    }

    let mut atr_series = vec![0.0f64; n];
    let mut trs = vec![0.0f64; n];
    for i in 1..n {
        trs[i] = (bars[i].high - bars[i].low)
            .max((bars[i].high - bars[i - 1].close).abs())
            .max((bars[i].low - bars[i - 1].close).abs());
    }
    let mut win_sum = 0.0;
    for i in 1..n {
        win_sum += trs[i];
        if i > 14 {
            win_sum -= trs[i - 14];
            atr_series[i] = win_sum / 14.0;
        } else {
            atr_series[i] = win_sum / i as f64;
        }
    }
    let last_atr = if atr_series[n - 1] > 0.0 {
        atr_series[n - 1]
    } else {
        fallback_atr
    };
    let safe_atr = if last_atr > 0.0 {
        last_atr
    } else {
        (bars[n - 1].high - bars[n - 1].low).abs().max(1e-5)
    };

    #[derive(Clone, Copy)]
    struct SwPt {
        index: usize,
        level: f64,
    }
    let mut shs = Vec::new();
    let mut sls = Vec::new();
    let last_pivot_idx = n.saturating_sub(1 + swing_len);
    if swing_len <= last_pivot_idx {
        for i in swing_len..=last_pivot_idx {
            let ph = bars[i].high;
            let pl = bars[i].low;
            let mut is_h = true;
            let mut is_l = true;
            for j in (i - swing_len)..=(i + swing_len) {
                if j == i {
                    continue;
                }
                if bars[j].high >= ph {
                    is_h = false;
                }
                if bars[j].low <= pl {
                    is_l = false;
                }
                if !is_h && !is_l {
                    break;
                }
            }
            if is_h {
                shs.push(SwPt { index: i, level: ph });
            }
            if is_l {
                sls.push(SwPt { index: i, level: pl });
            }
        }
    }

    #[derive(Clone, Copy)]
    struct Pool {
        is_bsl: bool,
        priority: i32,
        level: f64,
        confirm_bar: usize,
    }
    let mut pools = Vec::new();
    let eq_tol = safe_atr * 0.22;

    let mut used_h = HashSet::new();
    for i in 0..shs.len() {
        let a = shs[i];
        if used_h.contains(&a.index) {
            continue;
        }
        let mut group = vec![a];
        for b in shs.iter().skip(i + 1) {
            if !used_h.contains(&b.index)
                && b.index - a.index >= 2
                && (b.level - a.level).abs() <= eq_tol
            {
                group.push(*b);
            }
        }
        if group.len() >= 2 {
            let mut max_lvl = f64::NEG_INFINITY;
            for g in &group {
                used_h.insert(g.index);
                max_lvl = max_lvl.max(g.level);
            }
            pools.push(Pool {
                is_bsl: true,
                priority: 4,
                level: round_dec(max_lvl, decimals),
                confirm_bar: group.last().unwrap().index + swing_len,
            });
        }
    }

    let mut used_l = HashSet::new();
    for i in 0..sls.len() {
        let a = sls[i];
        if used_l.contains(&a.index) {
            continue;
        }
        let mut group = vec![a];
        for b in sls.iter().skip(i + 1) {
            if !used_l.contains(&b.index)
                && b.index - a.index >= 2
                && (b.level - a.level).abs() <= eq_tol
            {
                group.push(*b);
            }
        }
        if group.len() >= 2 {
            let mut min_lvl = f64::INFINITY;
            for g in &group {
                used_l.insert(g.index);
                min_lvl = min_lvl.min(g.level);
            }
            pools.push(Pool {
                is_bsl: false,
                priority: 4,
                level: round_dec(min_lvl, decimals),
                confirm_bar: group.last().unwrap().index + swing_len,
            });
        }
    }

    for sh in &shs {
        if !used_h.contains(&sh.index) {
            pools.push(Pool {
                is_bsl: true,
                priority: 1,
                level: round_dec(sh.level, decimals),
                confirm_bar: sh.index + swing_len,
            });
        }
    }
    for sl in &sls {
        if !used_l.contains(&sl.index) {
            pools.push(Pool {
                is_bsl: false,
                priority: 1,
                level: round_dec(sl.level, decimals),
                confirm_bar: sl.index + swing_len,
            });
        }
    }

    if is_intraday {
        struct AsiaKz {
            end_sec: i64,
            high: f64,
            low: f64,
        }
        let mut asia_list: Vec<AsiaKz> = Vec::new();
        let mut cur_asia: Option<AsiaKz> = None;
        for b in bars {
            let t_sec = (b.ts_ms / 1000.0).floor() as i64;
            let ny_min = ny_total_minutes(t_sec);
            if ny_min >= 20 * 60 {
                if let Some(ref mut a) = cur_asia {
                    if t_sec - a.end_sec > 3600 * 6 {
                        asia_list.push(AsiaKz { end_sec: a.end_sec, high: a.high, low: a.low });
                        *a = AsiaKz { end_sec: t_sec, high: b.high, low: b.low };
                    } else {
                        a.end_sec = t_sec;
                        a.high = a.high.max(b.high);
                        a.low = a.low.min(b.low);
                    }
                } else {
                    cur_asia = Some(AsiaKz { end_sec: t_sec, high: b.high, low: b.low });
                }
            } else if let Some(a) = cur_asia.take() {
                asia_list.push(a);
            }
        }
        if let Some(a) = cur_asia {
            asia_list.push(a);
        }
        let start_a = asia_list.len().saturating_sub(4);
        for kz in &asia_list[start_a..] {
            let after_idx = bars.partition_point(|b| ((b.ts_ms / 1000.0).floor() as i64) <= kz.end_sec);
            if after_idx < n {
                let anchor = after_idx.saturating_sub(1);
                pools.push(Pool {
                    is_bsl: true,
                    priority: 3,
                    level: round_dec(kz.high, decimals),
                    confirm_bar: anchor,
                });
                pools.push(Pool {
                    is_bsl: false,
                    priority: 3,
                    level: round_dec(kz.low, decimals),
                    confirm_bar: anchor,
                });
            }
        }
    }

    // PDH / PDL
    let mut prev_day: Option<(i64, f64, f64)> = None;
    let mut cur_day: Option<(i64, f64, f64)> = None;
    let mut last_day_id = 0i64;
    for b in bars {
        let t_sec = (b.ts_ms / 1000.0).floor() as i64;
        let (dk, _) = vn_day_and_week(t_sec);
        last_day_id = dk;
        match cur_day {
            Some((k, h, l)) if k == dk => {
                cur_day = Some((k, h.max(b.high), l.min(b.low)));
            }
            Some(old) => {
                prev_day = Some(old);
                cur_day = Some((dk, b.high, b.low));
            }
            None => {
                cur_day = Some((dk, b.high, b.low));
            }
        }
    }
    if let Some((_, pdh, pdl)) = prev_day.or(cur_day) {
        let mut day_start = n - 1;
        while day_start > 0 {
            let prev_t = (bars[day_start - 1].ts_ms / 1000.0).floor() as i64;
            if vn_day_and_week(prev_t).0 != last_day_id {
                break;
            }
            day_start -= 1;
        }
        let anchor = if day_start > 0 {
            day_start
        } else {
            n.saturating_sub((n / 2).min(48))
        };
        pools.push(Pool {
            is_bsl: true,
            priority: 2,
            level: round_dec(round_dec(pdh, 5), decimals),
            confirm_bar: anchor,
        });
        pools.push(Pool {
            is_bsl: false,
            priority: 2,
            level: round_dec(round_dec(pdl, 5), decimals),
            confirm_bar: anchor,
        });
    }

    #[derive(Clone, Copy)]
    struct SweptEvt {
        is_bsl: bool,
        priority: i32,
        sweep_time: f64,
        sweep_bar_idx: usize,
        sweep_extreme: f64,
    }
    let cutoff = n.saturating_sub(120);
    let mut swept = Vec::new();

    for pool in pools {
        let mut k = pool.confirm_bar + 1;
        while k < n {
            let bar = bars[k];
            let bar_atr = atr_series[k].max(safe_atr).max(1e-6);
            let min_pierce = bar_atr * 0.04;
            let max_overshoot = bar_atr * 0.65;
            if pool.is_bsl {
                if bar.high > pool.level + min_pierce {
                    if bar.close <= pool.level {
                        if k >= cutoff {
                            swept.push(SweptEvt {
                                is_bsl: true,
                                priority: pool.priority,
                                sweep_time: bar.ts_ms / 1000.0,
                                sweep_bar_idx: k,
                                sweep_extreme: round_dec(bar.high, decimals),
                            });
                        }
                        break;
                    }
                    if k + 1 < n {
                        let nb = bars[k + 1];
                        if bar.close - pool.level <= max_overshoot && nb.close <= pool.level {
                            if k + 1 >= cutoff {
                                swept.push(SweptEvt {
                                    is_bsl: true,
                                    priority: pool.priority,
                                    sweep_time: nb.ts_ms / 1000.0,
                                    sweep_bar_idx: k + 1,
                                    sweep_extreme: round_dec(bar.high.max(nb.high), decimals),
                                });
                            }
                            break;
                        }
                    }
                    break;
                }
            } else if bar.low < pool.level - min_pierce {
                if bar.close >= pool.level {
                    if k >= cutoff {
                        swept.push(SweptEvt {
                            is_bsl: false,
                            priority: pool.priority,
                            sweep_time: bar.ts_ms / 1000.0,
                            sweep_bar_idx: k,
                            sweep_extreme: round_dec(bar.low, decimals),
                        });
                    }
                    break;
                }
                if k + 1 < n {
                    let nb = bars[k + 1];
                    if pool.level - bar.close <= max_overshoot && nb.close >= pool.level {
                        if k + 1 >= cutoff {
                            swept.push(SweptEvt {
                                is_bsl: false,
                                priority: pool.priority,
                                sweep_time: nb.ts_ms / 1000.0,
                                sweep_bar_idx: k + 1,
                                sweep_extreme: round_dec(bar.low.min(nb.low), decimals),
                            });
                        }
                        break;
                    }
                }
                break;
            }
            k += 1;
        }
    }

    swept.sort_by(|a, b| {
        b.sweep_time
            .total_cmp(&a.sweep_time)
            .then_with(|| b.priority.cmp(&a.priority))
    });

    let mut selected: Vec<SweptEvt> = Vec::new();
    let (mut bsl_cnt, mut ssl_cnt) = (0usize, 0usize);
    for item in swept {
        if selected.len() >= 4 {
            break;
        }
        if item.is_bsl && bsl_cnt >= 2 {
            continue;
        }
        if !item.is_bsl && ssl_cnt >= 2 {
            continue;
        }
        if selected
            .iter()
            .any(|ex| ex.is_bsl == item.is_bsl && ex.sweep_bar_idx.abs_diff(item.sweep_bar_idx) < 12)
        {
            continue;
        }
        if item.is_bsl { bsl_cnt += 1; } else { ssl_cnt += 1; }
        selected.push(item);
    }

    let threshold = (n - 1).saturating_sub(2);
    let rec_low = selected
        .iter()
        .find(|s| !s.is_bsl && s.sweep_bar_idx >= threshold);
    let rec_high = selected
        .iter()
        .find(|s| s.is_bsl && s.sweep_bar_idx >= threshold);

    SuiteSweepsSummary {
        has_recent_low_sweep: rec_low.is_some(),
        has_recent_high_sweep: rec_high.is_some(),
        latest_low_sweep_extreme: rec_low.map(|s| s.sweep_extreme),
        latest_high_sweep_extreme: rec_high.map(|s| s.sweep_extreme),
    }
}

#[derive(Clone, Copy)]
struct CandidateSetup {
    setup: PaSetupType,
    direction: Direction,
    entry_price: f64,
    entry_min: f64,
    entry_max: f64,
    structural_sl: f64,
    zone_freshness: ZoneFreshness,
    has_liq_or_dol: bool,
    ref_a: f64,
    ref_b: f64,
}

#[inline]
fn compute_adaptive_levels(
    direction: Direction,
    entry: f64,
    structural_sl: f64,
    atr: f64,
    pip_size: f64,
    decimals: u32,
) -> (f64, f64, f64) {
    let safe_atr = if atr.is_finite() && atr > 0.0 { atr } else { 5.0 * pip_size };
    let raw_dist = match direction {
        Direction::Buy => entry - structural_sl,
        Direction::Sell => structural_sl - entry,
    };
    let min_sl = (safe_atr * 1.8).max(4.0 * pip_size);
    let max_sl = (safe_atr * 3.0).max(min_sl);
    let sl_dist = if raw_dist.is_finite() && raw_dist > 0.0 {
        raw_dist.max(min_sl).min(max_sl)
    } else {
        (safe_atr * 2.0).max(5.0 * pip_size)
    };
    let tp1_dist = sl_dist * 2.0;
    let tp2_dist = sl_dist * 3.0;
    match direction {
        Direction::Buy => (
            round_dec(entry - sl_dist, decimals),
            round_dec(entry + tp1_dist, decimals),
            round_dec(entry + tp2_dist, decimals),
        ),
        Direction::Sell => (
            round_dec(entry + sl_dist, decimals),
            round_dec(entry - tp1_dist, decimals),
            round_dec(entry - tp2_dist, decimals),
        ),
    }
}

#[inline]
fn score_setup(
    direction: Direction,
    htf_bias: StructureBias,
    freshness: ZoneFreshness,
    pa: &PaSummary,
    has_liq_or_dol: bool,
    in_kz: bool,
    has_news: bool,
    rr: f64,
) -> (i32, i32) {
    let htf_score = match (direction, htf_bias) {
        (Direction::Buy, StructureBias::Bullish) | (Direction::Sell, StructureBias::Bearish) => 2,
        (_, StructureBias::Neutral) => 1,
        _ => 0,
    };
    let zone_score = match freshness {
        ZoneFreshness::Untested => 2,
        ZoneFreshness::TestedOnce => 1,
        ZoneFreshness::TestedMultiple => 0,
    };
    let close_aligned = match direction {
        Direction::Buy => pa.close_third == CloseThird::TopThird || pa.is_displacement,
        Direction::Sell => pa.close_third == CloseThird::BottomThird || pa.is_displacement,
    };
    let candle_score = if pa.relative_atr >= 0.8 && close_aligned { 1 } else { 0 };
    let liq_score = if has_liq_or_dol { 1 } else { 0 };
    let kz_score = if in_kz { 1 } else { 0 };
    let news_score = if has_news { 0 } else { 1 };
    let rr_score = if rr >= 1.95 { 1 } else { 0 };

    let total = htf_score + zone_score + candle_score + liq_score + kz_score + news_score + rr_score;
    (total, htf_score)
}

#[inline]
fn compute_lot_size(symbol_class: u32, entry: f64, sl: f64, risk_usd: f64) -> f64 {
    if !entry.is_finite() || !sl.is_finite() || !risk_usd.is_finite() || entry <= 0.0 || sl <= 0.0 || risk_usd <= 0.0 || entry == sl {
        return 0.0;
    }
    let diff = (entry - sl).abs();
    let raw_loss = match symbol_class {
        1 => diff * 100.0,
        2 => (diff / entry.max(0.001)) * 100_000.0,
        3 => diff,
        _ => diff * 100_000.0,
    };
    let loss_per_lot = round_dec(raw_loss, 2);
    if !loss_per_lot.is_finite() || loss_per_lot <= 0.0 {
        return 0.0;
    }
    let raw_lot = risk_usd / loss_per_lot;
    let floored = ((raw_lot + 1e-9) * 100.0).floor() / 100.0;
    if floored >= 0.01 { round_dec(floored, 2) } else { 0.0 }
}

#[inline]
fn to_ict_bars(bars: &[PaBar]) -> Vec<IctBar> {
    bars.iter()
        .map(|b| IctBar {
            timestamp: b.ts_ms,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: Some(b.volume),
        })
        .collect()
}

struct EvaluatedBarSignal {
    executable: bool,
    grade: char,
    stance_buy: bool,
    setup: PaSetupType,
    entry_price: f64,
    stop_loss: f64,
    take_profit1: f64,
    take_profit2: f64,
    rr_ratio: f64,
    lot_size: f64,
    risk_usd: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaCandidateSignalOut {
    pub setup: &'static str,
    pub direction: &'static str,
    pub entry_price: f64,
    pub entry_min: f64,
    pub entry_max: f64,
    pub stop_loss: f64,
    pub take_profit1: f64,
    pub take_profit2: f64,
    pub structural_sl: f64,
    pub rr_ratio: f64,
    pub lot_size: f64,
    pub risk_usd: f64,
    pub zone_freshness: &'static str,
    pub has_liq_or_dol: bool,
    pub total_score: i32,
    pub htf_score: i32,
    pub grade: &'static str,
    pub ref_a: f64,
    pub ref_b: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaSingleSignalOut {
    pub ok: bool,
    pub htf_bias: &'static str,
    pub relative_atr: f64,
    pub close_third: &'static str,
    pub is_displacement: bool,
    pub is_in_kz: bool,
    pub has_news: bool,
    pub winner: Option<PaCandidateSignalOut>,
    pub alternatives: Vec<PaCandidateSignalOut>,
}

struct BarCandidatesEval {
    ltf_pa: PaSummary,
    htf_bias: StructureBias,
    atr: f64,
    in_kz: bool,
    has_news: bool,
    signal_candle_close: f64,
    candidates: Vec<CandidateSetup>,
}

fn analyze_candidates_for_bar(
    confirmed: &[PaBar],
    htf_slice: &[PaBar],
    cfg: &PaBacktestConfig,
    news_blocked_ms: &[f64],
    override_kz_news: Option<(bool, bool)>,
) -> Option<BarCandidatesEval> {
    if confirmed.len() < 10 {
        return None;
    }

    let ltf_pa = analyze_pa_bars(confirmed, cfg.decimals)?;
    let signal_candle = confirmed[confirmed.len() - 1];
    let prev_bar = confirmed[confirmed.len() - 2];

    let ict_ltf = to_ict_bars(confirmed);
    let ltf_smc = analyze_ict_smc(
        &ict_ltf,
        &IctSmcOptions {
            swing_length: 3,
            decimals: cfg.decimals,
            close_break: true,
            include_liquidity: true,
            include_premium_discount: true,
            fvg_mitigation_close: false,
        },
    );

    let tick_base = 10_f64.powi(-((cfg.decimals as i32) - 1));
    let atr = if ltf_pa.atr > 0.0 {
        ltf_pa.atr
    } else {
        (signal_candle.high - signal_candle.low).abs().max(1.0)
    };
    let atr_buffer = (atr * 0.15).max(round_dec(tick_base, cfg.decimals));

    // HTF bias
    let htf_bias = if htf_slice.len() >= 4 {
        let htf_swing = ((htf_slice.len() - 1) / 3).clamp(2, 5);
        let ict_htf = to_ict_bars(htf_slice);
        let htf_smc = analyze_ict_smc(
            &ict_htf,
            &IctSmcOptions {
                swing_length: htf_swing,
                decimals: cfg.decimals,
                close_break: true,
                include_liquidity: true,
                include_premium_discount: true,
                fvg_mitigation_close: false,
            },
        );
        if let Some(last_s) = htf_smc.structure.last() {
            if last_s.direction == "bull" { StructureBias::Bullish } else { StructureBias::Bearish }
        } else if let Some(htf_pa) = analyze_pa_bars(htf_slice, cfg.decimals) {
            if htf_pa.bias != StructureBias::Neutral {
                htf_pa.bias
            } else {
                traj_bias(htf_slice)
            }
        } else {
            traj_bias(htf_slice)
        }
    } else if let Some(last_s) = ltf_smc.structure.last() {
        if last_s.direction == "bull" { StructureBias::Bullish } else { StructureBias::Bearish }
    } else {
        ltf_pa.bias
    };

    let (in_kz, has_news) = if let Some((kz, news)) = override_kz_news {
        (kz, news)
    } else {
        let now_ms = signal_candle.ts_ms;
        let kz = if cfg.require_killzone {
            let ny_min = ny_total_minutes((now_ms / 1000.0).floor() as i64);
            ny_min >= 1200 || (120..300).contains(&ny_min) || (510..660).contains(&ny_min) || (810..960).contains(&ny_min)
        } else {
            true
        };
        let win_ms = 30.0 * 60_000.0;
        let news = if news_blocked_ms.is_empty() {
            false
        } else {
            let pos = news_blocked_ms.partition_point(|&t| t < now_ms - win_ms);
            pos < news_blocked_ms.len() && news_blocked_ms[pos] <= now_ms + win_ms
        };
        (kz, news)
    };

    let recent_start = confirmed.len().saturating_sub(20);
    let recent_bars = &confirmed[recent_start..];
    let recent_high = recent_bars.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let recent_low = recent_bars.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);

    let prior_range_slice = if confirmed.len() > 1 {
        let end = confirmed.len() - 1;
        &confirmed[end.saturating_sub(20)..end]
    } else {
        recent_bars
    };
    let prior_range_high = prior_range_slice.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let prior_range_low = prior_range_slice.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);

    let prior_trap_slice = if confirmed.len() > 2 {
        let end = confirmed.len() - 2;
        &confirmed[end.saturating_sub(20)..end]
    } else {
        prior_range_slice
    };
    let prior_trap_high = prior_trap_slice.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let prior_trap_low = prior_trap_slice.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);

    let bsl_target = ltf_smc
        .draw_on_liquidity
        .bsl
        .as_ref()
        .map(|i| i.level)
        .unwrap_or(recent_high);
    let ssl_target = ltf_smc
        .draw_on_liquidity
        .ssl
        .as_ref()
        .map(|i| i.level)
        .unwrap_or(recent_low);

    #[derive(Clone, Copy)]
    struct ZoneRef {
        top: f64,
        bottom: f64,
        index: usize,
    }
    let mut active_bull_fvgs = Vec::new();
    let mut active_bear_fvgs = Vec::new();
    for f in &ltf_smc.fvg {
        if f.inversion {
            continue;
        }
        let near = !f.mitigated
            || (signal_candle.low <= f.top + atr_buffer && signal_candle.high >= f.bottom - atr_buffer)
            || (prev_bar.low <= f.top + atr_buffer && prev_bar.high >= f.bottom - atr_buffer);
        if !near {
            continue;
        }
        let z = ZoneRef { top: f.top, bottom: f.bottom, index: f.index };
        if f.direction == "bull" {
            active_bull_fvgs.push(z);
        } else if f.direction == "bear" {
            active_bear_fvgs.push(z);
        }
    }
    let active_bull_obs: Vec<ZoneRef> = ltf_smc
        .order_blocks
        .iter()
        .filter(|o| o.status == "active" && o.direction == "bull")
        .map(|o| ZoneRef { top: o.top, bottom: o.bottom, index: o.index })
        .collect();
    let active_bear_obs: Vec<ZoneRef> = ltf_smc
        .order_blocks
        .iter()
        .filter(|o| o.status == "active" && o.direction == "bear")
        .map(|o| ZoneRef { top: o.top, bottom: o.bottom, index: o.index })
        .collect();

    let suite_sweeps = compute_suite_sweeps_pa(
        confirmed,
        cfg.ltf_swing_len,
        cfg.decimals,
        atr,
        cfg.is_intraday_tf,
    );

    let mut has_low_sweep = ltf_pa.has_sweep_low
        || ltf_smc.liquidity.iter().any(|l| l.side == "sell_side" && l.swept)
        || suite_sweeps.has_recent_low_sweep;
    let mut has_high_sweep = ltf_pa.has_sweep_high
        || ltf_smc.liquidity.iter().any(|l| l.side == "buy_side" && l.swept)
        || suite_sweeps.has_recent_high_sweep;

    let sw_slice = &confirmed[confirmed.len().saturating_sub(15)..];
    let min_sweep_depth = atr * 0.15;
    let rec_sw_start = 1usize.max(sw_slice.len().saturating_sub(5));
    if sw_slice.len() >= 4 {
        for i in 2..(sw_slice.len() - 1) {
            let b = sw_slice[i];
            if b.low <= sw_slice[i - 1].low && b.low <= sw_slice[i - 2].low && b.low <= sw_slice[i + 1].low {
                for j in i.saturating_add(1).max(rec_sw_start)..sw_slice.len() {
                    let sw = sw_slice[j];
                    let nxt = sw_slice.get(j + 1);
                    if sw.low <= b.low - min_sweep_depth
                        && (sw.close > b.low || nxt.map_or(false, |nb| nb.close > b.low))
                    {
                        has_low_sweep = true;
                    }
                }
            }
            if b.high >= sw_slice[i - 1].high && b.high >= sw_slice[i - 2].high && b.high >= sw_slice[i + 1].high {
                for j in i.saturating_add(1).max(rec_sw_start)..sw_slice.len() {
                    let sw = sw_slice[j];
                    let nxt = sw_slice.get(j + 1);
                    if sw.high >= b.high + min_sweep_depth
                        && (sw.close < b.high || nxt.map_or(false, |nb| nb.close < b.high))
                    {
                        has_high_sweep = true;
                    }
                }
            }
        }
    }

    let recent_bar_floor = confirmed.len().saturating_sub(10);
    let rec_struct_start = ltf_smc.structure.len().saturating_sub(4);
    let rec_structs = &ltf_smc.structure[rec_struct_start..];
    let mut has_bull_disp = false;
    let mut has_bear_disp = false;
    if has_low_sweep || has_high_sweep {
        let start_k = 3usize.max(sw_slice.len().saturating_sub(4));
        for k in start_k..sw_slice.len() {
            let b = sw_slice[k];
            let prev_sl = &sw_slice[k.saturating_sub(4)..k];
            let prev_h = prev_sl.iter().map(|p| p.high).fold(f64::NEG_INFINITY, f64::max);
            let prev_l = prev_sl.iter().map(|p| p.low).fold(f64::INFINITY, f64::min);
            if has_low_sweep && b.close - b.open >= atr * 0.9 && b.close > prev_h {
                has_bull_disp = true;
            }
            if has_high_sweep && b.open - b.close >= atr * 0.9 && b.close < prev_l {
                has_bear_disp = true;
            }
        }
    }
    let has_bull_mss = has_bull_disp
        || rec_structs
            .iter()
            .any(|s| s.broken_index >= recent_bar_floor && s.direction == "bull" && matches!(s.kind, "choch" | "mss" | "bos"));
    let has_bear_mss = has_bear_disp
        || rec_structs
            .iter()
            .any(|s| s.broken_index >= recent_bar_floor && s.direction == "bear" && matches!(s.kind, "choch" | "mss" | "bos"));

    let mut candidates: Vec<CandidateSetup> = Vec::with_capacity(8);
    let last_idx = confirmed.len() - 1;
    let tick_size = 10_f64.powi(-(cfg.decimals as i32));

    let measure_freshness = |zone: Option<ZoneRef>| -> ZoneFreshness {
        let Some(z) = zone else { return ZoneFreshness::TestedOnce; };
        let mut touches = 0usize;
        if z.index + 2 < confirmed.len().saturating_sub(1) {
            for b in &confirmed[(z.index + 2)..(confirmed.len() - 1)] {
                if b.low <= z.top && b.high >= z.bottom {
                    touches += 1;
                }
            }
        }
        if touches == 0 {
            ZoneFreshness::Untested
        } else if touches == 1 {
            ZoneFreshness::TestedOnce
        } else {
            ZoneFreshness::TestedMultiple
        }
    };

    // 6.6 SMC Sequence
    let pick_smc_poi = |fvgs: &[ZoneRef], obs: &[ZoneRef]| -> (Option<ZoneRef>, Option<ZoneRef>) {
        let min_fvg_w = (atr * 0.25).max(tick_size * 3.0);
        let min_ob_w = (atr * 0.2).max(tick_size * 3.0);
        let f = fvgs.iter().rev().find(|z| {
            let age = last_idx.saturating_sub(z.index);
            let w = z.top - z.bottom;
            if age > 20 || w < min_fvg_w {
                return false;
            }
            if let Some(mb) = confirmed.get(z.index) {
                (mb.high - mb.low) >= atr * 0.75
            } else {
                true
            }
        }).copied();
        let o = obs.iter().rev().find(|z| {
            last_idx.saturating_sub(z.index) <= 20 && (z.top - z.bottom) >= min_ob_w
        }).copied();
        (f, o)
    };

    if has_low_sweep && (has_bull_mss || ltf_pa.is_displacement) {
        let (fvg, ob) = pick_smc_poi(&active_bull_fvgs, &active_bull_obs);
        if fvg.is_some() || ob.is_some() {
            let poi_bottom = fvg.map(|z| z.bottom).or_else(|| ob.map(|z| z.bottom)).unwrap_or(recent_low);
            let poi_top = fvg.map(|z| z.top).or_else(|| ob.map(|z| z.top)).unwrap_or(signal_candle.open.max(signal_candle.close));
            let entry = match cfg.exec_model {
                ExecModel::LimitCe => (poi_top + poi_bottom) / 2.0,
                ExecModel::Retest => poi_top,
                ExecModel::Confirmation => signal_candle.close,
            };
            if cfg.exec_model == ExecModel::Confirmation || entry <= signal_candle.close + atr * 0.35 {
                let sl = round_dec(poi_bottom - atr_buffer, cfg.decimals);
                candidates.push(CandidateSetup {
                    setup: PaSetupType::SmcASequence,
                    direction: Direction::Buy,
                    entry_price: round_dec(entry, cfg.decimals),
                    entry_min: round_dec(entry.min(poi_bottom), cfg.decimals),
                    entry_max: round_dec(entry.max(poi_top), cfg.decimals),
                    structural_sl: sl,
                    zone_freshness: measure_freshness(fvg.or(ob)),
                    has_liq_or_dol: true,
                    ref_a: poi_bottom,
                    ref_b: poi_top,
                });
            }
        }
    }
    if has_high_sweep && (has_bear_mss || ltf_pa.is_displacement) {
        let (fvg, ob) = pick_smc_poi(&active_bear_fvgs, &active_bear_obs);
        if fvg.is_some() || ob.is_some() {
            let poi_top = fvg.map(|z| z.top).or_else(|| ob.map(|z| z.top)).unwrap_or(signal_candle.open.max(signal_candle.close));
            let poi_bottom = fvg.map(|z| z.bottom).or_else(|| ob.map(|z| z.bottom)).unwrap_or(recent_high);
            let entry = match cfg.exec_model {
                ExecModel::LimitCe => (poi_top + poi_bottom) / 2.0,
                ExecModel::Retest => poi_bottom,
                ExecModel::Confirmation => signal_candle.close,
            };
            if cfg.exec_model == ExecModel::Confirmation || entry >= signal_candle.close - atr * 0.35 {
                let sl = round_dec(poi_top + atr_buffer, cfg.decimals);
                candidates.push(CandidateSetup {
                    setup: PaSetupType::SmcASequence,
                    direction: Direction::Sell,
                    entry_price: round_dec(entry, cfg.decimals),
                    entry_min: round_dec(entry.min(poi_bottom), cfg.decimals),
                    entry_max: round_dec(entry.max(poi_top), cfg.decimals),
                    structural_sl: sl,
                    zone_freshness: measure_freshness(fvg.or(ob)),
                    has_liq_or_dol: true,
                    ref_a: poi_bottom,
                    ref_b: poi_top,
                });
            }
        }
    }

    // 6.3 Liquidity Sweep Reversal
    let upper_sh = signal_candle.high - signal_candle.open.max(signal_candle.close);
    let lower_sh = signal_candle.open.min(signal_candle.close) - signal_candle.low;
    let c_range = signal_candle.high - signal_candle.low;
    let long_upper_wick = c_range > 0.0 && upper_sh >= c_range * 0.55 && signal_candle.close <= signal_candle.low + c_range * 0.45;
    let long_lower_wick = c_range > 0.0 && lower_sh >= c_range * 0.55 && signal_candle.close >= signal_candle.low + c_range * 0.55;

    if has_low_sweep
        && (long_lower_wick || ltf_pa.has_pinbar_bull)
        && !long_upper_wick
        && (signal_candle.close > signal_candle.open || ltf_pa.close_third == CloseThird::TopThird || long_lower_wick)
    {
        let sw_low = signal_candle.low.min(prev_bar.low).min(suite_sweeps.latest_low_sweep_extreme.unwrap_or(f64::INFINITY));
        let entry = match cfg.exec_model {
            ExecModel::LimitCe => sw_low + (signal_candle.open.min(signal_candle.close) - sw_low).abs() * 0.5,
            ExecModel::Retest => signal_candle.open.min(signal_candle.close),
            ExecModel::Confirmation => signal_candle.close,
        };
        let max_e = if cfg.exec_model == ExecModel::Confirmation {
            entry.max(signal_candle.high)
        } else {
            entry.max(signal_candle.open.min(signal_candle.close))
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::LiquiditySweepReversal,
            direction: Direction::Buy,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(sw_low + atr_buffer), cfg.decimals),
            entry_max: round_dec(max_e, cfg.decimals),
            structural_sl: round_dec(sw_low - atr_buffer, cfg.decimals),
            zone_freshness: ZoneFreshness::TestedOnce,
            has_liq_or_dol: true,
            ref_a: sw_low,
            ref_b: 0.0,
        });
    }
    if has_high_sweep
        && (long_upper_wick || ltf_pa.has_pinbar_bear)
        && !long_lower_wick
        && (signal_candle.close < signal_candle.open || ltf_pa.close_third == CloseThird::BottomThird || long_upper_wick)
    {
        let sw_high = signal_candle.high.max(prev_bar.high).max(suite_sweeps.latest_high_sweep_extreme.unwrap_or(f64::NEG_INFINITY));
        let entry = match cfg.exec_model {
            ExecModel::LimitCe => sw_high - (sw_high - signal_candle.open.max(signal_candle.close)).abs() * 0.5,
            ExecModel::Retest => signal_candle.open.max(signal_candle.close),
            ExecModel::Confirmation => signal_candle.close,
        };
        let min_e = if cfg.exec_model == ExecModel::Confirmation {
            entry.min(signal_candle.low)
        } else {
            entry.min(signal_candle.open.max(signal_candle.close))
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::LiquiditySweepReversal,
            direction: Direction::Sell,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(min_e, cfg.decimals),
            entry_max: round_dec(entry.max(sw_high - atr_buffer), cfg.decimals),
            structural_sl: round_dec(sw_high + atr_buffer, cfg.decimals),
            zone_freshness: ZoneFreshness::TestedOnce,
            has_liq_or_dol: true,
            ref_a: sw_high,
            ref_b: 0.0,
        });
    }

    // 6.1 Trend Pullback
    let is_discount = ltf_smc
        .premium_discount
        .as_ref()
        .map(|pd| pd.zone == "discount")
        .unwrap_or_else(|| signal_candle.close < (recent_high + recent_low) / 2.0);
    let is_premium = ltf_smc
        .premium_discount
        .as_ref()
        .map(|pd| pd.zone == "premium")
        .unwrap_or_else(|| signal_candle.close > (recent_high + recent_low) / 2.0);
    let is_bull_candle = signal_candle.close > signal_candle.open
        && (ltf_pa.close_third == CloseThird::TopThird || ltf_pa.relative_atr >= 0.8);
    let is_bear_candle = signal_candle.close < signal_candle.open
        && (ltf_pa.close_third == CloseThird::BottomThird || ltf_pa.relative_atr >= 0.8);

    let pick_pullback_poi = |fvgs: &[ZoneRef], obs: &[ZoneRef]| -> (f64, f64, bool) {
        let max_dist = (atr * 4.0).max((signal_candle.high - signal_candle.low).abs() * 2.0);
        let is_near = |z: &&ZoneRef| {
            last_idx.saturating_sub(z.index) <= 20
                && (signal_candle.close - (z.top + z.bottom) / 2.0).abs() <= max_dist
        };
        if let Some(f) = fvgs.iter().rev().find(is_near) {
            (f.top, f.bottom, true)
        } else if let Some(o) = obs.iter().rev().find(is_near) {
            (o.top, o.bottom, false)
        } else {
            (signal_candle.high, signal_candle.low, false)
        }
    };

    if htf_bias == StructureBias::Bullish && is_discount && (is_bull_candle || ltf_pa.has_pinbar_bull) {
        let (poi_top, poi_bottom, has_fvg) = pick_pullback_poi(&active_bull_fvgs, &active_bull_obs);
        let sl = round_dec(signal_candle.low.min(prev_bar.low).min(poi_bottom) - atr_buffer, cfg.decimals);
        let entry = match cfg.exec_model {
            ExecModel::LimitCe => (poi_top + poi_bottom) / 2.0,
            ExecModel::Retest => poi_top,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::TrendPullback,
            direction: Direction::Buy,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(poi_bottom), cfg.decimals),
            entry_max: round_dec(entry.max(poi_top), cfg.decimals),
            structural_sl: sl,
            zone_freshness: if has_fvg { ZoneFreshness::Untested } else { ZoneFreshness::TestedOnce },
            has_liq_or_dol: true,
            ref_a: sl,
            ref_b: 0.0,
        });
    }
    if htf_bias == StructureBias::Bearish && is_premium && (is_bear_candle || ltf_pa.has_pinbar_bear) {
        let (poi_top, poi_bottom, has_fvg) = pick_pullback_poi(&active_bear_fvgs, &active_bear_obs);
        let sl = round_dec(signal_candle.high.max(prev_bar.high).max(poi_top) + atr_buffer, cfg.decimals);
        let entry = match cfg.exec_model {
            ExecModel::LimitCe => (poi_top + poi_bottom) / 2.0,
            ExecModel::Retest => poi_bottom,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::TrendPullback,
            direction: Direction::Sell,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(poi_bottom), cfg.decimals),
            entry_max: round_dec(entry.max(poi_top), cfg.decimals),
            structural_sl: sl,
            zone_freshness: if has_fvg { ZoneFreshness::Untested } else { ZoneFreshness::TestedOnce },
            has_liq_or_dol: true,
            ref_a: sl,
            ref_b: 0.0,
        });
    }

    // 6.5 False Breakout
    if prev_bar.low < prior_trap_low && signal_candle.close > prior_trap_low && signal_candle.close > signal_candle.open {
        let trap_low = prev_bar.low;
        let entry = match cfg.exec_model {
            ExecModel::Retest => prior_trap_low,
            ExecModel::LimitCe => (prior_trap_low + trap_low) / 2.0,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::FalseBreakout,
            direction: Direction::Buy,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(prior_trap_low), cfg.decimals),
            entry_max: round_dec(entry.max(signal_candle.close + atr_buffer * 0.3), cfg.decimals),
            structural_sl: round_dec(trap_low - atr_buffer, cfg.decimals),
            zone_freshness: ZoneFreshness::TestedOnce,
            has_liq_or_dol: true,
            ref_a: trap_low,
            ref_b: 0.0,
        });
    }
    if prev_bar.high > prior_trap_high && signal_candle.close < prior_trap_high && signal_candle.close < signal_candle.open {
        let trap_high = prev_bar.high;
        let entry = match cfg.exec_model {
            ExecModel::Retest => prior_trap_high,
            ExecModel::LimitCe => (prior_trap_high + trap_high) / 2.0,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::FalseBreakout,
            direction: Direction::Sell,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(signal_candle.close - atr_buffer * 0.3), cfg.decimals),
            entry_max: round_dec(entry.max(prior_trap_high), cfg.decimals),
            structural_sl: round_dec(trap_high + atr_buffer, cfg.decimals),
            zone_freshness: ZoneFreshness::TestedOnce,
            has_liq_or_dol: true,
            ref_a: trap_high,
            ref_b: 0.0,
        });
    }

    // 6.2 Breakout Retest
    let is_disp_bar = ltf_pa.is_displacement || (signal_candle.high - signal_candle.low) > atr * 1.2;
    if is_disp_bar && signal_candle.close > prior_range_high {
        let entry = match cfg.exec_model {
            ExecModel::Retest => prior_range_high,
            ExecModel::LimitCe => (signal_candle.close + prior_range_high) / 2.0,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::BreakoutRetest,
            direction: Direction::Buy,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(prior_range_high, cfg.decimals),
            entry_max: round_dec(entry.max(signal_candle.high), cfg.decimals),
            structural_sl: round_dec(prior_range_high - atr * 1.1, cfg.decimals),
            zone_freshness: ZoneFreshness::Untested,
            has_liq_or_dol: true,
            ref_a: prior_range_high,
            ref_b: 0.0,
        });
    }
    if is_disp_bar && signal_candle.close < prior_range_low {
        let entry = match cfg.exec_model {
            ExecModel::Retest => prior_range_low,
            ExecModel::LimitCe => (signal_candle.close + prior_range_low) / 2.0,
            ExecModel::Confirmation => signal_candle.close,
        };
        candidates.push(CandidateSetup {
            setup: PaSetupType::BreakoutRetest,
            direction: Direction::Sell,
            entry_price: round_dec(entry, cfg.decimals),
            entry_min: round_dec(entry.min(signal_candle.low), cfg.decimals),
            entry_max: round_dec(prior_range_low, cfg.decimals),
            structural_sl: round_dec(prior_range_low + atr * 1.1, cfg.decimals),
            zone_freshness: ZoneFreshness::Untested,
            has_liq_or_dol: true,
            ref_a: prior_range_low,
            ref_b: 0.0,
        });
    }

    // 6.4 Range Fade
    if htf_bias == StructureBias::Neutral {
        let rh = (recent_high - recent_low).abs();
        let near_low = (signal_candle.close - recent_low).abs() < rh * 0.15;
        let near_high = (recent_high - signal_candle.close).abs() < rh * 0.15;
        if near_low && (signal_candle.close > signal_candle.open || ltf_pa.has_pinbar_bull) {
            let entry = match cfg.exec_model {
                ExecModel::Retest => recent_low,
                ExecModel::LimitCe => recent_low + atr_buffer * 0.5,
                ExecModel::Confirmation => signal_candle.close,
            };
            candidates.push(CandidateSetup {
                setup: PaSetupType::RangeFade,
                direction: Direction::Buy,
                entry_price: round_dec(entry, cfg.decimals),
                entry_min: round_dec(recent_low, cfg.decimals),
                entry_max: round_dec(entry.max(recent_low + atr_buffer * 0.5), cfg.decimals),
                structural_sl: round_dec(recent_low - atr_buffer, cfg.decimals),
                zone_freshness: ZoneFreshness::TestedOnce,
                has_liq_or_dol: false,
                ref_a: recent_low,
                ref_b: 0.0,
            });
        }
        if near_high && (signal_candle.close < signal_candle.open || ltf_pa.has_pinbar_bear) {
            let entry = match cfg.exec_model {
                ExecModel::Retest => recent_high,
                ExecModel::LimitCe => recent_high - atr_buffer * 0.5,
                ExecModel::Confirmation => signal_candle.close,
            };
            candidates.push(CandidateSetup {
                setup: PaSetupType::RangeFade,
                direction: Direction::Sell,
                entry_price: round_dec(entry, cfg.decimals),
                entry_min: round_dec(entry.min(recent_high - atr_buffer * 0.5), cfg.decimals),
                entry_max: round_dec(recent_high, cfg.decimals),
                structural_sl: round_dec(recent_high + atr_buffer, cfg.decimals),
                zone_freshness: ZoneFreshness::TestedOnce,
                has_liq_or_dol: false,
                ref_a: recent_high,
                ref_b: 0.0,
            });
        }
    }

    // Silence unused imports when dol optional isn't needed elsewhere
    let _ = (bsl_target, ssl_target);

    Some(BarCandidatesEval {
        ltf_pa,
        htf_bias,
        atr,
        in_kz,
        has_news,
        signal_candle_close: signal_candle.close,
        candidates,
    })
}

fn score_and_pick_best<'a>(
    cands: impl Iterator<Item = &'a CandidateSetup>,
    eval: &BarCandidatesEval,
    account_balance: f64,
    cfg: &PaBacktestConfig,
) -> Option<(CandidateSetup, i32, char, i32, f64, (f64, f64, f64))> {
    let mut best: Option<(CandidateSetup, i32, char, i32, f64, (f64, f64, f64))> = None;
    for &c in cands {
        let levels = compute_adaptive_levels(
            c.direction,
            c.entry_price,
            c.structural_sl,
            eval.atr,
            cfg.pip_size,
            cfg.decimals,
        );
        let sl_dist = (c.entry_price - levels.0).abs();
        let tp_dist = (levels.1 - c.entry_price).abs();
        let rr = if sl_dist > 0.0 { round_dec(tp_dist / sl_dist, 2) } else { 0.0 };
        let (total_score, htf_score) = score_setup(
            c.direction,
            eval.htf_bias,
            c.zone_freshness,
            &eval.ltf_pa,
            c.has_liq_or_dol,
            eval.in_kz,
            eval.has_news,
            rr,
        );
        let grade = if total_score >= 7 { 'A' } else if total_score >= 5 { 'B' } else { 'C' };

        let replace = match best {
            None => true,
            Some((bc, bscore, _bgrade, bhtf, brr, _)) => {
                let cur_a = grade == 'A' && total_score >= 8 && rr >= 1.95 && htf_score >= 1;
                let best_a = _bgrade == 'A' && bscore >= 8 && brr >= 1.95 && bhtf >= 1;
                if cur_a != best_a {
                    cur_a
                } else if total_score != bscore {
                    total_score > bscore
                } else if htf_score != bhtf {
                    htf_score > bhtf
                } else if rr != brr {
                    rr > brr
                } else {
                    c.setup.priority() > bc.setup.priority()
                }
            }
        };
        if replace {
            best = Some((c, total_score, grade, htf_score, rr, levels));
        }
    }
    let _ = account_balance;
    best
}

fn to_candidate_out(
    bc: CandidateSetup,
    total_score: i32,
    grade: char,
    htf_score: i32,
    levels: (f64, f64, f64),
    account_balance: f64,
    cfg: &PaBacktestConfig,
) -> PaCandidateSignalOut {
    let entry = bc.entry_price;
    let sl = levels.0;
    let tp1 = levels.1;
    let tp2 = levels.2;
    let entry_min = match bc.direction {
        Direction::Buy => round_dec(sl.max(bc.entry_min.min(entry)), cfg.decimals),
        Direction::Sell => round_dec(bc.entry_min.min(entry), cfg.decimals),
    };
    let entry_max = match bc.direction {
        Direction::Sell => round_dec(sl.min(bc.entry_max.max(entry)), cfg.decimals),
        Direction::Buy => round_dec(bc.entry_max.max(entry), cfg.decimals),
    };
    let sl_dist = (entry - sl).abs();
    let tp_dist = (tp1 - entry).abs();
    let actual_rr = if sl_dist > 0.0 { round_dec(tp_dist / sl_dist, 2) } else { 0.0 };
    let risk_usd = (account_balance * cfg.risk_percent) / 100.0;
    let lot_size = compute_lot_size(cfg.symbol_class, entry, sl, risk_usd);
    PaCandidateSignalOut {
        setup: bc.setup.as_str(),
        direction: if bc.direction == Direction::Buy { "buy" } else { "sell" },
        entry_price: entry,
        entry_min,
        entry_max,
        stop_loss: sl,
        take_profit1: tp1,
        take_profit2: tp2,
        structural_sl: bc.structural_sl,
        rr_ratio: actual_rr,
        lot_size,
        risk_usd,
        zone_freshness: match bc.zone_freshness {
            ZoneFreshness::Untested => "untested",
            ZoneFreshness::TestedOnce => "tested_once",
            ZoneFreshness::TestedMultiple => "tested_multiple",
        },
        has_liq_or_dol: bc.has_liq_or_dol,
        total_score,
        htf_score,
        grade: match grade {
            'A' => "A",
            'B' => "B",
            _ => "C",
        },
        ref_a: bc.ref_a,
        ref_b: bc.ref_b,
    }
}

pub fn evaluate_live_pa_signal(
    confirmed: &[PaBar],
    htf_slice: &[PaBar],
    account_balance: f64,
    cfg: &PaBacktestConfig,
    in_kz: bool,
    has_news: bool,
    only_setup: Option<PaSetupType>,
) -> PaSingleSignalOut {
    let Some(eval) = analyze_candidates_for_bar(confirmed, htf_slice, cfg, &[], Some((in_kz, has_news))) else {
        return PaSingleSignalOut {
            ok: false,
            htf_bias: "neutral",
            relative_atr: 1.0,
            close_third: "middle_third",
            is_displacement: false,
            is_in_kz: in_kz,
            has_news,
            winner: None,
            alternatives: Vec::new(),
        };
    };

    let htf_bias_str = match eval.htf_bias {
        StructureBias::Bullish => "bullish",
        StructureBias::Bearish => "bearish",
        StructureBias::Neutral => "neutral",
    };
    let close_third_str = match eval.ltf_pa.close_third {
        CloseThird::TopThird => "top_third",
        CloseThird::BottomThird => "bottom_third",
        CloseThird::MiddleThird => "middle_third",
    };

    let filtered_iter = eval
        .candidates
        .iter()
        .filter(|c| only_setup.map_or(true, |target| c.setup == target));

    let best = score_and_pick_best(filtered_iter, &eval, account_balance, cfg);
    let winner = best.map(|(bc, total, grade, htf_sc, _rr, levels)| {
        to_candidate_out(bc, total, grade, htf_sc, levels, account_balance, cfg)
    });

    let mut alternatives: Vec<PaCandidateSignalOut> = Vec::new();
    if only_setup.is_none() {
        if let Some(ref w) = winner {
            let mut seen_setups: Vec<PaSetupType> = Vec::new();
            for c in &eval.candidates {
                if c.setup.as_str() == w.setup || seen_setups.contains(&c.setup) {
                    continue;
                }
                seen_setups.push(c.setup);
                if let Some((lc, ltotal, lgrade, lhtf, _lrr, llevels)) = score_and_pick_best(
                    eval.candidates.iter().filter(|x| x.setup == c.setup),
                    &eval,
                    account_balance,
                    cfg,
                ) {
                    alternatives.push(to_candidate_out(
                        lc,
                        ltotal,
                        lgrade,
                        lhtf,
                        llevels,
                        account_balance,
                        cfg,
                    ));
                }
            }
        }
    }

    PaSingleSignalOut {
        ok: true,
        htf_bias: htf_bias_str,
        relative_atr: eval.ltf_pa.relative_atr,
        close_third: close_third_str,
        is_displacement: eval.ltf_pa.is_displacement,
        is_in_kz: eval.in_kz,
        has_news: eval.has_news,
        winner,
        alternatives,
    }
}

fn evaluate_rolling_bar(
    confirmed: &[PaBar],
    htf_slice: &[PaBar],
    account_balance: f64,
    cfg: &PaBacktestConfig,
    news_blocked_ms: &[f64],
) -> EvaluatedBarSignal {
    let mut none_sig = EvaluatedBarSignal {
        executable: false,
        grade: 'C',
        stance_buy: true,
        setup: PaSetupType::None,
        entry_price: 0.0,
        stop_loss: 0.0,
        take_profit1: 0.0,
        take_profit2: 0.0,
        rr_ratio: 0.0,
        lot_size: 0.0,
        risk_usd: (account_balance * cfg.risk_percent) / 100.0,
    };

    let Some(eval) = analyze_candidates_for_bar(confirmed, htf_slice, cfg, news_blocked_ms, None) else {
        return none_sig;
    };

    let (bc, total_score, grade, htf_score, _, levels) = match score_and_pick_best(eval.candidates.iter(), &eval, account_balance, cfg) {
        Some(b) => b,
        None => return none_sig,
    };

    let entry = bc.entry_price;
    let sl = levels.0;
    let tp1 = levels.1;
    let tp2 = levels.2;
    let entry_min = match bc.direction {
        Direction::Buy => round_dec(sl.max(bc.entry_min.min(entry)), cfg.decimals),
        Direction::Sell => round_dec(bc.entry_min.min(entry), cfg.decimals),
    };
    let entry_max = match bc.direction {
        Direction::Sell => round_dec(sl.min(bc.entry_max.max(entry)), cfg.decimals),
        Direction::Buy => round_dec(bc.entry_max.max(entry), cfg.decimals),
    };

    let sl_dist = (entry - sl).abs();
    let tp_dist = (tp1 - entry).abs();
    let actual_rr = if sl_dist > 0.0 { round_dec(tp_dist / sl_dist, 2) } else { 0.0 };
    let risk_usd = (account_balance * cfg.risk_percent) / 100.0;
    let lot_size = compute_lot_size(cfg.symbol_class, entry, sl, risk_usd);
    let current_price = eval.signal_candle_close;

    let is_a_qualified = grade == 'A' && total_score >= 8 && htf_score >= 1 && actual_rr >= 1.95 && !eval.has_news;
    let mut can_execute = false;
    if is_a_qualified {
        match bc.direction {
            Direction::Buy => {
                if current_price > sl && current_price < tp1 && current_price <= entry_max + tp_dist * 0.65 {
                    can_execute = true;
                }
            }
            Direction::Sell => {
                if current_price < sl && current_price > tp1 && current_price >= entry_min - tp_dist * 0.65 {
                    can_execute = true;
                }
            }
        }
    }

    none_sig.executable = can_execute;
    none_sig.grade = grade;
    none_sig.stance_buy = bc.direction == Direction::Buy;
    none_sig.setup = bc.setup;
    none_sig.entry_price = entry;
    none_sig.stop_loss = sl;
    none_sig.take_profit1 = tp1;
    none_sig.take_profit2 = tp2;
    none_sig.rr_ratio = actual_rr;
    none_sig.lot_size = lot_size;
    none_sig.risk_usd = risk_usd;
    none_sig
}

#[inline]
fn traj_bias(bars: &[PaBar]) -> StructureBias {
    let half = bars.len().div_ceil(2).max(1);
    let first_avg = bars[..half].iter().map(|b| b.close).sum::<f64>() / half as f64;
    let tail_start = bars.len().saturating_sub(half);
    let last_slice = &bars[tail_start..];
    let last_avg = last_slice.iter().map(|b| b.close).sum::<f64>() / last_slice.len().max(1) as f64;
    if last_avg > first_avg {
        StructureBias::Bullish
    } else if last_avg < first_avg {
        StructureBias::Bearish
    } else {
        StructureBias::Neutral
    }
}

pub fn run_pa_backtest(
    ltf_bars: &[PaBar],
    htf_bars: &[PaBar],
    cfg: &PaBacktestConfig,
    news_blocked_ms: &[f64],
) -> PaBacktestResultOut {
    let half_spread = cfg.spread_points / 2.0;
    let slippage = cfg.slippage_points;
    let min_win = cfg.min_window_size.max(15);

    struct PaSimState {
        cur_balance: f64,
        peak_balance: f64,
        max_dd_usd: f64,
        max_dd_pct: f64,
        trades: Vec<PaBacktestTradeOut>,
        equity_curve: Vec<PaEquityPointOut>,
    }

    struct ActivePos {
        id: usize,
        setup: PaSetupType,
        is_buy: bool,
        entry_idx: usize,
        entry_ts: f64,
        entry_price: f64,
        sl: f64,
        active_sl: f64,
        tp1: f64,
        tp2: f64,
        planned_rr: f64,
        lot_size: f64,
        risk_usd: f64,
        max_adv: f64,
        max_fav: f64,
        init_risk_dist: f64,
        tp1_hit: bool,
        tp1_hit_idx: isize,
        tp1_locked_r: f64,
        be_early_moved: bool,
    }

    #[derive(Clone, Copy)]
    struct PendingOrder {
        limit_price: f64,
        sl: f64,
        tp1: f64,
        tp2: f64,
        planned_rr: f64,
        lot_size: f64,
        risk_usd: f64,
        setup: PaSetupType,
        is_buy: bool,
        created_idx: usize,
    }

    impl PaSimState {
        fn finalize(&mut self, pos: &ActivePos, exit_idx: usize, exit_ts: f64, exit_px: f64, reason: &'static str, pnl_r: f64) {
            let clean_r = round_dec(pnl_r, 3);
            let pnl_usd = round_dec(clean_r * pos.risk_usd, 2);
            self.cur_balance += pnl_usd;
            if self.cur_balance > self.peak_balance {
                self.peak_balance = self.cur_balance;
            }
            let dd_usd = self.peak_balance - self.cur_balance;
            let dd_pct = if self.peak_balance > 0.0 { (dd_usd / self.peak_balance) * 100.0 } else { 0.0 };
            self.max_dd_usd = self.max_dd_usd.max(dd_usd);
            self.max_dd_pct = self.max_dd_pct.max(dd_pct);

            let mae_pts = round_dec(pos.max_adv, 4);
            let mfe_pts = round_dec(pos.max_fav, 4);
            let safe_rd = pos.init_risk_dist.max(1e-5);
            self.trades.push(PaBacktestTradeOut {
                id: pos.id,
                setup: pos.setup.as_str(),
                direction: if pos.is_buy { "buy" } else { "sell" },
                entry_index: pos.entry_idx,
                entry_timestamp: pos.entry_ts,
                entry_price: pos.entry_price,
                stop_loss: pos.sl,
                take_profit1: pos.tp1,
                take_profit2: pos.tp2,
                planned_rr: pos.planned_rr,
                lot_size: pos.lot_size,
                risk_usd: pos.risk_usd,
                exit_index: exit_idx,
                exit_timestamp: exit_ts,
                exit_price: exit_px,
                exit_reason: reason,
                tp1_hit: pos.tp1_hit || reason == "tp2_hit" || reason == "be_after_tp1" || reason == "take_profit",
                pnl_r: clean_r,
                pnl_usd,
                mae_points: mae_pts,
                mfe_points: mfe_pts,
                initial_risk_dist: round_dec(pos.init_risk_dist, 5),
                mae_r: round_dec(mae_pts / safe_rd, 3),
                mfe_r: round_dec(mfe_pts / safe_rd, 3),
                entry_session: classify_session_utc(pos.entry_ts),
                balance_after: round_dec(self.cur_balance, 2),
                bars_held: exit_idx - pos.entry_idx,
            });
            self.equity_curve.push(PaEquityPointOut {
                timestamp: exit_ts,
                balance: round_dec(self.cur_balance, 2),
                drawdown_pct: round_dec(dd_pct, 2),
                pnl_r: clean_r,
            });
        }
    }

    let mut sim = PaSimState {
        cur_balance: cfg.initial_balance,
        peak_balance: cfg.initial_balance,
        max_dd_usd: 0.0,
        max_dd_pct: 0.0,
        trades: Vec::new(),
        equity_curve: vec![PaEquityPointOut {
            timestamp: ltf_bars.first().map(|b| b.ts_ms).unwrap_or(0.0),
            balance: cfg.initial_balance,
            drawdown_pct: 0.0,
            pnl_r: 0.0,
        }],
    };

    let (mut grade_a, mut exec_grade_a, mut grade_b, mut grade_c, mut skipped) = (0, 0, 0, 0, 0);
    let (mut pending_cnt, mut filled_cnt, mut invalidated_cnt, mut chased_cnt, mut expired_cnt) = (0, 0, 0, 0, 0);

    let mut pending: Option<PendingOrder> = None;
    let mut active: Option<ActivePos> = None;

    let mut htf_ptr = 0usize;
    for i in min_win..ltf_bars.len() {
        let bar = ltf_bars[i];

        if let Some(p) = pending {
            if i - p.created_idx > cfg.max_pending_bars {
                pending = None;
                expired_cnt += 1;
            } else if p.is_buy {
                let chase = p.limit_price + (p.tp1 - p.limit_price) * 0.65;
                if bar.open <= p.sl || (bar.high < p.limit_price && bar.low <= p.sl) {
                    pending = None;
                    invalidated_cnt += 1;
                } else if bar.low > p.limit_price && bar.high >= chase {
                    pending = None;
                    chased_cnt += 1;
                    invalidated_cnt += 1;
                } else if bar.low <= p.limit_price {
                    filled_cnt += 1;
                    let entry_px = p.limit_price + half_spread;
                    active = Some(ActivePos {
                        id: sim.trades.len() + 1,
                        setup: p.setup,
                        is_buy: true,
                        entry_idx: i,
                        entry_ts: bar.ts_ms,
                        entry_price: entry_px,
                        sl: p.sl,
                        active_sl: p.sl,
                        tp1: p.tp1,
                        tp2: p.tp2,
                        planned_rr: p.planned_rr,
                        lot_size: p.lot_size,
                        risk_usd: p.risk_usd,
                        max_adv: 0.0,
                        max_fav: 0.0,
                        init_risk_dist: (p.limit_price - p.sl).max(1e-5),
                        tp1_hit: false,
                        tp1_hit_idx: -1,
                        tp1_locked_r: 0.0,
                        be_early_moved: false,
                    });
                    pending = None;
                }
            } else {
                let chase = p.limit_price - (p.limit_price - p.tp1) * 0.65;
                if bar.open >= p.sl || (bar.low > p.limit_price && bar.high >= p.sl) {
                    pending = None;
                    invalidated_cnt += 1;
                } else if bar.high < p.limit_price && bar.low <= chase {
                    pending = None;
                    chased_cnt += 1;
                    invalidated_cnt += 1;
                } else if bar.high >= p.limit_price {
                    filled_cnt += 1;
                    let entry_px = p.limit_price - half_spread;
                    active = Some(ActivePos {
                        id: sim.trades.len() + 1,
                        setup: p.setup,
                        is_buy: false,
                        entry_idx: i,
                        entry_ts: bar.ts_ms,
                        entry_price: entry_px,
                        sl: p.sl,
                        active_sl: p.sl,
                        tp1: p.tp1,
                        tp2: p.tp2,
                        planned_rr: p.planned_rr,
                        lot_size: p.lot_size,
                        risk_usd: p.risk_usd,
                        max_adv: 0.0,
                        max_fav: 0.0,
                        init_risk_dist: (p.sl - p.limit_price).max(1e-5),
                        tp1_hit: false,
                        tp1_hit_idx: -1,
                        tp1_locked_r: 0.0,
                        be_early_moved: false,
                    });
                    pending = None;
                }
            }
        }

        if let Some(mut pos) = active.take() {
            let mut keep = true;
            let is_fill_bar = i == pos.entry_idx;
            if pos.is_buy {
                if !pos.tp1_hit {
                    if bar.low <= pos.active_sl {
                        if pos.be_early_moved {
                            sim.finalize(&pos, i, bar.ts_ms, pos.active_sl, "be_early", 0.0);
                        } else {
                            let exit_px = pos.sl - half_spread - slippage;
                            let loss_d = pos.entry_price - exit_px;
                            pos.max_adv = pos.max_adv.max(loss_d.max(0.0));
                            sim.finalize(&pos, i, bar.ts_ms, exit_px, "stop_loss", -(loss_d / pos.init_risk_dist));
                        }
                        keep = false;
                    } else {
                        pos.max_adv = pos.max_adv.max((pos.entry_price - bar.low).max(0.0));
                        if cfg.early_be_r > 0.0 && !pos.be_early_moved {
                            let trig = pos.entry_price + pos.init_risk_dist * cfg.early_be_r;
                            if (is_fill_bar && bar.close >= trig) || (!is_fill_bar && bar.high >= trig) {
                                pos.be_early_moved = true;
                                pos.active_sl = pos.entry_price;
                            }
                        }
                        if (is_fill_bar && bar.close >= pos.tp1) || (!is_fill_bar && bar.high >= pos.tp1) {
                            let tp1_ex = pos.tp1 - half_spread;
                            let tp1_r = (tp1_ex - pos.entry_price) / pos.init_risk_dist;
                            pos.tp1_hit = true;
                            pos.tp1_hit_idx = i as isize;
                            pos.tp1_locked_r = 0.5 * tp1_r;
                            pos.active_sl = pos.entry_price;
                            if (is_fill_bar && bar.close >= pos.tp2) || (!is_fill_bar && bar.high >= pos.tp2) {
                                let tp2_ex = pos.tp2 - half_spread;
                                let tp2_r = (tp2_ex - pos.entry_price) / pos.init_risk_dist;
                                pos.max_fav = pos.max_fav.max((tp2_ex - pos.entry_price).max(0.0));
                                sim.finalize(&pos, i, bar.ts_ms, tp2_ex, "tp2_hit", pos.tp1_locked_r + 0.5 * tp2_r);
                                keep = false;
                            } else {
                                pos.max_fav = pos.max_fav.max((bar.high - pos.entry_price).max(0.0));
                            }
                        } else {
                            pos.max_fav = pos.max_fav.max((bar.high - pos.entry_price).max(0.0));
                        }
                    }
                } else if (i as isize) > pos.tp1_hit_idx {
                    if bar.low <= pos.active_sl {
                        sim.finalize(&pos, i, bar.ts_ms, pos.active_sl, "be_after_tp1", pos.tp1_locked_r);
                        keep = false;
                    } else if bar.high >= pos.tp2 {
                        let tp2_ex = pos.tp2 - half_spread;
                        let tp2_r = (tp2_ex - pos.entry_price) / pos.init_risk_dist;
                        pos.max_fav = pos.max_fav.max((tp2_ex - pos.entry_price).max(0.0));
                        sim.finalize(&pos, i, bar.ts_ms, tp2_ex, "tp2_hit", pos.tp1_locked_r + 0.5 * tp2_r);
                        keep = false;
                    } else {
                        pos.max_adv = pos.max_adv.max((pos.entry_price - bar.low).max(0.0));
                        pos.max_fav = pos.max_fav.max((bar.high - pos.entry_price).max(0.0));
                    }
                }
            } else if !pos.tp1_hit {
                if bar.high >= pos.active_sl {
                    if pos.be_early_moved {
                        sim.finalize(&pos, i, bar.ts_ms, pos.active_sl, "be_early", 0.0);
                    } else {
                        let exit_px = pos.sl + half_spread + slippage;
                        let loss_d = exit_px - pos.entry_price;
                        pos.max_adv = pos.max_adv.max(loss_d.max(0.0));
                        sim.finalize(&pos, i, bar.ts_ms, exit_px, "stop_loss", -(loss_d / pos.init_risk_dist));
                    }
                    keep = false;
                } else {
                    pos.max_adv = pos.max_adv.max((bar.high - pos.entry_price).max(0.0));
                    if cfg.early_be_r > 0.0 && !pos.be_early_moved {
                        let trig = pos.entry_price - pos.init_risk_dist * cfg.early_be_r;
                        if (is_fill_bar && bar.close <= trig) || (!is_fill_bar && bar.low <= trig) {
                            pos.be_early_moved = true;
                            pos.active_sl = pos.entry_price;
                        }
                    }
                    if (is_fill_bar && bar.close <= pos.tp1) || (!is_fill_bar && bar.low <= pos.tp1) {
                        let tp1_ex = pos.tp1 + half_spread;
                        let tp1_r = (pos.entry_price - tp1_ex) / pos.init_risk_dist;
                        pos.tp1_hit = true;
                        pos.tp1_hit_idx = i as isize;
                        pos.tp1_locked_r = 0.5 * tp1_r;
                        pos.active_sl = pos.entry_price;
                        if (is_fill_bar && bar.close <= pos.tp2) || (!is_fill_bar && bar.low <= pos.tp2) {
                            let tp2_ex = pos.tp2 + half_spread;
                            let tp2_r = (pos.entry_price - tp2_ex) / pos.init_risk_dist;
                            pos.max_fav = pos.max_fav.max((pos.entry_price - tp2_ex).max(0.0));
                            sim.finalize(&pos, i, bar.ts_ms, tp2_ex, "tp2_hit", pos.tp1_locked_r + 0.5 * tp2_r);
                            keep = false;
                        } else {
                            pos.max_fav = pos.max_fav.max((pos.entry_price - bar.low).max(0.0));
                        }
                    } else {
                        pos.max_fav = pos.max_fav.max((pos.entry_price - bar.low).max(0.0));
                    }
                }
            } else if (i as isize) > pos.tp1_hit_idx {
                if bar.high >= pos.active_sl {
                    sim.finalize(&pos, i, bar.ts_ms, pos.active_sl, "be_after_tp1", pos.tp1_locked_r);
                    keep = false;
                } else if bar.low <= pos.tp2 {
                    let tp2_ex = pos.tp2 + half_spread;
                    let tp2_r = (pos.entry_price - tp2_ex) / pos.init_risk_dist;
                    pos.max_fav = pos.max_fav.max((pos.entry_price - tp2_ex).max(0.0));
                    sim.finalize(&pos, i, bar.ts_ms, tp2_ex, "tp2_hit", pos.tp1_locked_r + 0.5 * tp2_r);
                    keep = false;
                } else {
                    pos.max_adv = pos.max_adv.max((bar.high - pos.entry_price).max(0.0));
                    pos.max_fav = pos.max_fav.max((pos.entry_price - bar.low).max(0.0));
                }
            }
            if keep {
                active = Some(pos);
            }
        }

        if cfg.max_trades > 0 && sim.trades.len() >= cfg.max_trades {
            break;
        }

        if active.is_none() && pending.is_none() {
            while htf_ptr < htf_bars.len() && htf_bars[htf_ptr].ts_ms + cfg.htf_tf_ms <= bar.ts_ms {
                htf_ptr += 1;
            }
            let htf_slice = if htf_ptr > 0 {
                &htf_bars[htf_ptr.saturating_sub(60)..htf_ptr]
            } else {
                &[]
            };
            let win_start = i.saturating_sub(150);
            let sig = evaluate_rolling_bar(&ltf_bars[win_start..=i], htf_slice, sim.cur_balance, cfg, news_blocked_ms);

            match sig.grade {
                'A' => grade_a += 1,
                'B' => {
                    grade_b += 1;
                    skipped += 1;
                }
                _ => {
                    grade_c += 1;
                    skipped += 1;
                }
            }

            if sig.executable {
                exec_grade_a += 1;
                if cfg.exec_model == ExecModel::Confirmation {
                    let nom = sig.entry_price;
                    let entry_px = if sig.stance_buy { nom + half_spread } else { nom - half_spread };
                    let rd = (nom - sig.stop_loss).abs().max(1e-5);
                    filled_cnt += 1;
                    active = Some(ActivePos {
                        id: sim.trades.len() + 1,
                        setup: sig.setup,
                        is_buy: sig.stance_buy,
                        entry_idx: i,
                        entry_ts: bar.ts_ms,
                        entry_price: entry_px,
                        sl: sig.stop_loss,
                        active_sl: sig.stop_loss,
                        tp1: sig.take_profit1,
                        tp2: sig.take_profit2,
                        planned_rr: sig.rr_ratio,
                        lot_size: sig.lot_size,
                        risk_usd: sig.risk_usd,
                        max_adv: 0.0,
                        max_fav: 0.0,
                        init_risk_dist: rd,
                        tp1_hit: false,
                        tp1_hit_idx: -1,
                        tp1_locked_r: 0.0,
                        be_early_moved: false,
                    });
                } else {
                    pending_cnt += 1;
                    pending = Some(PendingOrder {
                        limit_price: sig.entry_price,
                        sl: sig.stop_loss,
                        tp1: sig.take_profit1,
                        tp2: sig.take_profit2,
                        planned_rr: sig.rr_ratio,
                        lot_size: sig.lot_size,
                        risk_usd: sig.risk_usd,
                        setup: sig.setup,
                        is_buy: sig.stance_buy,
                        created_idx: i,
                    });
                }
            }
        }
    }

    if let (Some(pos), Some(last_b)) = (active, ltf_bars.last()) {
        let exit_px = if pos.is_buy { last_b.close - half_spread } else { last_b.close + half_spread };
        let raw_r = if pos.is_buy {
            (exit_px - pos.entry_price) / pos.init_risk_dist
        } else {
            (pos.entry_price - exit_px) / pos.init_risk_dist
        };
        let pnl_r = if pos.tp1_hit { pos.tp1_locked_r + 0.5 * raw_r } else { raw_r };
        sim.finalize(&pos, ltf_bars.len() - 1, last_b.ts_ms, exit_px, "end_of_data", pnl_r);
    }

    let trades = sim.trades;
    let total_trades = trades.len();
    let win_list: Vec<&PaBacktestTradeOut> = trades.iter().filter(|t| t.pnl_r > 0.0).collect();
    let loss_list: Vec<&PaBacktestTradeOut> = trades.iter().filter(|t| t.pnl_r < 0.0).collect();
    let win_trades = win_list.len();
    let loss_trades = loss_list.len();
    let win_rate = if total_trades > 0 { round_dec((win_trades as f64 / total_trades as f64) * 100.0, 2) } else { 0.0 };
    let loss_rate = if total_trades > 0 { round_dec((loss_trades as f64 / total_trades as f64) * 100.0, 2) } else { 0.0 };
    let avg_win_r = if win_list.is_empty() { 0.0 } else { round_dec(win_list.iter().map(|t| t.pnl_r).sum::<f64>() / win_list.len() as f64, 2) };
    let avg_loss_r = if loss_list.is_empty() { 0.0 } else { round_dec(loss_list.iter().map(|t| t.pnl_r.abs()).sum::<f64>() / loss_list.len() as f64, 2) };

    let total_pnl_usd = round_dec(sim.cur_balance - cfg.initial_balance, 2);
    let raw_total_r: f64 = trades.iter().map(|t| t.pnl_r).sum();
    let total_pnl_r = round_dec(raw_total_r, 2);
    let expectancy_r = if total_trades > 0 { round_dec(raw_total_r / total_trades as f64, 2) } else { 0.0 };
    let gross_profit: f64 = trades.iter().filter(|t| t.pnl_usd > 0.0).map(|t| t.pnl_usd).sum();
    let gross_loss: f64 = trades.iter().filter(|t| t.pnl_usd < 0.0).map(|t| t.pnl_usd).sum::<f64>().abs();
    let profit_factor = if gross_loss > 0.0 {
        round_dec(gross_profit / gross_loss, 2)
    } else if gross_profit > 0.0 {
        999.0
    } else {
        0.0
    };
    let return_pct = round_dec((total_pnl_usd / cfg.initial_balance) * 100.0, 2);
    let avg_mae_points = if total_trades > 0 { round_dec(trades.iter().map(|t| t.mae_points).sum::<f64>() / total_trades as f64, 4) } else { 0.0 };
    let avg_mfe_points = if total_trades > 0 { round_dec(trades.iter().map(|t| t.mfe_points).sum::<f64>() / total_trades as f64, 4) } else { 0.0 };
    let avg_stop_distance = if total_trades > 0 { round_dec(trades.iter().map(|t| t.initial_risk_dist).sum::<f64>() / total_trades as f64, 4) } else { 0.0 };
    let avg_tp1_distance = if total_trades > 0 { round_dec(trades.iter().map(|t| (t.take_profit1 - t.entry_price).abs()).sum::<f64>() / total_trades as f64, 4) } else { 0.0 };
    let avg_bars_held = if total_trades > 0 {
        (trades.iter().map(|t| t.bars_held as f64).sum::<f64>() / total_trades as f64).round() as i64
    } else {
        0
    };

    let mut by_setup: HashMap<&'static str, Vec<&PaBacktestTradeOut>> = HashMap::new();
    for t in &trades {
        by_setup.entry(t.setup).or_default().push(t);
    }
    let setups = [
        PaSetupType::SmcASequence,
        PaSetupType::LiquiditySweepReversal,
        PaSetupType::TrendPullback,
        PaSetupType::FalseBreakout,
        PaSetupType::BreakoutRetest,
        PaSetupType::RangeFade,
    ];
    let setup_breakdown = setups
        .iter()
        .map(|s| {
            let name = s.as_str();
            let st = by_setup.get(name).map(|v| v.as_slice()).unwrap_or(&[]);
            let cnt = st.len();
            let wins = st.iter().filter(|t| t.pnl_r > 0.0).count();
            let losses = st.iter().filter(|t| t.pnl_r < 0.0).count();
            let raw_r: f64 = st.iter().map(|t| t.pnl_r).sum();
            let gp: f64 = st.iter().filter(|t| t.pnl_usd > 0.0).map(|t| t.pnl_usd).sum();
            let gl: f64 = st.iter().filter(|t| t.pnl_usd < 0.0).map(|t| t.pnl_usd).sum::<f64>().abs();
            PaSetupStatOut {
                setup: name,
                trades_count: cnt,
                win_count: wins,
                loss_count: losses,
                win_rate: if cnt > 0 { round_dec((wins as f64 / cnt as f64) * 100.0, 2) } else { 0.0 },
                total_pnl_r: round_dec(raw_r, 2),
                total_pnl_usd: round_dec(st.iter().map(|t| t.pnl_usd).sum(), 2),
                expectancy_r: if cnt > 0 { round_dec(raw_r / cnt as f64, 2) } else { 0.0 },
                profit_factor: if gl > 0.0 { round_dec(gp / gl, 2) } else if gp > 0.0 { 999.0 } else { 0.0 },
                avg_hold_bars: if cnt > 0 { (st.iter().map(|t| t.bars_held as f64).sum::<f64>() / cnt as f64).round() as i64 } else { 0 },
                avg_mae_r: if cnt > 0 { round_dec(st.iter().map(|t| t.mae_r).sum::<f64>() / cnt as f64, 2) } else { 0.0 },
                avg_mfe_r: if cnt > 0 { round_dec(st.iter().map(|t| t.mfe_r).sum::<f64>() / cnt as f64, 2) } else { 0.0 },
            }
        })
        .collect();

    let tp2_hit_count = trades.iter().filter(|t| t.exit_reason == "tp2_hit" || t.exit_reason == "take_profit").count();
    let be_hit_count = trades.iter().filter(|t| t.exit_reason == "be_after_tp1" || t.exit_reason == "be_early").count();
    let sl_hit_count = trades.iter().filter(|t| t.exit_reason == "stop_loss").count();
    let end_of_data_count = trades.iter().filter(|t| t.exit_reason == "end_of_data").count();
    let tp1_reached_count = trades.iter().filter(|t| t.tp1_hit).count();
    let fill_denom = filled_cnt + invalidated_cnt + expired_cnt;

    PaBacktestResultOut {
        total_candles: ltf_bars.len(),
        initial_balance: cfg.initial_balance,
        final_balance: round_dec(sim.cur_balance, 2),
        total_pnl_usd,
        total_pnl_r,
        return_pct,
        total_trades,
        win_trades,
        loss_trades,
        win_rate,
        loss_rate,
        avg_win_r,
        avg_loss_r,
        expectancy_r,
        profit_factor,
        max_drawdown_pct: round_dec(sim.max_dd_pct, 2),
        max_drawdown_usd: round_dec(sim.max_dd_usd, 2),
        avg_mae_points,
        avg_mfe_points,
        avg_stop_distance,
        avg_tp1_distance,
        avg_bars_held,
        grade_distribution: PaGradeDistOut {
            grade_a,
            grade_b,
            grade_c,
            skipped_trades: skipped,
        },
        executable_grade_a_count: exec_grade_a,
        end_of_data_count,
        setup_breakdown,
        equity_curve: sim.equity_curve,
        trades,
        pending_orders_count: pending_cnt,
        filled_orders_count: filled_cnt,
        invalidated_orders_count: invalidated_cnt,
        chased_orders_count: chased_cnt,
        expired_orders_count: expired_cnt,
        tp1_reached_count,
        tp2_hit_count,
        be_hit_count,
        sl_hit_count,
        tp1_hit_rate_pct: if total_trades > 0 { round_dec((tp1_reached_count as f64 / total_trades as f64) * 100.0, 1) } else { 0.0 },
        tp2_hit_rate_pct: if total_trades > 0 { round_dec((tp2_hit_count as f64 / total_trades as f64) * 100.0, 1) } else { 0.0 },
        be_hit_rate_pct: if total_trades > 0 { round_dec((be_hit_count as f64 / total_trades as f64) * 100.0, 1) } else { 0.0 },
        sl_hit_rate_pct: if total_trades > 0 { round_dec((sl_hit_count as f64 / total_trades as f64) * 100.0, 1) } else { 0.0 },
        fill_rate_pct: if fill_denom > 0 { round_dec((filled_cnt as f64 / fill_denom as f64) * 100.0, 1) } else { 0.0 },
    }
}

fn decode_pa_bars(ptr: *const f64, count: usize) -> Result<Vec<PaBar>, String> {
    if count == 0 {
        return Ok(Vec::new());
    }
    if ptr.is_null() {
        return Err("Null bars pointer".to_string());
    }
    let total = count.checked_mul(BAR_STRIDE).ok_or("Bar count overflow")?;
    let flat = unsafe { std::slice::from_raw_parts(ptr, total) };
    let mut out = Vec::with_capacity(count);
    for (idx, c) in flat.chunks_exact(BAR_STRIDE).enumerate() {
        if !c[1].is_finite() || !c[2].is_finite() || !c[3].is_finite() || !c[4].is_finite() {
            return Err(format!("Non-finite OHLC at bar {idx}"));
        }
        out.push(PaBar {
            ts_ms: if c[0].is_finite() { c[0] } else { idx as f64 },
            open: c[1],
            high: c[2],
            low: c[3],
            close: c[4],
            volume: if c[5].is_finite() { c[5] } else { 100.0 },
        });
    }
    Ok(out)
}

fn json_err_ptr(msg: &str) -> *mut c_char {
    let escaped = msg.replace('\\', "\\\\").replace('"', "\\\"");
    CString::new(format!("{{\"error\":\"{escaped}\"}}"))
        .unwrap_or_default()
        .into_raw()
}

/// Scalar options buffer layout (`16` f64 values):
/// `[symbolClass, decimals, pipSize, spreadPoints, slippagePoints, initialBalance, riskPercent, execModelCode, minWindowSize, maxTrades, maxPendingBars, earlyBeR, requireKillzone, ltfSwingLen, isIntradayTf, htfTfMs]`
#[no_mangle]
pub unsafe extern "C" fn charterm_pa_backtest_binary(
    ltf_ptr: *const f64,
    ltf_count: usize,
    htf_ptr: *const f64,
    htf_count: usize,
    news_ptr: *const f64,
    news_count: usize,
    opts_ptr: *const f64,
    opts_len: usize,
) -> *mut c_char {
    if opts_ptr.is_null() || opts_len < 16 {
        return json_err_ptr("Missing PA backtest scalar options buffer");
    }
    if news_count > 0 && news_ptr.is_null() {
        return json_err_ptr("Null news timestamps pointer");
    }
    let opts = std::slice::from_raw_parts(opts_ptr, opts_len);
    let ltf = match decode_pa_bars(ltf_ptr, ltf_count) {
        Ok(b) => b,
        Err(e) => return json_err_ptr(&e),
    };
    let htf = match decode_pa_bars(htf_ptr, htf_count) {
        Ok(b) => b,
        Err(e) => return json_err_ptr(&e),
    };
    let mut news_ts = if news_count > 0 {
        std::slice::from_raw_parts(news_ptr, news_count)
            .iter()
            .copied()
            .filter(|v| v.is_finite())
            .collect::<Vec<_>>()
    } else {
        Vec::new()
    };
    news_ts.sort_by(|a, b| a.total_cmp(b));

    let clean_pos = |v: f64, default: f64| -> f64 {
        if v.is_finite() && v > 0.0 { v } else { default }
    };
    let clean_nonneg = |v: f64, default: f64| -> f64 {
        if v.is_finite() && v >= 0.0 { v } else { default }
    };

    let cfg = PaBacktestConfig {
        symbol_class: if opts[0].is_finite() && opts[0] >= 0.0 { opts[0] as u32 } else { 0 },
        decimals: if opts[1].is_finite() && opts[1] >= 0.0 { (opts[1] as u32).min(10) } else { 5 },
        pip_size: clean_pos(opts[2], 0.0001),
        spread_points: clean_nonneg(opts[3], 0.0),
        slippage_points: clean_nonneg(opts[4], 0.0),
        initial_balance: clean_pos(opts[5], 10_000.0),
        risk_percent: clean_pos(opts[6], 0.5),
        exec_model: match opts[7] as i32 {
            1 => ExecModel::Retest,
            2 => ExecModel::LimitCe,
            _ => ExecModel::Confirmation,
        },
        min_window_size: if opts[8].is_finite() { (opts[8].max(15.0)) as usize } else { 20 },
        max_trades: if opts[9].is_finite() && opts[9] > 0.0 { opts[9] as usize } else { 0 },
        max_pending_bars: if opts[10].is_finite() && opts[10] >= 0.0 { opts[10] as usize } else { 10 },
        early_be_r: clean_nonneg(opts[11], 0.0),
        require_killzone: opts[12].is_finite() && opts[12] >= 0.5,
        ltf_swing_len: if opts[13].is_finite() { (opts[13] as usize).clamp(2, 10) } else { 5 },
        is_intraday_tf: opts[14].is_finite() && opts[14] >= 0.5,
        htf_tf_ms: clean_pos(opts[15], 3_600_000.0),
    };

    let result = run_pa_backtest(&ltf, &htf, &cfg, &news_ts);
    match serde_json::to_string(&result) {
        Ok(s) => CString::new(s)
            .unwrap_or_else(|_| CString::new("{\"error\":\"Nul in JSON\"}").unwrap())
            .into_raw(),
        Err(e) => json_err_ptr(&format!("Serialize PA backtest failed: {e}")),
    }
}

/// Scalar options buffer layout (`11` f64 values):
/// `[symbolClass, decimals, pipSize, accountBalance, riskPercent, execModelCode, ltfSwingLen, isIntradayTf, inKzFlag, hasNewsFlag, onlySetupCode]`
/// `onlySetupCode`: `-1` = all setups; `0..=5` = specific setup filter (`0=trend_pullback, 1=breakout_retest, 2=liquidity_sweep_reversal, 3=range_fade, 4=false_breakout, 5=smc_a_sequence`)
#[no_mangle]
pub unsafe extern "C" fn charterm_pa_signal_binary(
    ltf_ptr: *const f64,
    ltf_count: usize,
    htf_ptr: *const f64,
    htf_count: usize,
    opts_ptr: *const f64,
    opts_len: usize,
) -> *mut c_char {
    if opts_ptr.is_null() || opts_len < 11 {
        return json_err_ptr("Missing PA signal scalar options buffer");
    }
    let opts = std::slice::from_raw_parts(opts_ptr, opts_len);
    let ltf = match decode_pa_bars(ltf_ptr, ltf_count) {
        Ok(b) => b,
        Err(e) => return json_err_ptr(&e),
    };
    let htf = match decode_pa_bars(htf_ptr, htf_count) {
        Ok(b) => b,
        Err(e) => return json_err_ptr(&e),
    };

    let clean_pos = |v: f64, default: f64| -> f64 {
        if v.is_finite() && v > 0.0 { v } else { default }
    };

    let account_balance = clean_pos(opts[3], 10_000.0);
    let cfg = PaBacktestConfig {
        symbol_class: if opts[0].is_finite() && opts[0] >= 0.0 { opts[0] as u32 } else { 0 },
        decimals: if opts[1].is_finite() && opts[1] >= 0.0 { (opts[1] as u32).min(10) } else { 5 },
        pip_size: clean_pos(opts[2], 0.0001),
        spread_points: 0.0,
        slippage_points: 0.0,
        initial_balance: account_balance,
        risk_percent: clean_pos(opts[4], 0.5),
        exec_model: match opts[5] as i32 {
            1 => ExecModel::Retest,
            2 => ExecModel::LimitCe,
            _ => ExecModel::Confirmation,
        },
        min_window_size: 10,
        max_trades: 0,
        max_pending_bars: 10,
        early_be_r: 0.0,
        require_killzone: false,
        ltf_swing_len: if opts[6].is_finite() { (opts[6] as usize).clamp(2, 10) } else { 5 },
        is_intraday_tf: opts[7].is_finite() && opts[7] >= 0.5,
        htf_tf_ms: 14_400_000.0,
    };
    let in_kz = opts[8].is_finite() && opts[8] >= 0.5;
    let has_news = opts[9].is_finite() && opts[9] >= 0.5;
    let only_setup = match opts[10] as i32 {
        0 => Some(PaSetupType::TrendPullback),
        1 => Some(PaSetupType::BreakoutRetest),
        2 => Some(PaSetupType::LiquiditySweepReversal),
        3 => Some(PaSetupType::RangeFade),
        4 => Some(PaSetupType::FalseBreakout),
        5 => Some(PaSetupType::SmcASequence),
        _ => None,
    };

    let result = evaluate_live_pa_signal(&ltf, &htf, account_balance, &cfg, in_kz, has_news, only_setup);
    match serde_json::to_string(&result) {
        Ok(s) => CString::new(s)
            .unwrap_or_else(|_| CString::new("{\"error\":\"Nul in JSON\"}").unwrap())
            .into_raw(),
        Err(e) => json_err_ptr(&format!("Serialize PA signal failed: {e}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn runs_pa_backtest_on_synthetic_zigzag_without_panic() {
        let mut ltf = Vec::with_capacity(180);
        let mut px = 2650.0;
        for i in 0..180 {
            let wave = (i as f64 * 0.27).sin() * 4.5 + (i as f64 * 0.09).cos() * 3.1;
            let next = 2650.0 + wave;
            let o = px;
            let sp = 1.5;
            ltf.push(PaBar {
                ts_ms: 1_788_246_000_000.0 + (i as f64) * 900_000.0,
                open: o,
                high: o.max(next) + sp,
                low: o.min(next) - sp,
                close: next,
                volume: 1000.0,
            });
            px = next;
        }
        let cfg = PaBacktestConfig {
            symbol_class: 1,
            decimals: 2,
            pip_size: 0.1,
            spread_points: 0.3,
            slippage_points: 0.05,
            initial_balance: 10_000.0,
            risk_percent: 0.5,
            exec_model: ExecModel::Confirmation,
            min_window_size: 20,
            max_trades: 0,
            max_pending_bars: 10,
            early_be_r: 1.2,
            require_killzone: false,
            ltf_swing_len: 5,
            is_intraday_tf: true,
            htf_tf_ms: 14_400_000.0,
        };
        let res = run_pa_backtest(&ltf, &[], &cfg, &[]);
        assert_eq!(res.total_candles, 180);

        // Extreme timestamp stress test (never overflows or panics)
        assert_eq!(vn_day_and_week(i64::MAX).1 >= 0, true);
        let _ = ny_total_minutes(i64::MAX);
        let _ = ny_total_minutes(i64::MIN);
    }
}
