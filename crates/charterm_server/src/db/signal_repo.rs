use crate::db::candle_db::{CandleBar, CandleDb, HistoricalCandleSource, QueryCandlesFilter};
use crate::db::main_db::MainDb;
use crate::market::instruments::round_dec;
use crate::market::pa_config::setup_metadata;
use crate::market::schedule::{is_crypto_symbol, normalize_timeframe, timeframe_ms, to_unix_millis};
use crate::market::signal_lifecycle::{
    advance_signal_lifecycle, compute_signal_r_multiples, compute_signal_stats,
    decorate_tracked_signal, format_iso_ms, is_closed_trade_status, is_open_status,
    is_plausible_bar_for_entry, is_plausible_live_bar_for_signal, is_terminal_status, LiveBarLike,
    SignalStatsSummary, TrackedSignalRecord, TrackedSignalView, DEFAULT_MAX_PENDING_BARS,
    TERMINAL_DISPLAY_WINDOW_MS,
};
use crate::market::signal_snapshot::{
    build_milestone_snapshot, merge_snapshot_into_bundle, ohlc_bars_to_trading_candles,
    parse_snapshot_bundle, resample_ohlc_bars, select_panoramic_timeframe,
    SNAPSHOT_POST_BARS, SNAPSHOT_PRE_BARS, TradingCandle,
};
use crate::routes::desk_price_action::PriceActionSignalOut;
use chrono::DateTime;
use rusqlite::{params, types::Value as SqlValue, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::sync::atomic::{AtomicU64, Ordering};

mod events;
mod execution;
mod persistence;
mod queries;
mod snapshots;

pub use queries::strip_raw_snapshot_for_view;
use queries::map_row;
pub use queries::get_tracked_signal_by_id;
pub use queries::get_open_signal_for_pair;
pub use queries::get_latest_signal_for_pair;
pub use queries::list_tracked_signals;
pub use queries::list_open_signals_for_eval;
use events::event_bar_time_ms;
pub(super) use events::build_state_event;
pub(super) use events::insert_state_event_on_conn;
pub use events::record_signal_state_event;
pub use events::{list_signal_state_events, list_broker_verified_signal_ids, list_broker_closed_verified_signal_ids};
pub use persistence::persist_signal_update;
use persistence::persist_signal_update_with_event;
pub use persistence::update_signal_snapshot_in_db;
#[cfg(test)]
use persistence::insert_signal_if_absent_on_conn;
use persistence::insert_and_advance_signal_with_events;
pub use snapshots::resolve_candles_for_signal_snapshot;
use snapshots::capture_milestone_snapshots_if_needed;
pub use execution::link_execution_to_signal_in_db;
pub(crate) use execution::link_execution_for_account;
pub use execution::get_signal_execution_breakdown;

pub const MIN_EXECUTABLE_SCORE: i32 = 8;
pub const POI_REENTRY_COOLDOWN_BARS: i64 = 12;

static ID_SEQ: AtomicU64 = AtomicU64::new(1);

fn generate_signal_id(prefix: &str, confirmed_ms: i64) -> String {
    let seq = ID_SEQ.fetch_add(1, Ordering::Relaxed);
    let nanos = chrono::Utc::now()
        .timestamp_nanos_opt()
        .unwrap_or(confirmed_ms) as u64;
    let mix = (nanos.wrapping_mul(6_364_136_223_846_793_005) ^ seq) & 0xFF_FFFF;
    format!("{prefix}_{confirmed_ms}_{mix:06x}")
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SignalStateEvent {
    pub id: String,
    pub signal_id: String,
    pub from_status: Option<String>,
    pub to_status: String,
    pub reason: Option<String>,
    pub bar_time_ms: Option<i64>,
    pub source: Option<String>,
    pub created_at_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LinkExecutionInput {
    pub execution_source: String, // "mt5" | "propr"
    pub execution_venue_order_id: String,
    pub actual_fill_price: f64,
    pub mt5_ticket: Option<i64>,
    pub source_divergence_bps: Option<f64>,
    #[serde(default)]
    pub verified_by_broker: bool,
    pub now_ms: i64,
}

pub const EXECUTION_LINKED_VERIFIED_PREFIX: &str = "execution_linked_verified:";
pub const EXECUTION_CLOSED_VERIFIED_PREFIX: &str = "execution_closed_verified:";

pub fn is_signal_execution_verified_in_events(events: &[SignalStateEvent]) -> bool {
    events.iter().any(|e| {
        e.reason
            .as_deref()
            .is_some_and(|r| r.starts_with(EXECUTION_LINKED_VERIFIED_PREFIX))
    })
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ExecutionSplitStats {
    pub live_linked_count: usize,
    #[serde(default)]
    pub unverified_linked_count: usize,
    pub shadow_only_count: usize,
    pub avg_live_slippage_points: Option<f64>,
    pub live_win_rate: Option<f64>,
    #[serde(default)]
    pub signal_win_rate: Option<f64>,
    pub shadow_win_rate: Option<f64>,
}

#[derive(Debug, Clone, Default)]
pub struct ListTrackedSignalsFilter {
    pub symbol: Option<String>,
    pub symbols: Vec<String>,
    pub timeframe: Option<String>,
    pub setup: Option<String>,
    pub execution_model: Option<String>,
    pub source: Option<String>,
    pub execution_source: Option<String>,
    pub status_group: Option<String>,
    pub status: Option<String>,
    pub limit: Option<usize>,
}

pub struct SyncPlaybookSignalInput<'a> {
    pub symbol: &'a str,
    pub timeframe: &'a str,
    pub signal: &'a PriceActionSignalOut,
    pub ltf_bars: &'a [CandleBar],
    pub live_bar: Option<&'a LiveBarLike>,
    pub now_ms: i64,
    pub main_db: &'a MainDb,
    pub candle_db: Option<&'a CandleDb>,
    pub candle_source: Option<HistoricalCandleSource>,
}

#[derive(Debug, Clone)]
pub struct SyncPlaybookSignalResult {
    pub display_signal: Option<TrackedSignalView>,
    pub open_signal: Option<TrackedSignalRecord>,
    pub created: bool,
    pub source_conflict: bool,
}

#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ListTrackedSignalsResult {
    pub signals: Vec<TrackedSignalView>,
    pub stats: SignalStatsSummary,
}

fn resolve_signal_candle_source(rec: &TrackedSignalRecord) -> Option<HistoricalCandleSource> {
    rec.signal_source
        .as_deref()
        .and_then(HistoricalCandleSource::parse_strict)
}

fn apply_simulated_fill_separation(rec: &mut TrackedSignalRecord) {
    if rec.entry_filled_price.is_some() {
        if rec.simulated_fill_price.is_none() {
            rec.simulated_fill_price = rec.entry_filled_price;
        }
        if rec.execution_source.is_none() {
            rec.execution_source = Some("shadow".to_string());
        }
    }
}

fn build_record_from_signal(
    sig: &PriceActionSignalOut,
    current_price: f64,
    now_ms: i64,
    source: &str,
    candle_source: Option<HistoricalCandleSource>,
) -> TrackedSignalRecord {
    let raw_confirmed = if sig.confirmed_bar_time > 0 {
        sig.confirmed_bar_time
    } else if sig.timestamp > 0 {
        sig.timestamp
    } else {
        now_ms
    };
    let confirmed_ms = to_unix_millis(raw_confirmed);
    let setup = if sig.setup != "none" {
        sig.setup.clone()
    } else {
        "trend_pullback".to_string()
    };
    let is_confirmation = sig.execution_model == "confirmation";
    let initial_status = if is_confirmation { "ACTIVE" } else { "PENDING" };
    let now_iso = format_iso_ms(now_ms);
    let scorecard_json = serde_json::to_string(&sig.scorecard).unwrap_or_else(|_| "{}".to_string());

    TrackedSignalRecord {
        id: generate_signal_id(if source == "shadow" { "shd" } else { "sig" }, confirmed_ms),
        source: source.to_string(),
        symbol: sig.symbol.to_uppercase(),
        timeframe: normalize_timeframe(&sig.timeframe),
        htf_timeframe: normalize_timeframe(&sig.htf_timeframe),
        stance: if sig.stance == "sell" {
            "sell".to_string()
        } else {
            "buy".to_string()
        },
        setup,
        setup_name_vi: sig.setup_name_vi.to_string(),
        setup_name_en: sig.setup_name_en.to_string(),
        execution_model: sig.execution_model.to_string(),
        confirmed_bar_time: confirmed_ms,
        entry_price: sig.entry_price,
        entry_min: sig.entry_min,
        entry_max: sig.entry_max,
        stop_loss: sig.stop_loss,
        active_stop_loss: sig.stop_loss,
        take_profit1: sig.take_profit1,
        take_profit2: sig.take_profit2,
        rr_ratio: sig.rr_ratio,
        lot_size: sig.lot_size,
        risk_usd: sig.risk_usd,
        risk_percent: sig.risk_percent,
        account_balance: sig.account_balance,
        score_total: sig.scorecard.total_score,
        score_grade: sig.scorecard.grade.to_string(),
        scorecard_json,
        status: initial_status.to_string(),
        entry_filled_at: if is_confirmation {
            Some(confirmed_ms)
        } else {
            None
        },
        entry_filled_price: if is_confirmation {
            Some(sig.entry_price)
        } else {
            None
        },
        tp1_hit_at: None,
        invalidation_reason: None,
        bars_elapsed: 0,
        max_pending_bars: DEFAULT_MAX_PENDING_BARS,
        current_price: Some(current_price),
        hit_price: None,
        hit_time: None,
        pnl_pips: Some(0.0),
        realized_rr: Some(0.0),
        max_favorable_pips: Some(0.0),
        max_adverse_pips: Some(0.0),
        dispatched_to_telegram: false,
        dispatched_to_mt5: false,
        mt5_ticket: None,
        signal_source: candle_source.map(|s| s.as_str().to_string()),
        execution_source: if is_confirmation {
            Some("shadow".to_string())
        } else {
            None
        },
        execution_venue_order_id: None,
        simulated_fill_price: if is_confirmation {
            Some(sig.entry_price)
        } else {
            None
        },
        actual_fill_price: None,
        slippage_points: None,
        source_divergence_bps: None,
        last_evaluated_bar_time: None,
        notes_vi: sig.notes_vi.clone(),
        snapshot_json: None,
        created_at: now_iso.clone(),
        evaluated_at: Some(now_iso),
    }
}

fn list_open_shadow_signals(
    main_db: &MainDb,
    symbol: &str,
    timeframe: &str,
) -> Result<Vec<TrackedSignalRecord>, String> {
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT * FROM trading_signals
                 WHERE symbol = ?1 AND timeframe = ?2 AND source = 'shadow'
                   AND status IN ('PENDING', 'ACTIVE', 'TP1_HIT')",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![symbol, timeframe], map_row)
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    })
}

