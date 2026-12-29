use std::ffi::CString;
use std::os::raw::c_char;

use serde::Serialize;

use crate::ffi_binary::BAR_STRIDE;
use crate::market_structure::format_iso_utc;
use crate::price_action::round_dec;

#[derive(Clone, Copy)]
pub struct OrbBar {
    pub ts_ms: f64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
}

#[derive(Clone, Copy)]
struct OrbConfig {
    symbol: &'static str,
    timeframe: &'static str,
    tf_ms: f64,
    spread: f64,
    slippage: f64,
    min_risk: f64,
    lot_multiplier: f64,
    decimals: u32,
}

#[inline]
fn orb_config_by_code(code: u32) -> OrbConfig {
    match code {
        1 => OrbConfig {
            symbol: "NAS100",
            timeframe: "m5",
            tf_ms: 300_000.0,
            spread: 1.0,
            slippage: 0.4,
            min_risk: 6.0,
            lot_multiplier: 1.0,
            decimals: 2,
        },
        2 => OrbConfig {
            symbol: "US500",
            timeframe: "m5",
            tf_ms: 300_000.0,
            spread: 0.5,
            slippage: 0.15,
            min_risk: 1.5,
            lot_multiplier: 1.0,
            decimals: 2,
        },
        3 => OrbConfig {
            symbol: "US30",
            timeframe: "m15",
            tf_ms: 900_000.0,
            spread: 1.5,
            slippage: 0.5,
            min_risk: 10.0,
            lot_multiplier: 1.0,
            decimals: 2,
        },
        _ => OrbConfig {
            symbol: "XAUUSD",
            timeframe: "m5",
            tf_ms: 300_000.0,
            spread: 0.2,
            slippage: 0.05,
            min_risk: 0.8,
            lot_multiplier: 100.0,
            decimals: 2,
        },
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrbSignalOut {
    pub id: String,
    pub symbol: &'static str,
    pub timeframe: &'static str,
    pub session_date: String,
    pub or_high: f64,
    pub or_low: f64,
    pub fvg_top: f64,
    pub fvg_bottom: f64,
    pub confirmed_bar_time: f64,
    pub stance: &'static str,
    pub entry_price: f64,
    pub stop_loss: f64,
    pub take_profit: f64,
    pub rr_ratio: f64,
    pub risk_percent: f64,
    pub risk_usd: f64,
    pub lot_size: f64,
    pub account_balance: f64,
    pub status: &'static str,
    pub bars_elapsed: usize,
    pub max_pending_bars: usize,
    pub entry_filled_at: Option<f64>,
    pub entry_filled_price: Option<f64>,
    pub current_price: Option<f64>,
    pub exit_at: Option<f64>,
    pub exit_price: Option<f64>,
    pub realized_rr: Option<f64>,
    pub pnl_usd: Option<f64>,
    pub invalidation_reason: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[inline]
fn civil_from_days(days: i64) -> (i64, i64, i64) {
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
    (year, month, day)
}

#[inline]
fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let yy = if m <= 2 { y - 1 } else { y };
    let e = yy.div_euclid(400);
    let yo = yy - e * 400;
    let doy = (153 * (m + if m > 2 { -3 } else { 9 }) + 2) / 5 + d - 1;
    let doe = yo * 365 + yo / 4 - yo / 100 + doy;
    e * 146_097 + doe - 719_468
}

#[inline]
fn ny_date_and_minutes(ts_ms: f64) -> (String, i64) {
    let clamped_ms = if ts_ms.is_finite() {
        ts_ms.trunc().clamp(-6.21e13, 2.53e14) as i64
    } else {
        0
    };
    let sec = clamped_ms.div_euclid(1000);
    let days = sec.div_euclid(86_400);
    let (year, _, _) = civil_from_days(days);

    let mar1 = days_from_civil(year, 3, 1);
    let mar1_dow = (mar1 + 4).rem_euclid(7);
    let second_sun_mar = mar1 + ((7 - mar1_dow) % 7) + 7;
    let dst_start_ms = (second_sun_mar * 86_400 + 7 * 3600) * 1000;

    let nov1 = days_from_civil(year, 11, 1);
    let nov1_dow = (nov1 + 4).rem_euclid(7);
    let first_sun_nov = nov1 + ((7 - nov1_dow) % 7);
    let dst_end_ms = (first_sun_nov * 86_400 + 6 * 3600) * 1000;

    let offset_ms = if clamped_ms >= dst_start_ms && clamped_ms < dst_end_ms {
        -4 * 3_600_000
    } else {
        -5 * 3_600_000
    };
    let ny_sec = (clamped_ms + offset_ms).div_euclid(1000);
    let ny_days = ny_sec.div_euclid(86_400);
    let sec_of_day = ny_sec.rem_euclid(86_400);
    let (ny_y, ny_m, ny_d) = civil_from_days(ny_days);
    let hh = sec_of_day / 3600;
    let mm = (sec_of_day % 3600) / 60;
    (
        format!("{:04}-{:02}-{:02}", ny_y, ny_m, ny_d),
        hh * 60 + mm,
    )
}

fn compute_orb_atr14(bars: &[OrbBar]) -> Vec<f64> {
    let mut out = vec![0.0; bars.len()];
    if bars.is_empty() {
        return out;
    }
    let period = 14usize;
    let mut atr = bars[0].high - bars[0].low;
    out[0] = atr;
    for i in 1..bars.len() {
        let b = &bars[i];
        let pc = bars[i - 1].close;
        let tr = (b.high - b.low)
            .max((b.high - pc).abs())
            .max((b.low - pc).abs());
        atr = if i < period {
            (atr * i as f64 + tr) / (i + 1) as f64
        } else {
            (atr * (period - 1) as f64 + tr) / period as f64
        };
        out[i] = atr;
    }
    out
}

fn calculate_orb_lot_size(
    cfg: OrbConfig,
    entry: f64,
    sl: f64,
    account_balance: f64,
    risk_percent: f64,
) -> (f64, f64) {
    let risk_dist = (entry - sl).abs();
    let risk_usd = round_dec((account_balance * risk_percent) / 100.0, 2);
    if !(risk_dist > 0.0) || !(risk_usd > 0.0) {
        return (0.01, risk_usd);
    }
    let raw_lots = risk_usd / (risk_dist * cfg.lot_multiplier);
    let lot_size = round_dec(raw_lots, 2).max(0.01);
    (lot_size, risk_usd)
}

fn advance_orb_signal(mut sig: OrbSignalOut, bars: &[OrbBar], cfg: OrbConfig, now_ms: f64) -> OrbSignalOut {
    if sig.status != "PENDING" && sig.status != "ACTIVE" {
        return sig;
    }
    let spread = cfg.spread;
    let slippage = cfg.slippage;
    let mut status = sig.status;
    let mut bars_elapsed = sig.bars_elapsed;
    let mut entry_filled_at = sig.entry_filled_at;
    let mut entry_filled_price = sig.entry_filled_price;

    for b in bars {
        if b.ts_ms <= sig.confirmed_bar_time {
            continue;
        }
        if status == "ACTIVE" && entry_filled_at.is_some_and(|ft| b.ts_ms <= ft) {
            continue;
        }
        sig.current_price = Some(b.close);

        if status == "PENDING" {
            bars_elapsed += 1;
            if sig.stance == "buy" {
                if b.low <= sig.stop_loss {
                    sig.status = "INVALIDATED";
                    sig.bars_elapsed = bars_elapsed;
                    sig.exit_at = Some(b.ts_ms);
                    sig.exit_price = Some(b.low);
                    sig.realized_rr = Some(0.0);
                    sig.pnl_usd = Some(0.0);
                    sig.invalidation_reason = Some("Giá chạm SL trước khi khớp Limit".to_string());
                    sig.updated_at = format_iso_utc(b.ts_ms);
                    return sig;
                }
                if b.high >= sig.take_profit && b.low > sig.entry_price {
                    sig.status = "INVALIDATED";
                    sig.bars_elapsed = bars_elapsed;
                    sig.exit_at = Some(b.ts_ms);
                    sig.exit_price = Some(b.high);
                    sig.realized_rr = Some(0.0);
                    sig.pnl_usd = Some(0.0);
                    sig.invalidation_reason =
                        Some("Giá chạy tới TP trước khi hồi khớp FVG".to_string());
                    sig.updated_at = format_iso_utc(b.ts_ms);
                    return sig;
                }
                if b.low <= sig.entry_price + spread / 2.0 {
                    let fill_px = b.open.min(sig.entry_price) + spread / 2.0 + slippage;
                    if fill_px <= sig.stop_loss {
                        sig.status = "INVALIDATED";
                        sig.bars_elapsed = bars_elapsed;
                        sig.exit_at = Some(b.ts_ms);
                        sig.exit_price = Some(fill_px);
                        sig.realized_rr = Some(0.0);
                        sig.pnl_usd = Some(0.0);
                        sig.invalidation_reason =
                            Some("Giá mở cửa/khớp vượt quá SL".to_string());
                        sig.updated_at = format_iso_utc(b.ts_ms);
                        return sig;
                    }
                    status = "ACTIVE";
                    entry_filled_at = Some(b.ts_ms);
                    entry_filled_price = Some(round_dec(fill_px, cfg.decimals));
                    if b.low - spread / 2.0 <= sig.stop_loss {
                        let exit_px = sig.stop_loss - slippage;
                        let eff_risk = fill_px - sig.stop_loss;
                        let realized_rr = if eff_risk > 0.0 {
                            round_dec((exit_px - fill_px) / eff_risk, 2)
                        } else {
                            -1.0
                        };
                        let pnl_usd = round_dec(realized_rr * sig.risk_usd, 2);
                        sig.status = "SL_HIT";
                        sig.bars_elapsed = bars_elapsed;
                        sig.entry_filled_at = entry_filled_at;
                        sig.entry_filled_price = entry_filled_price;
                        sig.exit_at = Some(b.ts_ms);
                        sig.exit_price = Some(round_dec(exit_px, cfg.decimals));
                        sig.realized_rr = Some(realized_rr);
                        sig.pnl_usd = Some(pnl_usd);
                        sig.updated_at = format_iso_utc(b.ts_ms);
                        return sig;
                    }
                    continue;
                }
            } else {
                if b.high >= sig.stop_loss {
                    sig.status = "INVALIDATED";
                    sig.bars_elapsed = bars_elapsed;
                    sig.exit_at = Some(b.ts_ms);
                    sig.exit_price = Some(b.high);
                    sig.realized_rr = Some(0.0);
                    sig.pnl_usd = Some(0.0);
                    sig.invalidation_reason = Some("Giá chạm SL trước khi khớp Limit".to_string());
                    sig.updated_at = format_iso_utc(b.ts_ms);
                    return sig;
                }
                if b.low <= sig.take_profit && b.high < sig.entry_price {
                    sig.status = "INVALIDATED";
                    sig.bars_elapsed = bars_elapsed;
                    sig.exit_at = Some(b.ts_ms);
                    sig.exit_price = Some(b.low);
                    sig.realized_rr = Some(0.0);
                    sig.pnl_usd = Some(0.0);
                    sig.invalidation_reason =
                        Some("Giá chạy tới TP trước khi hồi khớp FVG".to_string());
                    sig.updated_at = format_iso_utc(b.ts_ms);
                    return sig;
                }
                if b.high >= sig.entry_price - spread / 2.0 {
                    let fill_px = b.open.max(sig.entry_price) - spread / 2.0 - slippage;
                    if fill_px >= sig.stop_loss {
                        sig.status = "INVALIDATED";
                        sig.bars_elapsed = bars_elapsed;
                        sig.exit_at = Some(b.ts_ms);
                        sig.exit_price = Some(fill_px);
                        sig.realized_rr = Some(0.0);
                        sig.pnl_usd = Some(0.0);
                        sig.invalidation_reason =
                            Some("Giá mở cửa/khớp vượt quá SL".to_string());
                        sig.updated_at = format_iso_utc(b.ts_ms);
                        return sig;
                    }
                    status = "ACTIVE";
                    entry_filled_at = Some(b.ts_ms);
                    entry_filled_price = Some(round_dec(fill_px, cfg.decimals));
                    if b.high + spread / 2.0 >= sig.stop_loss {
                        let exit_px = sig.stop_loss + slippage;
                        let eff_risk = sig.stop_loss - fill_px;
                        let realized_rr = if eff_risk > 0.0 {
                            round_dec((fill_px - exit_px) / eff_risk, 2)
                        } else {
                            -1.0
                        };
                        let pnl_usd = round_dec(realized_rr * sig.risk_usd, 2);
                        sig.status = "SL_HIT";
                        sig.bars_elapsed = bars_elapsed;
                        sig.entry_filled_at = entry_filled_at;
                        sig.entry_filled_price = entry_filled_price;
                        sig.exit_at = Some(b.ts_ms);
                        sig.exit_price = Some(round_dec(exit_px, cfg.decimals));
                        sig.realized_rr = Some(realized_rr);
                        sig.pnl_usd = Some(pnl_usd);
                        sig.updated_at = format_iso_utc(b.ts_ms);
                        return sig;
                    }
                    continue;
                }
            }

            if bars_elapsed >= sig.max_pending_bars {
                sig.status = "EXPIRED";
                sig.bars_elapsed = bars_elapsed;
                sig.exit_at = Some(b.ts_ms);
                sig.exit_price = Some(b.close);
                sig.realized_rr = Some(0.0);
                sig.pnl_usd = Some(0.0);
                sig.invalidation_reason = Some(format!("Quá {} nến chưa hồi khớp FVG", sig.max_pending_bars));
                sig.updated_at = format_iso_utc(b.ts_ms);
                return sig;
            }
            continue;
        }

        if status == "ACTIVE" {
            let fill_px = entry_filled_price.unwrap_or(sig.entry_price);
            let eff_risk = if sig.stance == "buy" {
                fill_px - sig.stop_loss
            } else {
                sig.stop_loss - fill_px
            };
            if sig.stance == "buy" {
                if b.low - spread / 2.0 <= sig.stop_loss {
                    let exit_px = sig.stop_loss - slippage;
                    let realized_rr = if eff_risk > 0.0 {
                        round_dec((exit_px - fill_px) / eff_risk, 2)
                    } else {
                        -1.0
                    };
                    sig.status = "SL_HIT";
                    sig.bars_elapsed = bars_elapsed;
                    sig.entry_filled_at = entry_filled_at;
                    sig.entry_filled_price = entry_filled_price;
                    sig.exit_at = Some(b.ts_ms);
                    sig.exit_price = Some(round_dec(exit_px, cfg.decimals));
                    sig.realized_rr = Some(realized_rr);
                    sig.pnl_usd = Some(round_dec(realized_rr * sig.risk_usd, 2));
                    sig.updated_at = format_iso_utc(b.ts_ms);
                    return sig;
                }
                if b.high - spread / 2.0 >= sig.take_profit {
                    let exit_px = sig.take_profit - slippage;
                    let realized_rr = if eff_risk > 0.0 {
                        round_dec((exit_px - fill_px) / eff_risk, 2)
                    } else {
                        2.0
                    };
                    sig.status = "TP_HIT";
                    sig.bars_elapsed = bars_elapsed;
                    sig.entry_filled_at = entry_filled_at;
                    sig.entry_filled_price = entry_filled_price;
                    sig.exit_at = Some(b.ts_ms);
                    sig.exit_price = Some(round_dec(exit_px, cfg.decimals));
                    sig.realized_rr = Some(realized_rr);
                    sig.pnl_usd = Some(round_dec(realized_rr * sig.risk_usd, 2));
                    sig.updated_at = format_iso_utc(b.ts_ms);
                    return sig;
                }
            } else {
                if b.high + spread / 2.0 >= sig.stop_loss {
                    let exit_px = sig.stop_loss + slippage;
                    let realized_rr = if eff_risk > 0.0 {
                        round_dec((fill_px - exit_px) / eff_risk, 2)
                    } else {
                        -1.0
                    };
                    sig.status = "SL_HIT";
                    sig.bars_elapsed = bars_elapsed;
                    sig.entry_filled_at = entry_filled_at;
                    sig.entry_filled_price = entry_filled_price;
                    sig.exit_at = Some(b.ts_ms);
                    sig.exit_price = Some(round_dec(exit_px, cfg.decimals));
                    sig.realized_rr = Some(realized_rr);
                    sig.pnl_usd = Some(round_dec(realized_rr * sig.risk_usd, 2));
                    sig.updated_at = format_iso_utc(b.ts_ms);
                    return sig;
                }
                if b.low + spread / 2.0 <= sig.take_profit {
                    let exit_px = sig.take_profit + slippage;
                    let realized_rr = if eff_risk > 0.0 {
                        round_dec((fill_px - exit_px) / eff_risk, 2)
                    } else {
                        2.0
                    };
                    sig.status = "TP_HIT";
                    sig.bars_elapsed = bars_elapsed;
                    sig.entry_filled_at = entry_filled_at;
                    sig.entry_filled_price = entry_filled_price;
                    sig.exit_at = Some(b.ts_ms);
                    sig.exit_price = Some(round_dec(exit_px, cfg.decimals));
                    sig.realized_rr = Some(realized_rr);
                    sig.pnl_usd = Some(round_dec(realized_rr * sig.risk_usd, 2));
                    sig.updated_at = format_iso_utc(b.ts_ms);
                    return sig;
                }
            }
        }
    }

    sig.status = status;
    sig.bars_elapsed = bars_elapsed;
    sig.entry_filled_at = entry_filled_at;
    sig.entry_filled_price = entry_filled_price;
    sig.updated_at = format_iso_utc(now_ms);
    sig
}

pub const ORB_SYMBOLS: [&str; 4] = ["XAUUSD", "NAS100", "US500", "US30"];

pub fn orb_symbol_code(symbol: &str) -> u32 {
    let s = symbol.trim().to_ascii_uppercase();
    if s.contains("NAS") || s.contains("NDX") || s.contains("USTEC") {
        1
    } else if s.contains("US500") || s.contains("SPX") {
        2
    } else if s.contains("US30") || s.contains("DJ30") || s.contains("DOW") {
        3
    } else {
        0
    }
}

pub fn canonical_orb_symbol(symbol: &str) -> &'static str {
    orb_config_by_code(orb_symbol_code(symbol)).symbol
}

pub fn orb_timeframe_for(symbol: &str) -> &'static str {
    orb_config_by_code(orb_symbol_code(symbol)).timeframe
}

