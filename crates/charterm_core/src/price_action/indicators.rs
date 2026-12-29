use crate::market_structure::IctBar;
use std::collections::HashSet;
use super::types::{CloseThird, PaBar, StructureBias};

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
pub(super) fn classify_session_utc(ts_ms: f64) -> &'static str {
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
pub(super) fn vn_day_and_week(t_sec: i64) -> (i64, i64) {
    let day_id = t_sec.saturating_add(7 * 3600).div_euclid(86_400);
    let week_id = day_id.saturating_add(3).div_euclid(7);
    (day_id, week_id)
}

pub(super) struct PaSummary {
    pub(super) bias: StructureBias,
    pub(super) has_pinbar_bull: bool,
    pub(super) has_pinbar_bear: bool,
    pub(super) has_sweep_low: bool,
    pub(super) has_sweep_high: bool,
    pub(super) close_third: CloseThird,
    pub(super) atr: f64,
    pub(super) relative_atr: f64,
    pub(super) is_displacement: bool,
}

pub(super) fn compute_atr14(bars: &[PaBar]) -> f64 {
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

pub(super) fn analyze_pa_bars(bars: &[PaBar], decimals: u32) -> Option<PaSummary> {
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

pub(super) struct SuiteSweepsSummary {
    pub(super) has_recent_low_sweep: bool,
    pub(super) has_recent_high_sweep: bool,
    pub(super) latest_low_sweep_extreme: Option<f64>,
    pub(super) latest_high_sweep_extreme: Option<f64>,
}

pub(super) fn compute_suite_sweeps_pa(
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


#[inline]
pub(super) fn to_ict_bars(bars: &[PaBar]) -> Vec<IctBar> {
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
