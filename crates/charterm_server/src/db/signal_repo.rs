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
use std::collections::{BTreeMap, HashSet};
use std::sync::atomic::{AtomicU64, Ordering};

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

pub fn list_broker_verified_signal_ids(main_db: &MainDb) -> Result<HashSet<String>, String> {
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT DISTINCT signal_id
                 FROM signal_state_events
                 WHERE reason LIKE 'execution_linked_verified:%'",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<HashSet<_>, _>>()
            .map_err(|e| e.to_string())
    })
}

pub fn list_broker_closed_verified_signal_ids(main_db: &MainDb) -> Result<HashSet<String>, String> {
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT DISTINCT signal_id
                 FROM signal_state_events
                 WHERE reason LIKE 'execution_closed_verified:%'",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<HashSet<_>, _>>()
            .map_err(|e| e.to_string())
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

pub fn strip_raw_snapshot_for_view(mut view: TrackedSignalView) -> TrackedSignalView {
    view.record.snapshot_json = None;
    view
}

fn parse_notes_vi(raw: Option<String>) -> Vec<String> {
    let Some(s) = raw.filter(|v| !v.is_empty()) else {
        return Vec::new();
    };
    serde_json::from_str::<Vec<String>>(&s).unwrap_or_default()
}

fn map_row(row: &Row<'_>) -> rusqlite::Result<TrackedSignalRecord> {
    let setup: String = row.get("setup")?;
    let setup_name_vi: String = row.get("setup_name_vi")?;
    let setup_name_en_raw: String = row.get::<_, Option<String>>("setup_name_en")?.unwrap_or_default();
    let setup_name_en = if setup_name_en_raw.trim().is_empty() {
        setup_metadata(&setup).0.to_string()
    } else {
        setup_name_en_raw
    };
    let stop_loss: f64 = row.get("stop_loss")?;
    let active_stop_loss = row.get::<_, Option<f64>>("active_stop_loss")?.unwrap_or(stop_loss);
    let source = row
        .get::<_, Option<String>>("source")?
        .filter(|s| s == "shadow")
        .unwrap_or_else(|| "live".to_string());
    let notes_raw: Option<String> = row.get("notes_vi")?;

    Ok(TrackedSignalRecord {
        id: row.get("id")?,
        source,
        symbol: row.get("symbol")?,
        timeframe: row.get("timeframe")?,
        htf_timeframe: row.get("htf_timeframe")?,
        stance: row.get("stance")?,
        setup,
        setup_name_vi,
        setup_name_en,
        execution_model: row.get("execution_model")?,
        confirmed_bar_time: row.get("confirmed_bar_time")?,
        entry_price: row.get("entry_price")?,
        entry_min: row.get("entry_min")?,
        entry_max: row.get("entry_max")?,
        stop_loss,
        active_stop_loss,
        take_profit1: row.get("take_profit_1")?,
        take_profit2: row.get("take_profit_2")?,
        rr_ratio: row.get("rr_ratio")?,
        lot_size: row.get("lot_size")?,
        risk_usd: row.get("risk_usd")?,
        risk_percent: row.get("risk_percent")?,
        account_balance: row.get("account_balance")?,
        score_total: row.get("score_total")?,
        score_grade: row.get("score_grade")?,
        scorecard_json: row.get("scorecard_json")?,
        status: row.get("status")?,
        entry_filled_at: row.get("entry_filled_at")?,
        entry_filled_price: row.get("entry_filled_price")?,
        tp1_hit_at: row.get("tp1_hit_at")?,
        invalidation_reason: row.get("invalidation_reason")?,
        bars_elapsed: row.get::<_, Option<i64>>("bars_elapsed")?.unwrap_or(0),
        max_pending_bars: row
            .get::<_, Option<i64>>("max_pending_bars")?
            .unwrap_or(DEFAULT_MAX_PENDING_BARS),
        current_price: row.get("current_price")?,
        hit_price: row.get("hit_price")?,
        hit_time: row.get("hit_time")?,
        pnl_pips: row.get("pnl_pips")?,
        realized_rr: row.get("realized_rr")?,
        max_favorable_pips: row.get("max_favorable_pips")?,
        max_adverse_pips: row.get("max_adverse_pips")?,
        dispatched_to_telegram: row.get::<_, i64>("dispatched_to_telegram")? != 0,
        dispatched_to_mt5: row.get::<_, i64>("dispatched_to_mt5")? != 0,
        mt5_ticket: row.get("mt5_ticket")?,
        signal_source: row.get("signal_source")?,
        execution_source: row.get("execution_source")?,
        execution_venue_order_id: row.get("execution_venue_order_id")?,
        simulated_fill_price: row.get("simulated_fill_price")?,
        actual_fill_price: row.get("actual_fill_price")?,
        slippage_points: row.get("slippage_points")?,
        source_divergence_bps: row.get("source_divergence_bps")?,
        last_evaluated_bar_time: row.get("last_evaluated_bar_time")?,
        notes_vi: parse_notes_vi(notes_raw),
        snapshot_json: row.get("snapshot_json")?,
        created_at: row.get("created_at")?,
        evaluated_at: row.get("evaluated_at")?,
    })
}

pub fn get_tracked_signal_by_id(
    main_db: &MainDb,
    id: &str,
) -> Result<Option<TrackedSignalRecord>, String> {
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached("SELECT * FROM trading_signals WHERE id = ?1 LIMIT 1")
            .map_err(|e| e.to_string())?;
        stmt.query_row(params![id], map_row)
            .optional()
            .map_err(|e| e.to_string())
    })
}

pub fn get_open_signal_for_pair(
    main_db: &MainDb,
    symbol: &str,
    timeframe: &str,
) -> Result<Option<TrackedSignalRecord>, String> {
    let sym = symbol.to_uppercase();
    let tf = normalize_timeframe(timeframe);
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT * FROM trading_signals
                 WHERE symbol = ?1 AND timeframe = ?2 AND source = 'live'
                   AND status IN ('PENDING', 'ACTIVE', 'TP1_HIT')
                 ORDER BY confirmed_bar_time DESC
                 LIMIT 1",
            )
            .map_err(|e| e.to_string())?;
        stmt.query_row(params![sym, tf], map_row)
            .optional()
            .map_err(|e| e.to_string())
    })
}

pub fn get_latest_signal_for_pair(
    main_db: &MainDb,
    symbol: &str,
    timeframe: &str,
) -> Result<Option<TrackedSignalRecord>, String> {
    let sym = symbol.to_uppercase();
    let tf = normalize_timeframe(timeframe);
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT * FROM trading_signals
                 WHERE symbol = ?1 AND timeframe = ?2 AND source = 'live'
                 ORDER BY confirmed_bar_time DESC
                 LIMIT 1",
            )
            .map_err(|e| e.to_string())?;
        stmt.query_row(params![sym, tf], map_row)
            .optional()
            .map_err(|e| e.to_string())
    })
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

fn event_bar_time_ms(rec: &TrackedSignalRecord) -> Option<i64> {
    rec.hit_time
        .as_deref()
        .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
        .map(|dt| dt.timestamp_millis())
        .filter(|t| *t > 0)
        .or(rec.tp1_hit_at)
        .or(rec.entry_filled_at)
        .or(Some(rec.confirmed_bar_time))
}

pub(super) fn build_state_event(
    signal_id: &str,
    from_status: Option<&str>,
    to_status: &str,
    reason: Option<String>,
    bar_time_ms: Option<i64>,
    source: Option<String>,
    created_at_ms: i64,
) -> SignalStateEvent {
    SignalStateEvent {
        id: generate_signal_id("evt", created_at_ms),
        signal_id: signal_id.to_string(),
        from_status: from_status.map(str::to_string),
        to_status: to_status.to_string(),
        reason,
        bar_time_ms,
        source,
        created_at_ms,
    }
}

pub(super) fn insert_state_event_on_conn(
    conn: &Connection,
    evt: &SignalStateEvent,
) -> Result<(), String> {
    let mut stmt = conn
        .prepare_cached(
            "INSERT INTO signal_state_events (
               id, signal_id, from_status, to_status, reason, bar_time_ms, source, created_at_ms
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        )
        .map_err(|e| e.to_string())?;
    stmt.execute(params![
        evt.id,
        evt.signal_id,
        evt.from_status,
        evt.to_status,
        evt.reason,
        evt.bar_time_ms,
        evt.source,
        evt.created_at_ms,
    ])
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn record_signal_state_event(main_db: &MainDb, evt: &SignalStateEvent) -> Result<(), String> {
    main_db.with_conn(|conn| insert_state_event_on_conn(conn, evt))
}

pub fn list_signal_state_events(
    main_db: &MainDb,
    signal_id: &str,
) -> Result<Vec<SignalStateEvent>, String> {
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT id, signal_id, from_status, to_status, reason, bar_time_ms, source, created_at_ms
                 FROM signal_state_events
                 WHERE signal_id = ?1
                 ORDER BY created_at_ms ASC, rowid ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![signal_id], |row| {
                Ok(SignalStateEvent {
                    id: row.get(0)?,
                    signal_id: row.get(1)?,
                    from_status: row.get(2)?,
                    to_status: row.get(3)?,
                    reason: row.get(4)?,
                    bar_time_ms: row.get(5)?,
                    source: row.get(6)?,
                    created_at_ms: row.get(7)?,
                })
            })
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    })
}

