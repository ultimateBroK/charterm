use super::*;

pub fn append_audit_log(db: &MainDb, entry: &AuditLogEntry<'_>) -> Result<String, String> {
    let id = format!("aud_{}", generate_ulid(entry.created_at_ms));
    let response_raw = entry
        .response_json
        .map(serde_json::to_string)
        .transpose()
        .map_err(|e| e.to_string())?;
    db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO execution_audit_log (
                   id, idempotency_key, venue, account_id, symbol, side, order_kind,
                   quantity, requested_price, filled_price, filled_qty, status,
                   rail_blocked_reason, response_json, created_at_ms
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(params![
            id,
            entry.idempotency_key,
            entry.venue,
            entry.account_id,
            entry.symbol,
            entry.side,
            entry.order_kind,
            entry.quantity,
            entry.requested_price,
            entry.filled_price,
            entry.filled_qty,
            entry.status,
            entry.rail_blocked_reason,
            response_raw,
            entry.created_at_ms,
        ])
        .map_err(|e| e.to_string())?;
        Ok(id)
    })
}

pub fn list_recent_audit_logs(db: &MainDb, limit: usize) -> Result<Vec<Value>, String> {
    let clamped = i64::try_from(limit.clamp(1, 200)).unwrap_or(50);
    db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT id, idempotency_key, venue, account_id, symbol, side, order_kind,
                        quantity, requested_price, filled_price, filled_qty, status,
                        rail_blocked_reason, response_json, created_at_ms
                 FROM execution_audit_log
                 ORDER BY created_at_ms DESC, rowid DESC
                 LIMIT ?1",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![clamped], |r| {
                let raw_resp: Option<String> = r.get(13)?;
                let resp_val = raw_resp
                    .as_deref()
                    .and_then(|s| serde_json::from_str::<Value>(s).ok())
                    .unwrap_or(Value::Null);
                Ok(json!({
                    "id": r.get::<_, String>(0)?,
                    "idempotencyKey": r.get::<_, Option<String>>(1)?,
                    "venue": r.get::<_, String>(2)?,
                    "accountId": r.get::<_, String>(3)?,
                    "symbol": r.get::<_, String>(4)?,
                    "side": r.get::<_, String>(5)?,
                    "orderKind": r.get::<_, String>(6)?,
                    "quantity": r.get::<_, f64>(7)?,
                    "requestedPrice": r.get::<_, Option<f64>>(8)?,
                    "filledPrice": r.get::<_, Option<f64>>(9)?,
                    "filledQty": r.get::<_, Option<f64>>(10)?,
                    "status": r.get::<_, String>(11)?,
                    "railBlockedReason": r.get::<_, Option<String>>(12)?,
                    "responseJson": resp_val,
                    "createdAtMs": r.get::<_, i64>(14)?,
                }))
            })
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    })
}