fn signal_sources_match(
    existing_source: Option<&str>,
    incoming_source: Option<HistoricalCandleSource>,
) -> bool {
    let Some(existing_raw) = existing_source.map(str::trim).filter(|s| !s.is_empty()) else {
        // Legacy rows without recorded source cannot be safely advanced by an arbitrary feed.
        return incoming_source.is_none();
    };
    let Some(incoming) = incoming_source else {
        return false;
    };
    HistoricalCandleSource::parse_strict(existing_raw)
        .is_some_and(|existing| existing == incoming)
}

fn sync_shadow_signals(
    input: &SyncPlaybookSignalInput<'_>,
    symbol: &str,
    timeframe: &str,
    latest_price: f64,
) -> Result<(), String> {
    let mut open_setups = HashSet::new();
    for open in list_open_shadow_signals(input.main_db, symbol, timeframe)? {
        if !signal_sources_match(open.signal_source.as_deref(), input.candle_source) {
            open_setups.insert(open.setup);
            continue;
        }
        let mut advanced =
            advance_signal_lifecycle(&open, input.ltf_bars, input.live_bar, Some(input.now_ms));
        apply_simulated_fill_separation(&mut advanced);
        let transition_evt = (open.status != advanced.status).then(|| {
            build_state_event(
                &advanced.id,
                Some(&open.status),
                &advanced.status,
                advanced.invalidation_reason.clone(),
                event_bar_time_ms(&advanced),
                advanced.signal_source.clone(),
                input.now_ms,
            )
        });
        persist_signal_update_with_event(input.main_db, &advanced, transition_evt.as_ref())?;
        if is_open_status(&advanced.status) {
            open_setups.insert(advanced.setup);
        }
    }
    if let Some(ref alts) = input.signal.alternatives {
        for alt in alts {
            if alt.setup == "none" || open_setups.contains(&alt.setup) {
                continue;
            }
            if alt.scorecard.total_score < MIN_EXECUTABLE_SCORE || alt.rr_ratio < 1.95 {
                continue;
            }
            if alt.stance != "buy" && alt.stance != "sell" {
                continue;
            }
            let rec = build_record_from_signal(
                alt,
                latest_price,
                input.now_ms,
                "shadow",
                input.candle_source,
            );
            let create_evt = build_state_event(
                &rec.id,
                None,
                &rec.status,
                None,
                Some(rec.confirmed_bar_time),
                rec.signal_source.clone(),
                input.now_ms,
            );
            let mut advanced = advance_signal_lifecycle(
                &rec,
                input.ltf_bars,
                input.live_bar,
                Some(input.now_ms),
            );
            apply_simulated_fill_separation(&mut advanced);
            let transition_evt = (rec.status != advanced.status).then(|| {
                build_state_event(
                    &advanced.id,
                    Some(&rec.status),
                    &advanced.status,
                    advanced.invalidation_reason.clone(),
                    event_bar_time_ms(&advanced),
                    advanced.signal_source.clone(),
                    input.now_ms,
                )
            });
            if insert_and_advance_signal_with_events(
                input.main_db,
                &rec,
                &create_evt,
                &advanced,
                transition_evt.as_ref(),
            )? {
                open_setups.insert(rec.setup);
            }
        }
    }
    Ok(())
}