pub fn orb_decimals_for(symbol: &str) -> u32 {
    orb_config_by_code(orb_symbol_code(symbol)).decimals
}

pub fn orb_min_risk_for(symbol: &str) -> f64 {
    orb_config_by_code(orb_symbol_code(symbol)).min_risk
}

pub fn ny_calendar_info(ts_ms: f64) -> (String, i64, bool) {
    let clamped_ms = if ts_ms.is_finite() {
        ts_ms.trunc().clamp(-6.21e13, 2.53e14) as i64
    } else {
        0
    };
    let sec = clamped_ms.div_euclid(1000);
    let days = sec.div_euclid(86_400);
    let (year, _, _) = civil_from_days(days);
    let mar1 = days_from_civil(year, 3, 1);
    let mar1_dow = (mar1 + 4).rem_euclid(7);
    let second_sun_mar = mar1 + ((7 - mar1_dow) % 7) + 7;
    let dst_start_ms = (second_sun_mar * 86_400 + 7 * 3600) * 1000;
    let nov1 = days_from_civil(year, 11, 1);
    let nov1_dow = (nov1 + 4).rem_euclid(7);
    let first_sun_nov = nov1 + ((7 - nov1_dow) % 7);
    let dst_end_ms = (first_sun_nov * 86_400 + 6 * 3600) * 1000;
    let is_edt = clamped_ms >= dst_start_ms && clamped_ms < dst_end_ms;
    let (ny_date, ny_min) = ny_date_and_minutes(ts_ms);
    (ny_date, ny_min, is_edt)
}

