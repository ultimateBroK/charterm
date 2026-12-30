use super::*;

pub fn normalize_idempotency_key(raw: Option<&str>) -> Result<Option<String>, String> {
    let Some(s) = raw else {
        return Ok(None);
    };
    let trimmed = s.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.len() > MAX_IDEMPOTENCY_KEY_LEN {
        return Err(format!(
            "Idempotency key exceeds maximum length ({MAX_IDEMPOTENCY_KEY_LEN} chars)"
        ));
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err("Idempotency key must not contain control characters".to_string());
    }
    Ok(Some(trimmed.to_string()))
}

fn norm_f64_for_hash(v: f64) -> String {
    if !v.is_finite() {
        return "NON_FINITE".to_string();
    }
    let clean = if v == 0.0 { 0.0 } else { v };
    format!("{clean:.12}")
}

#[allow(clippy::too_many_arguments)]
pub fn canonical_order_request_hash(
    account_id: &str,
    symbol: &str,
    order_kind: &str,
    side: &str,
    quantity: f64,
    limit_price: Option<f64>,
    time_in_force: Option<&str>,
    reduce_only: bool,
    close_position: bool,
    position_side: Option<&str>,
    position_id: Option<&str>,
    conditional_legs: &[ProprConditionalLegInput],
) -> String {
    let mut legs_canon: Vec<(String, String, Option<String>, String)> = conditional_legs
        .iter()
        .map(|leg| {
            (
                leg.kind.trim().to_ascii_lowercase(),
                norm_f64_for_hash(leg.trigger_price),
                leg.limit_price.map(norm_f64_for_hash),
                norm_f64_for_hash(leg.quantity),
            )
        })
        .collect();
    legs_canon.sort();
    let legs_json: Vec<Value> = legs_canon
        .into_iter()
        .map(|(kind, trigger_price, limit_price, quantity)| {
            json!({
                "kind": kind,
                "triggerPrice": trigger_price,
                "limitPrice": limit_price,
                "quantity": quantity,
            })
        })
        .collect();
    let canonical = json!({
        "accountId": account_id.trim(),
        "symbol": symbol.trim().to_ascii_uppercase(),
        "orderKind": order_kind.trim().to_ascii_lowercase(),
        "side": side.trim().to_ascii_lowercase(),
        "quantity": norm_f64_for_hash(quantity),
        "limitPrice": limit_price.map(norm_f64_for_hash),
        "timeInForce": time_in_force
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.to_ascii_lowercase()),
        "reduceOnly": reduce_only,
        "closePosition": close_position,
        "positionSide": position_side
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.to_ascii_lowercase()),
        "positionId": position_id
            .map(str::trim)
            .filter(|s| !s.is_empty()),
        "conditionalLegs": legs_json,
    });
    sha256_hex(canonical.to_string().as_bytes())
}

pub fn lookup_idempotency_key(
    db: &MainDb,
    key: &str,
    request_hash: &str,
    now_ms: i64,
) -> Result<IdempotencyLookup, String> {
    let row: Option<(String, i64, String, i64)> = db.with_conn(|conn| {
        let mut stmt = conn
            .prepare_cached(
                "SELECT request_hash, status_code, response_json, expires_at_ms
                 FROM execution_idempotency_keys WHERE key = ?1",
            )
            .map_err(|e| e.to_string())?;
        stmt.query_row(params![key], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))
        })
        .optional()
        .map_err(|e| e.to_string())
    })?;

    let Some((stored_hash, status_code, response_raw, expires_at_ms)) = row else {
        return Ok(IdempotencyLookup::Miss);
    };
    if expires_at_ms <= now_ms {
        return Ok(IdempotencyLookup::Miss);
    }
    if constant_time_eq(stored_hash.as_bytes(), request_hash.as_bytes()) {
        if status_code == IDEMPOTENCY_IN_PROGRESS_STATUS {
            return Ok(IdempotencyLookup::Miss);
        }
        let response_json = serde_json::from_str::<Value>(&response_raw)
            .unwrap_or_else(|_| json!({ "raw": response_raw }));
        let code = u16::try_from(status_code).unwrap_or(200);
        Ok(IdempotencyLookup::Replay {
            status_code: code,
            response_json,
        })
    } else {
        Ok(IdempotencyLookup::Conflict { stored_hash })
    }
}

