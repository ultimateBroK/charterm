use chrono::{DateTime, Datelike, Timelike, Weekday};
use parking_lot::Mutex;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::Path;

const MIN_VALID_TS_MS: i64 = 946_684_800_000; // 2000-01-01T00:00:00Z

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CandleBar {
    pub timestamp: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CandleBounds {
    pub earliest_ts: i64,
    pub latest_ts: i64,
    pub count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CandleSeriesStat {
    pub symbol: String,
    pub timeframe: String,
    pub count: usize,
    pub earliest_ts: i64,
    pub latest_ts: i64,
}

pub struct CandleDb {
    conn: Mutex<Connection>,
}

pub fn normalize_timeframe(tf: &str) -> String {
    let clean = tf.trim().to_lowercase();
    let bytes = clean.as_bytes();
    if bytes.len() >= 2 && bytes.iter().take(bytes.len() - 1).all(|b| b.is_ascii_digit()) {
        let last = bytes[bytes.len() - 1] as char;
        if matches!(last, 'm' | 'h' | 'd' | 'w') {
            let num = &clean[..clean.len() - 1];
            return format!("{}{}", last, num);
        }
    }
    clean
}

pub fn timeframe_ms(canon_tf: &str) -> i64 {
    match canon_tf {
        "m1" => 60_000,
        "m2" => 120_000,
        "m3" => 180_000,
        "m5" => 300_000,
        "m10" => 600_000,
        "m15" => 900_000,
        "m30" => 1_800_000,
        "m45" => 2_700_000,
        "h1" => 3_600_000,
        "h2" => 7_200_000,
        "h3" => 10_800_000,
        "h4" => 14_400_000,
        "h8" => 28_800_000,
        "h12" => 43_200_000,
        "d1" => 86_400_000,
        "w1" => 604_800_000,
        "mn" => 2_592_000_000,
        _ => 60_000,
    }
}

fn is_crypto_symbol(sym: &str) -> bool {
    let u = sym.trim().to_uppercase();
    u.starts_with("BTC") || u.starts_with("ETH") || u.ends_with("USDT")
}

/// Returns true during US EDT (second Sunday of March 07:00 UTC to first Sunday of November 06:00 UTC).
fn is_us_edt(utc: DateTime<chrono::Utc>) -> bool {
    let year = utc.year();
    let march_start = chrono::NaiveDate::from_ymd_opt(year, 3, 8).unwrap();
    let march_dst_day = 8 + ((7 - march_start.weekday().num_days_from_sunday()) % 7);
    let dst_start = chrono::NaiveDate::from_ymd_opt(year, 3, march_dst_day)
        .unwrap()
        .and_hms_opt(7, 0, 0)
        .unwrap()
        .and_utc();

    let nov_start = chrono::NaiveDate::from_ymd_opt(year, 11, 1).unwrap();
    let nov_dst_day = 1 + ((7 - nov_start.weekday().num_days_from_sunday()) % 7);
    let dst_end = chrono::NaiveDate::from_ymd_opt(year, 11, nov_dst_day)
        .unwrap()
        .and_hms_opt(6, 0, 0)
        .unwrap()
        .and_utc();

    utc >= dst_start && utc < dst_end
}

fn ny_rollover_utc_hour(ts_ms: i64) -> u32 {
    if let Some(dt) = DateTime::from_timestamp_millis(ts_ms) {
        if is_us_edt(dt) { 21 } else { 22 }
    } else {
        22
    }
}

pub fn is_canonical_session_bar(ts_ms: i64, timeframe: &str, symbol: &str) -> bool {
    let canon_tf = normalize_timeframe(timeframe);
    let Some(dt) = DateTime::from_timestamp_millis(ts_ms) else {
        return true;
    };
    let utc_hour = dt.hour();
    let crypto = is_crypto_symbol(symbol);
    match canon_tf.as_str() {
        "h4" => {
            if crypto {
                utc_hour % 4 == 0
            } else {
                let rollover = ny_rollover_utc_hour(ts_ms);
                (utc_hour + 24 - rollover) % 4 == 0
            }
        }
        "d1" => {
            if crypto {
                utc_hour == 0
            } else {
                utc_hour == ny_rollover_utc_hour(ts_ms)
            }
        }
        _ => true,
    }
}

fn is_hard_closed_at(symbol: &str, at_ms: i64) -> bool {
    if is_crypto_symbol(symbol) {
        return false;
    }
    let Some(dt) = DateTime::from_timestamp_millis(at_ms) else {
        return false;
    };
    let rollover_hour = ny_rollover_utc_hour(at_ms);
    match dt.weekday() {
        Weekday::Sat => true,
        Weekday::Fri => dt.hour() >= rollover_hour,
        Weekday::Sun => dt.hour() < rollover_hour,
        _ => false,
    }
}

pub fn is_candle_interval_hard_closed(symbol: &str, bar_start_ms: i64, step_ms: i64) -> bool {
    if is_crypto_symbol(symbol) || step_ms > 14_400_000 {
        return false;
    }
    let end_ms = bar_start_ms + step_ms - 1_000;
    let mid_ms = bar_start_ms + step_ms / 2;
    is_hard_closed_at(symbol, bar_start_ms)
        && is_hard_closed_at(symbol, mid_ms)
        && is_hard_closed_at(symbol, end_ms)
}

fn should_replace_overlapping_bar(
    prev_ts: i64,
    prev_vol: f64,
    curr_ts: i64,
    curr_vol: f64,
    canon_tf: &str,
    symbol: &str,
) -> bool {
    if canon_tf == "h4" || canon_tf == "d1" {
        let prev_can = is_canonical_session_bar(prev_ts, canon_tf, symbol);
        let curr_can = is_canonical_session_bar(curr_ts, canon_tf, symbol);
        if !prev_can && curr_can {
            return true;
        }
        if prev_can && !curr_can {
            return false;
        }
    }
    curr_vol > prev_vol
}

fn init_candle_schema(conn: Connection, sanitize: bool) -> Result<CandleDb, String> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA busy_timeout = 5000;
         PRAGMA page_size = 4096;
         PRAGMA cache_size = -8000;
         PRAGMA journal_size_limit = 33554432;
         CREATE TABLE IF NOT EXISTS historical_candles (
            symbol TEXT NOT NULL,
            timeframe TEXT NOT NULL,
            timestamp INTEGER NOT NULL,
            open REAL NOT NULL,
            high REAL NOT NULL,
            low REAL NOT NULL,
            close REAL NOT NULL,
            volume REAL DEFAULT 0,
            PRIMARY KEY (symbol, timeframe, timestamp)
         );
         CREATE INDEX IF NOT EXISTS idx_candles_range
            ON historical_candles(symbol, timeframe, timestamp DESC);",
    )
    .map_err(|e| format!("CandleDb init failed: {}", e))?;

    let ver: i64 = conn
        .query_row("PRAGMA user_version;", [], |row| row.get(0))
        .unwrap_or(0);
    if ver < 2 {
        conn.execute_batch(
            "DELETE FROM historical_candles
             WHERE timestamp > (unixepoch() * 1000) + 60000 OR timestamp < 946684800000;
             DELETE FROM historical_candles
             WHERE abs((high - max(open, close)) - 1.5) < 0.0001
               AND abs((min(open, close) - low) - 1.5) < 0.0001;
             DELETE FROM historical_candles
             WHERE symbol = 'XAUUSD' AND (close < 300 OR close > 20000);
             DELETE FROM historical_candles
             WHERE symbol = 'EURUSD' AND close > 50;
             PRAGMA user_version = 2;",
        )
        .map_err(|e| format!("CandleDb migration v2 failed: {}", e))?;
        if sanitize {
            sanitize_existing_candles(&conn)?;
        }
    }

    Ok(CandleDb {
        conn: Mutex::new(conn),
    })
}

