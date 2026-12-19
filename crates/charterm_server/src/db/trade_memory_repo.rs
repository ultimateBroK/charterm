use crate::db::main_db::MainDb;
use rusqlite::{params, types::Value as SqlValue};
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicU64, Ordering};

static MEMORY_ID_SEQ: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TradeMemoryRecord {
    pub id: String,
    pub symbol: String,
    pub timeframe: String,
    pub direction: String,
    pub entry_price: f64,
    pub stop_loss: f64,
    pub take_profit: f64,
    pub status: String,
    pub pnl_pips: Option<f64>,
    pub pnl_rr: Option<f64>,
    pub session: Option<String>,
    pub pattern: Option<String>,
    pub setup_reason: Option<String>,
    pub outcome_reason: Option<String>,
    pub lesson: Option<String>,
    pub created_at: String,
    pub evaluated_at: Option<String>,
}

#[derive(Debug, Clone)]
pub struct TradeMemoryInsert {
    pub symbol: String,
    pub timeframe: String,
    pub direction: String,
    pub entry_price: f64,
    pub stop_loss: f64,
    pub take_profit: f64,
    pub session: Option<String>,
    pub pattern: Option<String>,
    pub setup_reason: Option<String>,
}

pub fn row_to_record(row: &rusqlite::Row<'_>) -> rusqlite::Result<TradeMemoryRecord> {
    Ok(TradeMemoryRecord {
        id: row.get(0)?,
        symbol: row.get(1)?,
        timeframe: row.get(2)?,
        direction: row.get(3)?,
        entry_price: row.get(4)?,
        stop_loss: row.get(5)?,
        take_profit: row.get(6)?,
        status: row.get(7)?,
        pnl_pips: row.get(8)?,
        pnl_rr: row.get(9)?,
        session: row.get(10)?,
        pattern: row.get(11)?,
        setup_reason: row.get(12)?,
        outcome_reason: row.get(13)?,
        lesson: row.get(14)?,
        created_at: row.get(15)?,
        evaluated_at: row.get(16)?,
    })
}

pub fn list_trade_memories(
    db: &MainDb,
    symbol: Option<&str>,
    status: Option<&str>,
    limit: usize,
) -> Result<Vec<TradeMemoryRecord>, String> {
    query_memories(db, symbol, status, limit.clamp(1, 200) as i64)
}

// Take a single snapshot before any asynchronous work changes membership.
pub fn pending_memories(db: &MainDb) -> Result<Vec<TradeMemoryRecord>, String> {
    query_memories(db, None, Some("PENDING"), -1)
}

fn query_memories(
    db: &MainDb,
    symbol: Option<&str>,
    status: Option<&str>,
    lim: i64,
) -> Result<Vec<TradeMemoryRecord>, String> {
    let sym_clean = symbol
        .map(|s| s.trim().to_ascii_uppercase())
        .filter(|s| !s.is_empty());
    let status_clean = status
        .map(|s| s.trim().to_ascii_uppercase())
        .filter(|s| !s.is_empty());

    db.with_conn(|conn| {
        let mut clauses: Vec<&str> = Vec::new();
        let mut bind_vals: Vec<SqlValue> = Vec::new();
        if let Some(s) = sym_clean {
            clauses.push("UPPER(symbol) = ?");
            bind_vals.push(SqlValue::Text(s));
        }
        if let Some(st) = status_clean {
            clauses.push("UPPER(status) = ?");
            bind_vals.push(SqlValue::Text(st));
        }
        let where_sql = if clauses.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", clauses.join(" AND "))
        };
        bind_vals.push(SqlValue::Integer(lim));
        let sql = format!(
            "SELECT id, symbol, timeframe, direction, entry_price, stop_loss, take_profit,
                    status, pnl_pips, pnl_rr, session, pattern, setup_reason, outcome_reason,
                    lesson, created_at, evaluated_at
             FROM trade_memories
             {where_sql}
             ORDER BY created_at DESC
             LIMIT ?"
        );
        let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(rusqlite::params_from_iter(bind_vals.iter()), row_to_record)
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    })
}