fn persist_signal_update_on_conn(
    conn: &Connection,
    rec: &TrackedSignalRecord,
) -> Result<(), String> {
    let mut stmt = conn
        .prepare_cached(
            "UPDATE trading_signals
             SET status = ?1,
                 active_stop_loss = ?2,
                 entry_filled_at = ?3,
                 entry_filled_price = ?4,
                 tp1_hit_at = ?5,
                 invalidation_reason = ?6,
                 bars_elapsed = ?7,
                 current_price = ?8,
                 hit_price = ?9,
                 hit_time = ?10,
                 pnl_pips = ?11,
                 realized_rr = ?12,
                 max_favorable_pips = ?13,
                 max_adverse_pips = ?14,
                 snapshot_json = ?15,
                 evaluated_at = ?16,
                 simulated_fill_price = COALESCE(?17, simulated_fill_price),
                 execution_source = CASE
                     WHEN execution_source IN ('mt5', 'propr') THEN execution_source
                     ELSE COALESCE(?18, execution_source)
                 END,
                 last_evaluated_bar_time = CASE
                     WHEN ?19 IS NULL THEN last_evaluated_bar_time
                     ELSE MAX(COALESCE(last_evaluated_bar_time, 0), ?19)
                 END
             WHERE id = ?20",
        )
        .map_err(|e| e.to_string())?;
    stmt.execute(params![
        rec.status,
        rec.active_stop_loss,
        rec.entry_filled_at,
        rec.entry_filled_price,
        rec.tp1_hit_at,
        rec.invalidation_reason,
        rec.bars_elapsed,
        rec.current_price,
        rec.hit_price,
        rec.hit_time,
        rec.pnl_pips,
        rec.realized_rr,
        rec.max_favorable_pips,
        rec.max_adverse_pips,
        rec.snapshot_json,
        rec.evaluated_at,
        rec.simulated_fill_price,
        rec.execution_source,
        rec.last_evaluated_bar_time,
        rec.id,
    ])
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn persist_signal_update(main_db: &MainDb, rec: &TrackedSignalRecord) -> Result<(), String> {
    main_db.with_conn(|conn| persist_signal_update_on_conn(conn, rec))
}

fn persist_signal_update_with_event(
    main_db: &MainDb,
    rec: &TrackedSignalRecord,
    evt: Option<&SignalStateEvent>,
) -> Result<(), String> {
    main_db.with_conn(|conn| {
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        persist_signal_update_on_conn(&tx, rec)?;
        if let Some(event) = evt {
            insert_state_event_on_conn(&tx, event)?;
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    })
}

pub fn update_signal_snapshot_in_db(
    main_db: &MainDb,
    id: &str,
    snapshot_json: &str,
) -> Result<(), String> {
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached("UPDATE trading_signals SET snapshot_json = ?1 WHERE id = ?2")
            .map_err(|e| e.to_string())?;
        stmt.execute(params![snapshot_json, id])
            .map_err(|e| e.to_string())?;
        Ok(())
    })
}

fn insert_signal_if_absent_on_conn(
    conn: &Connection,
    rec: &TrackedSignalRecord,
) -> Result<bool, String> {
    let notes_json = serde_json::to_string(&rec.notes_vi).unwrap_or_else(|_| "[]".to_string());
    let disp_tg = i64::from(rec.dispatched_to_telegram);
    let disp_mt5 = i64::from(rec.dispatched_to_mt5);
    let source = if rec.source == "shadow" {
        "shadow"
    } else {
        "live"
    };
    let mut stmt = conn
        .prepare_cached(
            "INSERT OR IGNORE INTO trading_signals (
              id, symbol, timeframe, htf_timeframe, stance, setup,
              setup_name_vi, setup_name_en, execution_model, confirmed_bar_time,
              entry_price, entry_min, entry_max, stop_loss, active_stop_loss,
              take_profit_1, take_profit_2, rr_ratio, lot_size, risk_usd,
              risk_percent, account_balance, score_total, score_grade, scorecard_json,
              status, entry_filled_at, entry_filled_price, tp1_hit_at,
              invalidation_reason, bars_elapsed, max_pending_bars,
              current_price, hit_price, hit_time, pnl_pips, realized_rr,
              max_favorable_pips, max_adverse_pips,
              dispatched_to_telegram, dispatched_to_mt5, mt5_ticket,
              notes_vi, snapshot_json, created_at, evaluated_at, source,
              signal_source, execution_source, execution_venue_order_id,
              simulated_fill_price, actual_fill_price, slippage_points, source_divergence_bps
            ) VALUES (
              ?1, ?2, ?3, ?4, ?5, ?6,
              ?7, ?8, ?9, ?10,
              ?11, ?12, ?13, ?14, ?15,
              ?16, ?17, ?18, ?19, ?20,
              ?21, ?22, ?23, ?24, ?25,
              ?26, ?27, ?28, ?29,
              ?30, ?31, ?32,
              ?33, ?34, ?35, ?36, ?37,
              ?38, ?39,
              ?40, ?41, ?42,
              ?43, ?44, ?45, ?46, ?47,
              ?48, ?49, ?50,
              ?51, ?52, ?53, ?54
            )",
        )
        .map_err(|e| e.to_string())?;
    let changes = stmt
        .execute(params![
            rec.id,
            rec.symbol,
            rec.timeframe,
            rec.htf_timeframe,
            rec.stance,
            rec.setup,
            rec.setup_name_vi,
            rec.setup_name_en,
            rec.execution_model,
            rec.confirmed_bar_time,
            rec.entry_price,
            rec.entry_min,
            rec.entry_max,
            rec.stop_loss,
            rec.active_stop_loss,
            rec.take_profit1,
            rec.take_profit2,
            rec.rr_ratio,
            rec.lot_size,
            rec.risk_usd,
            rec.risk_percent,
            rec.account_balance,
            rec.score_total,
            rec.score_grade,
            rec.scorecard_json,
            rec.status,
            rec.entry_filled_at,
            rec.entry_filled_price,
            rec.tp1_hit_at,
            rec.invalidation_reason,
            rec.bars_elapsed,
            rec.max_pending_bars,
            rec.current_price,
            rec.hit_price,
            rec.hit_time,
            rec.pnl_pips,
            rec.realized_rr,
            rec.max_favorable_pips,
            rec.max_adverse_pips,
            disp_tg,
            disp_mt5,
            rec.mt5_ticket,
            notes_json,
            rec.snapshot_json,
            rec.created_at,
            rec.evaluated_at,
            source,
            rec.signal_source,
            rec.execution_source,
            rec.execution_venue_order_id,
            rec.simulated_fill_price,
            rec.actual_fill_price,
            rec.slippage_points,
            rec.source_divergence_bps,
        ])
        .map_err(|e| e.to_string())?;
    Ok(changes > 0)
}

