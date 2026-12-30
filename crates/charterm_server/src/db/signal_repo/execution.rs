use super::*;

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