pub fn compute_orb_atr14_last(bars: &[OrbBar]) -> f64 {
    compute_orb_atr14(bars).last().copied().unwrap_or(0.0)
}

pub fn advance_orb_signal_pub(
    sig: OrbSignalOut,
    bars: &[OrbBar],
    symbol: &str,
    live_price: Option<f64>,
    now_ms: f64,
) -> OrbSignalOut {
    let cfg = orb_config_by_code(orb_symbol_code(symbol));
    let mut owned;
    let eval_bars: &[OrbBar] = match live_price.filter(|p| p.is_finite() && *p > 0.0) {
        Some(lp) => {
            owned = bars.to_vec();
            let last_ts = owned.last().map(|b| b.ts_ms).unwrap_or(0.0);
            let live_ts = if now_ms > last_ts { now_ms } else { last_ts + cfg.tf_ms };
            let open_px = owned.last().map(|b| b.close).unwrap_or(lp);
            owned.push(OrbBar {
                ts_ms: live_ts,
                open: open_px,
                high: open_px.max(lp),
                low: open_px.min(lp),
                close: lp,
            });
            &owned
        }
        None => bars,
    };
    advance_orb_signal(sig, eval_bars, cfg, now_ms)
}

pub fn scan_orb_historical(
    bars: &[OrbBar],
    symbol_code: u32,
    account_balance: f64,
    risk_percent: f64,
    max_pending_bars: usize,
    now_ms: f64,
) -> Vec<OrbSignalOut> {
    if bars.len() < 25 {
        return Vec::new();
    }
    let cfg = orb_config_by_code(symbol_code);
    let mut deltas: Vec<f64> = Vec::new();
    for k in 1..bars.len().min(25) {
        let d = bars[k].ts_ms - bars[k - 1].ts_ms;
        if d > 0.0 {
            deltas.push(d);
        }
    }
    deltas.sort_by(|a, b| a.total_cmp(b));
    let bar_step_ms = if !deltas.is_empty() {
        deltas[deltas.len() / 2]
    } else {
        cfg.tf_ms
    };
    let is_sub_timeframe = bar_step_ms > 0.0 && bar_step_ms < cfg.tf_ms;

    let atr = compute_orb_atr14(bars);
    let ny_parts: Vec<(String, i64)> = bars.iter().map(|b| ny_date_and_minutes(b.ts_ms)).collect();
    let mut signals: Vec<OrbSignalOut> = Vec::new();
    let mut cur_day = String::new();
    let mut or_high = f64::NEG_INFINITY;
    let mut or_low = f64::INFINITY;
    let mut triggered_day = false;
    let mut block_until_idx: isize = -1;

    for i in 20..bars.len() {
        let b = &bars[i];
        let (ref ny_date, ny_min) = ny_parts[i];
        if *ny_date != cur_day {
            cur_day = ny_date.clone();
            or_high = f64::NEG_INFINITY;
            or_low = f64::INFINITY;
            triggered_day = false;
        }

        if (570..600).contains(&ny_min) {
            if b.high > or_high {
                or_high = b.high;
            }
            if b.low < or_low {
                or_low = b.low;
            }
            continue;
        }

        if !(600..750).contains(&ny_min) || triggered_day || (i as isize) <= block_until_idx {
            continue;
        }
        if !(or_high > or_low && or_high.is_finite() && or_low.is_finite()) {
            continue;
        }

        let prev2 = &bars[i - 2];
        let mid1 = &bars[i - 1];
        let (ref prev2_date, prev2_min) = ny_parts[i - 2];
        let (ref mid1_date, mid1_min) = ny_parts[i - 1];
        if prev2_date != ny_date || mid1_date != ny_date {
            continue;
        }
        if is_sub_timeframe && (prev2_min < 600 || mid1_min < 600) {
            continue;
        }

        let a = if atr[i] != 0.0 { atr[i] } else { cfg.min_risk };
        let mut candidate: Option<OrbSignalOut> = None;

        if mid1.close > mid1.open
            && prev2.high < b.low
            && b.low - prev2.high >= cfg.spread
            && b.close > or_high
            && prev2.low <= or_high * 1.005
        {
            let entry = round_dec(b.low, cfg.decimals);
            let sl = round_dec(
                prev2.low.min(mid1.low) - cfg.spread.max(a * 0.25),
                cfg.decimals,
            );
            let risk = entry - sl;
            if risk > cfg.min_risk && risk < a * 4.5 {
                let tp = round_dec(entry + 2.0 * risk, cfg.decimals);
                let (lot_size, risk_usd) =
                    calculate_orb_lot_size(cfg, entry, sl, account_balance, risk_percent);
                let ts_i64 = b.ts_ms.trunc() as i64;
                let iso = format_iso_utc(b.ts_ms);
                candidate = Some(OrbSignalOut {
                    id: format!("orb_{}_{}_{}_buy", cfg.symbol, cfg.timeframe, ts_i64),
                    symbol: cfg.symbol,
                    timeframe: cfg.timeframe,
                    session_date: ny_date.clone(),
                    or_high: round_dec(or_high, cfg.decimals),
                    or_low: round_dec(or_low, cfg.decimals),
                    fvg_top: round_dec(b.low, cfg.decimals),
                    fvg_bottom: round_dec(prev2.high, cfg.decimals),
                    confirmed_bar_time: b.ts_ms,
                    stance: "buy",
                    entry_price: entry,
                    stop_loss: sl,
                    take_profit: tp,
                    rr_ratio: 2.0,
                    risk_percent,
                    risk_usd,
                    lot_size,
                    account_balance,
                    status: "PENDING",
                    bars_elapsed: 0,
                    max_pending_bars,
                    entry_filled_at: None,
                    entry_filled_price: None,
                    current_price: Some(b.close),
                    exit_at: None,
                    exit_price: None,
                    realized_rr: None,
                    pnl_usd: None,
                    invalidation_reason: None,
                    created_at: iso.clone(),
                    updated_at: iso,
                });
            }
        } else if mid1.close < mid1.open
            && prev2.low > b.high
            && prev2.low - b.high >= cfg.spread
            && b.close < or_low
            && prev2.high >= or_low * 0.995
        {
            let entry = round_dec(b.high, cfg.decimals);
            let sl = round_dec(
                prev2.high.max(mid1.high) + cfg.spread.max(a * 0.25),
                cfg.decimals,
            );
            let risk = sl - entry;
            if risk > cfg.min_risk && risk < a * 4.5 {
                let tp = round_dec(entry - 2.0 * risk, cfg.decimals);
                let (lot_size, risk_usd) =
                    calculate_orb_lot_size(cfg, entry, sl, account_balance, risk_percent);
                let ts_i64 = b.ts_ms.trunc() as i64;
                let iso = format_iso_utc(b.ts_ms);
                candidate = Some(OrbSignalOut {
                    id: format!("orb_{}_{}_{}_sell", cfg.symbol, cfg.timeframe, ts_i64),
                    symbol: cfg.symbol,
                    timeframe: cfg.timeframe,
                    session_date: ny_date.clone(),
                    or_high: round_dec(or_high, cfg.decimals),
                    or_low: round_dec(or_low, cfg.decimals),
                    fvg_top: round_dec(prev2.low, cfg.decimals),
                    fvg_bottom: round_dec(b.high, cfg.decimals),
                    confirmed_bar_time: b.ts_ms,
                    stance: "sell",
                    entry_price: entry,
                    stop_loss: sl,
                    take_profit: tp,
                    rr_ratio: 2.0,
                    risk_percent,
                    risk_usd,
                    lot_size,
                    account_balance,
                    status: "PENDING",
                    bars_elapsed: 0,
                    max_pending_bars,
                    entry_filled_at: None,
                    entry_filled_price: None,
                    current_price: Some(b.close),
                    exit_at: None,
                    exit_price: None,
                    realized_rr: None,
                    pnl_usd: None,
                    invalidation_reason: None,
                    created_at: iso.clone(),
                    updated_at: iso,
                });
            }
        }

        if let Some(cand) = candidate {
            let resolved = advance_orb_signal(cand, bars, cfg, now_ms);
            if resolved.entry_filled_at.is_some()
                || resolved.status == "PENDING"
                || resolved.status == "ACTIVE"
            {
                triggered_day = true;
            }
            if let Some(exit_ts) = resolved.exit_at {
                if let Some(idx) = bars.iter().position(|bar| bar.ts_ms >= exit_ts) {
                    block_until_idx = idx as isize;
                }
            } else if resolved.status == "PENDING" || resolved.status == "ACTIVE" {
                block_until_idx = (bars.len() - 1) as isize;
            }
            signals.push(resolved);
        }
    }

    signals
}

