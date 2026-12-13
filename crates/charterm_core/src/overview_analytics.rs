//! High-speed MT5 Trading Overview Analytics engine (`calculateTradingOverview`).

use serde::Serialize;
use std::collections::HashMap;
use std::ffi::CString;
use std::os::raw::c_char;

/// Packed `f64` lanes per closed trade for `charterm_trade_overview_binary`:
/// `[ticket, openMs, closeMs, profit, swap, commission, volume, openPrice, closePrice, sl, tp, isBuy, symIdx, origIdx]`
pub const OVERVIEW_TRADE_STRIDE: usize = 14;

const WEEKDAYS: [&str; 7] = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
];
const MONTHS_SHORT: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

#[inline]
fn round2(x: f64) -> f64 {
    if !x.is_finite() {
        return 0.0;
    }
    let scaled = (x * 100.0).round() / 100.0;
    if scaled == 0.0 {
        0.0
    } else {
        scaled
    }
}

/// Howard Hinnant civil calendar from Unix milliseconds (UTC).
/// Returns `(year, month 1..12, day 1..31, weekday 0=Sun..6=Sat, hour, minute)`.
#[inline]
fn civil_from_ms(ms: f64) -> (i64, u32, u32, usize, u32, u32) {
    let clean_ms = if ms.is_finite() { ms } else { 0.0 };
    let secs = (clean_ms / 1000.0).floor().clamp(-62_167_219_200.0, 253_402_300_799.0) as i64;
    let days = secs.div_euclid(86_400);
    let sec_of_day = secs.rem_euclid(86_400) as u32;
    let hour = sec_of_day / 3_600;
    let minute = (sec_of_day % 3_600) / 60;
    let weekday = (days + 4).rem_euclid(7) as usize;

    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = (if mp < 10 { mp + 3 } else { mp - 9 }) as u32;
    let year = y + if m <= 2 { 1 } else { 0 };
    (year, m, d, weekday, hour, minute)
}

#[inline]
fn day_key_utc(ms: f64) -> String {
    let (y, m, d, _, _, _) = civil_from_ms(ms);
    format!("{y:04}-{m:02}-{d:02}")
}

#[inline]
fn week_day_id_utc(ms: f64) -> i64 {
    let secs = (ms / 1000.0).floor() as i64;
    let days = secs.div_euclid(86_400);
    let dow = (days + 4).rem_euclid(7);
    days - dow
}

#[inline]
fn day_short_utc(ms: f64) -> String {
    let (_, m, d, _, _, _) = civil_from_ms(ms);
    let m_str = MONTHS_SHORT.get((m as usize).saturating_sub(1)).copied().unwrap_or("Jan");
    format!("{m_str} {d:02}")
}

#[inline]
fn fmt_duration(ms: f64) -> String {
    if !ms.is_finite() || ms <= 0.0 {
        return "—".to_string();
    }
    let h = (ms / 3_600_000.0).floor() as i64;
    let rem = ms - (h as f64) * 3_600_000.0;
    let m = (rem / 60_000.0).round() as i64;
    if h > 0 {
        format!("{h}h {m:02}m")
    } else {
        format!("{m}m")
    }
}