fn insert_and_advance_signal_with_events(
    main_db: &MainDb,
    candidate: &TrackedSignalRecord,
    create_evt: &SignalStateEvent,
    advanced: &TrackedSignalRecord,
    transition_evt: Option<&SignalStateEvent>,
) -> Result<bool, String> {
    main_db.with_conn(|conn| {
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        let inserted = insert_signal_if_absent_on_conn(&tx, candidate)?;
        if inserted {
            insert_state_event_on_conn(&tx, create_evt)?;
            persist_signal_update_on_conn(&tx, advanced)?;
            if let Some(evt) = transition_evt {
                insert_state_event_on_conn(&tx, evt)?;
            }
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(inserted)
    })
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

fn merge_ohlc_sources(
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

#[allow(clippy::too_many_arguments)]
pub fn resolve_candles_for_signal_snapshot(
    candle_db: Option<&CandleDb>,
    symbol: &str,
    base_timeframe: &str,
    target_timeframe: &str,
    anchor_start_ms: i64,
    anchor_end_ms: i64,
    reference_entry_price: Option<f64>,
    ltf_bars: &[CandleBar],
    live_bar: Option<&LiveBarLike>,
    source: Option<HistoricalCandleSource>,
) -> Vec<TradingCandle> {
    let sym = symbol.to_uppercase();
    let base_tf = normalize_timeframe(base_timeframe);
    let target_tf = normalize_timeframe(target_timeframe);
    let target_ms = timeframe_ms(&target_tf).max(60_000);
    let from_ts = (anchor_start_ms - ((SNAPSHOT_PRE_BARS + 8) as i64) * target_ms).max(0);
    let to_ts = anchor_end_ms + ((SNAPSHOT_POST_BARS + 6) as i64) * target_ms;
    let now_ms = chrono::Utc::now().timestamp_millis().max(to_ts);

    let mut historical_base = Vec::new();
    let mut historical_target = Vec::new();
    if let (Some(cdb), Some(src)) = (candle_db, source) {
        if let Ok(res) = cdb.query_candles_strict_source(
            &QueryCandlesFilter {
                symbol: &sym,
                timeframe: &base_tf,
                from_ts: Some(from_ts),
                to_ts: Some(to_ts),
                before_ts: None,
                limit: None,
                now_ms,
            },
            src,
            1,
        ) {
            historical_base = res.bars;
        }
        if target_tf != base_tf {
            if let Ok(res) = cdb.query_candles_strict_source(
                &QueryCandlesFilter {
                    symbol: &sym,
                    timeframe: &target_tf,
                    from_ts: Some(from_ts),
                    to_ts: Some(to_ts),
                    before_ts: None,
                    limit: None,
                    now_ms,
                },
                src,
                1,
            ) {
                historical_target = res.bars;
            }
        }
    }

    let combined_base = merge_ohlc_sources(&historical_base, ltf_bars, live_bar, reference_entry_price);
    if target_tf == base_tf {
        return ohlc_bars_to_trading_candles(&combined_base, reference_entry_price);
    }

    let resampled = resample_ohlc_bars(&combined_base, &target_tf, &sym);
    let merged_higher = merge_ohlc_sources(&historical_target, &resampled, None, reference_entry_price);
    ohlc_bars_to_trading_candles(&merged_higher, reference_entry_price)
}

fn capture_milestone_snapshots_if_needed(
    prev: Option<&TrackedSignalRecord>,
    mut next: TrackedSignalRecord,
    ltf_bars: &[CandleBar],
    live_bar: Option<&LiveBarLike>,
    now_ms: i64,
    candle_db: Option<&CandleDb>,
) -> TrackedSignalRecord {
    if next.source == "shadow" {
        return next;
    }

    let mut bundle = parse_snapshot_bundle(
        next.snapshot_json
            .as_deref()
            .or_else(|| prev.and_then(|p| p.snapshot_json.as_deref())),
    );
    let mut changed = false;

    let ref_entry = next.entry_filled_price.unwrap_or(next.entry_price);
    let hold_start_ms = next.entry_filled_at.unwrap_or(next.confirmed_bar_time);
    let (_, rr_tp1, _) = compute_signal_r_multiples(&next);

    struct Target {
        milestone: &'static str,
        captured_at: i64,
        price: f64,
        realized_rr: f64,
        post_bars: usize,
    }
    let mut targets = Vec::new();
    if let Some(tp1_at) = next.tp1_hit_at {
        if !bundle.as_ref().is_some_and(|b| b.captures.contains_key("TP1_HIT")) {
            targets.push(Target {
                milestone: "TP1_HIT",
                captured_at: tp1_at,
                price: next.take_profit1,
                realized_rr: rr_tp1,
                post_bars: if next.status == "TP1_HIT" { 0 } else { 2 },
            });
        }
    }
    if matches!(next.status.as_str(), "TP2_HIT" | "BE_HIT" | "SL_HIT")
        && !bundle.as_ref().is_some_and(|b| b.captures.contains_key(&next.status))
    {
        let hit_ms = next
            .hit_time
            .as_deref()
            .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
            .map(|dt| dt.timestamp_millis())
            .filter(|t| *t > 0)
            .unwrap_or(now_ms);
        let fallback_px = match next.status.as_str() {
            "TP2_HIT" => next.take_profit2,
            "BE_HIT" => ref_entry,
            _ => next.stop_loss,
        };
        let milestone_static = match next.status.as_str() {
            "TP2_HIT" => "TP2_HIT",
            "BE_HIT" => "BE_HIT",
            _ => "SL_HIT",
        };
        targets.push(Target {
            milestone: milestone_static,
            captured_at: hit_ms,
            price: next.hit_price.unwrap_or(fallback_px),
            realized_rr: next.realized_rr.unwrap_or(if next.status == "SL_HIT" { -1.0 } else { 0.0 }),
            post_bars: SNAPSHOT_POST_BARS,
        });
    }

    let snapshot_source = resolve_signal_candle_source(&next);
    for target in targets {
        let pan = select_panoramic_timeframe(&next.timeframe, next.confirmed_bar_time, target.captured_at);
        let candles = resolve_candles_for_signal_snapshot(
            candle_db,
            &next.symbol,
            &next.timeframe,
            &pan.timeframe,
            next.confirmed_bar_time,
            target.captured_at,
            Some(ref_entry),
            ltf_bars,
            live_bar,
            snapshot_source,
        );
        if candles.is_empty() {
            continue;
        }
        if let Some(capture) = build_milestone_snapshot(
            target.milestone,
            target.captured_at,
            &next.timeframe,
            &pan.timeframe,
            pan.auto_upgraded,
            next.confirmed_bar_time,
            hold_start_ms,
            target.price,
            target.realized_rr,
            &candles,
            Some(target.post_bars),
        ) {
            bundle = Some(merge_snapshot_into_bundle(bundle, capture));
            changed = true;
        }
    }

    if changed {
        if let Some(ref b) = bundle {
            if let Ok(json_str) = serde_json::to_string(b) {
                next.snapshot_json = Some(json_str);
            }
        }
    }
    next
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

pub fn link_execution_to_signal_in_db(
    main_db: &MainDb,
    signal_id: &str,
    input: &LinkExecutionInput,
) -> Result<TrackedSignalView, String> {
    link_execution_for_account(main_db, signal_id, input, None)
}

pub(crate) fn link_execution_for_account(
    main_db: &MainDb,
    signal_id: &str,
    input: &LinkExecutionInput,
    account: Option<&str>,
) -> Result<TrackedSignalView, String> {
    let exec_source = input.execution_source.trim().to_ascii_lowercase();
    if exec_source != "mt5" && exec_source != "propr" {
        return Err(format!(
            "Invalid execution_source '{}' (expected 'mt5' or 'propr')",
            input.execution_source
        ));
    }
    if !input.actual_fill_price.is_finite() || input.actual_fill_price <= 0.0 {
        return Err("actual_fill_price must be a finite positive number".to_string());
    }
    let venue_order_id = input.execution_venue_order_id.trim().to_string();
    if venue_order_id.is_empty() {
        return Err("execution_venue_order_id must not be empty".to_string());
    }
    if let Some(div) = input.source_divergence_bps {
        if !div.is_finite() {
            return Err("source_divergence_bps must be finite".to_string());
        }
    }

    let (updated, verified_by_broker) = main_db.with_conn(|conn| {
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        let existing: Option<TrackedSignalRecord> = tx
            .query_row(
                "SELECT * FROM trading_signals WHERE id = ?1 LIMIT 1",
                params![signal_id],
                map_row,
            )
            .optional()
            .map_err(|e| e.to_string())?;
        let Some(existing) = existing else {
            return Err("Signal not found".to_string());
        };

        if let Some(account) = account.filter(|a| input.verified_by_broker && !a.is_empty()) {
            let changed = tx.execute(
                "UPDATE trading_signals SET execution_account_key = ?2
                 WHERE id = ?1 AND (execution_account_key IS NULL OR execution_account_key = ?2)",
                params![signal_id, account],
            ).map_err(|e| e.to_string())?;
            if changed == 0 { return Err("CONFLICT: execution account mismatch".into()); }
        }
        if let Some(prev_order_id) = existing.execution_venue_order_id.as_deref() {
            if prev_order_id != venue_order_id {
                return Err(format!(
                    "CONFLICT: signal already linked to execution_venue_order_id '{prev_order_id}'"
                ));
            }
            let venue_matches = existing.execution_source.as_deref() == Some(exec_source.as_str());
            let fill_matches = existing
                .actual_fill_price
                .is_some_and(|p| (p - input.actual_fill_price).abs() <= 1e-9);
            if venue_matches && fill_matches {
                // Idempotent re-link of the same signal, venue, order ID, and fill price.
                let was_verified: i64 = tx
                    .query_row(
                        "SELECT EXISTS(
                            SELECT 1 FROM signal_state_events
                            WHERE signal_id = ?1 AND reason LIKE 'execution_linked_verified:%'
                        )",
                        params![signal_id],
                        |row| row.get(0),
                    )
                    .map_err(|e| e.to_string())?;
                if input.verified_by_broker && was_verified == 0 {
                    let evt = build_state_event(
                        signal_id,
                        Some(&existing.status),
                        &existing.status,
                        Some(format!(
                            "{EXECUTION_LINKED_VERIFIED_PREFIX}{exec_source}:{venue_order_id}"
                        )),
                        Some(input.now_ms),
                        Some(exec_source.clone()),
                        input.now_ms,
                    );
                    insert_state_event_on_conn(&tx, &evt)?;
                    tx.commit().map_err(|e| e.to_string())?;
                    return Ok((existing, true));
                }
                tx.commit().map_err(|e| e.to_string())?;
                return Ok((existing, was_verified != 0));
            }
            return Err(format!(
                "CONFLICT: signal already linked to execution_venue_order_id '{prev_order_id}' with different venue or fill price"
            ));
        }
        if existing.actual_fill_price.is_some() {
            return Err(
                "CONFLICT: signal already has an actual_fill_price linked".to_string(),
            );
        }

        let dup_signal_id: Option<String> = tx
            .query_row(
                "SELECT id FROM trading_signals
                 WHERE execution_venue_order_id = ?1 AND id != ?2
                 LIMIT 1",
                params![venue_order_id, signal_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        if dup_signal_id.is_some() {
            return Err(
                "CONFLICT: execution_venue_order_id already linked to another signal".to_string(),
            );
        }

        if exec_source == "mt5" {
            if let Some(ticket) = input.mt5_ticket.filter(|t| *t > 0) {
                let dup_ticket_id: Option<String> = tx
                    .query_row(
                        "SELECT id FROM trading_signals
                         WHERE execution_source = 'mt5' AND mt5_ticket = ?1 AND id != ?2
                         LIMIT 1",
                        params![ticket, signal_id],
                        |row| row.get(0),
                    )
                    .optional()
                    .map_err(|e| e.to_string())?;
                if dup_ticket_id.is_some() {
                    return Err(
                        "CONFLICT: mt5_ticket already linked to another signal".to_string(),
                    );
                }
            }
        }

        let slippage_points = if existing.stance == "buy" {
            round_dec(input.actual_fill_price - existing.entry_price, 6)
        } else {
            round_dec(existing.entry_price - input.actual_fill_price, 6)
        };
        let evaluated_iso = format_iso_ms(input.now_ms);
        let mark_mt5 = i64::from(exec_source == "mt5");

        tx.execute(
            "UPDATE trading_signals
             SET execution_source = ?1,
                 execution_venue_order_id = ?2,
                 actual_fill_price = ?3,
                 slippage_points = ?4,
                 source_divergence_bps = COALESCE(?5, source_divergence_bps),
                 dispatched_to_mt5 = CASE WHEN ?6 = 1 THEN 1 ELSE dispatched_to_mt5 END,
                 mt5_ticket = CASE WHEN ?6 = 1 THEN COALESCE(?7, mt5_ticket) ELSE mt5_ticket END,
                 evaluated_at = ?8
             WHERE id = ?9",
            params![
                exec_source,
                venue_order_id,
                input.actual_fill_price,
                slippage_points,
                input.source_divergence_bps,
                mark_mt5,
                input.mt5_ticket,
                evaluated_iso,
                signal_id,
            ],
        )
        .map_err(|e| {
            let msg = e.to_string();
            if msg.contains("UNIQUE constraint") {
                "CONFLICT: execution_venue_order_id already linked to another signal".to_string()
            } else {
                msg
            }
        })?;

        let event_reason = if input.verified_by_broker {
            format!("{EXECUTION_LINKED_VERIFIED_PREFIX}{exec_source}:{venue_order_id}")
        } else {
            format!("execution_linked:{exec_source}:{venue_order_id}")
        };
        let evt = build_state_event(
            signal_id,
            Some(&existing.status),
            &existing.status,
            Some(event_reason),
            Some(input.now_ms),
            Some(exec_source.clone()),
            input.now_ms,
        );
        insert_state_event_on_conn(&tx, &evt)?;

        let refreshed = tx
            .query_row(
                "SELECT * FROM trading_signals WHERE id = ?1 LIMIT 1",
                params![signal_id],
                map_row,
            )
            .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())?;
        Ok((refreshed, input.verified_by_broker))
    })?;

    let term = is_terminal_status(&updated.status);
    let mut view = strip_raw_snapshot_for_view(decorate_tracked_signal(&updated, Some(term)));
    view.verified_by_broker = verified_by_broker;
    Ok(view)
}

pub fn get_signal_execution_breakdown(main_db: &MainDb) -> Result<ExecutionSplitStats, String> {
    let verified_ids = list_broker_verified_signal_ids(main_db)?;

    let rows: Vec<(
        String,
        Option<String>,
        Option<f64>,
        Option<f64>,
        Option<f64>,
        String,
        Option<f64>,
        Option<f64>,
    )> = main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT id, execution_source, simulated_fill_price, actual_fill_price,
                        slippage_points, status, realized_rr, broker_realized_pnl
                 FROM trading_signals",
            )
            .map_err(|e| e.to_string())?;
        let mapped = stmt
            .query_map([], |row| {
                Ok((
                    row.get(0)?,
                    row.get(1)?,
                    row.get(2)?,
                    row.get(3)?,
                    row.get(4)?,
                    row.get(5)?,
                    row.get(6)?,
                    row.get(7)?,
                ))
            })
            .map_err(|e| e.to_string())?;
        mapped.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    })?;

    let mut live_linked_count = 0usize;
    let mut unverified_linked_count = 0usize;
    let mut shadow_only_count = 0usize;
    let mut slippage_sum = 0.0_f64;
    let mut slippage_count = 0usize;
    let mut live_closed = 0usize;
    let mut live_wins = 0usize;
    let mut signal_closed = 0usize;
    let mut signal_wins = 0usize;
    let mut shadow_closed = 0usize;
    let mut shadow_wins = 0usize;

    for (id, exec_src, sim_fill, actual_fill, slippage, status, realized_rr, broker_pnl) in rows {
        let is_linked_venue = actual_fill.is_some()
            && matches!(exec_src.as_deref(), Some("mt5" | "propr"));
        let is_broker_verified = is_linked_venue && verified_ids.contains(&id);
        let is_unverified_linked = is_linked_venue && !is_broker_verified;
        let is_shadow_only = !is_linked_venue
            && (exec_src.as_deref() == Some("shadow") || sim_fill.is_some());
        let is_closed = is_closed_trade_status(&status);
        let is_win = status == "TP2_HIT"
            || (status == "BE_HIT" && realized_rr.unwrap_or(0.0) > 0.0);

        if is_broker_verified {
            live_linked_count += 1;
            if let Some(s) = slippage.filter(|v| v.is_finite()) {
                slippage_sum += s;
                slippage_count += 1;
            }
            if is_closed {
                signal_closed += 1;
                if is_win {
                    signal_wins += 1;
                }
            }
            if let Some(pnl) = broker_pnl.filter(|v| v.is_finite()) {
                live_closed += 1;
                if pnl > 0.0 {
                    live_wins += 1;
                }
            }
        } else if is_unverified_linked {
            unverified_linked_count += 1;
        } else if is_shadow_only {
            shadow_only_count += 1;
            if is_closed {
                shadow_closed += 1;
                if is_win {
                    shadow_wins += 1;
                }
            }
        }
    }

    Ok(ExecutionSplitStats {
        live_linked_count,
        unverified_linked_count,
        shadow_only_count,
        avg_live_slippage_points: if slippage_count > 0 {
            Some(round_dec(slippage_sum / slippage_count as f64, 6))
        } else {
            None
        },
        live_win_rate: if live_closed > 0 {
            Some(round_dec((live_wins as f64 / live_closed as f64) * 100.0, 2))
        } else {
            None
        },
        signal_win_rate: if signal_closed > 0 {
            Some(round_dec(
                (signal_wins as f64 / signal_closed as f64) * 100.0,
                2,
            ))
        } else {
            None
        },
        shadow_win_rate: if shadow_closed > 0 {
            Some(round_dec(
                (shadow_wins as f64 / shadow_closed as f64) * 100.0,
                2,
            ))
        } else {
            None
        },
    })
}

pub fn list_tracked_signals(
    main_db: &MainDb,
    filter: &ListTrackedSignalsFilter,
) -> Result<ListTrackedSignalsResult, String> {
    let mut clauses: Vec<String> = Vec::new();
    let mut sql_args: Vec<SqlValue> = Vec::new();

    if filter.source.as_deref() != Some("all") {
        clauses.push("source = ?".to_string());
        sql_args.push(SqlValue::Text(
            filter
                .source
                .as_deref()
                .unwrap_or("live")
                .to_string(),
        ));
    }

    let mut clean_symbols: Vec<String> = Vec::new();
    for raw in &filter.symbols {
        let up = raw.trim().to_uppercase();
        if !up.is_empty() && up != "ALL" && !clean_symbols.contains(&up) {
            clean_symbols.push(up);
        }
    }
    if !clean_symbols.is_empty() {
        let placeholders = vec!["?"; clean_symbols.len()].join(", ");
        clauses.push(format!("symbol IN ({placeholders})"));
        for sym in clean_symbols {
            sql_args.push(SqlValue::Text(sym));
        }
    } else if let Some(sym) = filter.symbol.as_deref() {
        let up = sym.trim().to_uppercase();
        if !up.is_empty() && up != "ALL" {
            clauses.push("symbol = ?".to_string());
            sql_args.push(SqlValue::Text(up));
        }
    }

    if let Some(tf) = filter.timeframe.as_deref() {
        let low = tf.trim().to_lowercase();
        if !low.is_empty() && low != "all" {
            clauses.push("timeframe = ?".to_string());
            sql_args.push(SqlValue::Text(normalize_timeframe(&low)));
        }
    }
    if let Some(setup) = filter.setup.as_deref() {
        if !setup.is_empty() && setup != "all" {
            clauses.push("setup = ?".to_string());
            sql_args.push(SqlValue::Text(setup.to_string()));
        }
    }
    if let Some(model) = filter.execution_model.as_deref() {
        if !model.is_empty() && model != "all" {
            clauses.push("execution_model = ?".to_string());
            sql_args.push(SqlValue::Text(model.to_string()));
        }
    }
    if let Some(exec_src) = filter.execution_source.as_deref() {
        let low = exec_src.trim().to_ascii_lowercase();
        if !low.is_empty() && low != "all" {
            match low.as_str() {
                "live" => {
                    clauses.push(
                        "(execution_source IN ('mt5', 'propr') AND actual_fill_price IS NOT NULL AND EXISTS (SELECT 1 FROM signal_state_events e WHERE e.signal_id = trading_signals.id AND e.reason LIKE 'execution_linked_verified:%'))"
                            .to_string(),
                    );
                }
                "unverified" => {
                    clauses.push(
                        "(execution_source IN ('mt5', 'propr') AND actual_fill_price IS NOT NULL AND NOT EXISTS (SELECT 1 FROM signal_state_events e WHERE e.signal_id = trading_signals.id AND e.reason LIKE 'execution_linked_verified:%'))"
                            .to_string(),
                    );
                }
                "shadow" | "paper" => {
                    clauses.push(
                        "(execution_source = 'shadow' OR (actual_fill_price IS NULL AND simulated_fill_price IS NOT NULL))"
                            .to_string(),
                    );
                }
                "mt5" | "propr" => {
                    clauses.push("execution_source = ?".to_string());
                    sql_args.push(SqlValue::Text(low));
                }
                _ => {
                    clauses.push("execution_source = ?".to_string());
                    sql_args.push(SqlValue::Text(low));
                }
            }
        }
    }

    let where_sql = if clauses.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", clauses.join(" AND "))
    };
    let query = format!(
        "SELECT * FROM trading_signals {where_sql} ORDER BY confirmed_bar_time DESC LIMIT 500"
    );

    let all_records: Vec<TrackedSignalRecord> = main_db.with_conn(|conn| {
        let mut stmt = conn.prepare(&query).map_err(|e| e.to_string())?;
        let params_refs: Vec<&dyn rusqlite::ToSql> =
            sql_args.iter().map(|v| v as &dyn rusqlite::ToSql).collect();
        let rows = stmt
            .query_map(params_refs.as_slice(), map_row)
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    })?;

    let stats = compute_signal_stats(&all_records);
    let limit = filter.limit.unwrap_or(100).clamp(1, 200);
    let status_exact = filter.status.as_deref().filter(|s| !s.is_empty() && *s != "ALL");
    let status_group = filter.status_group.as_deref();

    let signals = all_records
        .into_iter()
        .filter(|r| {
            if let Some(st) = status_exact {
                return r.status == st;
            }
            match status_group {
                Some("open") => is_open_status(&r.status),
                Some("closed") => matches!(r.status.as_str(), "TP2_HIT" | "BE_HIT" | "SL_HIT"),
                Some("invalidated") => matches!(
                    r.status.as_str(),
                    "INVALIDATED" | "CHASED" | "EXPIRED" | "CANCELLED"
                ),
                _ => true,
            }
        })
        .take(limit)
        .map(|rec| {
            let term = is_terminal_status(&rec.status);
            strip_raw_snapshot_for_view(decorate_tracked_signal(&rec, Some(term)))
        })
        .collect();

    Ok(ListTrackedSignalsResult { signals, stats })
}