pub fn insert_trade_memory(
    db: &MainDb,
    input: &TradeMemoryInsert,
) -> Result<TradeMemoryRecord, String> {
    let now_ms = chrono::Utc::now().timestamp_millis();
    let seq = MEMORY_ID_SEQ.fetch_add(1, Ordering::Relaxed);
    let id = format!("tm_{now_ms}_{seq}");
    let created_at = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    let sym = input.symbol.trim().to_ascii_uppercase();
    let tf = if input.timeframe.trim().is_empty() {
        "m15".into()
    } else {
        input.timeframe.trim().to_ascii_lowercase()
    };
    let dir = if input.direction.trim().eq_ignore_ascii_case("SELL") {
        "SELL".into()
    } else {
        "BUY".into()
    };

    db.with_conn(|conn| {
        conn.execute(
            "INSERT INTO trade_memories (
               id, symbol, timeframe, direction, entry_price, stop_loss, take_profit,
               status, pnl_pips, pnl_rr, session, pattern, setup_reason,
               outcome_reason, lesson, created_at, evaluated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'PENDING', NULL, NULL, ?8, ?9, ?10, NULL, NULL, ?11, NULL)",
            params![
                id,
                sym,
                tf,
                dir,
                input.entry_price,
                input.stop_loss,
                input.take_profit,
                input.session.as_deref(),
                input.pattern.as_deref(),
                input.setup_reason.as_deref(),
                created_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(TradeMemoryRecord {
            id,
            symbol: sym,
            timeframe: tf,
            direction: dir,
            entry_price: input.entry_price,
            stop_loss: input.stop_loss,
            take_profit: input.take_profit,
            status: "PENDING".into(),
            pnl_pips: None,
            pnl_rr: None,
            session: input.session.clone(),
            pattern: input.pattern.clone(),
            setup_reason: input.setup_reason.clone(),
            outcome_reason: None,
            lesson: None,
            created_at,
            evaluated_at: None,
        })
    })
}

#[allow(clippy::too_many_arguments)]
pub fn update_trade_memory_evaluation(
    db: &MainDb,
    id: &str,
    status: &str,
    pnl_pips: f64,
    pnl_rr: f64,
    outcome_reason: &str,
    lesson: &str,
    evaluated_at: &str,
) -> Result<(), String> {
    db.with_conn(|conn| {
        let changed = conn.execute(
            "UPDATE trade_memories
             SET status = ?1, pnl_pips = ?2, pnl_rr = ?3, outcome_reason = ?4, lesson = ?5, evaluated_at = ?6
             WHERE id = ?7 AND status = 'PENDING'",
            params![status, pnl_pips, pnl_rr, outcome_reason, lesson, evaluated_at, id],
        )
        .map_err(|e| e.to_string())?;
        if changed != 1 {
            return Err("Trade memory no longer pending".into());
        }
        Ok(())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trade_memory_repo_roundtrips_and_never_seeds_empty_by_default() {
        let drizzle_dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let db = MainDb::open_in_memory(&drizzle_dir).expect("main db");
        assert!(list_trade_memories(&db, Some("XAUUSD"), None, 10)
            .unwrap()
            .is_empty());

        let rec = TradeMemoryInsert {
            symbol: "XAUUSD".into(),
            timeframe: "m15".into(),
            direction: "BUY".into(),
            entry_price: 2650.0,
            stop_loss: 2642.0,
            take_profit: 2666.0,
            session: Some("NY_AM".into()),
            pattern: Some("NY_AM_JUDAS_SWEEP".into()),
            setup_reason: Some("Liquidity sweep + M15 FVG".into()),
        };
        let saved = insert_trade_memory(&db, &rec).unwrap();
        assert!(saved.id.starts_with("tm_"));
        assert_eq!(saved.status, "PENDING");

        let fetched = list_trade_memories(&db, Some("XAUUSD"), Some("PENDING"), 10).unwrap();
        assert_eq!(fetched.len(), 1);
        assert_eq!(fetched[0].entry_price, 2650.0);

        update_trade_memory_evaluation(
            &db,
            &saved.id,
            "TP_HIT",
            160.0,
            2.0,
            "Matched M15 candle high >= TP",
            "Hold winners to HTF draw on liquidity.",
            "2026-12-13T08:00:00Z",
        )
        .unwrap();
        let updated = list_trade_memories(&db, Some("XAUUSD"), None, 10).unwrap();
        assert_eq!(updated[0].status, "TP_HIT");
        assert_eq!(updated[0].pnl_rr, Some(2.0));
        assert!(
            update_trade_memory_evaluation(&db, &saved.id, "EXPIRED", 0., 0., "", "", "").is_err()
        );
        for _ in 0..205 {
            insert_trade_memory(&db, &rec).unwrap();
        }
        assert_eq!(pending_memories(&db).unwrap().len(), 205);
    }
}