pub fn reserve_idempotency_key(
    db: &MainDb,
    key: &str,
    request_hash: &str,
    now_ms: i64,
    ttl_ms: i64,
) -> Result<IdempotencyReservation, String> {
    let safe_ttl = ttl_ms.max(1_000);
    let expires_at_ms = now_ms.saturating_add(safe_ttl);
    db.with_conn(|conn| {
        conn.execute_batch("BEGIN IMMEDIATE")
            .map_err(|e| e.to_string())?;
        let res = (|| -> Result<IdempotencyReservation, String> {
            {
                let mut prune = conn
                    .prepare_cached("DELETE FROM execution_idempotency_keys WHERE expires_at_ms <= ?1")
                    .map_err(|e| e.to_string())?;
                prune.execute(params![now_ms]).map_err(|e| e.to_string())?;
            }
            let inserted = {
                let mut ins = conn
                    .prepare_cached(
                        "INSERT OR IGNORE INTO execution_idempotency_keys
                         (key, request_hash, status_code, response_json, created_at_ms, expires_at_ms)
                         VALUES (?1, ?2, ?3, '{}', ?4, ?5)",
                    )
                    .map_err(|e| e.to_string())?;
                ins.execute(params![
                    key,
                    request_hash,
                    IDEMPOTENCY_IN_PROGRESS_STATUS,
                    now_ms,
                    expires_at_ms
                ])
                .map_err(|e| e.to_string())?
            };
            if inserted == 1 {
                return Ok(IdempotencyReservation::Reserved);
            }
            let row: Option<(String, i64, String)> = {
                let mut sel = conn
                    .prepare_cached(
                        "SELECT request_hash, status_code, response_json
                         FROM execution_idempotency_keys WHERE key = ?1",
                    )
                    .map_err(|e| e.to_string())?;
                sel.query_row(params![key], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
                    .optional()
                    .map_err(|e| e.to_string())?
            };
            let Some((stored_hash, status_code, response_raw)) = row else {
                return Err("Idempotency reservation vanished inside transaction".to_string());
            };
            if !constant_time_eq(stored_hash.as_bytes(), request_hash.as_bytes()) {
                return Ok(IdempotencyReservation::Conflict { stored_hash });
            }
            if status_code == IDEMPOTENCY_IN_PROGRESS_STATUS {
                return Ok(IdempotencyReservation::InProgress);
            }
            let response_json = serde_json::from_str::<Value>(&response_raw)
                .unwrap_or_else(|_| json!({ "raw": response_raw }));
            let code = u16::try_from(status_code).unwrap_or(200);
            Ok(IdempotencyReservation::Replay {
                status_code: code,
                response_json,
            })
        })();
        match res {
            Ok(val) => {
                conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;
                Ok(val)
            }
            Err(err) => {
                let _ = conn.execute_batch("ROLLBACK");
                Err(err)
            }
        }
    })
}

pub fn release_idempotency_key(db: &MainDb, key: &str, request_hash: &str) -> Result<(), String> {
    db.with_conn(|conn| {
        let mut del = conn
            .prepare_cached(
                "DELETE FROM execution_idempotency_keys
                 WHERE key = ?1 AND request_hash = ?2 AND status_code = ?3",
            )
            .map_err(|e| e.to_string())?;
        del.execute(params![key, request_hash, IDEMPOTENCY_IN_PROGRESS_STATUS])
            .map_err(|e| e.to_string())?;
        Ok(())
    })
}

pub fn store_idempotency_key(
    db: &MainDb,
    key: &str,
    request_hash: &str,
    status_code: u16,
    response_json: &Value,
    now_ms: i64,
    ttl_ms: i64,
) -> Result<(), String> {
    let safe_ttl = ttl_ms.max(1_000);
    let expires_at_ms = now_ms.saturating_add(safe_ttl);
    let raw_json = serde_json::to_string(response_json).map_err(|e| e.to_string())?;
    db.with_conn(|conn| {
        conn.execute_batch("BEGIN IMMEDIATE")
            .map_err(|e| e.to_string())?;
        let res = (|| -> Result<(), String> {
            {
                let mut prune = conn
                    .prepare_cached("DELETE FROM execution_idempotency_keys WHERE expires_at_ms <= ?1")
                    .map_err(|e| e.to_string())?;
                prune.execute(params![now_ms]).map_err(|e| e.to_string())?;
            }
            let updated = {
                let mut upd = conn
                    .prepare_cached(
                        "UPDATE execution_idempotency_keys
                         SET status_code = ?3, response_json = ?4, created_at_ms = ?5, expires_at_ms = ?6
                         WHERE key = ?1 AND request_hash = ?2",
                    )
                    .map_err(|e| e.to_string())?;
                upd.execute(params![
                    key,
                    request_hash,
                    i64::from(status_code),
                    raw_json,
                    now_ms,
                    expires_at_ms
                ])
                .map_err(|e| e.to_string())?
            };
            if updated == 1 {
                return Ok(());
            }
            let inserted = {
                let mut ins = conn
                    .prepare_cached(
                        "INSERT OR IGNORE INTO execution_idempotency_keys
                         (key, request_hash, status_code, response_json, created_at_ms, expires_at_ms)
                         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                    )
                    .map_err(|e| e.to_string())?;
                ins.execute(params![
                    key,
                    request_hash,
                    i64::from(status_code),
                    raw_json,
                    now_ms,
                    expires_at_ms
                ])
                .map_err(|e| e.to_string())?
            };
            if inserted == 0 {
                return Err(format!(
                    "Idempotency key '{key}' hash mismatch: refusing to overwrite"
                ));
            }
            Ok(())
        })();
        match res {
            Ok(()) => conn.execute_batch("COMMIT").map_err(|e| e.to_string()),
            Err(err) => {
                let _ = conn.execute_batch("ROLLBACK");
                Err(err)
            }
        }
    })
}
