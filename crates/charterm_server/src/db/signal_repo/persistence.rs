use super::*;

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

pub(super) fn persist_signal_update_with_event(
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

pub(super) fn insert_signal_if_absent_on_conn(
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

pub(super) fn insert_and_advance_signal_with_events(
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
