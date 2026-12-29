use crate::db::candle_db::CandleBar;
use crate::market::instruments::round_dec;
use crate::market::pa_config::{get_symbol_spec, setup_metadata};
use crate::market::schedule::{
    is_candle_interval_hard_closed, is_crypto_symbol, normalize_timeframe, timeframe_ms,
    to_unix_millis,
};
use crate::market::signal_snapshot::{summarize_snapshot_bundle, SignalSnapshotSummary};
use chrono::DateTime;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};

pub const DEFAULT_MAX_PENDING_BARS: i64 = 10;
pub const CHASE_THRESHOLD_RATIO: f64 = 0.65;
pub const EARLY_BE_R: f64 = 1.2;
pub const TERMINAL_DISPLAY_WINDOW_MS: i64 = 24 * 3_600_000;

pub const CORE_SETUPS: [&str; 5] = [
    "trend_pullback",
    "breakout_retest",
    "liquidity_sweep_reversal",
    "range_fade",
    "false_breakout",
];

fn setup_section(setup: &str) -> &'static str {
    match setup {
        "trend_pullback" => "6.1",
        "breakout_retest" => "6.2",
        "liquidity_sweep_reversal" => "6.3",
        "range_fade" => "6.4",
        "false_breakout" => "6.5",
        _ => "6.0",
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LiveBarLike {
    pub timestamp: Option<i64>,
    pub time: Option<i64>,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TrackedSignalRecord {
    pub id: String,
    pub source: String,
    pub symbol: String,
    pub timeframe: String,
    pub htf_timeframe: String,
    pub stance: String,
    pub setup: String,
    pub setup_name_vi: String,
    pub setup_name_en: String,
    pub execution_model: String,
    pub confirmed_bar_time: i64,
    pub entry_price: f64,
    pub entry_min: f64,
    pub entry_max: f64,
    pub stop_loss: f64,
    pub active_stop_loss: f64,
    pub take_profit1: f64,
    pub take_profit2: f64,
    pub rr_ratio: f64,
    pub lot_size: f64,
    pub risk_usd: f64,
    pub risk_percent: f64,
    pub account_balance: f64,
    pub score_total: i32,
    pub score_grade: String,
    pub scorecard_json: String,
    pub status: String,
    pub entry_filled_at: Option<i64>,
    pub entry_filled_price: Option<f64>,
    pub tp1_hit_at: Option<i64>,
    pub invalidation_reason: Option<String>,
    pub bars_elapsed: i64,
    pub max_pending_bars: i64,
    pub current_price: Option<f64>,
    pub hit_price: Option<f64>,
    pub hit_time: Option<String>,
    pub pnl_pips: Option<f64>,
    pub realized_rr: Option<f64>,
    pub max_favorable_pips: Option<f64>,
    pub max_adverse_pips: Option<f64>,
    pub dispatched_to_telegram: bool,
    pub dispatched_to_mt5: bool,
    pub mt5_ticket: Option<i64>,
    #[serde(default)]
    pub signal_source: Option<String>,
    #[serde(default)]
    pub execution_source: Option<String>,
    #[serde(default)]
    pub execution_venue_order_id: Option<String>,
    #[serde(default)]
    pub simulated_fill_price: Option<f64>,
    #[serde(default)]
    pub actual_fill_price: Option<f64>,
    #[serde(default)]
    pub slippage_points: Option<f64>,
    #[serde(default)]
    pub source_divergence_bps: Option<f64>,
    #[serde(default)]
    pub last_evaluated_bar_time: Option<i64>,
    pub notes_vi: Vec<String>,
    pub snapshot_json: Option<String>,
    pub created_at: String,
    pub evaluated_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SignalProgress {
    pub current_pct: f64,
    pub entry_pct: f64,
    pub tp1_pct: f64,
    pub be_active: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TrackedSignalView {
    #[serde(flatten)]
    pub record: TrackedSignalRecord,
    pub snapshot_summary: Option<SignalSnapshotSummary>,
    pub is_valid: bool,
    pub is_filled: bool,
    pub is_terminal: bool,
    pub awaiting_new_setup: bool,
    pub floating_rr: f64,
    pub floating_pips: f64,
    pub rr_tp1: f64,
    pub rr_tp2: f64,
    pub progress: SignalProgress,
    pub status_label_vi: String,
    pub status_label_en: String,
    pub validity_summary_vi: String,
    pub validity_summary_en: String,
    #[serde(default)]
    pub verified_by_broker: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SignalSetupStatsRow {
    pub setup: String,
    pub section: &'static str,
    pub name_vi: &'static str,
    pub name_en: &'static str,
    pub total_signals: usize,
    pub filled_count: usize,
    pub closed_count: usize,
    pub win_count: usize,
    pub tp2_count: usize,
    pub be_count: usize,
    pub sl_count: usize,
    pub win_rate_pct: f64,
    pub tp1_hit_rate_pct: f64,
    pub sl_hit_rate_pct: f64,
    pub expectancy_r: f64,
    pub total_pnl_r: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SignalSymbolStatsRow {
    pub symbol: String,
    pub total_signals: usize,
    pub open_count: usize,
    pub closed_count: usize,
    pub win_rate_pct: f64,
    pub tp1_hit_rate_pct: f64,
    pub sl_hit_rate_pct: f64,
    pub total_pnl_r: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SignalStatsSummary {
    pub total_signals: usize,
    pub open_count: usize,
    pub pending_count: usize,
    pub active_count: usize,
    pub running_tp2_count: usize,
    pub filled_count: usize,
    pub closed_trades_count: usize,
    pub win_trades: usize,
    pub loss_trades: usize,
    pub tp1_reached_count: usize,
    pub tp2_hit_count: usize,
    pub be_hit_count: usize,
    pub sl_hit_count: usize,
    pub invalidated_count: usize,
    pub chased_count: usize,
    pub expired_count: usize,
    pub cancelled_count: usize,
    pub win_rate_pct: f64,
    pub tp1_hit_rate_pct: f64,
    pub tp2_hit_rate_pct: f64,
    pub be_hit_rate_pct: f64,
    pub sl_hit_rate_pct: f64,
    pub fill_rate_pct: f64,
    pub expectancy_r: f64,
    pub profit_factor: f64,
    pub total_pnl_r: f64,
    pub avg_win_r: f64,
    pub avg_loss_r: f64,
    pub avg_mae_pips: f64,
    pub avg_mfe_pips: f64,
    pub setup_breakdown: Vec<SignalSetupStatsRow>,
    pub symbol_breakdown: Vec<SignalSymbolStatsRow>,
}

pub fn is_open_status(status: &str) -> bool {
    matches!(status, "PENDING" | "ACTIVE" | "TP1_HIT")
}

pub fn is_filled_status(status: &str) -> bool {
    matches!(
        status,
        "ACTIVE" | "TP1_HIT" | "TP2_HIT" | "BE_HIT" | "SL_HIT"
    )
}

pub fn is_terminal_status(status: &str) -> bool {
    !is_open_status(status)
}

pub fn is_closed_trade_status(status: &str) -> bool {
    matches!(status, "TP2_HIT" | "BE_HIT" | "SL_HIT")
}

pub fn format_iso_ms(ms: i64) -> String {
    DateTime::from_timestamp_millis(ms)
        .unwrap_or_default()
        .to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

pub fn is_plausible_bar_for_entry(bar: &LiveBarLike, reference_price: Option<f64>) -> bool {
    if !bar.open.is_finite()
        || !bar.high.is_finite()
        || !bar.low.is_finite()
        || !bar.close.is_finite()
    {
        return false;
    }
    if bar.open <= 0.0 || bar.high <= 0.0 || bar.low <= 0.0 || bar.close <= 0.0 {
        return false;
    }
    if bar.high < bar.low {
        return false;
    }
    if let Some(ref_px) = reference_price.filter(|p| p.is_finite() && *p > 0.0) {
        if bar.low < ref_px * 0.25 || bar.high > ref_px * 4.0 {
            return false;
        }
    }
    true
}

pub fn is_plausible_live_bar_for_signal(bar: &LiveBarLike, record: &TrackedSignalRecord) -> bool {
    let ref_entry = record.entry_filled_price.unwrap_or(record.entry_price);
    if !is_plausible_bar_for_entry(bar, Some(ref_entry)) {
        return false;
    }
    let max_bar_range_pct = if is_crypto_symbol(&record.symbol) {
        0.18
    } else {
        0.025
    };
    if (bar.high - bar.low) / bar.open > max_bar_range_pct {
        return false;
    }
    if (bar.close - bar.open).abs() / bar.open > max_bar_range_pct {
        return false;
    }
    if let Some(cur_px) = record.current_price.filter(|p| p.is_finite() && *p > 0.0) {
        let tf_ms = timeframe_ms(&normalize_timeframe(&record.timeframe)).max(60_000);
        let bar_ts = to_unix_millis(bar.timestamp.or(bar.time).unwrap_or(0));
        let eval_ts = record
            .evaluated_at
            .as_deref()
            .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
            .map(|dt| dt.timestamp_millis())
            .unwrap_or(record.confirmed_bar_time);
        if bar_ts > 0 && (bar_ts - eval_ts).abs() <= tf_ms * 3 {
            for px in [bar.open, bar.high, bar.low, bar.close] {
                if (px - cur_px).abs() / cur_px > max_bar_range_pct {
                    return false;
                }
            }
        }
    }
    true
}

pub fn compute_signal_r_multiples(signal: &TrackedSignalRecord) -> (f64, f64, f64) {
    let risk_dist = (signal.entry_price - signal.stop_loss).abs();
    if !risk_dist.is_finite() || risk_dist <= 0.0 {
        return (0.0, 0.0, 0.0);
    }
    let is_buy = signal.stance == "buy";
    let tp1_dist = if is_buy {
        (signal.take_profit1 - signal.entry_price).max(0.0)
    } else {
        (signal.entry_price - signal.take_profit1).max(0.0)
    };
    let tp2_dist = if is_buy {
        (signal.take_profit2 - signal.entry_price).max(tp1_dist)
    } else {
        (signal.entry_price - signal.take_profit2).max(tp1_dist)
    };
    (
        risk_dist,
        round_dec(tp1_dist / risk_dist, 2),
        round_dec(tp2_dist / risk_dist, 2),
    )
}

/// Normalize times, prefer supplemental bars, then extend the matching range
/// with the live quote while preserving the historical open and volume.
pub(crate) fn merge_ohlc_sources(
    historical: &[CandleBar],
    extra: &[CandleBar],
    live_bar: Option<&LiveBarLike>,
    reference_price: Option<f64>,
) -> Vec<CandleBar> {
    let mut by_ts: BTreeMap<i64, CandleBar> = BTreeMap::new();
    for b in historical.iter().chain(extra.iter()) {
        let ts = to_unix_millis(b.timestamp);
        let probe = LiveBarLike {
            timestamp: Some(ts),
            time: None,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
        };
        if ts > 0 && is_plausible_bar_for_entry(&probe, reference_price) {
            by_ts.insert(
                ts,
                CandleBar {
                    timestamp: ts,
                    open: b.open,
                    high: b.high,
                    low: b.low,
                    close: b.close,
                    volume: b.volume,
                },
            );
        }
    }
    if let Some(lb) = live_bar {
        if is_plausible_bar_for_entry(lb, reference_price) {
            let ts = to_unix_millis(
                lb.timestamp
                    .or(lb.time)
                    .unwrap_or_else(|| chrono::Utc::now().timestamp_millis()),
            );
            if ts > 0 {
                by_ts
                    .entry(ts)
                    .and_modify(|prev| {
                        prev.high = prev.high.max(lb.high);
                        prev.low = prev.low.min(lb.low);
                        prev.close = lb.close;
                    })
                    .or_insert(CandleBar {
                        timestamp: ts,
                        open: lb.open,
                        high: lb.high,
                        low: lb.low,
                        close: lb.close,
                        volume: 0.0,
                    });
            }
        }
    }
    by_ts.into_values().collect()
}

const MAX_GAP_PROBE_BARS: i64 = 5_000;

pub(crate) fn has_missing_open_session_bar(
    symbol: &str,
    prev_bar_open_ms: i64,
    next_bar_open_ms: i64,
    tf_ms: i64,
) -> bool {
    if tf_ms <= 0 || next_bar_open_ms <= prev_bar_open_ms.saturating_add(tf_ms) {
        return false;
    }
    let last_expected = next_bar_open_ms.saturating_sub(tf_ms);
    let mut probe = prev_bar_open_ms.saturating_add(tf_ms);
    let mut checked = 0_i64;
    while probe <= last_expected {
        if !is_candle_interval_hard_closed(symbol, probe, tf_ms) {
            return true;
        }
        probe = probe.saturating_add(tf_ms);
        checked += 1;
        if checked >= MAX_GAP_PROBE_BARS {
            return true;
        }
    }
    false
}

pub fn advance_signal_lifecycle(
    record: &TrackedSignalRecord,
    bars: &[CandleBar],
    live_bar: Option<&LiveBarLike>,
    now_ms: Option<i64>,
) -> TrackedSignalRecord {
    let safe_live = live_bar.filter(|lb| is_plausible_live_bar_for_signal(lb, record));
    let mut normalized_bars = merge_ohlc_sources(bars, &[], safe_live, Some(record.entry_price));
    let confirmed_ts = to_unix_millis(record.confirmed_bar_time);
    // All writers (worker, price action and shadow sync) must advance the same
    // contiguous prefix. Never replay an already closed bar after TP1.
    let tf_ms = timeframe_ms(&normalize_timeframe(&record.timeframe)).max(60_000);
    let floor = confirmed_ts.max(
        record
            .last_evaluated_bar_time
            .map(to_unix_millis)
            .unwrap_or(0),
    );
    let mut previous = floor;
    if let Some(gap) = normalized_bars.iter().position(|bar| {
        if bar.timestamp <= floor {
            return false;
        }
        let missing = has_missing_open_session_bar(&record.symbol, previous, bar.timestamp, tf_ms);
        previous = bar.timestamp;
        missing
    }) {
        normalized_bars.truncate(gap);
        if normalized_bars.last().is_none_or(|b| b.timestamp <= floor) {
            return record.clone();
        }
    }
    let latest_bar = normalized_bars.last();
    let latest_close = latest_bar
        .map(|b| b.close)
        .or(record.current_price)
        .unwrap_or(record.entry_price);
    let evaluated_ms = now_ms
        .or_else(|| latest_bar.map(|b| b.timestamp))
        .unwrap_or_else(|| chrono::Utc::now().timestamp_millis());
    let evaluated_iso = format_iso_ms(evaluated_ms);

    if is_terminal_status(&record.status) {
        let mut out = record.clone();
        out.current_price = Some(latest_close);
        return out;
    }

    let (_, _, _, pip_mult, _, _) = get_symbol_spec(&record.symbol);
    let (risk_dist, rr_tp1, rr_tp2) = compute_signal_r_multiples(record);
    let is_buy = record.stance == "buy";
    let max_pending = if record.max_pending_bars > 0 {
        record.max_pending_bars
    } else {
        DEFAULT_MAX_PENDING_BARS
    };
    let live_bar_ts = safe_live
        .map(|lb| to_unix_millis(lb.timestamp.or(lb.time).unwrap_or(evaluated_ms)));

    let event_ts_for = |bar_ts: i64| -> i64 {
        if let (Some(lb_ts), Some(now_val)) = (live_bar_ts, now_ms) {
            if bar_ts == lb_ts && now_val >= bar_ts && now_val < bar_ts + tf_ms {
                return now_val;
            }
        }
        bar_ts
    };

    let mut status = record.status.clone();
    let mut entry_filled_at = record.entry_filled_at;
    let mut entry_filled_price = record.entry_filled_price;
    let mut tp1_hit_at = record.tp1_hit_at;
    let mut active_stop_loss = if record.active_stop_loss.is_finite() {
        record.active_stop_loss
    } else {
        record.stop_loss
    };
    let mut invalidation_reason = record.invalidation_reason.clone();
    let mut hit_price = record.hit_price;
    let mut hit_time = record.hit_time.clone();
    let mut realized_rr = record.realized_rr.unwrap_or(0.0);
    let mut pnl_pips = record.pnl_pips.unwrap_or(0.0);
    let mut mfe_pips = record.max_favorable_pips.unwrap_or(0.0);
    let mut mae_pips = record.max_adverse_pips.unwrap_or(0.0);

    if status == "PENDING" && record.execution_model == "confirmation" {
        status = "ACTIVE".to_string();
        entry_filled_at = Some(confirmed_ts);
        entry_filled_price = Some(record.entry_price);
        active_stop_loss = record.stop_loss;
    }

    let relevant_bars: Vec<&CandleBar> = normalized_bars
        .iter()
        .filter(|b| b.timestamp > floor)
        .collect();
    let mut last_closed = record.last_evaluated_bar_time;
    let mut bars_elapsed = record.bars_elapsed;
    let update_excursions = |bar: &CandleBar, ref_entry: f64, mfe: &mut f64, mae: &mut f64| {
        let fav = if is_buy {
            bar.high - ref_entry
        } else {
            ref_entry - bar.low
        };
        let adv = if is_buy {
            ref_entry - bar.low
        } else {
            bar.high - ref_entry
        };
        *mfe = (*mfe).max(round_dec(fav * pip_mult, 1).max(0.0));
        *mae = (*mae).max(round_dec(adv * pip_mult, 1).max(0.0));
    };

    let tp1_dist = (record.take_profit1 - record.entry_price).abs();
    let chase_level = if is_buy {
        record.entry_price + tp1_dist * CHASE_THRESHOLD_RATIO
    } else {
        record.entry_price - tp1_dist * CHASE_THRESHOLD_RATIO
    };
    let max_pending_wall_ms = max_pending * tf_ms * 2;

    for &bar in &relevant_bars {
        let bar_num = bars_elapsed + 1;
        if bar.timestamp.saturating_add(tf_ms) <= evaluated_ms {
            last_closed = Some(bar.timestamp);
            bars_elapsed = bar_num;
        }
        let event_ts = event_ts_for(bar.timestamp);

        if status == "PENDING" {
            let wall_elapsed = bar.timestamp - confirmed_ts;
            if bar_num > max_pending || wall_elapsed > max_pending_wall_ms {
                status = "EXPIRED".to_string();
                hit_time = Some(format_iso_ms(event_ts));
                realized_rr = 0.0;
                pnl_pips = 0.0;
                invalidation_reason = Some(if wall_elapsed > max_pending_wall_ms {
                    "Quá thời gian chờ hiệu lực (gap phiên/cuối tuần) — hủy lệnh chờ".to_string()
                } else {
                    format!(
                        "Quá {max_pending} nến ({}) không hồi về khớp Entry",
                        record.timeframe.to_uppercase()
                    )
                });
                break;
            }

            if is_buy {
                if bar.open <= record.stop_loss
                    || (bar.high < record.entry_price && bar.low <= record.stop_loss)
                    || (bar.open < record.entry_price
                        && risk_dist > 0.0
                        && record.entry_price - bar.open > risk_dist * 0.5)
                {
                    status = "INVALIDATED".to_string();
                    hit_price = Some(if bar.open < record.entry_price {
                        bar.open
                    } else {
                        record.stop_loss
                    });
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = 0.0;
                    pnl_pips = 0.0;
                    invalidation_reason = Some(
                        if bar.open < record.entry_price && bar.open > record.stop_loss {
                            "Giá mở cửa gap xuyên quá 50% quãng SL trước khi khớp lệnh chờ"
                                .to_string()
                        } else {
                            "Giá phá xuống chạm SL trước khi khớp lệnh chờ".to_string()
                        },
                    );
                    break;
                }
                if bar.low > record.entry_price && bar.high >= chase_level {
                    status = "CHASED".to_string();
                    hit_price = Some(bar.high);
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = 0.0;
                    pnl_pips = 0.0;
                    invalidation_reason = Some(
                        "Giá chạy quá 65% quãng đường tới TP1 trước khi hồi đón — bỏ kèo"
                            .to_string(),
                    );
                    break;
                }
                if bar.low <= record.entry_price && bar.high >= record.stop_loss {
                    let filled_px = bar.open.min(record.entry_price);
                    status = "ACTIVE".to_string();
                    entry_filled_at = Some(event_ts);
                    entry_filled_price = Some(filled_px);
                    active_stop_loss = record.stop_loss;
                    update_excursions(bar, filled_px, &mut mfe_pips, &mut mae_pips);

                    if bar.low <= record.stop_loss {
                        status = "SL_HIT".to_string();
                        hit_price = Some(record.stop_loss);
                        hit_time = Some(format_iso_ms(event_ts));
                        realized_rr = -1.0;
                        pnl_pips = round_dec((record.stop_loss - filled_px) * pip_mult, 1);
                        invalidation_reason =
                            Some("Đã dính Stop Loss — kèo kết thúc vĩnh viễn".to_string());
                        break;
                    }
                    if bar.close >= record.take_profit1 {
                        tp1_hit_at = Some(event_ts);
                        active_stop_loss = filled_px;
                        if bar.close >= record.take_profit2 {
                            status = "TP2_HIT".to_string();
                            hit_price = Some(record.take_profit2);
                            hit_time = Some(format_iso_ms(event_ts));
                            realized_rr = round_dec(0.5 * rr_tp1 + 0.5 * rr_tp2, 2);
                            pnl_pips = round_dec(
                                (0.5 * (record.take_profit1 - filled_px)
                                    + 0.5 * (record.take_profit2 - filled_px))
                                    * pip_mult,
                                1,
                            );
                            break;
                        }
                        status = "TP1_HIT".to_string();
                    }
                }
            } else {
                if bar.open >= record.stop_loss
                    || (bar.low > record.entry_price && bar.high >= record.stop_loss)
                    || (bar.open > record.entry_price
                        && risk_dist > 0.0
                        && bar.open - record.entry_price > risk_dist * 0.5)
                {
                    status = "INVALIDATED".to_string();
                    hit_price = Some(if bar.open > record.entry_price {
                        bar.open
                    } else {
                        record.stop_loss
                    });
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = 0.0;
                    pnl_pips = 0.0;
                    invalidation_reason = Some(
                        if bar.open > record.entry_price && bar.open < record.stop_loss {
                            "Giá mở cửa gap xuyên quá 50% quãng SL trước khi khớp lệnh chờ"
                                .to_string()
                        } else {
                            "Giá phá lên chạm SL trước khi khớp lệnh chờ".to_string()
                        },
                    );
                    break;
                }
                if bar.high < record.entry_price && bar.low <= chase_level {
                    status = "CHASED".to_string();
                    hit_price = Some(bar.low);
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = 0.0;
                    pnl_pips = 0.0;
                    invalidation_reason = Some(
                        "Giá chạy quá 65% quãng đường tới TP1 trước khi hồi đón — bỏ kèo"
                            .to_string(),
                    );
                    break;
                }
                if bar.high >= record.entry_price && bar.low <= record.stop_loss {
                    let filled_px = bar.open.max(record.entry_price);
                    status = "ACTIVE".to_string();
                    entry_filled_at = Some(event_ts);
                    entry_filled_price = Some(filled_px);
                    active_stop_loss = record.stop_loss;
                    update_excursions(bar, filled_px, &mut mfe_pips, &mut mae_pips);

                    if bar.high >= record.stop_loss {
                        status = "SL_HIT".to_string();
                        hit_price = Some(record.stop_loss);
                        hit_time = Some(format_iso_ms(event_ts));
                        realized_rr = -1.0;
                        pnl_pips = round_dec((filled_px - record.stop_loss) * pip_mult, 1);
                        invalidation_reason =
                            Some("Đã dính Stop Loss — kèo kết thúc vĩnh viễn".to_string());
                        break;
                    }
                    if bar.close <= record.take_profit1 {
                        tp1_hit_at = Some(event_ts);
                        active_stop_loss = filled_px;
                        if bar.close <= record.take_profit2 {
                            status = "TP2_HIT".to_string();
                            hit_price = Some(record.take_profit2);
                            hit_time = Some(format_iso_ms(event_ts));
                            realized_rr = round_dec(0.5 * rr_tp1 + 0.5 * rr_tp2, 2);
                            pnl_pips = round_dec(
                                (0.5 * (filled_px - record.take_profit1)
                                    + 0.5 * (filled_px - record.take_profit2))
                                    * pip_mult,
                                1,
                            );
                            break;
                        }
                        status = "TP1_HIT".to_string();
                    }
                }
            }
            continue;
        }

        if let Some(filled_at) = entry_filled_at {
            if bar.timestamp + tf_ms <= filled_at {
                continue;
            }
        }
        let ref_entry = entry_filled_price.unwrap_or(record.entry_price);

        if status == "ACTIVE" {
            let is_fill_bar = record.execution_model != "confirmation"
                && entry_filled_at.is_some_and(|ft| bar.timestamp <= ft && ft < bar.timestamp + tf_ms);
            if is_fill_bar {
                let fav = if is_buy {
                    bar.close - ref_entry
                } else {
                    ref_entry - bar.close
                };
                let adv = if is_buy {
                    ref_entry - bar.low
                } else {
                    bar.high - ref_entry
                };
                mfe_pips = mfe_pips.max(round_dec(fav * pip_mult, 1).max(0.0));
                mae_pips = mae_pips.max(round_dec(adv * pip_mult, 1).max(0.0));
            } else {
                update_excursions(bar, ref_entry, &mut mfe_pips, &mut mae_pips);
            }

            let tp_probe_low = if is_fill_bar { bar.close } else { bar.low };
            let tp_probe_high = if is_fill_bar { bar.close } else { bar.high };
            let be_tol = (1e-8_f64).max(risk_dist * 0.05);

            if is_buy {
                if bar.low <= active_stop_loss {
                    if risk_dist > 0.0 && (active_stop_loss - ref_entry).abs() < be_tol {
                        status = "BE_HIT".to_string();
                        hit_price = Some(active_stop_loss);
                        hit_time = Some(format_iso_ms(event_ts));
                        realized_rr = 0.0;
                        pnl_pips = 0.0;
                        invalidation_reason =
                            Some("Đã đạt +1.2R, dời SL hòa vốn — đóng tại Entry (0R)".to_string());
                        break;
                    }
                    status = "SL_HIT".to_string();
                    hit_price = Some(record.stop_loss);
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = -1.0;
                    pnl_pips = round_dec((record.stop_loss - ref_entry) * pip_mult, 1);
                    invalidation_reason =
                        Some("Đã dính Stop Loss — kèo kết thúc vĩnh viễn".to_string());
                    break;
                }
                if risk_dist > 0.0
                    && (active_stop_loss - ref_entry).abs() >= be_tol
                    && tp_probe_high >= ref_entry + risk_dist * EARLY_BE_R
                {
                    active_stop_loss = ref_entry;
                }
                if tp_probe_high >= record.take_profit1 {
                    tp1_hit_at = Some(event_ts);
                    active_stop_loss = ref_entry;
                    if tp_probe_high >= record.take_profit2 {
                        status = "TP2_HIT".to_string();
                        hit_price = Some(record.take_profit2);
                        hit_time = Some(format_iso_ms(event_ts));
                        realized_rr = round_dec(0.5 * rr_tp1 + 0.5 * rr_tp2, 2);
                        pnl_pips = round_dec(
                            (0.5 * (record.take_profit1 - ref_entry)
                                + 0.5 * (record.take_profit2 - ref_entry))
                                * pip_mult,
                            1,
                        );
                        break;
                    }
                    status = "TP1_HIT".to_string();
                }
            } else {
                if bar.high >= active_stop_loss {
                    if risk_dist > 0.0 && (active_stop_loss - ref_entry).abs() < be_tol {
                        status = "BE_HIT".to_string();
                        hit_price = Some(active_stop_loss);
                        hit_time = Some(format_iso_ms(event_ts));
                        realized_rr = 0.0;
                        pnl_pips = 0.0;
                        invalidation_reason =
                            Some("Đã đạt +1.2R, dời SL hòa vốn — đóng tại Entry (0R)".to_string());
                        break;
                    }
                    status = "SL_HIT".to_string();
                    hit_price = Some(record.stop_loss);
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = -1.0;
                    pnl_pips = round_dec((ref_entry - record.stop_loss) * pip_mult, 1);
                    invalidation_reason =
                        Some("Đã dính Stop Loss — kèo kết thúc vĩnh viễn".to_string());
                    break;
                }
                if risk_dist > 0.0
                    && (active_stop_loss - ref_entry).abs() >= be_tol
                    && tp_probe_low <= ref_entry - risk_dist * EARLY_BE_R
                {
                    active_stop_loss = ref_entry;
                }
                if tp_probe_low <= record.take_profit1 {
                    tp1_hit_at = Some(event_ts);
                    active_stop_loss = ref_entry;
                    if tp_probe_low <= record.take_profit2 {
                        status = "TP2_HIT".to_string();
                        hit_price = Some(record.take_profit2);
                        hit_time = Some(format_iso_ms(event_ts));
                        realized_rr = round_dec(0.5 * rr_tp1 + 0.5 * rr_tp2, 2);
                        pnl_pips = round_dec(
                            (0.5 * (ref_entry - record.take_profit1)
                                + 0.5 * (ref_entry - record.take_profit2))
                                * pip_mult,
                            1,
                        );
                        break;
                    }
                    status = "TP1_HIT".to_string();
                }
            }
            continue;
        }

        if status == "TP1_HIT" {
            if tp1_hit_at.is_some_and(|t1| bar.timestamp <= t1) {
                continue;
            }
            update_excursions(bar, ref_entry, &mut mfe_pips, &mut mae_pips);
            let be_level = if active_stop_loss.is_finite() {
                active_stop_loss
            } else {
                ref_entry
            };

            if is_buy {
                if bar.low <= be_level {
                    status = "BE_HIT".to_string();
                    hit_price = Some(be_level);
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = round_dec(0.5 * rr_tp1, 2);
                    pnl_pips = round_dec(0.5 * (record.take_profit1 - ref_entry) * pip_mult, 1);
                    break;
                }
                if bar.high >= record.take_profit2 {
                    status = "TP2_HIT".to_string();
                    hit_price = Some(record.take_profit2);
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = round_dec(0.5 * rr_tp1 + 0.5 * rr_tp2, 2);
                    pnl_pips = round_dec(
                        (0.5 * (record.take_profit1 - ref_entry)
                            + 0.5 * (record.take_profit2 - ref_entry))
                            * pip_mult,
                        1,
                    );
                    break;
                }
            } else {
                if bar.high >= be_level {
                    status = "BE_HIT".to_string();
                    hit_price = Some(be_level);
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = round_dec(0.5 * rr_tp1, 2);
                    pnl_pips = round_dec(0.5 * (ref_entry - record.take_profit1) * pip_mult, 1);
                    break;
                }
                if bar.low <= record.take_profit2 {
                    status = "TP2_HIT".to_string();
                    hit_price = Some(record.take_profit2);
                    hit_time = Some(format_iso_ms(event_ts));
                    realized_rr = round_dec(0.5 * rr_tp1 + 0.5 * rr_tp2, 2);
                    pnl_pips = round_dec(
                        (0.5 * (ref_entry - record.take_profit1)
                            + 0.5 * (ref_entry - record.take_profit2))
                            * pip_mult,
                        1,
                    );
                    break;
                }
            }
        }
    }

    if status == "ACTIVE" || status == "TP1_HIT" {
        let ref_entry = entry_filled_price.unwrap_or(record.entry_price);
        let raw_move = if is_buy {
            latest_close - ref_entry
        } else {
            ref_entry - latest_close
        };
        if status == "ACTIVE" {
            pnl_pips = round_dec(raw_move * pip_mult, 1);
            realized_rr = if risk_dist > 0.0 {
                round_dec(raw_move / risk_dist, 2)
            } else {
                0.0
            };
        } else {
            let tp1_move = if is_buy {
                record.take_profit1 - ref_entry
            } else {
                ref_entry - record.take_profit1
            };
            pnl_pips = round_dec((0.5 * tp1_move + 0.5 * raw_move) * pip_mult, 1);
            realized_rr = if risk_dist > 0.0 {
                round_dec(0.5 * rr_tp1 + 0.5 * (raw_move / risk_dist), 2)
            } else {
                round_dec(0.5 * rr_tp1, 2)
            };
        }
    }

    let mut out = record.clone();
    out.status = status;
    out.entry_filled_at = entry_filled_at;
    out.entry_filled_price = entry_filled_price;
    out.tp1_hit_at = tp1_hit_at;
    out.active_stop_loss = active_stop_loss;
    out.invalidation_reason = invalidation_reason;
    out.bars_elapsed = bars_elapsed;
    out.last_evaluated_bar_time = last_closed;
    out.current_price = Some(latest_close);
    out.hit_price = hit_price;
    out.hit_time = hit_time;
    out.pnl_pips = Some(pnl_pips);
    out.realized_rr = Some(realized_rr);
    out.max_favorable_pips = Some(mfe_pips);
    out.max_adverse_pips = Some(mae_pips);
    out.evaluated_at = Some(evaluated_iso);
    out
}

fn describe_signal_status(
    record: &TrackedSignalRecord,
    rr: f64,
) -> (String, String, String, String) {
    let rr_text = format!("{}{:.2}R", if rr >= 0.0 { "+" } else { "" }, rr);
    match record.status.as_str() {
        "PENDING" => (
            format!(
                "CHỜ KHỚP ({}/{} nến)",
                record.bars_elapsed, record.max_pending_bars
            ),
            format!(
                "PENDING ({}/{} bars)",
                record.bars_elapsed, record.max_pending_bars
            ),
            "Lệnh chờ đang còn hiệu lực. Chưa chạm vùng Entry.".to_string(),
            "Pending order is still valid. Price has not filled entry yet.".to_string(),
        ),
        "ACTIVE" => (
            format!("ĐÃ KHỚP · {rr_text}"),
            format!("FILLED · {rr_text}"),
            "Lệnh đã khớp Entry và đang chạy tới TP1 (50%) / TP2.".to_string(),
            "Entry filled and live toward TP1 (50%) / TP2.".to_string(),
        ),
        "TP1_HIT" => (
            format!("CẮN TP1 · GỒNG TP2 (SL=BE · {rr_text})"),
            format!("TP1 HIT · RUNNER (SL=BE · {rr_text})"),
            "Đã chốt 50% tại TP1 và dời SL về hòa vốn BE. Phần còn lại đang chạy tới TP2."
                .to_string(),
            "50% booked at TP1, stop moved to breakeven. Runner targeting TP2.".to_string(),
        ),
        "TP2_HIT" => (
            format!("CẮN TP2 · ĐÃ ĐÓNG ({rr_text})"),
            format!("TP2 HIT · CLOSED ({rr_text})"),
            "Kèo đã hoàn tất trọn vẹn TP1 (50%) + TP2 (50%). Đang chờ setup mới.".to_string(),
            "Full target completed: TP1 (50%) + TP2 (50%). Awaiting next setup.".to_string(),
        ),
        "BE_HIT" => {
            if rr <= 0.0 {
                (
                    "HÒA VỐN BE (+1.2R) · ĐÃ ĐÓNG (0.00R)".to_string(),
                    "EARLY BE (+1.2R) · CLOSED (0.00R)".to_string(),
                    "Giá đã chạy >= +1.2R nên SL được dời về Entry và đóng hòa vốn 0R."
                        .to_string(),
                    "Price reached +1.2R, SL moved to Entry and closed at breakeven (0R)."
                        .to_string(),
                )
            } else {
                (
                    format!("TP1 + HÒA VỐN BE · ĐÃ ĐÓNG ({rr_text})"),
                    format!("TP1 + BE · CLOSED ({rr_text})"),
                    "Đã chốt lãi 50% tại TP1, phần còn lại đóng hòa vốn tại Entry.".to_string(),
                    "Booked 50% profit at TP1; remaining 50% closed at breakeven.".to_string(),
                )
            }
        }
        "SL_HIT" => (
            "DÍNH SL · HẾT HIỆU LỰC (-1.00R)".to_string(),
            "SL HIT · INVALIDATED (-1.00R)".to_string(),
            record
                .invalidation_reason
                .clone()
                .unwrap_or_else(|| {
                    "Lệnh đã dính Stop Loss. Kèo chấm dứt vĩnh viễn và không tái kích hoạt."
                        .to_string()
                }),
            "Stop loss hit. Setup is permanently closed and invalidated.".to_string(),
        ),
        "INVALIDATED" => (
            "VÔ HIỆU TRƯỚC KHỚP".to_string(),
            "INVALIDATED PRE-FILL".to_string(),
            record
                .invalidation_reason
                .clone()
                .unwrap_or_else(|| {
                    "Giá phá cấu trúc chạm SL trước khi kịp khớp lệnh chờ.".to_string()
                }),
            "Structure/SL was breached before the pending entry filled.".to_string(),
        ),
        "CHASED" => (
            "QUÁ 65% TỚI TP1 · BỎ KÈO".to_string(),
            "CHASED (>65% TP1) · SKIPPED".to_string(),
            record
                .invalidation_reason
                .clone()
                .unwrap_or_else(|| {
                    "Giá chạy quá 65% tới TP1 trước khi hồi đón — bỏ theo quy tắc entry."
                        .to_string()
                }),
            "Price traveled >65% to TP1 before pulling back — skipped per entry discipline."
                .to_string(),
        ),
        "EXPIRED" => (
            "HẾT HẠN CHỜ KHỚP".to_string(),
            "EXPIRED".to_string(),
            record
                .invalidation_reason
                .clone()
                .unwrap_or_else(|| {
                    format!("Quá {} nến không khớp Entry.", record.max_pending_bars)
                }),
            format!(
                "Pending limit expired after {} bars without fill.",
                record.max_pending_bars
            ),
        ),
        _ => (
            "ĐÃ HỦY THỦ CÔNG".to_string(),
            "CANCELLED".to_string(),
            record
                .invalidation_reason
                .clone()
                .unwrap_or_else(|| "Lệnh chờ đã được hủy thủ công.".to_string()),
            "Pending order was cancelled manually.".to_string(),
        ),
    }
}

pub fn decorate_tracked_signal(
    record: &TrackedSignalRecord,
    awaiting_new_setup: Option<bool>,
) -> TrackedSignalView {
    let (risk_dist, rr_tp1, rr_tp2) = compute_signal_r_multiples(record);
    let (_, _, _, pip_mult, _, _) = get_symbol_spec(&record.symbol);
    let is_buy = record.stance == "buy";
    let ref_entry = record.entry_filled_price.unwrap_or(record.entry_price);
    let price = record.current_price.or(record.hit_price).unwrap_or(ref_entry);

    let is_valid = is_open_status(&record.status);
    let is_filled = is_filled_status(&record.status);
    let is_terminal = is_terminal_status(&record.status);

    let mut floating_rr = record.realized_rr.unwrap_or(0.0);
    let mut floating_pips = record.pnl_pips.unwrap_or(0.0);

    if record.status == "ACTIVE" && risk_dist > 0.0 {
        let diff = if is_buy {
            price - ref_entry
        } else {
            ref_entry - price
        };
        floating_rr = round_dec(diff / risk_dist, 2);
        floating_pips = round_dec(diff * pip_mult, 1);
    } else if record.status == "TP1_HIT" && risk_dist > 0.0 {
        let diff = if is_buy {
            price - ref_entry
        } else {
            ref_entry - price
        };
        let tp1_diff = if is_buy {
            record.take_profit1 - ref_entry
        } else {
            ref_entry - record.take_profit1
        };
        floating_rr = round_dec(0.5 * rr_tp1 + 0.5 * (diff / risk_dist), 2);
        floating_pips = round_dec((0.5 * tp1_diff + 0.5 * diff) * pip_mult, 1);
    } else if record.status == "PENDING" {
        floating_rr = 0.0;
        floating_pips = 0.0;
    }

    let total_span = (record.take_profit2 - record.stop_loss).abs();
    let pos_for = |p: f64| -> f64 {
        if !total_span.is_finite() || total_span <= 0.0 {
            return 50.0;
        }
        let ratio = if is_buy {
            (p - record.stop_loss) / total_span
        } else {
            (record.stop_loss - p) / total_span
        };
        round_dec((ratio * 100.0).clamp(0.0, 100.0), 1)
    };
    let marker_price = match record.status.as_str() {
        "SL_HIT" => record.stop_loss,
        "TP2_HIT" => record.take_profit2,
        "BE_HIT" => ref_entry,
        _ => price,
    };
    let be_active = record.status == "TP1_HIT"
        || record.status == "BE_HIT"
        || (record.status == "ACTIVE"
            && risk_dist > 0.0
            && (record.active_stop_loss - ref_entry).abs() < (1e-8_f64).max(risk_dist * 0.05));

    let (status_label_vi, status_label_en, validity_summary_vi, validity_summary_en) =
        describe_signal_status(record, floating_rr);

    TrackedSignalView {
        snapshot_summary: summarize_snapshot_bundle(record.snapshot_json.as_deref()),
        record: record.clone(),
        is_valid,
        is_filled,
        is_terminal,
        awaiting_new_setup: awaiting_new_setup.unwrap_or(is_terminal),
        floating_rr,
        floating_pips,
        rr_tp1,
        rr_tp2,
        progress: SignalProgress {
            current_pct: pos_for(marker_price),
            entry_pct: pos_for(record.entry_price),
            tp1_pct: pos_for(record.take_profit1),
            be_active,
        },
        status_label_vi,
        status_label_en,
        validity_summary_vi,
        validity_summary_en,
        verified_by_broker: false,
    }
}

#[derive(Default)]
struct SetupAgg {
    total_signals: usize,
    filled_count: usize,
    closed_count: usize,
    win_count: usize,
    tp1_reached: usize,
    tp2_count: usize,
    be_count: usize,
    sl_count: usize,
    running_tp2_count: usize,
    total_pnl_r: f64,
}

#[derive(Default)]
struct SymAgg {
    total_signals: usize,
    open_count: usize,
    closed_count: usize,
    running_tp2_count: usize,
    win_count: usize,
    tp1_reached: usize,
    sl_count: usize,
    total_pnl_r: f64,
}

pub fn compute_signal_stats(records: &[TrackedSignalRecord]) -> SignalStatsSummary {
    let mut pending_count = 0usize;
    let mut active_count = 0usize;
    let mut running_tp2_count = 0usize;
    let mut tp2_hit_count = 0usize;
    let mut be_hit_count = 0usize;
    let mut sl_hit_count = 0usize;
    let mut invalidated_count = 0usize;
    let mut chased_count = 0usize;
    let mut expired_count = 0usize;
    let mut cancelled_count = 0usize;
    let mut gross_win_r = 0.0_f64;
    let mut gross_loss_r = 0.0_f64;
    let mut total_pnl_r = 0.0_f64;
    let mut total_mae_pips = 0.0_f64;
    let mut total_mfe_pips = 0.0_f64;
    let mut excursion_count = 0usize;
    let mut win_trades = 0usize;
    let mut tp1_reached_count = 0usize;

    let mut setup_map: HashMap<&str, SetupAgg> =
        CORE_SETUPS.iter().map(|&s| (s, SetupAgg::default())).collect();
    let mut symbol_map: BTreeMap<String, SymAgg> = BTreeMap::new();

    for r in records {
        let st = r.status.as_str();
        match st {
            "PENDING" => pending_count += 1,
            "ACTIVE" => active_count += 1,
            "TP1_HIT" => running_tp2_count += 1,
            "TP2_HIT" => tp2_hit_count += 1,
            "BE_HIT" => be_hit_count += 1,
            "SL_HIT" => sl_hit_count += 1,
            "INVALIDATED" => invalidated_count += 1,
            "CHASED" => chased_count += 1,
            "EXPIRED" => expired_count += 1,
            "CANCELLED" => cancelled_count += 1,
            _ => {}
        }

        if let Some(s_agg) = setup_map.get_mut(r.setup.as_str()) {
            s_agg.total_signals += 1;
        }
        let sym_agg = symbol_map.entry(r.symbol.clone()).or_default();
        sym_agg.total_signals += 1;
        if is_open_status(st) {
            sym_agg.open_count += 1;
        }
        if is_filled_status(st) {
            if let Some(s_agg) = setup_map.get_mut(r.setup.as_str()) {
                s_agg.filled_count += 1;
            }
            if let (Some(mae), Some(mfe)) = (r.max_adverse_pips, r.max_favorable_pips) {
                total_mae_pips += mae;
                total_mfe_pips += mfe;
                excursion_count += 1;
            }
        }
        if st == "TP1_HIT" {
            if let Some(s_agg) = setup_map.get_mut(r.setup.as_str()) {
                s_agg.running_tp2_count += 1;
            }
            sym_agg.running_tp2_count += 1;
        }
        let reached_tp1 = st == "TP1_HIT"
            || st == "TP2_HIT"
            || (st == "BE_HIT" && (r.tp1_hit_at.is_some() || r.realized_rr.unwrap_or(0.0) > 0.0));
        if reached_tp1 {
            tp1_reached_count += 1;
            if let Some(s_agg) = setup_map.get_mut(r.setup.as_str()) {
                s_agg.tp1_reached += 1;
            }
            sym_agg.tp1_reached += 1;
        }
        if is_closed_trade_status(st) {
            let pnl_r = r.realized_rr.unwrap_or(if st == "SL_HIT" { -1.0 } else { 0.0 });
            total_pnl_r += pnl_r;
            if let Some(s_agg) = setup_map.get_mut(r.setup.as_str()) {
                s_agg.closed_count += 1;
                s_agg.total_pnl_r += pnl_r;
            }
            sym_agg.closed_count += 1;
            sym_agg.total_pnl_r += pnl_r;
            if st == "TP2_HIT" || (st == "BE_HIT" && pnl_r > 0.0) {
                win_trades += 1;
                gross_win_r += pnl_r.max(0.0);
                if let Some(s_agg) = setup_map.get_mut(r.setup.as_str()) {
                    s_agg.win_count += 1;
                    if st == "TP2_HIT" {
                        s_agg.tp2_count += 1;
                    }
                    if st == "BE_HIT" {
                        s_agg.be_count += 1;
                    }
                }
                sym_agg.win_count += 1;
            } else if st == "SL_HIT" || pnl_r < 0.0 {
                gross_loss_r += pnl_r.abs();
                if let Some(s_agg) = setup_map.get_mut(r.setup.as_str()) {
                    s_agg.sl_count += 1;
                }
                sym_agg.sl_count += 1;
            }
        }
    }

    let open_count = pending_count + active_count + running_tp2_count;
    let filled_count =
        active_count + running_tp2_count + tp2_hit_count + be_hit_count + sl_hit_count;
    let closed_trades_count = tp2_hit_count + be_hit_count + sl_hit_count;
    let loss_trades = sl_hit_count;
    let resolved_tp1 = closed_trades_count + running_tp2_count;
    let fill_denom = filled_count + invalidated_count + chased_count + expired_count;

    let setup_breakdown = CORE_SETUPS
        .iter()
        .map(|&setup| {
            let agg = setup_map.get(setup).unwrap();
            let (name_en, name_vi) = setup_metadata(setup);
            let tp1_denom = agg.closed_count + agg.running_tp2_count;
            SignalSetupStatsRow {
                setup: setup.to_string(),
                section: setup_section(setup),
                name_vi,
                name_en,
                total_signals: agg.total_signals,
                filled_count: agg.filled_count,
                closed_count: agg.closed_count,
                win_count: agg.win_count,
                tp2_count: agg.tp2_count,
                be_count: agg.be_count,
                sl_count: agg.sl_count,
                win_rate_pct: if agg.closed_count > 0 {
                    round_dec((agg.win_count as f64 / agg.closed_count as f64) * 100.0, 1)
                } else {
                    0.0
                },
                tp1_hit_rate_pct: if tp1_denom > 0 {
                    round_dec((agg.tp1_reached as f64 / tp1_denom as f64) * 100.0, 1)
                } else {
                    0.0
                },
                sl_hit_rate_pct: if agg.closed_count > 0 {
                    round_dec((agg.sl_count as f64 / agg.closed_count as f64) * 100.0, 1)
                } else {
                    0.0
                },
                expectancy_r: if agg.closed_count > 0 {
                    round_dec(agg.total_pnl_r / agg.closed_count as f64, 2)
                } else {
                    0.0
                },
                total_pnl_r: round_dec(agg.total_pnl_r, 2),
            }
        })
        .collect();

    let symbol_breakdown = symbol_map
        .into_iter()
        .map(|(symbol, agg)| {
            let tp1_denom = agg.closed_count + agg.running_tp2_count;
            SignalSymbolStatsRow {
                symbol,
                total_signals: agg.total_signals,
                open_count: agg.open_count,
                closed_count: agg.closed_count,
                win_rate_pct: if agg.closed_count > 0 {
                    round_dec((agg.win_count as f64 / agg.closed_count as f64) * 100.0, 1)
                } else {
                    0.0
                },
                tp1_hit_rate_pct: if tp1_denom > 0 {
                    round_dec((agg.tp1_reached as f64 / tp1_denom as f64) * 100.0, 1)
                } else {
                    0.0
                },
                sl_hit_rate_pct: if agg.closed_count > 0 {
                    round_dec((agg.sl_count as f64 / agg.closed_count as f64) * 100.0, 1)
                } else {
                    0.0
                },
                total_pnl_r: round_dec(agg.total_pnl_r, 2),
            }
        })
        .collect();

    SignalStatsSummary {
        total_signals: records.len(),
        open_count,
        pending_count,
        active_count,
        running_tp2_count,
        filled_count,
        closed_trades_count,
        win_trades,
        loss_trades,
        tp1_reached_count,
        tp2_hit_count,
        be_hit_count,
        sl_hit_count,
        invalidated_count,
        chased_count,
        expired_count,
        cancelled_count,
        win_rate_pct: if closed_trades_count > 0 {
            round_dec((win_trades as f64 / closed_trades_count as f64) * 100.0, 1)
        } else {
            0.0
        },
        tp1_hit_rate_pct: if resolved_tp1 > 0 {
            round_dec((tp1_reached_count as f64 / resolved_tp1 as f64) * 100.0, 1)
        } else {
            0.0
        },
        tp2_hit_rate_pct: if closed_trades_count > 0 {
            round_dec(
                (tp2_hit_count as f64 / closed_trades_count as f64) * 100.0,
                1,
            )
        } else {
            0.0
        },
        be_hit_rate_pct: if closed_trades_count > 0 {
            round_dec((be_hit_count as f64 / closed_trades_count as f64) * 100.0, 1)
        } else {
            0.0
        },
        sl_hit_rate_pct: if closed_trades_count > 0 {
            round_dec((sl_hit_count as f64 / closed_trades_count as f64) * 100.0, 1)
        } else {
            0.0
        },
        fill_rate_pct: if fill_denom > 0 {
            round_dec((filled_count as f64 / fill_denom as f64) * 100.0, 1)
        } else {
            0.0
        },
        expectancy_r: if closed_trades_count > 0 {
            round_dec(total_pnl_r / closed_trades_count as f64, 2)
        } else {
            0.0
        },
        profit_factor: if gross_loss_r > 0.0 {
            round_dec(gross_win_r / gross_loss_r, 2)
        } else if gross_win_r > 0.0 {
            99.0
        } else {
            0.0
        },
        total_pnl_r: round_dec(total_pnl_r, 2),
        avg_win_r: if win_trades > 0 {
            round_dec(gross_win_r / win_trades as f64, 2)
        } else {
            0.0
        },
        avg_loss_r: if loss_trades > 0 {
            round_dec(gross_loss_r / loss_trades as f64, 2)
        } else {
            0.0
        },
        avg_mae_pips: if excursion_count > 0 {
            round_dec(total_mae_pips / excursion_count as f64, 1)
        } else {
            0.0
        },
        avg_mfe_pips: if excursion_count > 0 {
            round_dec(total_mfe_pips / excursion_count as f64, 1)
        } else {
            0.0
        },
        setup_breakdown,
        symbol_breakdown,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn merge_prefers_supplemental_bar_and_keeps_volume_on_live_update() {
        let bar = |timestamp, open| CandleBar {
            timestamp, open, high: 102.0, low: 98.0, close: 100.0, volume: 7.0,
        };
        let live = LiveBarLike {
            timestamp: None, time: Some(1_700_000_000),
            open: 100.0, high: 105.0, low: 99.0, close: 104.0,
        };
        let bars = merge_ohlc_sources(
            &[bar(1_700_000_000, 100.0), bar(0, 20.0)],
            &[bar(1_700_000_000_000, 101.0)],
            Some(&live),
            Some(100.0),
        );
        assert_eq!(bars.len(), 1);
        let b = &bars[0];
        assert_eq!(b.timestamp, 1_700_000_000_000);
        assert_eq!((b.open, b.high, b.low, b.close, b.volume), (101.0, 105.0, 98.0, 104.0, 7.0));
    }

    fn pending_buy(exec_model: &str, confirmed_ms: i64) -> TrackedSignalRecord {
        TrackedSignalRecord {
            id: "sig_test_1".to_string(),
            source: "live".to_string(),
            symbol: "XAUUSD".to_string(),
            timeframe: "m5".to_string(),
            htf_timeframe: "h4".to_string(),
            stance: "buy".to_string(),
            setup: "trend_pullback".to_string(),
            setup_name_vi: "Hồi quy thuận xu hướng".to_string(),
            setup_name_en: "Trend Pullback".to_string(),
            execution_model: exec_model.to_string(),
            confirmed_bar_time: confirmed_ms,
            entry_price: 2650.0,
            entry_min: 2649.0,
            entry_max: 2651.0,
            stop_loss: 2640.0,
            active_stop_loss: 2640.0,
            take_profit1: 2670.0,
            take_profit2: 2680.0,
            rr_ratio: 2.0,
            lot_size: 0.1,
            risk_usd: 100.0,
            risk_percent: 1.0,
            account_balance: 10_000.0,
            score_total: 8,
            score_grade: "A".to_string(),
            scorecard_json: "{}".to_string(),
            status: "PENDING".to_string(),
            entry_filled_at: None,
            entry_filled_price: None,
            tp1_hit_at: None,
            invalidation_reason: None,
            bars_elapsed: 0,
            max_pending_bars: DEFAULT_MAX_PENDING_BARS,
            current_price: Some(2652.0),
            hit_price: None,
            hit_time: None,
            pnl_pips: Some(0.0),
            realized_rr: Some(0.0),
            max_favorable_pips: Some(0.0),
            max_adverse_pips: Some(0.0),
            dispatched_to_telegram: false,
            dispatched_to_mt5: false,
            mt5_ticket: None,
            signal_source: None,
            execution_source: None,
            execution_venue_order_id: None,
            simulated_fill_price: None,
            actual_fill_price: None,
            slippage_points: None,
            source_divergence_bps: None,
            last_evaluated_bar_time: None,
            notes_vi: vec![],
            snapshot_json: None,
            created_at: "2025-01-01T00:00:00Z".to_string(),
            evaluated_at: None,
        }
    }

    #[test]
    fn test_fill_bar_wick_tp1_does_not_phantom_credit_tp1_without_close() {
        let t0 = 1_735_689_600_000_i64;
        let step = 300_000_i64;
        let rec = pending_buy("limit_ce", t0);
        let fill_bar = CandleBar {
            timestamp: t0 + step,
            open: 2653.0,
            high: 2672.0,
            low: 2649.0,
            close: 2660.0,
            volume: 10.0,
        };
        let after_fill = advance_signal_lifecycle(&rec, std::slice::from_ref(&fill_bar), None, Some(t0 + step * 2));
        assert_eq!(after_fill.status, "ACTIVE");
        assert!(after_fill.tp1_hit_at.is_none());
        assert!((after_fill.active_stop_loss - 2640.0).abs() < 1e-6);

        let next_bar = CandleBar {
            timestamp: t0 + step * 2,
            open: 2660.0,
            high: 2663.0,
            low: 2658.0,
            close: 2661.0,
            volume: 10.0,
        };
        let armed = advance_signal_lifecycle(
            &rec,
            &[fill_bar, next_bar],
            None,
            Some(t0 + step * 3),
        );
        assert_eq!(armed.status, "ACTIVE");
        assert!((armed.active_stop_loss - 2650.0).abs() < 1e-6);
    }

    #[test]
    fn test_chased_and_cross_symbol_guard() {
        let t0 = 1_735_689_600_000_i64;
        let step = 300_000_i64;
        let rec = pending_buy("limit_ce", t0);
        let chased_bar = CandleBar {
            timestamp: t0 + step,
            open: 2655.0,
            high: 2665.0,
            low: 2654.0,
            close: 2664.0,
            volume: 5.0,
        };
        let res = advance_signal_lifecycle(&rec, &[chased_bar], None, Some(t0 + step));
        assert_eq!(res.status, "CHASED");

        let eur_live = LiveBarLike {
            timestamp: Some(t0 + step),
            time: None,
            open: 1.08,
            high: 1.082,
            low: 1.079,
            close: 1.081,
        };
        assert!(!is_plausible_live_bar_for_signal(&eur_live, &rec));
    }

    #[test]
    fn test_conservative_sl_before_tp_and_tp1_be_sequence() {
        let t0 = 1_735_689_600_000_i64;
        let step = 300_000_i64;
        let rec = pending_buy("confirmation", t0);
        let bar_hit_both = CandleBar {
            timestamp: t0 + step,
            open: 2650.0,
            high: 2675.0,
            low: 2639.0,
            close: 2672.0,
            volume: 1.0,
        };
        let sl_res = advance_signal_lifecycle(&rec, &[bar_hit_both], None, Some(t0 + step));
        assert_eq!(sl_res.status, "SL_HIT");
        assert_eq!(sl_res.realized_rr, Some(-1.0));

        let b1 = CandleBar {
            timestamp: t0 + step,
            open: 2650.0,
            high: 2671.0,
            low: 2648.0,
            close: 2669.0,
            volume: 1.0,
        };
        let b2 = CandleBar {
            timestamp: t0 + step * 2,
            open: 2668.0,
            high: 2670.0,
            low: 2649.5,
            close: 2651.0,
            volume: 1.0,
        };
        let be_res = advance_signal_lifecycle(&rec, &[b1, b2], None, Some(t0 + step * 2));
        assert_eq!(be_res.status, "BE_HIT");
        assert_eq!(be_res.realized_rr, Some(1.0));
    }
}