fn has_recent_exhausted_same_poi(
    main_db: &MainDb,
    symbol: &str,
    timeframe: &str,
    stance: &str,
    entry_price: f64,
    risk_dist: f64,
    confirmed_bar_time: i64,
) -> Result<bool, String> {
    let tf_ms = timeframe_ms(&normalize_timeframe(timeframe)).max(60_000);
    let cooldown_ms = POI_REENTRY_COOLDOWN_BARS * tf_ms;
    let rows: Vec<(f64, i64, Option<String>)> = main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT entry_price, confirmed_bar_time, hit_time FROM trading_signals
                 WHERE symbol = ?1 AND timeframe = ?2 AND source = 'live' AND stance = ?3
                   AND status IN ('EXPIRED', 'INVALIDATED', 'SL_HIT', 'CHASED', 'TP2_HIT', 'BE_HIT')
                   AND confirmed_bar_time < ?4
                 ORDER BY confirmed_bar_time DESC
                 LIMIT 12",
            )
            .map_err(|e| e.to_string())?;
        let mapped = stmt
            .query_map(params![symbol, timeframe, stance, confirmed_bar_time], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?))
            })
            .map_err(|e| e.to_string())?;
        mapped.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    })?;

    let tolerance = (risk_dist * 0.2).max(entry_price * 0.0003);
    Ok(rows.into_iter().any(|(ep, cbt, hit_time)| {
        let hit_ms = hit_time
            .as_deref()
            .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
            .map(|dt| dt.timestamp_millis())
            .filter(|t| *t > 0);
        let last_event = hit_ms.map(|h| h.max(cbt)).unwrap_or(cbt);
        let within_cooldown =
            confirmed_bar_time >= last_event - tf_ms && confirmed_bar_time - last_event <= cooldown_ms;
        within_cooldown && (ep - entry_price).abs() <= tolerance
    }))
}