fn sanitize_existing_candles(conn: &Connection) -> Result<(), String> {
    let series: Vec<(String, String)> = {
        let mut s = conn
            .prepare("SELECT DISTINCT symbol, timeframe FROM historical_candles")
            .map_err(|e| e.to_string())?;
        let rows = s
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?
    };

    for (sym, tf) in series {
        let canon_tf = normalize_timeframe(&tf);
        let step_ms = timeframe_ms(&canon_tf);
        if step_ms <= 60_000 {
            continue;
        }
        let rows: Vec<(i64, f64)> = {
            let mut stmt = conn
                .prepare("SELECT timestamp, COALESCE(volume, 0) FROM historical_candles WHERE symbol = ?1 AND timeframe = ?2 ORDER BY timestamp ASC")
                .map_err(|e| e.to_string())?;
            let mapped = stmt
                .query_map(params![sym, tf], |r| Ok((r.get(0)?, r.get(1)?)))
                .map_err(|e| e.to_string())?;
            mapped.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?
        };
        if rows.len() <= 1 {
            continue;
        }
        let min_step_ms = (step_ms as f64 * 0.70).floor() as i64;
        let mut to_del = HashSet::<i64>::new();
        let mut prev = rows[0];
        for &curr in rows.iter().skip(1) {
            if curr.0 - prev.0 < min_step_ms {
                if should_replace_overlapping_bar(prev.0, prev.1, curr.0, curr.1, &canon_tf, &sym) {
                    to_del.insert(prev.0);
                    prev = curr;
                } else {
                    to_del.insert(curr.0);
                }
            } else {
                prev = curr;
            }
        }
        if !to_del.is_empty() {
            conn.execute_batch("BEGIN").map_err(|e| e.to_string())?;
            let mut del = conn
                .prepare_cached("DELETE FROM historical_candles WHERE symbol = ?1 AND timeframe = ?2 AND timestamp = ?3")
                .map_err(|e| e.to_string())?;
            for ts in to_del {
                del.execute(params![sym, tf, ts]).map_err(|e| e.to_string())?;
            }
            conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

impl CandleDb {
    pub fn open(data_dir: &Path) -> Result<Self, String> {
        fs::create_dir_all(data_dir)
            .map_err(|e| format!("Create data dir {}: {}", data_dir.display(), e))?;
        let target = data_dir.join("market-history.sqlite");
        let conn = Connection::open(&target)
            .map_err(|e| format!("Open {} failed: {}", target.display(), e))?;
        init_candle_schema(conn, true)
    }

    pub fn open_in_memory() -> Result<Self, String> {
        let conn = Connection::open_in_memory().map_err(|e| e.to_string())?;
        init_candle_schema(conn, false)
    }

    pub fn save_candles_batch(
        &self,
        symbol: &str,
        timeframe: &str,
        bars: &[CandleBar],
        now_ms: i64,
    ) -> Result<usize, String> {
        if bars.is_empty() {
            return Ok(0);
        }
        let sym = symbol.trim().to_uppercase();
        let canon_tf = normalize_timeframe(timeframe);
        let step_ms = timeframe_ms(&canon_tf);
        let min_step_ms = (step_ms as f64 * 0.70).floor() as i64;
        let max_allowed_ts = now_ms + 60_000;

        let mut valid = Vec::<CandleBar>::new();
        for bar in bars {
            if !bar.open.is_finite()
                || !bar.high.is_finite()
                || !bar.low.is_finite()
                || !bar.close.is_finite()
                || bar.open <= 0.0
                || bar.high <= 0.0
                || bar.low <= 0.0
                || bar.close <= 0.0
                || bar.high < bar.low
            {
                continue;
            }
            let ts = if bar.timestamp > 100_000_000_000_000 {
                bar.timestamp / 1000
            } else if bar.timestamp < 100_000_000_000 {
                bar.timestamp * 1000
            } else {
                bar.timestamp
            };
            if ts < MIN_VALID_TS_MS || ts > max_allowed_ts {
                continue;
            }
            if step_ms <= 14_400_000 && is_candle_interval_hard_closed(&sym, ts, step_ms) {
                continue;
            }
            let vol = if bar.volume.is_finite() { bar.volume } else { 0.0 };
            valid.push(CandleBar {
                timestamp: ts,
                open: bar.open,
                high: bar.high,
                low: bar.low,
                close: bar.close,
                volume: vol,
            });
        }
        if valid.is_empty() {
            return Ok(0);
        }

        if step_ms > 60_000 && valid.len() > 1 {
            valid.sort_by_key(|b| b.timestamp);
            let mut deduped = Vec::<CandleBar>::with_capacity(valid.len());
            for b in valid {
                if let Some(prev) = deduped.last_mut() {
                    if b.timestamp - prev.timestamp >= min_step_ms {
                        deduped.push(b);
                    } else if should_replace_overlapping_bar(
                        prev.timestamp,
                        prev.volume,
                        b.timestamp,
                        b.volume,
                        &canon_tf,
                        &sym,
                    ) {
                        *prev = b;
                    }
                } else {
                    deduped.push(b);
                }
            }
            valid = deduped;
        }

        let conn = self.conn.lock();
        conn.execute_batch("BEGIN TRANSACTION;").map_err(|e| e.to_string())?;
        let tx_res: Result<usize, String> = (|| {
            if step_ms > 60_000 {
                let max_contig_delta = (step_ms as f64 * 1.5).round().max((min_step_ms * 2) as f64) as i64;
                let mut seg_start = valid[0].timestamp - min_step_ms;
                let mut seg_end = valid[0].timestamp + min_step_ms;
                let mut del_stmt = conn
                    .prepare_cached(
                        "DELETE FROM historical_candles WHERE symbol = ?1 AND timeframe = ?2 AND timestamp >= ?3 AND timestamp <= ?4",
                    )
                    .map_err(|e| e.to_string())?;
                for i in 1..valid.len() {
                    let ts = valid[i].timestamp;
                    if ts - valid[i - 1].timestamp <= max_contig_delta {
                        seg_end = ts + min_step_ms;
                    } else {
                        del_stmt
                            .execute(params![sym, canon_tf, seg_start, seg_end])
                            .map_err(|e| e.to_string())?;
                        seg_start = ts - min_step_ms;
                        seg_end = ts + min_step_ms;
                    }
                }
                del_stmt
                    .execute(params![sym, canon_tf, seg_start, seg_end])
                    .map_err(|e| e.to_string())?;
            }

            let mut ins = conn
                .prepare_cached(
                    "INSERT OR REPLACE INTO historical_candles
                     (symbol, timeframe, timestamp, open, high, low, close, volume)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                )
                .map_err(|e| e.to_string())?;
            let mut count = 0;
            for bar in &valid {
                ins.execute(params![
                    sym,
                    canon_tf,
                    bar.timestamp,
                    bar.open,
                    bar.high,
                    bar.low,
                    bar.close,
                    bar.volume
                ])
                .map_err(|e| e.to_string())?;
                count += 1;
            }
            Ok(count)
        })();

        match tx_res {
            Ok(cnt) => {
                conn.execute_batch("COMMIT;").map_err(|e| e.to_string())?;
                Ok(cnt)
            }
            Err(e) => {
                let _ = conn.execute_batch("ROLLBACK;");
                Err(e)
            }
        }
    }

    pub fn query_historical_candles(
        &self,
        symbol: &str,
        timeframe: &str,
        from_ts: Option<i64>,
        to_ts: Option<i64>,
        before_ts: Option<i64>,
        limit: Option<usize>,
        now_ms: i64,
    ) -> Result<Vec<CandleBar>, String> {
        let sym = symbol.trim().to_uppercase();
        let canon_tf = normalize_timeframe(timeframe);
        let now_tol = now_ms + 60_000;
        let upper = before_ts.or(to_ts).map(|u| u.min(now_tol)).unwrap_or(now_tol);

        let mut where_clause = String::from(
            "WHERE symbol = ?1 AND timeframe = ?2 AND timestamp >= 946684800000 AND timestamp <= ?3",
        );
        let mut params_vec: Vec<rusqlite::types::Value> = vec![
            sym.clone().into(),
            canon_tf.clone().into(),
            upper.into(),
        ];
        if let Some(f) = from_ts {
            params_vec.push(f.into());
            where_clause.push_str(&format!(" AND timestamp >= ?{}", params_vec.len()));
        }
        if let Some(b) = before_ts {
            params_vec.push(b.into());
            where_clause.push_str(&format!(" AND timestamp < ?{}", params_vec.len()));
        }

        let sql = if let Some(lim) = limit.filter(|&l| l > 0) {
            params_vec.push((lim as i64).into());
            format!(
                "SELECT timestamp, open, high, low, close, volume FROM (
                    SELECT timestamp, open, high, low, close, volume
                    FROM historical_candles {} ORDER BY timestamp DESC LIMIT ?{}
                 ) ORDER BY timestamp ASC",
                where_clause,
                params_vec.len()
            )
        } else {
            format!(
                "SELECT timestamp, open, high, low, close, volume FROM historical_candles {} ORDER BY timestamp ASC",
                where_clause
            )
        };

        let conn = self.conn.lock();
        let mut stmt = conn.prepare_cached(&sql).map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(rusqlite::params_from_iter(params_vec), |r| {
                Ok(CandleBar {
                    timestamp: r.get(0)?,
                    open: r.get(1)?,
                    high: r.get(2)?,
                    low: r.get(3)?,
                    close: r.get(4)?,
                    volume: r.get::<_, Option<f64>>(5)?.unwrap_or(0.0),
                })
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let step_ms = timeframe_ms(&canon_tf);
        if step_ms <= 60_000 || rows.len() <= 1 {
            return Ok(rows);
        }
        let min_step_ms = (step_ms as f64 * 0.70).floor() as i64;
        let mut out = Vec::<CandleBar>::with_capacity(rows.len());
        for r in rows {
            if let Some(prev) = out.last_mut() {
                if r.timestamp - prev.timestamp >= min_step_ms {
                    out.push(r);
                } else if should_replace_overlapping_bar(
                    prev.timestamp,
                    prev.volume,
                    r.timestamp,
                    r.volume,
                    &canon_tf,
                    &sym,
                ) {
                    *prev = r;
                }
            } else {
                out.push(r);
            }
        }
        Ok(out)
    }

    pub fn get_candle_bounds(
        &self,
        symbol: &str,
        timeframe: &str,
        now_ms: i64,
    ) -> Result<Option<CandleBounds>, String> {
        let sym = symbol.trim().to_uppercase();
        let canon_tf = normalize_timeframe(timeframe);
        let max_ts = now_ms + 60_000;
        let conn = self.conn.lock();
        let mut stmt = conn
            .prepare_cached(
                "SELECT MIN(timestamp), MAX(timestamp), COUNT(*)
                 FROM historical_candles
                 WHERE symbol = ?1 AND timeframe = ?2
                   AND timestamp >= 946684800000 AND timestamp <= ?3",
            )
            .map_err(|e| e.to_string())?;
        let (min_ts, max_found, count): (Option<i64>, Option<i64>, i64) = stmt
            .query_row(params![sym, canon_tf, max_ts], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?))
            })
            .map_err(|e| e.to_string())?;
        match (min_ts, max_found) {
            (Some(e), Some(l)) if count > 0 => Ok(Some(CandleBounds {
                earliest_ts: e,
                latest_ts: l,
                count: count as usize,
            })),
            _ => Ok(None),
        }
    }

    pub fn get_database_stats(&self) -> Result<(usize, Vec<CandleSeriesStat>), String> {
        let conn = self.conn.lock();
        let total: i64 = conn
            .query_row("SELECT COUNT(*) FROM historical_candles", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare_cached(
                "SELECT symbol, timeframe, COUNT(*), MIN(timestamp), MAX(timestamp)
                 FROM historical_candles
                 GROUP BY symbol, timeframe
                 ORDER BY symbol ASC, timeframe ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| {
                Ok(CandleSeriesStat {
                    symbol: r.get(0)?,
                    timeframe: r.get(1)?,
                    count: r.get::<_, i64>(2)? as usize,
                    earliest_ts: r.get(3)?,
                    latest_ts: r.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;
        Ok((total as usize, rows))
    }

    pub fn checkpoint(&self) {
        if let Some(conn) = self.conn.try_lock() {
            let _ = conn.execute_batch("PRAGMA wal_checkpoint(PASSIVE);");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_candle_batch_normalization_and_canonical_overlap() {
        let db = CandleDb::open_in_memory().expect("open in-memory candle db");
        let now_ms = 1_781_300_000_000_i64;
        let weekend_ms = 1_781_352_000_000_i64;

        let bars = vec![
            CandleBar { timestamp: 1_781_154_000_000_000, open: 3200.0, high: 3210.0, low: 3195.0, close: 3205.0, volume: 100.0 },
            CandleBar { timestamp: 1_781_164_800, open: 3205.0, high: 3209.0, low: 3200.0, close: 3206.0, volume: 999.0 },
            CandleBar { timestamp: 1_781_168_400_000, open: 3205.0, high: 3215.0, low: 3202.0, close: 3212.0, volume: 50.0 },
            CandleBar { timestamp: weekend_ms, open: 3212.0, high: 3220.0, low: 3210.0, close: 3218.0, volume: 10.0 },
            CandleBar { timestamp: now_ms + 300_000, open: 3212.0, high: 3220.0, low: 3210.0, close: 3218.0, volume: 10.0 },
            CandleBar { timestamp: 1_781_139_600_000, open: 3200.0, high: 3190.0, low: 3205.0, close: 3200.0, volume: 10.0 },
        ];

        let saved = db.save_candles_batch("xauusd", "4H", &bars, weekend_ms + 3_600_000).unwrap();
        assert_eq!(saved, 2);

        let queried = db
            .query_historical_candles("XAUUSD", "4h", None, None, None, Some(10), weekend_ms + 3_600_000)
            .unwrap();
        assert_eq!(queried.len(), 2);
        assert_eq!(queried[0].timestamp, 1_781_154_000_000);
        assert_eq!(queried[1].timestamp, 1_781_168_400_000);

        let btc_saved = db
            .save_candles_batch(
                "BTCUSD",
                "h4",
                &[CandleBar { timestamp: weekend_ms, open: 90000.0, high: 91000.0, low: 89500.0, close: 90500.0, volume: 200.0 }],
                weekend_ms + 3_600_000,
            )
            .unwrap();
        assert_eq!(btc_saved, 1);

        let bounds = db.get_candle_bounds("XAUUSD", "4h", weekend_ms + 3_600_000).unwrap().unwrap();
        assert_eq!(bounds.count, 2);
        let (total, series) = db.get_database_stats().unwrap();
        assert_eq!(total, 3);
        assert_eq!(series.len(), 2);
    }
}
