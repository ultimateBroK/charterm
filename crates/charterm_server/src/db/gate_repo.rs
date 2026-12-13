use crate::db::main_db::MainDb;
use crate::gate::GateAccountSnapshot;
use serde::{Deserialize, Serialize};

const BUCKET_WINDOW_MS: i64 = 300_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GateEquityPoint {
    pub recorded_at: i64,
    pub total_usdt: f64,
    pub total_btc: f64,
    pub unrealized_pnl_usdt: f64,
    pub stocks_equity_usdt: f64,
    pub earn_usdt: f64,
    pub spot_usdt: f64,
    pub futures_usdt: f64,
    pub today_pnl_usdt: f64,
    pub cumulative_dividends_usdt: f64,
}

pub fn record_gate_equity_snapshot(db: &MainDb, snap: &GateAccountSnapshot) -> Result<(), String> {
    if snap.stale {
        return Ok(());
    }
    let recorded_at = if snap.fetched_at > 0 {
        snap.fetched_at
    } else {
        chrono::Utc::now().timestamp_millis()
    };
    let bucket_minute = recorded_at / BUCKET_WINDOW_MS;
    let m = &snap.metrics;
    db.with_conn(|conn| {
        conn.execute(
            "INSERT INTO gate_equity_snapshots (
               account_uid, recorded_at, bucket_minute, total_usdt, total_btc,
               unrealized_pnl_usdt, stocks_equity_usdt, earn_usdt, spot_usdt,
               futures_usdt, today_pnl_usdt, cumulative_dividends_usdt
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
             ON CONFLICT(account_uid, bucket_minute) DO UPDATE SET
               recorded_at = excluded.recorded_at,
               total_usdt = excluded.total_usdt,
               total_btc = excluded.total_btc,
               unrealized_pnl_usdt = excluded.unrealized_pnl_usdt,
               stocks_equity_usdt = excluded.stocks_equity_usdt,
               earn_usdt = excluded.earn_usdt,
               spot_usdt = excluded.spot_usdt,
               futures_usdt = excluded.futures_usdt,
               today_pnl_usdt = excluded.today_pnl_usdt,
               cumulative_dividends_usdt = excluded.cumulative_dividends_usdt",
            rusqlite::params![
                snap.account_uid,
                recorded_at,
                bucket_minute,
                m.total_nav_usdt,
                m.total_nav_btc,
                m.unrealized_pnl_usdt,
                m.stocks_equity_usdt,
                m.earn_total_usdt,
                m.spot_total_usdt,
                m.futures_total_usdt,
                m.today_pnl_usdt,
                m.total_dividends_usdt,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    })
}

fn cutoff_for_range(range: &str, now_ms: i64) -> i64 {
    match range {
        "24h" => now_ms - 24 * 3_600_000,
        "7d" => now_ms - 7 * 24 * 3_600_000,
        "30d" => now_ms - 30 * 24 * 3_600_000,
        _ => 0,
    }
}

pub fn list_gate_equity_snapshots(
    db: &MainDb,
    account_uid: i64,
    range: &str,
) -> Result<Vec<GateEquityPoint>, String> {
    let since_ms = cutoff_for_range(range, chrono::Utc::now().timestamp_millis());
    db.with_conn(|conn| {
        let map_row = |row: &rusqlite::Row| -> rusqlite::Result<GateEquityPoint> {
            Ok(GateEquityPoint {
                recorded_at: row.get(0)?,
                total_usdt: row.get(1)?,
                total_btc: row.get(2)?,
                unrealized_pnl_usdt: row.get(3)?,
                stocks_equity_usdt: row.get(4)?,
                earn_usdt: row.get(5)?,
                spot_usdt: row.get(6)?,
                futures_usdt: row.get(7)?,
                today_pnl_usdt: row.get(8)?,
                cumulative_dividends_usdt: row.get(9)?,
            })
        };
        if account_uid > 0 {
            let mut stmt = conn
                .prepare(
                    "SELECT recorded_at, total_usdt, total_btc, unrealized_pnl_usdt,
                            stocks_equity_usdt, earn_usdt, spot_usdt, futures_usdt,
                            today_pnl_usdt, cumulative_dividends_usdt
                     FROM gate_equity_snapshots
                     WHERE account_uid = ?1 AND recorded_at >= ?2
                     ORDER BY recorded_at ASC
                     LIMIT 2000",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(rusqlite::params![account_uid, since_ms], map_row)
                .map_err(|e| e.to_string())?;
            rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
        } else {
            let mut stmt = conn
                .prepare(
                    "SELECT recorded_at, total_usdt, total_btc, unrealized_pnl_usdt,
                            stocks_equity_usdt, earn_usdt, spot_usdt, futures_usdt,
                            today_pnl_usdt, cumulative_dividends_usdt
                     FROM gate_equity_snapshots
                     WHERE recorded_at >= ?1
                     ORDER BY recorded_at ASC
                     LIMIT 2000",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(rusqlite::params![since_ms], map_row)
                .map_err(|e| e.to_string())?;
            rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::gate::GateAccountMetrics;
    use std::path::Path;

    #[test]
    fn test_gate_equity_bucket_upsert_and_uid_range_filter() {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let db = MainDb::open_in_memory(&drizzle_dir).unwrap();
        let now_ms = chrono::Utc::now().timestamp_millis();
        let base_bucket = (now_ms / 300_000) * 300_000;

        let s1 = GateAccountSnapshot {
            account_uid: 101,
            fetched_at: base_bucket + 10_000,
            stale: false,
            metrics: GateAccountMetrics {
                total_nav_usdt: 5000.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let s2 = GateAccountSnapshot {
            account_uid: 101,
            fetched_at: base_bucket + 120_000,
            stale: false,
            metrics: GateAccountMetrics {
                total_nav_usdt: 5150.0,
                ..Default::default()
            },
            ..Default::default()
        };
        record_gate_equity_snapshot(&db, &s1).unwrap();
        record_gate_equity_snapshot(&db, &s2).unwrap();

        let rows = list_gate_equity_snapshots(&db, 101, "24h").unwrap();
        assert_eq!(rows.len(), 1);
        assert!((rows[0].total_usdt - 5150.0).abs() < 1e-6);
    }
}