pub fn sync_playbook_signal_lifecycle(
    input: SyncPlaybookSignalInput<'_>,
) -> Result<SyncPlaybookSignalResult, String> {
    let symbol = input.symbol.to_uppercase();
    let timeframe = normalize_timeframe(input.timeframe);
    let latest_price = input
        .live_bar
        .map(|lb| lb.close)
        .or_else(|| input.ltf_bars.last().map(|b| b.close))
        .unwrap_or(input.signal.entry_price);

    let mut open_signal = get_open_signal_for_pair(input.main_db, &symbol, &timeframe)?;
    let mut source_conflict = false;
    if let Some(open) = open_signal.take() {
        if !signal_sources_match(open.signal_source.as_deref(), input.candle_source) {
            // Never advance or leak an open signal from a different or unspecified source.
            source_conflict = true;
        } else {
            let advanced_raw =
                advance_signal_lifecycle(&open, input.ltf_bars, input.live_bar, Some(input.now_ms));
            let mut advanced = capture_milestone_snapshots_if_needed(
                Some(&open),
                advanced_raw,
                input.ltf_bars,
                input.live_bar,
                input.now_ms,
                input.candle_db,
            );
            apply_simulated_fill_separation(&mut advanced);
            let transition_evt = (open.status != advanced.status).then(|| {
                build_state_event(
                    &advanced.id,
                    Some(&open.status),
                    &advanced.status,
                    advanced.invalidation_reason.clone(),
                    event_bar_time_ms(&advanced),
                    advanced.signal_source.clone(),
                    input.now_ms,
                )
            });
            persist_signal_update_with_event(input.main_db, &advanced, transition_evt.as_ref())?;
            if is_open_status(&advanced.status) {
                open_signal = Some(advanced);
            }
        }
    }

    let mut created = false;
    let sig = input.signal;
    let tp1_dist = (sig.take_profit1 - sig.entry_price).abs();
    let progress_to_tp1 = if tp1_dist > 0.0 {
        if sig.stance == "buy" {
            (latest_price - sig.entry_price) / tp1_dist
        } else if sig.stance == "sell" {
            (sig.entry_price - latest_price) / tp1_dist
        } else {
            0.0
        }
    } else {
        0.0
    };
    let is_already_chased = sig.execution_model != "confirmation" && progress_to_tp1 >= 0.65;
    let is_grade_a_exec = sig.executable
        && !is_already_chased
        && sig.scorecard.grade == "A"
        && sig.scorecard.total_score >= MIN_EXECUTABLE_SCORE
        && sig.rr_ratio >= 1.95
        && sig.setup != "none"
        && matches!(sig.stance.as_str(), "buy" | "sell")
        && sig.entry_price.is_finite()
        && sig.stop_loss.is_finite()
        && sig.entry_price > 0.0
        && sig.stop_loss > 0.0;

    if open_signal.is_none() && !source_conflict && is_grade_a_exec {
        let confirmed_ms = to_unix_millis(if sig.confirmed_bar_time > 0 {
            sig.confirmed_bar_time
        } else {
            sig.timestamp.max(input.now_ms)
        });
        let risk_dist = (sig.entry_price - sig.stop_loss).abs();
        let dup_poi = has_recent_exhausted_same_poi(
            input.main_db,
            &symbol,
            &timeframe,
            &sig.stance,
            sig.entry_price,
            risk_dist,
            confirmed_ms,
        )?;
        if !dup_poi {
            let candidate = build_record_from_signal(
                sig,
                latest_price,
                input.now_ms,
                "live",
                input.candle_source,
            );
            let create_evt = build_state_event(
                &candidate.id,
                None,
                &candidate.status,
                None,
                Some(candidate.confirmed_bar_time),
                candidate.signal_source.clone(),
                input.now_ms,
            );
            let advanced_raw = advance_signal_lifecycle(
                &candidate,
                input.ltf_bars,
                input.live_bar,
                Some(input.now_ms),
            );
            let mut advanced = capture_milestone_snapshots_if_needed(
                Some(&candidate),
                advanced_raw,
                input.ltf_bars,
                input.live_bar,
                input.now_ms,
                input.candle_db,
            );
            apply_simulated_fill_separation(&mut advanced);
            let transition_evt = (candidate.status != advanced.status).then(|| {
                build_state_event(
                    &advanced.id,
                    Some(&candidate.status),
                    &advanced.status,
                    advanced.invalidation_reason.clone(),
                    event_bar_time_ms(&advanced),
                    advanced.signal_source.clone(),
                    input.now_ms,
                )
            });
            if insert_and_advance_signal_with_events(
                input.main_db,
                &candidate,
                &create_evt,
                &advanced,
                transition_evt.as_ref(),
            )? {
                created = true;
                if is_open_status(&advanced.status) {
                    open_signal = Some(advanced);
                }
            }
        }
    }

    if !source_conflict {
        sync_shadow_signals(&input, &symbol, &timeframe, latest_price)?;
    }

    if let Some(ref open) = open_signal {
        return Ok(SyncPlaybookSignalResult {
            display_signal: Some(strip_raw_snapshot_for_view(decorate_tracked_signal(
                open,
                Some(false),
            ))),
            open_signal,
            created,
            source_conflict,
        });
    }

    if source_conflict {
        return Ok(SyncPlaybookSignalResult {
            display_signal: None,
            open_signal: None,
            created: false,
            source_conflict: true,
        });
    }

    if let Some(mut latest) = get_latest_signal_for_pair(input.main_db, &symbol, &timeframe)? {
        if signal_sources_match(latest.signal_source.as_deref(), input.candle_source)
            && is_terminal_status(&latest.status)
        {
            let ref_ms = latest
                .hit_time
                .as_deref()
                .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                .map(|dt| dt.timestamp_millis())
                .or_else(|| {
                    latest
                        .evaluated_at
                        .as_deref()
                        .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                        .map(|dt| dt.timestamp_millis())
                })
                .unwrap_or(latest.confirmed_bar_time);
            if input.now_ms - ref_ms <= TERMINAL_DISPLAY_WINDOW_MS {
                latest.current_price = Some(latest_price);
                return Ok(SyncPlaybookSignalResult {
                    display_signal: Some(strip_raw_snapshot_for_view(decorate_tracked_signal(
                        &latest,
                        Some(true),
                    ))),
                    open_signal: None,
                    created,
                    source_conflict: false,
                });
            }
        }
    }

    Ok(SyncPlaybookSignalResult {
        display_signal: None,
        open_signal: None,
        created,
        source_conflict: false,
    })
}