#[no_mangle]
pub unsafe extern "C" fn charterm_orb_scan_binary(
    bars_ptr: *const f64,
    bar_count: usize,
    symbol_code: u32,
    account_balance: f64,
    risk_percent: f64,
    max_pending_bars: usize,
    now_ms: f64,
) -> *mut c_char {
    let err = |msg: &str| -> *mut c_char {
        let escaped = msg.replace('\\', "\\\\").replace('"', "\\\"");
        CString::new(format!("{{\"error\":\"{escaped}\"}}"))
            .unwrap_or_default()
            .into_raw()
    };
    if bar_count > 0 && bars_ptr.is_null() {
        return err("Null ORB bars pointer");
    }
    let flat = if bar_count > 0 {
        let Some(total_f64) = bar_count.checked_mul(BAR_STRIDE) else {
            return err("ORB bar count overflow");
        };
        if total_f64
            .checked_mul(std::mem::size_of::<f64>())
            .is_none_or(|bytes| bytes > isize::MAX as usize)
        {
            return err("ORB bar buffer exceeds addressable limit");
        }
        std::slice::from_raw_parts(bars_ptr, total_f64)
    } else {
        &[]
    };
    let mut bars = Vec::with_capacity(bar_count);
    for (idx, c) in flat.chunks_exact(BAR_STRIDE).enumerate() {
        if !c[1].is_finite() || !c[2].is_finite() || !c[3].is_finite() || !c[4].is_finite() {
            return err(&format!("Non-finite OHLC at bar {idx}"));
        }
        bars.push(OrbBar {
            ts_ms: if c[0].is_finite() { c[0] } else { idx as f64 },
            open: c[1],
            high: c[2],
            low: c[3],
            close: c[4],
        });
    }

    let bal = if account_balance.is_finite() && account_balance > 0.0 {
        account_balance
    } else {
        10_000.0
    };
    let risk = if risk_percent.is_finite() && risk_percent > 0.0 {
        risk_percent
    } else {
        0.5
    };
    let now = if now_ms.is_finite() { now_ms } else { 0.0 };
    let signals = scan_orb_historical(&bars, symbol_code, bal, risk, max_pending_bars, now);
    match serde_json::to_string(&serde_json::json!({ "signals": signals })) {
        Ok(s) => CString::new(s).unwrap_or_default().into_raw(),
        Err(e) => err(&format!("Serialize ORB signals failed: {e}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ny_dst_calendar_matches_est_and_edt() {
        // Dec 10 2026 14:30 UTC -> 09:30 EST (570 min)
        let (d_est, m_est) = ny_date_and_minutes(1796913000000.0);
        assert_eq!(d_est, "2026-12-10");
        assert_eq!(m_est, 570);
        // Jul 15 2026 13:30 UTC -> 09:30 EDT (570 min)
        let (d_edt, m_edt) = ny_date_and_minutes(1784122200000.0);
        assert_eq!(d_edt, "2026-07-15");
        assert_eq!(m_edt, 570);
    }
}
