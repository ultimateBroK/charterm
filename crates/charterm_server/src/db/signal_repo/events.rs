use super::*;

pub(super) fn event_bar_time_ms(rec: &TrackedSignalRecord) -> Option<i64> {
    rec.hit_time
        .as_deref()
        .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
        .map(|dt| dt.timestamp_millis())
        .filter(|t| *t > 0)
        .or(rec.tp1_hit_at)
        .or(rec.entry_filled_at)
        .or(Some(rec.confirmed_bar_time))
}

pub(in crate::db) fn build_state_event(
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

pub(in crate::db) fn insert_state_event_on_conn(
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

fn verified_signal_ids(main_db: &MainDb, prefix: &str) -> Result<HashSet<String>, String> {
    main_db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT DISTINCT signal_id
                 FROM signal_state_events
                 WHERE reason LIKE ?1",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([format!("{prefix}%")], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<HashSet<_>, _>>()
            .map_err(|e| e.to_string())
    })
}

pub fn list_broker_verified_signal_ids(main_db: &MainDb) -> Result<HashSet<String>, String> {
    verified_signal_ids(main_db, EXECUTION_LINKED_VERIFIED_PREFIX)
}

pub fn list_broker_closed_verified_signal_ids(main_db: &MainDb) -> Result<HashSet<String>, String> {
    verified_signal_ids(main_db, EXECUTION_CLOSED_VERIFIED_PREFIX)
}