pub fn evaluate_live_signal_in_db(
    main_db: &MainDb,
    candle_db: Option<&CandleDb>,
    id: Option<&str>,
    symbol: Option<&str>,
    timeframe: Option<&str>,
    live_bar: &LiveBarLike,
    now_ms: i64,
) -> Result<Option<TrackedSignalView>, String> {
    let existing = if let Some(sig_id) = id {
        get_tracked_signal_by_id(main_db, sig_id)?
    } else if let (Some(sym), Some(tf)) = (symbol, timeframe) {
        get_open_signal_for_pair(main_db, sym, tf)?
    } else {
        None
    };
    let Some(existing) = existing else {
        return Ok(None);
    };

    if let Some(sym) = symbol {
        if existing.symbol.to_uppercase() != sym.to_uppercase() {
            let term = is_terminal_status(&existing.status);
            return Ok(Some(strip_raw_snapshot_for_view(decorate_tracked_signal(
                &existing,
                Some(term),
            ))));
        }
    }
    if let Some(tf) = timeframe {
        if existing.timeframe.to_lowercase() != normalize_timeframe(tf) {
            let term = is_terminal_status(&existing.status);
            return Ok(Some(strip_raw_snapshot_for_view(decorate_tracked_signal(
                &existing,
                Some(term),
            ))));
        }
    }
    if !is_plausible_bar_for_entry(live_bar, Some(existing.entry_price))
        || !is_plausible_live_bar_for_signal(live_bar, &existing)
    {
        let term = is_terminal_status(&existing.status);
        return Ok(Some(strip_raw_snapshot_for_view(decorate_tracked_signal(
            &existing,
            Some(term),
        ))));
    }

    if is_terminal_status(&existing.status) {
        let mut updated = existing;
        updated.current_price = Some(live_bar.close);
        return Ok(Some(strip_raw_snapshot_for_view(decorate_tracked_signal(
            &updated,
            Some(true),
        ))));
    }

    let tf_ms = timeframe_ms(&normalize_timeframe(&existing.timeframe)).max(60_000);
    let live_ts = to_unix_millis(live_bar.timestamp.or(live_bar.time).unwrap_or(now_ms));
    let max_pct = if is_crypto_symbol(&existing.symbol) {
        0.15
    } else {
        0.025
    };
    if let (Some(cdb), Some(signal_source)) = (candle_db, resolve_signal_candle_source(&existing)) {
        if let Ok(res) = cdb.query_candles_strict_source(
            &QueryCandlesFilter {
                symbol: &existing.symbol,
                timeframe: &existing.timeframe,
                from_ts: Some((live_ts - tf_ms * 3).max(0)),
                to_ts: Some(live_ts + tf_ms),
                before_ts: None,
                limit: Some(2),
                now_ms: now_ms.max(live_ts + tf_ms),
            },
            signal_source,
            1,
        ) {
            if let Some(ref_bar) = res.bars.last() {
                if ref_bar.close > 0.0 && (live_ts - ref_bar.timestamp).abs() <= tf_ms * 3 {
                    let diverges = [live_bar.open, live_bar.high, live_bar.low, live_bar.close]
                        .into_iter()
                        .any(|px| (px - ref_bar.close).abs() / ref_bar.close > max_pct);
                    if diverges {
                        return Ok(Some(strip_raw_snapshot_for_view(decorate_tracked_signal(
                            &existing,
                            Some(false),
                        ))));
                    }
                }
            }
        }
    }

    let advanced_raw = advance_signal_lifecycle(&existing, &[], Some(live_bar), Some(now_ms));
    let mut advanced = capture_milestone_snapshots_if_needed(
        Some(&existing),
        advanced_raw,
        &[],
        Some(live_bar),
        now_ms,
        candle_db,
    );
    apply_simulated_fill_separation(&mut advanced);
    let transition_evt = (existing.status != advanced.status).then(|| {
        build_state_event(
            &advanced.id,
            Some(&existing.status),
            &advanced.status,
            advanced.invalidation_reason.clone(),
            Some(live_ts),
            existing.signal_source.clone(),
            now_ms,
        )
    });
    persist_signal_update_with_event(main_db, &advanced, transition_evt.as_ref())?;
    let term = is_terminal_status(&advanced.status);
    Ok(Some(strip_raw_snapshot_for_view(decorate_tracked_signal(
        &advanced,
        Some(term),
    ))))
}