#[derive(Clone, Copy)]
struct OvTrade {
    ticket: i64,
    open_ms: f64,
    close_ms: f64,
    swap: f64,
    commission: f64,
    volume: f64,
    open_price: f64,
    close_price: f64,
    sl: f64,
    tp: f64,
    is_buy: bool,
    sym_idx: usize,
    orig_idx: usize,
    pnl: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvCumulativePoint {
    pub date: String,
    pub full_date: String,
    pub ts: f64,
    pub pnl: f64,
    pub cumulative_pnl: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_peak: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_trough: Option<bool>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvDailyPoint {
    pub date: String,
    pub full_date: String,
    pub ts: f64,
    pub pnl: f64,
    pub ma7: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_best: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_worst: Option<bool>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvWeekdayDist {
    pub day: &'static str,
    pub wins: usize,
    pub losses: usize,
    pub be: usize,
    pub pnl: f64,
    pub trades: usize,
    pub win_rate: f64,
    pub expectancy: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvSessionPerf {
    pub name: &'static str,
    pub time_range: &'static str,
    pub time_range_utc7: &'static str,
    pub flag: &'static str,
    pub profit_percent: f64,
    pub trades: usize,
    pub win_rate: f64,
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub net_pnl: f64,
    pub wins: usize,
    pub losses: usize,
    pub profit_factor: f64,
    pub expectancy: f64,
    pub avg_duration: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvRecentTrade {
    pub id: i64,
    pub close_date: String,
    pub sym_idx: usize,
    pub pnl: f64,
    #[serde(rename = "type")]
    pub side: &'static str,
    pub volume: f64,
    pub duration: String,
    pub r_multiple: Option<f64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvHourlyEdge {
    pub hour: usize,
    pub label: String,
    pub trades: usize,
    pub wins: usize,
    pub losses: usize,
    pub net_pnl: f64,
    pub win_rate: f64,
    pub expectancy: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvRBucket {
    pub bucket: &'static str,
    pub count: usize,
    pub net_pnl: f64,
    pub tone: &'static str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvDurationBucket {
    pub key: &'static str,
    pub label: &'static str,
    pub trades: usize,
    pub wins: usize,
    pub losses: usize,
    pub win_rate: f64,
    pub net_pnl: f64,
    pub expectancy: f64,
    pub profit_factor: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvDirectionSide {
    pub trades: usize,
    pub share_pct: f64,
    pub wins: usize,
    pub losses: usize,
    pub win_rate: f64,
    pub net_pnl: f64,
    pub profit_factor: f64,
    #[serde(rename = "avgRR")]
    pub avg_rr: f64,
    pub expectancy: f64,
    pub avg_duration: String,
    pub best_trade: f64,
    pub worst_trade: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvPairStat {
    pub sym_idx: usize,
    pub pnl: f64,
    pub trades: usize,
    pub wins: usize,
    pub win_rate: f64,
    pub profit_percent: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvLotBucket {
    pub label: String,
    pub trades: usize,
    pub win_rate: f64,
    pub net_pnl: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvExitMix {
    pub label: &'static str,
    pub count: usize,
    pub pct: f64,
    pub net_pnl: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OvQuantMetrics {
    pub max_drawdown_usd: f64,
    pub max_drawdown_pct: f64,
    pub current_drawdown_usd: f64,
    pub current_drawdown_pct: f64,
    pub longest_recovery_trades: usize,
    pub sharpe: f64,
    pub sortino: f64,
    pub sqn: f64,
    pub half_kelly_pct: f64,
    pub z_score: f64,
    pub consistency_best_day_pct: f64,
    pub trades_today: usize,
    pub avg_trades_per_day: f64,
    pub current_streak_type: &'static str,
    pub current_streak_count: usize,
    pub recent_form: Vec<&'static str>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TradeOverviewRaw {
    pub net_pnl: f64,
    pub net_pnl_change_percent: f64,
    pub avg_realized_rr: f64,
    pub win_rate_percent: f64,
    pub win_rate_change_percent: f64,
    pub wins_count: usize,
    pub losses_count: usize,
    pub be_count: usize,
    pub profit_factor: f64,
    pub current_pnl: f64,
    pub peak_pnl: f64,
    pub trough_pnl: f64,
    pub best_day_date: Option<String>,
    pub worst_day_date: Option<String>,
    pub days_count: usize,
    pub total_commissions: f64,
    pub total_swap: f64,
    pub total_volume: f64,
    pub avg_win: f64,
    pub avg_loss: f64,
    pub avg_winning_day: f64,
    pub avg_losing_day: f64,
    pub weekly_best: f64,
    pub weekly_worst: f64,
    pub monthly_best: f64,
    pub monthly_worst: f64,
    pub best_trade: f64,
    pub worst_trade: f64,
    pub max_win_streak: usize,
    pub max_loss_streak: usize,
    pub avg_win_streak: f64,
    pub avg_loss_streak: f64,
    pub max_winning_days: usize,
    pub max_losing_days: usize,
    pub avg_win_duration: String,
    pub avg_loss_duration: String,
    pub profitable_weekdays_count: usize,
    pub overlap_percent: f64,
    pub cumulative_points: Vec<OvCumulativePoint>,
    pub daily_points: Vec<OvDailyPoint>,
    pub sparkline_dates: Vec<String>,
    pub weekly_distribution: Vec<OvWeekdayDist>,
    pub sessions: Vec<OvSessionPerf>,
    pub recent_trades: Vec<OvRecentTrade>,
    pub hourly_edge: Vec<OvHourlyEdge>,
    pub estimated_from_avg_loss: bool,
    pub r_buckets: Vec<OvRBucket>,
    pub above_2r_count: usize,
    pub below_minus_1r_count: usize,
    pub duration_buckets: Vec<OvDurationBucket>,
    pub long_side: OvDirectionSide,
    pub short_side: OvDirectionSide,
    pub quant_metrics: OvQuantMetrics,
    pub pair_stats: Vec<OvPairStat>,
    pub lead_sym_idx: Option<usize>,
    pub dive_long_count: usize,
    pub dive_short_count: usize,
    pub dive_long_pnl: f64,
    pub dive_short_pnl: f64,
    pub fee_drag_pct: f64,
    pub lot_buckets: Vec<OvLotBucket>,
    pub exit_mix: Vec<OvExitMix>,
}

pub fn calculate_overview_packed(
    flat: &[f64],
    base_balance: f64,
    server_offset_hours: f64,
    now_ms: f64,
    open_pos_commission: f64,
    open_pos_swap: f64,
) -> Result<TradeOverviewRaw, String> {
    if flat.is_empty() || flat.len() % OVERVIEW_TRADE_STRIDE != 0 {
        return Err("Invalid packed overview trade buffer length".to_string());
    }
    let clean_offset = if server_offset_hours.is_finite() { server_offset_hours } else { 0.0 };
    let clean_now = if now_ms.is_finite() { now_ms } else { 0.0 };
    let offset_ms = clean_offset * 3_600_000.0;
    let base_bal = if base_balance.is_finite() && base_balance.abs() > 0.0 {
        base_balance.abs()
    } else {
        100_000.0
    };
    let clean_open_comm = if open_pos_commission.is_finite() { open_pos_commission } else { 0.0 };
    let clean_open_swap = if open_pos_swap.is_finite() { open_pos_swap } else { 0.0 };

    let count = flat.len() / OVERVIEW_TRADE_STRIDE;
    let mut ordered = Vec::with_capacity(count);
    for c in flat.chunks_exact(OVERVIEW_TRADE_STRIDE) {
        let profit = if c[3].is_finite() { c[3] } else { 0.0 };
        let swap = if c[4].is_finite() { c[4] } else { 0.0 };
        let commission = if c[5].is_finite() { c[5] } else { 0.0 };
        ordered.push(OvTrade {
            ticket: c[0] as i64,
            open_ms: if c[1].is_finite() { c[1] } else { 0.0 },
            close_ms: if c[2].is_finite() { c[2] } else { 0.0 },
            swap,
            commission,
            volume: if c[6].is_finite() { c[6] } else { 0.0 },
            open_price: if c[7].is_finite() { c[7] } else { 0.0 },
            close_price: if c[8].is_finite() { c[8] } else { 0.0 },
            sl: if c[9].is_finite() { c[9] } else { 0.0 },
            tp: if c[10].is_finite() { c[10] } else { 0.0 },
            is_buy: c[11] >= 0.5,
            sym_idx: c[12].max(0.0) as usize,
            orig_idx: c[13].max(0.0) as usize,
            pnl: profit + swap + commission,
        });
    }

    ordered.sort_by(|a, b| {
        a.close_ms
            .total_cmp(&b.close_ms)
            .then_with(|| a.orig_idx.cmp(&b.orig_idx))
    });

    let total_trades = ordered.len();
    let mut net_pnl = 0.0;
    let mut gross_profit = 0.0;
    let mut gross_loss = 0.0;
    let mut wins_count = 0usize;
    let mut losses_count = 0usize;
    let mut be_count = 0usize;
    let mut total_commissions = 0.0;
    let mut total_swap = 0.0;
    let mut total_volume = 0.0;
    let mut best_win = 0.0;
    let mut worst_loss = 0.0;

    for t in &ordered {
        net_pnl += t.pnl;
        total_commissions += t.commission;
        total_swap += t.swap;
        total_volume += t.volume;
        if t.pnl > 0.01 {
            wins_count += 1;
            gross_profit += t.pnl;
            if t.pnl > best_win {
                best_win = t.pnl;
            }
        } else if t.pnl < -0.01 {
            losses_count += 1;
            gross_loss += t.pnl.abs();
            if t.pnl < worst_loss {
                worst_loss = t.pnl;
            }
        } else {
            be_count += 1;
        }
    }

    let win_rate_percent = if total_trades > 0 {
        (wins_count as f64 / total_trades as f64) * 100.0
    } else {
        0.0
    };
    let profit_factor = if gross_loss > 0.0 {
        gross_profit / gross_loss
    } else if gross_profit > 0.0 {
        99.0
    } else {
        1.0
    };
    let avg_win = if wins_count > 0 {
        gross_profit / wins_count as f64
    } else {
        0.0
    };
    let avg_loss = if losses_count > 0 {
        -gross_loss / losses_count as f64
    } else {
        0.0
    };
    let avg_realized_rr = if avg_loss.abs() > 0.0 {
        avg_win / avg_loss.abs()
    } else if wins_count > 0 {
        99.0
    } else {
        0.0
    };

    // Daily buckets (preserving first ts seen per dayKey, sorted by ts)
    let mut by_day: HashMap<String, (f64, f64)> = HashMap::new();
    for t in &ordered {
        let key = day_key_utc(t.close_ms + offset_ms);
        let e = by_day.entry(key).or_insert((t.close_ms, 0.0));
        e.1 += t.pnl;
    }
    let mut day_buckets: Vec<(String, f64, f64)> =
        by_day.into_iter().map(|(k, (ts, p))| (k, ts, p)).collect();
    day_buckets.sort_by(|a, b| a.1.total_cmp(&b.1));

    let mut running = 0.0;
    let mut cumulative_points = Vec::with_capacity(total_trades);
    let mut sparkline_dates = Vec::with_capacity(total_trades);
    for t in &ordered {
        running += t.pnl;
        let shifted = t.close_ms + offset_ms;
        let full_date = day_key_utc(shifted);
        let date = if t.close_ms > 0.0 {
            let (_, m, d, _, hh, mm) = civil_from_ms(shifted);
            format!("{d:02}/{m:02} {hh:02}:{mm:02}")
        } else {
            full_date.clone()
        };
        sparkline_dates.push(day_short_utc(shifted));
        cumulative_points.push(OvCumulativePoint {
            date,
            full_date,
            ts: t.close_ms,
            pnl: round2(t.pnl),
            cumulative_pnl: round2(running),
            is_peak: None,
            is_trough: None,
        });
    }

    let mut peak_val = f64::NEG_INFINITY;
    let mut trough_val = f64::INFINITY;
    let mut peak_idx: Option<usize> = None;
    let mut trough_idx: Option<usize> = None;
    for (i, p) in cumulative_points.iter().enumerate() {
        if p.cumulative_pnl > peak_val {
            peak_val = p.cumulative_pnl;
            peak_idx = Some(i);
        }
        if p.cumulative_pnl < trough_val {
            trough_val = p.cumulative_pnl;
            trough_idx = Some(i);
        }
    }
    if let Some(i) = peak_idx {
        cumulative_points[i].is_peak = Some(true);
    }
    if let Some(i) = trough_idx {
        cumulative_points[i].is_trough = Some(true);
    }
    let current_pnl = cumulative_points
        .last()
        .map(|p| p.cumulative_pnl)
        .unwrap_or(0.0);
    let peak_pnl = if cumulative_points.is_empty() { 0.0 } else { peak_val };
    let trough_pnl = if cumulative_points.is_empty() { 0.0 } else { trough_val };

    let mut daily_points: Vec<OvDailyPoint> = day_buckets
        .iter()
        .map(|(k, ts, pnl)| OvDailyPoint {
            date: day_short_utc(*ts + offset_ms),
            full_date: k.clone(),
            ts: *ts,
            pnl: round2(*pnl),
            ma7: 0.0,
            is_best: None,
            is_worst: None,
        })
        .collect();
    for i in 0..daily_points.len() {
        let start = i.saturating_sub(6);
        let slice = &daily_points[start..=i];
        let avg = slice.iter().map(|d| d.pnl).sum::<f64>() / (slice.len() as f64);
        daily_points[i].ma7 = round2(avg);
    }
    let mut best_day_idx: Option<usize> = None;
    let mut worst_day_idx: Option<usize> = None;
    let mut best_day_val = f64::NEG_INFINITY;
    let mut worst_day_val = f64::INFINITY;
    for (i, d) in daily_points.iter().enumerate() {
        if d.pnl > best_day_val {
            best_day_val = d.pnl;
            best_day_idx = Some(i);
        }
        if d.pnl < worst_day_val {
            worst_day_val = d.pnl;
            worst_day_idx = Some(i);
        }
    }
    if let Some(i) = best_day_idx {
        daily_points[i].is_best = Some(true);
    }
    if let Some(i) = worst_day_idx {
        daily_points[i].is_worst = Some(true);
    }
    let days_count = day_buckets.len();

    // Weekdays
    let mut wd_wins = [0usize; 7];
    let mut wd_losses = [0usize; 7];
    let mut wd_be = [0usize; 7];
    let mut wd_pnl = [0.0f64; 7];
    let mut wd_trades = [0usize; 7];
    for t in &ordered {
        let (_, _, _, wd, _, _) = civil_from_ms(t.close_ms + offset_ms);
        wd_trades[wd] += 1;
        wd_pnl[wd] += t.pnl;
        if t.pnl > 0.01 {
            wd_wins[wd] += 1;
        } else if t.pnl < -0.01 {
            wd_losses[wd] += 1;
        } else {
            wd_be[wd] += 1;
        }
    }
    let mut profitable_weekdays_count = 0usize;
    let mut weekly_distribution = Vec::with_capacity(7);
    for wd in 0..7 {
        if wd_pnl[wd] > 0.01 {
            profitable_weekdays_count += 1;
        }
        let tr = wd_trades[wd];
        weekly_distribution.push(OvWeekdayDist {
            day: WEEKDAYS[wd],
            wins: wd_wins[wd],
            losses: wd_losses[wd],
            be: wd_be[wd],
            pnl: round2(wd_pnl[wd]),
            trades: tr,
            win_rate: if tr > 0 { round2((wd_wins[wd] as f64 / tr as f64) * 100.0) } else { 0.0 },
            expectancy: if tr > 0 { round2(wd_pnl[wd] / tr as f64) } else { 0.0 },
        });
    }

    // Sessions (0=london, 1=newYork, 2=asia, 3=outside)
    let session_defs = [
        ("London", "7 AM – 1 PM UTC", "14:00 – 20:00 (UTC+7)", "🇬🇧"),
        ("New York", "1 PM – 10 PM UTC", "20:00 – 05:00 (UTC+7)", "🇺🇸"),
        ("Asia", "12 AM – 6 AM UTC", "07:00 – 13:00 (UTC+7)", "🇯🇵"),
        ("Outside", "Other", "Khác", "🌐"),
    ];
    let mut s_pnl = [0.0f64; 4];
    let mut s_gp = [0.0f64; 4];
    let mut s_gl = [0.0f64; 4];
    let mut s_tr = [0usize; 4];
    let mut s_win = [0usize; 4];
    let mut s_loss = [0usize; 4];
    let mut s_dur_sum = [0.0f64; 4];
    let mut s_dur_cnt = [0usize; 4];
    for t in &ordered {
        let (_, _, _, _, h, _) = civil_from_ms(t.close_ms);
        let idx = if h < 7 { 2 } else if h < 13 { 0 } else if h < 22 { 1 } else { 3 };
        s_pnl[idx] += t.pnl;
        s_tr[idx] += 1;
        if t.pnl > 0.01 {
            s_win[idx] += 1;
            s_gp[idx] += t.pnl;
        } else if t.pnl < -0.01 {
            s_loss[idx] += 1;
            s_gl[idx] += t.pnl.abs();
        }
        if t.open_ms > 0.0 && t.close_ms > t.open_ms {
            s_dur_sum[idx] += t.close_ms - t.open_ms;
            s_dur_cnt[idx] += 1;
        }
    }
    let overlap_percent = if total_trades > 0 {
        round2(((s_tr[0] + s_tr[1]) as f64 / total_trades as f64) * 100.0)
    } else {
        30.0
    };
    let sessions: Vec<OvSessionPerf> = (0..4)
        .map(|k| {
            let pct = (s_pnl[k] / base_bal) * 100.0;
            let pf = if s_gl[k] > 0.0 {
                round2(s_gp[k] / s_gl[k])
            } else if s_gp[k] > 0.0 {
                99.0
            } else {
                0.0
            };
            let avg_d = if s_dur_cnt[k] > 0 {
                fmt_duration(s_dur_sum[k] / s_dur_cnt[k] as f64)
            } else {
                "—".to_string()
            };
            OvSessionPerf {
                name: session_defs[k].0,
                time_range: session_defs[k].1,
                time_range_utc7: session_defs[k].2,
                flag: session_defs[k].3,
                profit_percent: round2(pct),
                trades: s_tr[k],
                win_rate: if s_tr[k] > 0 { (s_win[k] as f64 / s_tr[k] as f64) * 100.0 } else { 0.0 },
                kind: if pct > 0.005 { "PROFIT" } else if pct < -0.005 { "LOSS" } else { "BREAKEVEN" },
                net_pnl: round2(s_pnl[k]),
                wins: s_win[k],
                losses: s_loss[k],
                profit_factor: pf,
                expectancy: if s_tr[k] > 0 { round2(s_pnl[k] / s_tr[k] as f64) } else { 0.0 },
                avg_duration: avg_d,
            }
        })
        .collect();

    // Streaks
    let (mut max_w, mut max_l, mut cur_w, mut cur_l) = (0usize, 0usize, 0usize, 0usize);
    let mut win_streaks = Vec::new();
    let mut loss_streaks = Vec::new();
    for t in &ordered {
        if t.pnl > 0.01 {
            if cur_l > 0 {
                loss_streaks.push(cur_l);
                cur_l = 0;
            }
            cur_w += 1;
            max_w = max_w.max(cur_w);
        } else if t.pnl < -0.01 {
            if cur_w > 0 {
                win_streaks.push(cur_w);
                cur_w = 0;
            }
            cur_l += 1;
            max_l = max_l.max(cur_l);
        } else {
            if cur_w > 0 { win_streaks.push(cur_w); }
            if cur_l > 0 { loss_streaks.push(cur_l); }
            cur_w = 0;
            cur_l = 0;
        }
    }
    if cur_w > 0 { win_streaks.push(cur_w); }
    if cur_l > 0 { loss_streaks.push(cur_l); }
    let avg_win_streak = if win_streaks.is_empty() { 0.0 } else { win_streaks.iter().sum::<usize>() as f64 / win_streaks.len() as f64 };
    let avg_loss_streak = if loss_streaks.is_empty() { 0.0 } else { loss_streaks.iter().sum::<usize>() as f64 / loss_streaks.len() as f64 };

    let (mut max_wd, mut max_ld, mut cwd, mut cld) = (0usize, 0usize, 0usize, 0usize);
    let mut win_days_pnl = Vec::new();
    let mut loss_days_pnl = Vec::new();
    for &(_, _, dp) in &day_buckets {
        if dp > 0.01 {
            win_days_pnl.push(dp);
            cwd += 1;
            cld = 0;
            max_wd = max_wd.max(cwd);
        } else if dp < -0.01 {
            loss_days_pnl.push(dp);
            cld += 1;
            cwd = 0;
            max_ld = max_ld.max(cld);
        } else {
            cwd = 0;
            cld = 0;
        }
    }
    let avg_winning_day = if win_days_pnl.is_empty() { 0.0 } else { win_days_pnl.iter().sum::<f64>() / win_days_pnl.len() as f64 };
    let avg_losing_day = if loss_days_pnl.is_empty() { 0.0 } else { loss_days_pnl.iter().sum::<f64>() / loss_days_pnl.len() as f64 };

    let mut by_week: HashMap<i64, f64> = HashMap::new();
    let mut by_month: HashMap<(i64, u32), f64> = HashMap::new();
    for t in &ordered {
        *by_week.entry(week_day_id_utc(t.close_ms)).or_insert(0.0) += t.pnl;
        let (y, m, _, _, _, _) = civil_from_ms(t.close_ms);
        *by_month.entry((y, m)).or_insert(0.0) += t.pnl;
    }
    let weekly_best = by_week.values().copied().fold(f64::NEG_INFINITY, f64::max);
    let weekly_worst = by_week.values().copied().fold(f64::INFINITY, f64::min);
    let monthly_best = by_month.values().copied().fold(f64::NEG_INFINITY, f64::max);
    let monthly_worst = by_month.values().copied().fold(f64::INFINITY, f64::min);

    let avg_duration_filtered = |is_win: bool| -> String {
        let (mut s, mut cnt) = (0.0, 0usize);
        for t in &ordered {
            let match_side = if is_win { t.pnl > 0.01 } else { t.pnl < -0.01 };
            if match_side && t.open_ms > 0.0 && t.close_ms > t.open_ms {
                s += t.close_ms - t.open_ms;
                cnt += 1;
            }
        }
        if cnt > 0 { fmt_duration(s / cnt as f64) } else { "—".to_string() }
    };

    let recent_trades: Vec<OvRecentTrade> = ordered
        .iter()
        .rev()
        .take(15)
        .map(|h| {
            let (y, m, d, _, _, _) = civil_from_ms(h.close_ms);
            let yy = y.rem_euclid(100);
            let dur = if h.open_ms > 0.0 && h.close_ms > h.open_ms {
                fmt_duration(h.close_ms - h.open_ms)
            } else {
                "—".to_string()
            };
            let pnl = round2(h.pnl);
            let r_mult = if h.sl > 0.0 && (h.open_price - h.sl).abs() > 1e-9 {
                let sl_dist = (h.open_price - h.sl).abs();
                let mv = if h.is_buy { h.close_price - h.open_price } else { h.open_price - h.close_price };
                Some(round2(mv / sl_dist))
            } else if avg_loss.abs() > 0.01 {
                Some(round2(pnl / avg_loss.abs()))
            } else {
                None
            };
            OvRecentTrade {
                id: h.ticket,
                close_date: format!("{d:02}/{m:02}/{yy:02}"),
                sym_idx: h.sym_idx,
                pnl,
                side: if h.is_buy { "BUY" } else { "SELL" },
                volume: round2(h.volume),
                duration: dur,
                r_multiple: r_mult,
            }
        })
        .collect();

    // Weekly WR delta
    let ms_per_day = 86_400_000.0;
    let latest_close_ts = ordered.last().map(|t| t.close_ms).unwrap_or(0.0);
    let (mut r7_tr, mut r7_w, mut p7_tr, mut p7_w) = (0usize, 0usize, 0usize, 0usize);
    for t in &ordered {
        if t.close_ms > latest_close_ts - 7.0 * ms_per_day {
            r7_tr += 1;
            if t.pnl > 0.01 { r7_w += 1; }
        } else if t.close_ms > latest_close_ts - 14.0 * ms_per_day {
            p7_tr += 1;
            if t.pnl > 0.01 { p7_w += 1; }
        }
    }
    let win_rate_change_percent = if r7_tr >= 1 && p7_tr >= 1 {
        round2((r7_w as f64 / r7_tr as f64) * 100.0 - (p7_w as f64 / p7_tr as f64) * 100.0)
    } else if ordered.len() >= 6 {
        let mid = ordered.len() / 2;
        let first_w = ordered[..mid].iter().filter(|t| t.pnl > 0.01).count() as f64 / mid as f64 * 100.0;
        let second_w = ordered[mid..].iter().filter(|t| t.pnl > 0.01).count() as f64 / (ordered.len() - mid) as f64 * 100.0;
        round2(second_w - first_w)
    } else {
        0.0
    };

    // Hourly edge UTC+7
    let mut h_tr = [0usize; 24];
    let mut h_w = [0usize; 24];
    let mut h_l = [0usize; 24];
    let mut h_pnl = [0.0f64; 24];
    for t in &ordered {
        let (_, _, _, _, h_utc, _) = civil_from_ms(t.close_ms);
        let h7 = ((h_utc as usize) + 7) % 24;
        h_tr[h7] += 1;
        h_pnl[h7] += t.pnl;
        if t.pnl > 0.01 { h_w[h7] += 1; } else if t.pnl < -0.01 { h_l[h7] += 1; }
    }
    let hourly_edge: Vec<OvHourlyEdge> = (0..24)
        .map(|h| OvHourlyEdge {
            hour: h,
            label: format!("{h:02}:00"),
            trades: h_tr[h],
            wins: h_w[h],
            losses: h_l[h],
            net_pnl: round2(h_pnl[h]),
            win_rate: if h_tr[h] > 0 { round2((h_w[h] as f64 / h_tr[h] as f64) * 100.0) } else { 0.0 },
            expectancy: if h_tr[h] > 0 { round2(h_pnl[h] / h_tr[h] as f64) } else { 0.0 },
        })
        .collect();

    // R-multiple buckets
    let sl_trade_count = ordered
        .iter()
        .filter(|t| t.sl > 0.0 && (t.open_price - t.sl).abs() > 1e-9)
        .count();
    let estimated_from_avg_loss = (sl_trade_count as f64) < (total_trades as f64) * 0.5;
    let r_defs = [
        ("<-2R", "loss"),
        ("-2..-1R", "loss"),
        ("-1..0R", "loss"),
        ("BE", "neutral"),
        ("0..1R", "win"),
        ("1..2R", "win"),
        (">=2R", "win"),
    ];
    let mut r_cnt = [0usize; 7];
    let mut r_pnl = [0.0f64; 7];
    let mut above_2r_count = 0usize;
    let mut below_minus_1r_count = 0usize;
    for t in &ordered {
        let r = if !estimated_from_avg_loss && t.sl > 0.0 && (t.open_price - t.sl).abs() > 1e-9 {
            let dist = (t.open_price - t.sl).abs();
            let mv = if t.is_buy { t.close_price - t.open_price } else { t.open_price - t.close_price };
            mv / dist
        } else if avg_loss.abs() > 0.01 {
            t.pnl / avg_loss.abs()
        } else if t.pnl > 0.01 {
            1.0
        } else if t.pnl < -0.01 {
            -1.0
        } else {
            0.0
        };
        if r >= 2.0 { above_2r_count += 1; }
        if r < -1.1 { below_minus_1r_count += 1; }
        let idx = if r < -2.0 {
            Some(0)
        } else if r < -1.0 {
            Some(1)
        } else if r <= -0.05 {
            Some(2)
        } else if r.abs() < 0.05 {
            Some(3)
        } else if r < 1.0 {
            Some(4)
        } else if r < 2.0 {
            Some(5)
        } else {
            Some(6)
        };
        if let Some(k) = idx {
            r_cnt[k] += 1;
            r_pnl[k] = round2(r_pnl[k] + t.pnl);
        }
    }
    let r_buckets = (0..7)
        .map(|k| OvRBucket {
            bucket: r_defs[k].0,
            count: r_cnt[k],
            net_pnl: r_pnl[k],
            tone: r_defs[k].1,
        })
        .collect();

    // Holding duration buckets
    let dur_defs = [
        ("lt15m", "< 15m"),
        ("15m_1h", "15m – 1h"),
        ("1h_4h", "1h – 4h"),
        ("4h_1d", "4h – 1d"),
        ("gt1d", "> 1d"),
    ];
    let mut d_tr = [0usize; 5];
    let mut d_w = [0usize; 5];
    let mut d_l = [0usize; 5];
    let mut d_pnl = [0.0f64; 5];
    let mut d_gp = [0.0f64; 5];
    let mut d_gl = [0.0f64; 5];
    for t in &ordered {
        if t.open_ms <= 0.0 || t.close_ms <= t.open_ms {
            continue;
        }
        let mins = (t.close_ms - t.open_ms) / 60_000.0;
        let idx = if mins < 15.0 { 0 } else if mins < 60.0 { 1 } else if mins < 240.0 { 2 } else if mins < 1440.0 { 3 } else { 4 };
        d_tr[idx] += 1;
        d_pnl[idx] += t.pnl;
        if t.pnl > 0.01 {
            d_w[idx] += 1;
            d_gp[idx] += t.pnl;
        } else if t.pnl < -0.01 {
            d_l[idx] += 1;
            d_gl[idx] += t.pnl.abs();
        }
    }
    let duration_buckets = (0..5)
        .map(|k| OvDurationBucket {
            key: dur_defs[k].0,
            label: dur_defs[k].1,
            trades: d_tr[k],
            wins: d_w[k],
            losses: d_l[k],
            win_rate: if d_tr[k] > 0 { round2((d_w[k] as f64 / d_tr[k] as f64) * 100.0) } else { 0.0 },
            net_pnl: round2(d_pnl[k]),
            expectancy: if d_tr[k] > 0 { round2(d_pnl[k] / d_tr[k] as f64) } else { 0.0 },
            profit_factor: if d_gl[k] > 0.0 { round2(d_gp[k] / d_gl[k]) } else if d_gp[k] > 0.0 { 99.0 } else { 0.0 },
        })
        .collect();

    let build_side = |buy_side: bool| -> OvDirectionSide {
        let side_trades: Vec<&OvTrade> = ordered.iter().filter(|t| t.is_buy == buy_side).collect();
        let count = side_trades.len();
        if count == 0 {
            return OvDirectionSide {
                trades: 0,
                share_pct: 0.0,
                wins: 0,
                losses: 0,
                win_rate: 0.0,
                net_pnl: 0.0,
                profit_factor: 0.0,
                avg_rr: 0.0,
                expectancy: 0.0,
                avg_duration: "—".to_string(),
                best_trade: 0.0,
                worst_trade: 0.0,
            };
        }
        let (mut s_net, mut s_gp, mut s_gl, mut s_wins, mut s_losses) = (0.0, 0.0, 0.0, 0usize, 0usize);
        let (mut s_best, mut s_worst) = (f64::NEG_INFINITY, f64::INFINITY);
        let (mut dur_sum, mut dur_cnt) = (0.0, 0usize);
        for st in &side_trades {
            s_net += st.pnl;
            if st.pnl > s_best { s_best = st.pnl; }
            if st.pnl < s_worst { s_worst = st.pnl; }
            if st.pnl > 0.01 {
                s_wins += 1;
                s_gp += st.pnl;
            } else if st.pnl < -0.01 {
                s_losses += 1;
                s_gl += st.pnl.abs();
            }
            if st.open_ms > 0.0 && st.close_ms > st.open_ms {
                dur_sum += st.close_ms - st.open_ms;
                dur_cnt += 1;
            }
        }
        let s_avg_w = if s_wins > 0 { s_gp / s_wins as f64 } else { 0.0 };
        let s_avg_l = if s_losses > 0 { s_gl / s_losses as f64 } else { 0.0 };
        OvDirectionSide {
            trades: count,
            share_pct: if total_trades > 0 { round2((count as f64 / total_trades as f64) * 100.0) } else { 0.0 },
            wins: s_wins,
            losses: s_losses,
            win_rate: round2((s_wins as f64 / count as f64) * 100.0),
            net_pnl: round2(s_net),
            profit_factor: if s_gl > 0.0 { round2(s_gp / s_gl) } else if s_gp > 0.0 { 99.0 } else { 0.0 },
            avg_rr: if s_avg_l > 0.0 { round2(s_avg_w / s_avg_l) } else if s_wins > 0 { 99.0 } else { 0.0 },
            expectancy: round2(s_net / count as f64),
            avg_duration: if dur_cnt > 0 { fmt_duration(dur_sum / dur_cnt as f64) } else { "—".to_string() },
            best_trade: round2(if s_best.is_finite() { s_best } else { 0.0 }),
            worst_trade: round2(if s_worst.is_finite() { s_worst } else { 0.0 }),
        }
    };

    // Quant edge
    let mut run_peak = 0.0;
    let mut max_dd_usd = 0.0;
    let mut cur_recovery = 0usize;
    let mut longest_recovery_trades = 0usize;
    for pt in &cumulative_points {
        if pt.cumulative_pnl >= run_peak {
            run_peak = pt.cumulative_pnl;
            cur_recovery = 0;
        } else {
            cur_recovery += 1;
            longest_recovery_trades = longest_recovery_trades.max(cur_recovery);
            let dd = pt.cumulative_pnl - run_peak;
            if dd < max_dd_usd {
                max_dd_usd = dd;
            }
        }
    }
    let current_dd_usd = round2((current_pnl - run_peak).min(0.0));
    let clamp_m = |v: f64| round2(v.clamp(-9.99, 9.99));
    let (mut sharpe, mut sortino) = (0.0, 0.0);
    if day_buckets.len() >= 2 {
        let n_d = day_buckets.len() as f64;
        let mean_d = day_buckets.iter().map(|d| d.2).sum::<f64>() / n_d;
        let var_d = day_buckets.iter().map(|d| (d.2 - mean_d).powi(2)).sum::<f64>() / (n_d - 1.0);
        let std_d = var_d.sqrt();
        if std_d > 0.01 {
            sharpe = clamp_m((mean_d / std_d) * 252.0_f64.sqrt());
        }
        let down_sq_sum: f64 = day_buckets.iter().filter(|d| d.2 < 0.0).map(|d| d.2 * d.2).sum();
        let down_dev = if down_sq_sum > 0.0 { (down_sq_sum / n_d).sqrt() } else { 0.0 };
        if down_dev > 0.01 {
            sortino = clamp_m((mean_d / down_dev) * 252.0_f64.sqrt());
        } else if mean_d > 0.0 {
            sortino = 9.99;
        }
    }
    let mut sqn = 0.0;
    if total_trades >= 2 {
        let mean_t = net_pnl / total_trades as f64;
        let var_t = ordered.iter().map(|t| (t.pnl - mean_t).powi(2)).sum::<f64>() / (total_trades as f64 - 1.0);
        let std_t = var_t.sqrt();
        if std_t > 0.01 {
            sqn = clamp_m(((total_trades.min(100) as f64).sqrt() * mean_t) / std_t);
        }
    }
    let wr_frac = if total_trades > 0 { wins_count as f64 / total_trades as f64 } else { 0.0 };
    let kelly_raw = if avg_realized_rr > 0.0 { wr_frac - (1.0 - wr_frac) / avg_realized_rr } else { 0.0 };
    let half_kelly_pct = round2(((kelly_raw / 2.0) * 100.0).clamp(0.0, 25.0));

    let wl_seq: Vec<u8> = ordered
        .iter()
        .filter(|t| t.pnl.abs() > 0.01)
        .map(|t| if t.pnl > 0.0 { 1 } else { 0 })
        .collect();
    let mut z_score = 0.0;
    if wl_seq.len() >= 4 {
        let nw = wl_seq.iter().filter(|&&v| v == 1).count() as f64;
        let nl = wl_seq.len() as f64 - nw;
        if nw > 0.0 && nl > 0.0 {
            let mut runs = 1usize;
            for i in 1..wl_seq.len() {
                if wl_seq[i] != wl_seq[i - 1] {
                    runs += 1;
                }
            }
            let ntot = wl_seq.len() as f64;
            let two_nl = 2.0 * nw * nl;
            let exp_runs = two_nl / ntot + 1.0;
            let var_runs = (two_nl * (two_nl - ntot)) / (ntot * ntot * (ntot - 1.0));
            if var_runs > 0.0 {
                z_score = round2((runs as f64 - exp_runs) / var_runs.sqrt());
            }
        }
    }

    let mut cur_streak_type = "flat";
    let mut cur_streak_count = 0usize;
    for t in ordered.iter().rev() {
        if t.pnl.abs() <= 0.01 {
            if cur_streak_count == 0 { continue; }
            break;
        }
        let kind = if t.pnl > 0.0 { "win" } else { "loss" };
        if cur_streak_type == "flat" {
            cur_streak_type = kind;
            cur_streak_count = 1;
        } else if cur_streak_type == kind {
            cur_streak_count += 1;
        } else {
            break;
        }
    }
    let today_key = day_key_utc(clean_now + offset_ms);
    let trades_today = ordered
        .iter()
        .filter(|t| day_key_utc(t.close_ms + offset_ms) == today_key)
        .count();
    let recent_form: Vec<&'static str> = ordered
        .iter()
        .rev()
        .take(10)
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .map(|t| if t.pnl > 0.01 { "W" } else if t.pnl < -0.01 { "L" } else { "BE" })
        .collect();

    // Pair stats preserving first-seen insertion order
    let mut pair_map: HashMap<usize, (usize, f64, usize, usize)> = HashMap::new();
    for t in &ordered {
        let idx_order = pair_map.len();
        let e = pair_map.entry(t.sym_idx).or_insert((idx_order, 0.0, 0, 0));
        e.1 += t.pnl;
        e.2 += 1;
        if t.pnl > 0.01 {
            e.3 += 1;
        }
    }
    let mut pair_entries: Vec<(usize, usize, f64, usize, usize)> =
        pair_map.into_iter().map(|(s, (ord, p, tr, w))| (ord, s, p, tr, w)).collect();
    pair_entries.sort_by_key(|e| e.0);
    let pair_stats: Vec<OvPairStat> = pair_entries
        .iter()
        .map(|&(_, sym_idx, pnl, trades, wins)| OvPairStat {
            sym_idx,
            pnl,
            trades,
            wins,
            win_rate: if trades > 0 { round2((wins as f64 / trades as f64) * 100.0) } else { 0.0 },
            profit_percent: round2((pnl / base_bal) * 100.0),
        })
        .collect();

    // Match JS: activePairs sorted by pnl desc, then sorted by trades desc to pick leadPair
    let mut by_pnl: Vec<&OvPairStat> = pair_stats.iter().filter(|p| p.trades > 0).collect();
    by_pnl.sort_by(|a, b| b.pnl.total_cmp(&a.pnl));
    let lead_sym_idx = if by_pnl.is_empty() {
        None
    } else {
        by_pnl.sort_by(|a, b| b.trades.cmp(&a.trades));
        Some(by_pnl[0].sym_idx)
    };

    // Symbol deep dive
    let dive_trades: Vec<&OvTrade> = match lead_sym_idx {
        Some(sym) => {
            let matching: Vec<&OvTrade> = ordered.iter().filter(|t| t.sym_idx == sym).collect();
            if matching.is_empty() { ordered.iter().collect() } else { matching }
        }
        None => ordered.iter().collect(),
    };
    let (mut dive_long_count, mut dive_short_count) = (0usize, 0usize);
    let (mut dive_long_pnl, mut dive_short_pnl) = (0.0, 0.0);
    let mut distinct_lots: HashMap<String, (usize, usize, usize, f64)> = HashMap::new();
    let lot_band_labels = ["≤0.05L", "0.06–0.20L", "0.21–0.50L", ">0.50L"];
    let mut lb_tr = [0usize; 4];
    let mut lb_w = [0usize; 4];
    let mut lb_pnl = [0.0f64; 4];
    let mut exit_cnt = [0usize; 4];
    let mut exit_pnl = [0.0f64; 4];
    let exit_labels = ["TP Hit", "SL Hit", "Manual Win", "Manual Loss"];

    for dt in &dive_trades {
        if dt.is_buy {
            dive_long_count += 1;
            dive_long_pnl += dt.pnl;
        } else {
            dive_short_count += 1;
            dive_short_pnl += dt.pnl;
        }
        let lot_key = format!("{:.2}L", dt.volume);
        let ord = distinct_lots.len();
        let dl = distinct_lots.entry(lot_key).or_insert((ord, 0, 0, 0.0));
        dl.1 += 1;
        dl.3 += dt.pnl;
        if dt.pnl > 0.01 { dl.2 += 1; }

        let b_idx = if dt.volume <= 0.05 { 0 } else if dt.volume <= 0.2 { 1 } else if dt.volume <= 0.5 { 2 } else { 3 };
        lb_tr[b_idx] += 1;
        lb_pnl[b_idx] += dt.pnl;
        if dt.pnl > 0.01 { lb_w[b_idx] += 1; }

        let tp_hit = dt.tp > 0.0 && (dt.close_price - dt.tp).abs() <= 0.0005_f64.max((dt.tp - dt.open_price).abs() * 0.08);
        let sl_hit = dt.sl > 0.0 && (dt.close_price - dt.sl).abs() <= 0.0005_f64.max((dt.open_price - dt.sl).abs() * 0.08);
        let e_idx = if tp_hit { 0 } else if sl_hit { 1 } else if dt.pnl >= 0.0 { 2 } else { 3 };
        exit_cnt[e_idx] += 1;
        exit_pnl[e_idx] += dt.pnl;
    }

    let lot_buckets = if distinct_lots.len() <= 4 {
        let mut entries: Vec<(String, usize, usize, usize, f64)> = distinct_lots
            .into_iter()
            .map(|(lbl, (ord, tr, w, p))| (lbl, ord, tr, w, p))
            .collect();
        entries.sort_by(|a, b| b.2.cmp(&a.2).then_with(|| a.1.cmp(&b.1)));
        entries
            .into_iter()
            .map(|(label, _, trades, wins, pnl)| OvLotBucket {
                label,
                trades,
                win_rate: if trades > 0 { round2((wins as f64 / trades as f64) * 100.0) } else { 0.0 },
                net_pnl: round2(pnl),
            })
            .collect()
    } else {
        (0..4)
            .filter(|&k| lb_tr[k] > 0)
            .map(|k| OvLotBucket {
                label: lot_band_labels[k].to_string(),
                trades: lb_tr[k],
                win_rate: if lb_tr[k] > 0 { round2((lb_w[k] as f64 / lb_tr[k] as f64) * 100.0) } else { 0.0 },
                net_pnl: round2(lb_pnl[k]),
            })
            .collect()
    };

    let dive_total = dive_trades.len().max(1) as f64;
    let exit_mix = (0..4)
        .filter(|&k| exit_cnt[k] > 0)
        .map(|k| OvExitMix {
            label: exit_labels[k],
            count: exit_cnt[k],
            pct: round2((exit_cnt[k] as f64 / dive_total) * 100.0),
            net_pnl: round2(exit_pnl[k]),
        })
        .collect();

    Ok(TradeOverviewRaw {
        net_pnl: round2(net_pnl),
        net_pnl_change_percent: round2((net_pnl / base_bal) * 100.0),
        avg_realized_rr: round2(avg_realized_rr),
        win_rate_percent: round2(win_rate_percent),
        win_rate_change_percent,
        wins_count,
        losses_count,
        be_count,
        profit_factor: round2(profit_factor),
        current_pnl: round2(current_pnl),
        peak_pnl: round2(peak_pnl),
        trough_pnl: round2(trough_pnl),
        best_day_date: best_day_idx.map(|i| daily_points[i].date.clone()),
        worst_day_date: worst_day_idx.map(|i| daily_points[i].date.clone()),
        days_count,
        total_commissions: round2(total_commissions + clean_open_comm),
        total_swap: round2(total_swap + clean_open_swap),
        total_volume,
        avg_win: round2(avg_win),
        avg_loss: round2(avg_loss),
        avg_winning_day: round2(avg_winning_day),
        avg_losing_day: round2(avg_losing_day),
        weekly_best: round2(if weekly_best.is_finite() { weekly_best } else { 0.0 }),
        weekly_worst: round2(if weekly_worst.is_finite() { weekly_worst } else { 0.0 }),
        monthly_best: round2(if monthly_best.is_finite() { monthly_best } else { 0.0 }),
        monthly_worst: round2(if monthly_worst.is_finite() { monthly_worst } else { 0.0 }),
        best_trade: round2(best_win),
        worst_trade: round2(worst_loss),
        max_win_streak: max_w,
        max_loss_streak: max_l,
        avg_win_streak: round2(avg_win_streak),
        avg_loss_streak: round2(avg_loss_streak),
        max_winning_days: max_wd,
        max_losing_days: max_ld,
        avg_win_duration: avg_duration_filtered(true),
        avg_loss_duration: avg_duration_filtered(false),
        profitable_weekdays_count,
        overlap_percent,
        cumulative_points,
        daily_points,
        sparkline_dates,
        weekly_distribution,
        sessions,
        recent_trades,
        hourly_edge,
        estimated_from_avg_loss,
        r_buckets,
        above_2r_count,
        below_minus_1r_count,
        duration_buckets,
        long_side: build_side(true),
        short_side: build_side(false),
        quant_metrics: OvQuantMetrics {
            max_drawdown_usd: round2(max_dd_usd),
            max_drawdown_pct: round2((max_dd_usd / base_bal) * 100.0),
            current_drawdown_usd: current_dd_usd,
            current_drawdown_pct: round2((current_dd_usd / base_bal) * 100.0),
            longest_recovery_trades,
            sharpe,
            sortino,
            sqn,
            half_kelly_pct,
            z_score,
            consistency_best_day_pct: if net_pnl > 0.0 && best_day_val > 0.0 {
                round2((best_day_val / net_pnl) * 100.0)
            } else {
                0.0
            },
            trades_today,
            avg_trades_per_day: if days_count > 0 { round2(total_trades as f64 / days_count as f64) } else { 0.0 },
            current_streak_type: cur_streak_type,
            current_streak_count: cur_streak_count,
            recent_form,
        },
        pair_stats,
        lead_sym_idx,
        dive_long_count,
        dive_short_count,
        dive_long_pnl: round2(dive_long_pnl),
        dive_short_pnl: round2(dive_short_pnl),
        fee_drag_pct: if gross_profit > 0.0 {
            round2(((total_commissions + total_swap).abs() / gross_profit) * 100.0)
        } else {
            0.0
        },
        lot_buckets,
        exit_mix,
    })
}

fn json_error_ptr(msg: &str) -> *mut c_char {
    let escaped = msg.replace('\\', "\\\\").replace('"', "\\\"");
    CString::new(format!("{{\"error\":\"{escaped}\"}}"))
        .unwrap_or_default()
        .into_raw()
}

#[no_mangle]
pub unsafe extern "C" fn charterm_trade_overview_binary(
    trades_ptr: *const f64,
    trade_count: usize,
    base_balance: f64,
    server_offset_hours: f64,
    now_ms: f64,
    open_pos_commission: f64,
    open_pos_swap: f64,
) -> *mut c_char {
    if trades_ptr.is_null() || trade_count == 0 {
        return json_error_ptr("Empty overview trades buffer");
    }
    let total = match trade_count.checked_mul(OVERVIEW_TRADE_STRIDE) {
        Some(n) => n,
        None => return json_error_ptr("Overview trade buffer overflow"),
    };
    let slice = std::slice::from_raw_parts(trades_ptr, total);
    match calculate_overview_packed(
        slice,
        base_balance,
        server_offset_hours,
        now_ms,
        open_pos_commission,
        open_pos_swap,
    ) {
        Ok(res) => match serde_json::to_string(&res) {
            Ok(s) => CString::new(s)
                .unwrap_or_else(|_| CString::new("{\"error\":\"Nul in JSON\"}").unwrap())
                .into_raw(),
            Err(e) => json_error_ptr(&format!("Serialize overview failed: {e}")),
        },
        Err(e) => json_error_ptr(&e),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn civil_calendar_and_overview_basic_work() {
        let (y, m, d, wd, hh, mm) = civil_from_ms(1_760_533_800_000.0); // 2025-10-15T13:10:00Z
        assert_eq!((y, m, d, wd, hh, mm), (2025, 10, 15, 3, 13, 10));
        let flat = vec![
            1.0, 1_760_533_200_000.0, 1_760_533_800_000.0, 200.0, 0.0, -4.5, 0.5, 2640.0, 2644.0,
            2635.0, 2658.0, 1.0, 0.0, 0.0,
        ];
        let ov = calculate_overview_packed(&flat, 10_000.0, 3.0, 1_760_533_800_000.0, 0.0, 0.0)
            .expect("overview");
        assert_eq!(ov.wins_count, 1);
        assert_eq!(ov.net_pnl, 195.5);
        assert_eq!(ov.recent_trades[0].close_date, "15/10/25");
    }
}
