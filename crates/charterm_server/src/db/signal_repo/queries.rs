use super::*;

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

pub(super) fn map_row(row: &Row<'_>) -> rusqlite::Result<TrackedSignalRecord> {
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