pub fn cancel_pending_signal_in_db(
    main_db: &MainDb,
    id: &str,
    now_ms: i64,
) -> Result<TrackedSignalView, String> {
    let Some(mut existing) = get_tracked_signal_by_id(main_db, id)? else {
        return Err("Signal not found".to_string());
    };
    if existing.status != "PENDING" {
        return Err(format!(
            "Only PENDING signals can be cancelled (current status: {})",
            existing.status
        ));
    }
    let iso = format_iso_ms(now_ms);
    existing.status = "CANCELLED".to_string();
    existing.hit_time = Some(iso.clone());
    existing.realized_rr = Some(0.0);
    existing.pnl_pips = Some(0.0);
    existing.invalidation_reason =
        Some("Hủy thủ công bởi trader trước khi khớp Entry".to_string());
    existing.evaluated_at = Some(iso);
    let evt = build_state_event(
        &existing.id,
        Some("PENDING"),
        "CANCELLED",
        existing.invalidation_reason.clone(),
        Some(now_ms),
        existing.signal_source.clone(),
        now_ms,
    );
    persist_signal_update_with_event(main_db, &existing, Some(&evt))?;
    Ok(strip_raw_snapshot_for_view(decorate_tracked_signal(
        &existing,
        Some(true),
    )))
}

#[cfg(test)]
mod tests;