pub fn list_open_signals_for_eval(main_db: &MainDb) -> Result<Vec<TrackedSignalRecord>, String> {
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT * FROM trading_signals \
                 WHERE UPPER(status) IN ('PENDING', 'ACTIVE', 'TP1_HIT') \
                 ORDER BY confirmed_bar_time ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt.query_map([], map_row).map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::routes::desk_price_action::{PriceActionScorecard, ScorecardItem};
    use std::path::{Path, PathBuf};

    fn drizzle_dir() -> PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle")
    }

    fn mk_scorecard(total: i32, grade: &'static str, dir: &str) -> PriceActionScorecard {
        PriceActionScorecard {
            total_score: total,
            max_possible_score: 9,
            grade,
            direction: dir.to_string(),
            htf_bias: if dir == "buy" { "bullish" } else { "bearish" }.to_string(),
            executable: total >= 8,
            suggested_risk_pct: 1.0,
            action_vi: "Vào lệnh",
            action_en: "Execute",
            items: vec![ScorecardItem {
                id: "htf_structure",
                name: "HTF",
                name_vi: "HTF",
                max_score: 2,
                score: 2,
                reason: "ok".to_string(),
                reason_vi: "ok".to_string(),
            }],
        }
    }

    fn mk_grade_a_signal(
        confirmed_ms: i64,
        entry: f64,
        alt: Option<PriceActionSignalOut>,
    ) -> PriceActionSignalOut {
        PriceActionSignalOut {
            symbol: "XAUUSD".to_string(),
            timeframe: "m5".to_string(),
            htf_timeframe: "h4".to_string(),
            stance: "buy".to_string(),
            setup: "trend_pullback".to_string(),
            setup_name_vi: "Hồi quy thuận xu hướng",
            setup_name_en: "Trend Pullback",
            execution_model: "limit_ce",
            execution_status: "pending",
            confirmed_bar_time: confirmed_ms,
            entry_price: entry,
            entry_min: entry - 1.0,
            entry_max: entry + 1.0,
            stop_loss: entry - 10.0,
            take_profit1: entry + 20.0,
            take_profit2: entry + 30.0,
            rr_ratio: 2.0,
            invalidation: "SL".to_string(),
            invalidation_vi: "SL".to_string(),
            lot_size: 0.1,
            risk_usd: 100.0,
            risk_percent: 1.0,
            account_balance: 10_000.0,
            scorecard: mk_scorecard(8, "A", "buy"),
            executable: true,
            notes_vi: vec!["note 1".to_string()],
            notes_en: vec!["note 1".to_string()],
            timestamp: confirmed_ms,
            outcome: None,
            alternatives: alt.map(|a| vec![a]),
        }
    }

    #[test]
    fn test_sync_lifecycle_dedup_snapshots_shadow_and_cooldown() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let step = 300_000_i64;
        let mut bars: Vec<CandleBar> = (0..15)
            .map(|i| CandleBar {
                timestamp: t0 - (14 - i) * step,
                open: 2652.0,
                high: 2655.0,
                low: 2651.0,
                close: 2654.0,
                volume: 10.0,
            })
            .collect();
        candle_db
            .save_candles_batch("XAUUSD", "m5", &bars, t0 + step * 5)
            .unwrap();

        let mut alt = mk_grade_a_signal(t0, 2650.0, None);
        alt.setup = "smc_a_sequence".to_string();
        let sig = mk_grade_a_signal(t0, 2650.0, Some(alt));

        let res1 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig,
            ltf_bars: &bars,
            live_bar: None,
            now_ms: t0,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: None,
        })
        .unwrap();
        assert!(res1.created);
        assert_eq!(res1.open_signal.as_ref().unwrap().status, "PENDING");

        bars.push(CandleBar {
            timestamp: t0 + step,
            open: 2651.0,
            high: 2672.0,
            low: 2649.5,
            close: 2671.0,
            volume: 12.0,
        });
        bars.push(CandleBar {
            timestamp: t0 + step * 2,
            open: 2671.0,
            high: 2682.0,
            low: 2669.0,
            close: 2681.0,
            volume: 14.0,
        });
        candle_db
            .save_candles_batch("XAUUSD", "m5", &bars[15..], t0 + step * 5)
            .unwrap();

        let res2 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig,
            ltf_bars: &bars,
            live_bar: None,
            now_ms: t0 + step * 2,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: None,
        })
        .unwrap();
        assert!(res2.open_signal.is_none());
        let closed_view = res2.display_signal.unwrap();
        assert_eq!(closed_view.record.status, "TP2_HIT");
        let summary = closed_view.snapshot_summary.unwrap();
        assert_eq!(summary.latest_milestone, "TP2_HIT");
        assert!(summary.captured_milestones.contains(&"TP1_HIT".to_string()));

        let cooldown_sig = mk_grade_a_signal(t0 + step * 4, 2650.1, None);
        let res3 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &cooldown_sig,
            ltf_bars: &bars,
            live_bar: None,
            now_ms: t0 + step * 4,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: None,
        })
        .unwrap();
        assert!(!res3.created);

        let all_listed = list_tracked_signals(
            &main_db,
            &ListTrackedSignalsFilter {
                source: Some("all".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(all_listed.signals.len(), 2);
    }

    #[test]
    fn test_evaluate_live_divergence_cancel_and_list_stats_scope() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let step = 300_000_i64;
        let bars = vec![CandleBar {
            timestamp: t0,
            open: 2652.0,
            high: 2655.0,
            low: 2651.0,
            close: 2654.0,
            volume: 10.0,
        }];
        candle_db
            .save_candles_batch("XAUUSD", "m5", &bars, t0 + step * 5)
            .unwrap();
        let sig = mk_grade_a_signal(t0, 2650.0, None);
        let created = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig,
            ltf_bars: &bars,
            live_bar: None,
            now_ms: t0,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: None,
        })
        .unwrap();
        let id = created.open_signal.unwrap().id;

        let spiked = LiveBarLike {
            timestamp: Some(t0 + step),
            time: None,
            open: 2795.0,
            high: 2805.0,
            low: 2790.0,
            close: 2800.0,
        };
        let res_spike = evaluate_live_signal_in_db(
            &main_db,
            Some(&candle_db),
            Some(&id),
            Some("XAUUSD"),
            Some("m5"),
            &spiked,
            t0 + step,
        )
        .unwrap()
        .unwrap();
        assert_eq!(res_spike.record.status, "PENDING");

        let cancelled = cancel_pending_signal_in_db(&main_db, &id, t0 + step).unwrap();
        assert_eq!(cancelled.record.status, "CANCELLED");
        assert!(cancel_pending_signal_in_db(&main_db, &id, t0 + step).is_err());

        let open_only = list_tracked_signals(
            &main_db,
            &ListTrackedSignalsFilter {
                status_group: Some("open".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(open_only.signals.len(), 0);
        assert_eq!(open_only.stats.cancelled_count, 1);
        assert_eq!(open_only.stats.total_signals, 1);
    }

    #[test]
    fn state_events_record_creation_and_transitions_without_duplicate_noop() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let step = 300_000_i64;
        let mut bars = vec![CandleBar {
            timestamp: t0,
            open: 2652.0,
            high: 2655.0,
            low: 2651.0,
            close: 2654.0,
            volume: 10.0,
        }];
        candle_db
            .save_candles_batch("XAUUSD", "m5", &bars, t0 + step * 5)
            .unwrap();
        let sig = mk_grade_a_signal(t0, 2650.0, None);

        // 1. Initial sync creates PENDING signal with signal_source = "gate" and 1 event (None -> PENDING).
        let res1 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig,
            ltf_bars: &bars,
            live_bar: None,
            now_ms: t0,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: Some(HistoricalCandleSource::Gate),
        })
        .unwrap();
        assert!(res1.created);
        let created = res1.open_signal.unwrap();
        assert_eq!(created.status, "PENDING");
        assert_eq!(created.signal_source.as_deref(), Some("gate"));
        assert_eq!(created.execution_source, None);
        assert_eq!(created.simulated_fill_price, None);
        assert_eq!(created.actual_fill_price, None);

        let events1 = list_signal_state_events(&main_db, &created.id).unwrap();
        assert_eq!(events1.len(), 1);
        assert_eq!(events1[0].from_status, None);
        assert_eq!(events1[0].to_status, "PENDING");
        assert_eq!(events1[0].source.as_deref(), Some("gate"));

        // 2. Re-sync at same status inserts 0 extra events.
        let res2 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig,
            ltf_bars: &bars,
            live_bar: None,
            now_ms: t0 + 10_000,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: Some(HistoricalCandleSource::Gate),
        })
        .unwrap();
        assert!(!res2.created);
        assert_eq!(res2.open_signal.as_ref().unwrap().status, "PENDING");
        let events2 = list_signal_state_events(&main_db, &created.id).unwrap();
        assert_eq!(events2.len(), 1);

        // 3. Price fills entry -> transitions PENDING -> ACTIVE, sets simulated_fill_price, leaves actual_fill_price = None.
        bars.push(CandleBar {
            timestamp: t0 + step,
            open: 2652.0,
            high: 2653.0,
            low: 2649.5,
            close: 2651.5,
            volume: 12.0,
        });
        let res3 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig,
            ltf_bars: &bars,
            live_bar: None,
            now_ms: t0 + step,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: Some(HistoricalCandleSource::Gate),
        })
        .unwrap();
        let active = res3.open_signal.unwrap();
        assert_eq!(active.status, "ACTIVE");
        assert_eq!(active.simulated_fill_price, active.entry_filled_price);
        assert!(active.simulated_fill_price.is_some());
        assert_eq!(active.actual_fill_price, None);
        assert_eq!(active.execution_source.as_deref(), Some("shadow"));

        let events3 = list_signal_state_events(&main_db, &created.id).unwrap();
        assert_eq!(events3.len(), 2);
        assert_eq!(events3[1].from_status.as_deref(), Some("PENDING"));
        assert_eq!(events3[1].to_status, "ACTIVE");

        // 4. Another no-op live tick at ACTIVE adds 0 extra events.
        let noop_live = LiveBarLike {
            timestamp: Some(t0 + step + 5_000),
            time: None,
            open: 2651.5,
            high: 2653.0,
            low: 2650.5,
            close: 2652.0,
        };
        let eval_res = evaluate_live_signal_in_db(
            &main_db,
            Some(&candle_db),
            Some(&created.id),
            Some("XAUUSD"),
            Some("m5"),
            &noop_live,
            t0 + step + 5_000,
        )
        .unwrap()
        .unwrap();
        assert_eq!(eval_res.record.status, "ACTIVE");
        assert_eq!(eval_res.record.actual_fill_price, None);
        assert_eq!(list_signal_state_events(&main_db, &created.id).unwrap().len(), 2);
    }

    #[test]
    fn link_execution_sets_actual_fill_computes_slippage_and_blocks_duplicate_order_id() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let step = 300_000_i64;
        let bars = vec![CandleBar {
            timestamp: t0,
            open: 2652.0,
            high: 2655.0,
            low: 2651.0,
            close: 2654.0,
            volume: 10.0,
        }];
        candle_db
            .save_candles_batch("XAUUSD", "m5", &bars, t0 + step * 5)
            .unwrap();

        let sig1 = mk_grade_a_signal(t0, 2650.0, None);
        let sig1_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig1,
            ltf_bars: &bars,
            live_bar: None,
            now_ms: t0,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: Some(HistoricalCandleSource::Gate),
        })
        .unwrap()
        .open_signal
        .unwrap()
        .id;

        // Invalid fills / venue rejected.
        for bad_px in [0.0, -10.0, f64::NAN, f64::INFINITY] {
            let err = link_execution_to_signal_in_db(
                &main_db,
                &sig1_id,
                &LinkExecutionInput {
                    execution_source: "mt5".to_string(),
                    execution_venue_order_id: "mt5-5511".to_string(),
                    actual_fill_price: bad_px,
                    mt5_ticket: Some(5511),
                    source_divergence_bps: None,
                    verified_by_broker: false,
                    now_ms: t0 + 1_000,
                },
            );
            assert!(err.is_err(), "expected error for fill {bad_px}");
        }
        assert!(link_execution_to_signal_in_db(
            &main_db,
            &sig1_id,
            &LinkExecutionInput {
                execution_source: "binance".to_string(),
                execution_venue_order_id: "bin-1".to_string(),
                actual_fill_price: 2650.40,
                mt5_ticket: None,
                source_divergence_bps: None,
                verified_by_broker: false,
                now_ms: t0 + 1_000,
            },
        )
        .is_err());

        // Valid MT5 link computes BUY slippage = +0.40 and sets dispatched_to_mt5 = true.
        let linked = link_execution_to_signal_in_db(
            &main_db,
            &sig1_id,
            &LinkExecutionInput {
                execution_source: "mt5".to_string(),
                execution_venue_order_id: "mt5-5511".to_string(),
                actual_fill_price: 2650.40,
                mt5_ticket: Some(5511),
                source_divergence_bps: Some(1.5),
                verified_by_broker: false,
                now_ms: t0 + 2_000,
            },
        )
        .unwrap();
        assert_eq!(linked.record.execution_source.as_deref(), Some("mt5"));
        assert_eq!(
            linked.record.execution_venue_order_id.as_deref(),
            Some("mt5-5511")
        );
        assert_eq!(linked.record.actual_fill_price, Some(2650.40));
        assert_eq!(linked.record.slippage_points, Some(0.4));
        assert_eq!(linked.record.source_divergence_bps, Some(1.5));
        assert_eq!(linked.record.mt5_ticket, Some(5511));
        assert!(linked.record.dispatched_to_mt5);

        let events = list_signal_state_events(&main_db, &sig1_id).unwrap();
        assert!(events
            .iter()
            .any(|e| e.reason.as_deref() == Some("execution_linked:mt5:mt5-5511")));

        // Cannot overwrite already-linked signal with a different venue order ID.
        let overwrite_err = link_execution_to_signal_in_db(
            &main_db,
            &sig1_id,
            &LinkExecutionInput {
                execution_source: "mt5".to_string(),
                execution_venue_order_id: "mt5-9999".to_string(),
                actual_fill_price: 2651.00,
                mt5_ticket: Some(9999),
                source_divergence_bps: None,
                verified_by_broker: false,
                now_ms: t0 + 3_000,
            },
        )
        .unwrap_err();
        assert!(overwrite_err.starts_with("CONFLICT:"), "got: {overwrite_err}");

        let split_unverified = get_signal_execution_breakdown(&main_db).unwrap();
        assert_eq!(split_unverified.live_linked_count, 0);
        assert_eq!(split_unverified.unverified_linked_count, 1);
        assert_eq!(split_unverified.shadow_only_count, 0);
        assert_eq!(split_unverified.avg_live_slippage_points, None);

        // Upgrade the same link to broker-verified so it enters verified live stats.
        link_execution_to_signal_in_db(
            &main_db,
            &sig1_id,
            &LinkExecutionInput {
                execution_source: "mt5".to_string(),
                execution_venue_order_id: "mt5-5511".to_string(),
                actual_fill_price: 2650.40,
                mt5_ticket: Some(5511),
                source_divergence_bps: Some(1.5),
                verified_by_broker: true,
                now_ms: t0 + 3_500,
            },
        )
        .unwrap();

        let split1 = get_signal_execution_breakdown(&main_db).unwrap();
        assert_eq!(split1.live_linked_count, 1);
        assert_eq!(split1.unverified_linked_count, 0);
        assert_eq!(split1.shadow_only_count, 0);
        assert_eq!(split1.avg_live_slippage_points, Some(0.4));

        // Create a second signal on EURUSD, fill it on candle (shadow only), and verify conflict on duplicate venue order ID.
        let mut sig2 = mk_grade_a_signal(t0 + step * 2, 1.0850, None);
        sig2.symbol = "EURUSD".to_string();
        sig2.stop_loss = 1.0800;
        sig2.take_profit1 = 1.0950;
        sig2.take_profit2 = 1.1000;
        let fill_bars = vec![
            CandleBar {
                timestamp: t0 + step * 2,
                open: 1.0860,
                high: 1.0870,
                low: 1.0855,
                close: 1.0865,
                volume: 10.0,
            },
            CandleBar {
                timestamp: t0 + step * 3,
                open: 1.0860,
                high: 1.0865,
                low: 1.0845,
                close: 1.0852,
                volume: 10.0,
            },
        ];
        let sig2_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "EURUSD",
            timeframe: "m5",
            signal: &sig2,
            ltf_bars: &fill_bars,
            live_bar: None,
            now_ms: t0 + step * 3,
            main_db: &main_db,
            candle_db: Some(&candle_db),
            candle_source: Some(HistoricalCandleSource::Gate),
        })
        .unwrap()
        .open_signal
        .unwrap()
        .id;

        let dup_err = link_execution_to_signal_in_db(
            &main_db,
            &sig2_id,
            &LinkExecutionInput {
                execution_source: "mt5".to_string(),
                execution_venue_order_id: "mt5-5511".to_string(),
                actual_fill_price: 1.0852,
                mt5_ticket: Some(5511),
                source_divergence_bps: None,
                verified_by_broker: false,
                now_ms: t0 + step * 3 + 1_000,
            },
        )
        .unwrap_err();
        assert!(dup_err.starts_with("CONFLICT:"), "got: {dup_err}");

        // Execution breakdown separates 1 live-linked vs 1 shadow-only.
        let split2 = get_signal_execution_breakdown(&main_db).unwrap();
        assert_eq!(split2.live_linked_count, 1);
        assert_eq!(split2.shadow_only_count, 1);
        assert_eq!(split2.avg_live_slippage_points, Some(0.4));

        // Filter by execution_source separates live vs shadow.
        let live_filtered = list_tracked_signals(
            &main_db,
            &ListTrackedSignalsFilter {
                execution_source: Some("live".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(live_filtered.signals.len(), 1);
        assert_eq!(live_filtered.signals[0].record.id, sig1_id);

        let shadow_filtered = list_tracked_signals(
            &main_db,
            &ListTrackedSignalsFilter {
                execution_source: Some("shadow".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(shadow_filtered.signals.len(), 1);
        assert_eq!(shadow_filtered.signals[0].record.id, sig2_id);
    }

    #[test]
    fn evaluate_live_skips_gate_when_signal_source_missing_or_unknown_and_uses_propr_strictly() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let step = 300_000_i64;

        // Seed a Gate bar at t0 + step with a wild close (2800.0) that triggers divergence if queried.
        let gate_bar = vec![CandleBar {
            timestamp: t0 + step,
            open: 2795.0,
            high: 2805.0,
            low: 2790.0,
            close: 2800.0,
            volume: 10.0,
        }];
        candle_db
            .save_candles_batch_for_source("XAUUSD", "m5", "gate", &gate_bar, t0 + step * 5)
            .unwrap();

        let fill_live_bar = LiveBarLike {
            timestamp: Some(t0 + step),
            time: None,
            open: 2652.0,
            high: 2653.0,
            low: 2649.5,
            close: 2651.5,
        };

        // Helper to insert a PENDING signal directly with an explicit signal_source value.
        let seed_signal = |id: &str, cbt: i64, signal_source: Option<&str>| {
            let sig = mk_grade_a_signal(cbt, 2650.0, None);
            let mut rec = build_record_from_signal(&sig, 2652.0, cbt, "live", None);
            rec.id = id.to_string();
            rec.signal_source = signal_source.map(str::to_string);
            main_db
                .with_conn(|conn| insert_signal_if_absent_on_conn(conn, &rec))
                .unwrap();
        };

        // 1. signal_source = None -> must skip Gate lookup and fill PENDING -> ACTIVE.
        seed_signal("sig_src_none", t0, None);
        let res_none = evaluate_live_signal_in_db(
            &main_db,
            Some(&candle_db),
            Some("sig_src_none"),
            Some("XAUUSD"),
            Some("m5"),
            &fill_live_bar,
            t0 + step,
        )
        .unwrap()
        .unwrap();
        assert_eq!(res_none.record.status, "ACTIVE");

        // 2. signal_source = "unknown" -> must skip Gate lookup and fill PENDING -> ACTIVE.
        seed_signal("sig_src_unknown", t0 + 1_000, Some("unknown"));
        let res_unk = evaluate_live_signal_in_db(
            &main_db,
            Some(&candle_db),
            Some("sig_src_unknown"),
            Some("XAUUSD"),
            Some("m5"),
            &fill_live_bar,
            t0 + step,
        )
        .unwrap()
        .unwrap();
        assert_eq!(res_unk.record.status, "ACTIVE");

        // 3. signal_source = "propr" with only Gate bar divergent -> skips Gate, fills PENDING -> ACTIVE.
        seed_signal("sig_src_propr_ok", t0 + 2_000, Some("propr"));
        let res_propr_ok = evaluate_live_signal_in_db(
            &main_db,
            Some(&candle_db),
            Some("sig_src_propr_ok"),
            Some("XAUUSD"),
            Some("m5"),
            &fill_live_bar,
            t0 + step,
        )
        .unwrap()
        .unwrap();
        assert_eq!(res_propr_ok.record.status, "ACTIVE");

        // 4. signal_source = "propr" with divergent Propr bar -> detects divergence, stays PENDING.
        candle_db
            .save_candles_batch_for_source("XAUUSD", "m5", "propr", &gate_bar, t0 + step * 5)
            .unwrap();
        seed_signal("sig_src_propr_div", t0 + 3_000, Some("propr"));
        let res_propr_div = evaluate_live_signal_in_db(
            &main_db,
            Some(&candle_db),
            Some("sig_src_propr_div"),
            Some("XAUUSD"),
            Some("m5"),
            &fill_live_bar,
            t0 + step,
        )
        .unwrap()
        .unwrap();
        assert_eq!(res_propr_div.record.status, "PENDING");
    }

    #[test]
    fn link_execution_idempotent_only_on_matching_venue_and_fill() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let t0 = 1_735_689_600_000_i64;
        let bars = vec![CandleBar {
            timestamp: t0,
            open: 2652.0,
            high: 2655.0,
            low: 2651.0,
            close: 2654.0,
            volume: 10.0,
        }];
        let sig = mk_grade_a_signal(t0, 2650.0, None);
        let sig_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig,
            ltf_bars: &bars,
            live_bar: None,
            now_ms: t0,
            main_db: &main_db,
            candle_db: None,
            candle_source: Some(HistoricalCandleSource::Gate),
        })
        .unwrap()
        .open_signal
        .unwrap()
        .id;

        let initial = link_execution_to_signal_in_db(
            &main_db,
            &sig_id,
            &LinkExecutionInput {
                execution_source: "mt5".to_string(),
                execution_venue_order_id: "mt5-5511".to_string(),
                actual_fill_price: 2650.40,
                mt5_ticket: Some(5511),
                source_divergence_bps: None,
                verified_by_broker: false,
                now_ms: t0 + 1_000,
            },
        )
        .unwrap();
        assert_eq!(initial.record.actual_fill_price, Some(2650.40));
        let event_count_after_link = list_signal_state_events(&main_db, &sig_id).unwrap().len();

        // Exact replay succeeds idempotently with 0 extra events.
        let replay = link_execution_to_signal_in_db(
            &main_db,
            &sig_id,
            &LinkExecutionInput {
                execution_source: "mt5".to_string(),
                execution_venue_order_id: "mt5-5511".to_string(),
                actual_fill_price: 2650.40,
                mt5_ticket: Some(5511),
                source_divergence_bps: None,
                verified_by_broker: false,
                now_ms: t0 + 2_000,
            },
        )
        .unwrap();
        assert_eq!(replay.record.actual_fill_price, Some(2650.40));
        assert!(!replay.verified_by_broker);
        assert_eq!(
            list_signal_state_events(&main_db, &sig_id).unwrap().len(),
            event_count_after_link
        );

        // Idempotent re-link with verified_by_broker=true upgrades verification status and appends event.
        let upgraded = link_execution_to_signal_in_db(
            &main_db,
            &sig_id,
            &LinkExecutionInput {
                execution_source: "mt5".to_string(),
                execution_venue_order_id: "mt5-5511".to_string(),
                actual_fill_price: 2650.40,
                mt5_ticket: Some(5511),
                source_divergence_bps: None,
                verified_by_broker: true,
                now_ms: t0 + 2_500,
            },
        )
        .unwrap();
        assert!(upgraded.verified_by_broker);
        assert_eq!(
            list_signal_state_events(&main_db, &sig_id).unwrap().len(),
            event_count_after_link + 1
        );
        assert!(is_signal_execution_verified_in_events(
            &list_signal_state_events(&main_db, &sig_id).unwrap()
        ));

        // Same order ID with different fill price -> CONFLICT.
        let diff_fill_err = link_execution_to_signal_in_db(
            &main_db,
            &sig_id,
            &LinkExecutionInput {
                execution_source: "mt5".to_string(),
                execution_venue_order_id: "mt5-5511".to_string(),
                actual_fill_price: 2650.90,
                mt5_ticket: Some(5511),
                source_divergence_bps: None,
                verified_by_broker: false,
                now_ms: t0 + 3_000,
            },
        )
        .unwrap_err();
        assert!(diff_fill_err.starts_with("CONFLICT:"), "got: {diff_fill_err}");

        // Same order ID with different venue -> CONFLICT.
        let diff_venue_err = link_execution_to_signal_in_db(
            &main_db,
            &sig_id,
            &LinkExecutionInput {
                execution_source: "propr".to_string(),
                execution_venue_order_id: "mt5-5511".to_string(),
                actual_fill_price: 2650.40,
                mt5_ticket: None,
                source_divergence_bps: None,
                verified_by_broker: false,
                now_ms: t0 + 4_000,
            },
        )
        .unwrap_err();
        assert!(diff_venue_err.starts_with("CONFLICT:"), "got: {diff_venue_err}");
    }
    #[test]
    fn broker_exit_is_scoped_idempotent_and_independent_of_signal_outcome() {
        use crate::db::broker_exit::reconcile_snapshots;
        use crate::mt5::worker::WorkerSnapshot;
        use serde_json::json;
        let db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let t = 1_736_164_800_000;
        let sig = mk_grade_a_signal(t, 2650.0, None);
        let record = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: "XAUUSD",
            timeframe: "m5",
            signal: &sig,
            ltf_bars: &[],
            live_bar: None,
            now_ms: t,
            main_db: &db,
            candle_db: None,
            candle_source: Some(HistoricalCandleSource::Propr),
        })
        .unwrap()
        .open_signal
        .unwrap();
        let input = LinkExecutionInput {
            execution_source: "propr".into(),
            execution_venue_order_id: "entry".into(),
            actual_fill_price: 2650.0,
            mt5_ticket: None,
            source_divergence_bps: None,
            verified_by_broker: true,
            now_ms: t + 1,
        };
        link_execution_for_account(&db, &record.id, &input, Some("A")).unwrap();
        assert!(link_execution_for_account(&db, &record.id, &input, Some("B")).is_err());
        let mt = WorkerSnapshot::default();
        let mut snap = json!({"selectedAccountId":"B","openPositions":[],
            "trades":[{"type":"open","orderId":"entry","positionId":"p","asset":"xyz:GOLD","accountId":"A","side":"buy"}],
            "closedPositions":[{"positionId":"p","asset":"xyz:GOLD","accountId":"A","status":"closed","realizedPnl":"-12"}]});
        reconcile_snapshots(&db, &mt, Some(&snap), t + 2).unwrap();
        assert_eq!(
            get_signal_execution_breakdown(&db).unwrap().live_win_rate,
            None
        );
        snap["selectedAccountId"] = json!("A");
        snap["openPositions"] = json!([{"positionId":"p"}]);
        reconcile_snapshots(&db, &mt, Some(&snap), t + 3).unwrap();
        assert_eq!(
            get_signal_execution_breakdown(&db).unwrap().live_win_rate,
            None
        );
        snap["openPositions"] = json!([]);
        db.with_conn(|conn| {
            conn.execute(
                "UPDATE trading_signals SET status='TP2_HIT' WHERE id=?1",
                [&record.id],
            )
            .map_err(|e| e.to_string())
        })
        .unwrap();
        for now in [t + 4, t + 5] {
            reconcile_snapshots(&db, &mt, Some(&snap), now).unwrap();
        }
        let stats = get_signal_execution_breakdown(&db).unwrap();
        assert_eq!(stats.live_win_rate, Some(0.0));
        assert_eq!(stats.signal_win_rate, Some(100.0));
        let events = list_signal_state_events(&db, &record.id).unwrap();
        assert_eq!(
            events
                .iter()
                .filter(|e| e
                    .reason
                    .as_deref()
                    .unwrap_or("")
                    .starts_with(EXECUTION_CLOSED_VERIFIED_PREFIX))
                .count(),
            1
        );
    }
}
