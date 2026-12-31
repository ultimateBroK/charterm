use parking_lot::Mutex;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::Path;

pub use crate::market::schedule::*;

pub struct QueryCandlesFilter<'a> {
    pub symbol: &'a str,
    pub timeframe: &'a str,
    pub from_ts: Option<i64>,
    pub to_ts: Option<i64>,
    pub before_ts: Option<i64>,
    pub limit: Option<usize>,
    pub now_ms: i64,
}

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

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "snake_case")]
pub enum HistoricalCandleSource {
    Gate,
    Propr,
    Mt5,
}

impl HistoricalCandleSource {
    pub fn as_str(self) -> &'static str {
        match self {
            HistoricalCandleSource::Gate => "gate",
            HistoricalCandleSource::Propr => "propr",
            HistoricalCandleSource::Mt5 => "mt5",
        }
    }

    pub fn parse_strict(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "gate" | "gate_tradfi" | "gate-spot" | "gate_spot" | "gate_ws" | "gate_tradfi_ws" => {
                Some(HistoricalCandleSource::Gate)
            }
            "propr" | "propr-ws" | "propr_ws" | "hyperliquid" => Some(HistoricalCandleSource::Propr),
            "mt5" | "mt" => Some(HistoricalCandleSource::Mt5),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum CandleQueryStatus {
    Ok,
    InsufficientData,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SourcedCandlesResult {
    pub bars: Vec<CandleBar>,
    pub requested_source: HistoricalCandleSource,
    pub resolved_source: Option<HistoricalCandleSource>,
    pub fallback_used: bool,
    pub fallback_reason: Option<String>,
    pub status: CandleQueryStatus,
}

pub fn normalize_candle_source(source: &str) -> &'static str {
    let s = source.trim().to_ascii_lowercase();
    if s == "mt5" {
        "mt5"
    } else if s == "propr" || s == "propr-ws" {
        "propr"
    } else {
        "gate"
    }
}

pub struct CandleDb {
    conn: Mutex<Connection>,
    read_conn: Option<Mutex<Connection>>,
}

/// Propr/Hyperliquid candles sit on the plain UTC grid for every instrument (TradFi perps included),
/// so session-aligned (NY 17:00) canonical rules must not be applied to them.
fn is_utc_grid_bar(ts_ms: i64, canon_tf: &str) -> bool {
    if canon_tf == "w1" || canon_tf == "mn" {
        return true;
    }
    let step_ms = timeframe_ms(canon_tf);
    step_ms <= 0 || ts_ms.rem_euclid(step_ms) == 0
}

fn should_replace_overlapping_bar(
    prev_ts: i64,
    prev_vol: f64,
    curr_ts: i64,
    curr_vol: f64,
    canon_tf: &str,
    symbol: &str,
    utc_grid: bool,
) -> bool {
    if utc_grid {
        let prev_can = is_utc_grid_bar(prev_ts, canon_tf);
        let curr_can = is_utc_grid_bar(curr_ts, canon_tf);
        if !prev_can && curr_can {
            return true;
        }
        if prev_can && !curr_can {
            return false;
        }
    } else if canon_tf == "h4" || canon_tf == "d1" {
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
         PRAGMA cache_size = -32000;
         PRAGMA journal_size_limit = 33554432;
         CREATE TABLE IF NOT EXISTS historical_candles (
            symbol TEXT NOT NULL,
            timeframe TEXT NOT NULL,
            source TEXT NOT NULL DEFAULT 'gate',
            timestamp INTEGER NOT NULL,
            open REAL NOT NULL,
            high REAL NOT NULL,
            low REAL NOT NULL,
            close REAL NOT NULL,
            volume REAL DEFAULT 0,
            PRIMARY KEY (symbol, timeframe, source, timestamp)
         );",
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
    }

    if ver < 3 {
        let has_source_col: bool = {
            let mut stmt = conn
                .prepare("PRAGMA table_info(historical_candles)")
                .map_err(|e| e.to_string())?;
            let cols = stmt
                .query_map([], |r| r.get::<_, String>(1))
                .map_err(|e| e.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|e| e.to_string())?;
            cols.iter().any(|c| c == "source")
        };
        if !has_source_col {
            conn.execute_batch(
                "BEGIN IMMEDIATE;
                 CREATE TABLE historical_candles_v3 (
                    symbol TEXT NOT NULL,
                    timeframe TEXT NOT NULL,
                    source TEXT NOT NULL DEFAULT 'gate',
                    timestamp INTEGER NOT NULL,
                    open REAL NOT NULL,
                    high REAL NOT NULL,
                    low REAL NOT NULL,
                    close REAL NOT NULL,
                    volume REAL DEFAULT 0,
                    PRIMARY KEY (symbol, timeframe, source, timestamp)
                 );
                 INSERT INTO historical_candles_v3 (symbol, timeframe, source, timestamp, open, high, low, close, volume)
                 SELECT symbol, timeframe, 'gate', timestamp, open, high, low, close, volume FROM historical_candles;
                 DROP TABLE historical_candles;
                 ALTER TABLE historical_candles_v3 RENAME TO historical_candles;
                 COMMIT;",
            )
            .map_err(|e| format!("CandleDb migration v3 failed: {}", e))?;
        }
        conn.execute_batch("PRAGMA user_version = 3;")
            .map_err(|e| format!("CandleDb set user_version=3 failed: {}", e))?;
    }

    if sanitize && ver < 2 {
        sanitize_existing_candles(&conn)?;
        sanitize_closed_market_candles(&conn)?;
    }

    conn.execute_batch(
        "CREATE INDEX IF NOT EXISTS idx_candles_range
            ON historical_candles(symbol, timeframe, source, timestamp DESC);
         CREATE INDEX IF NOT EXISTS idx_candles_any_source
            ON historical_candles(symbol, timeframe, timestamp DESC);",
    )
    .map_err(|e| format!("CandleDb index init failed: {}", e))?;

    Ok(CandleDb {
        conn: Mutex::new(conn),
        read_conn: None,
    })
}

fn sanitize_existing_candles(conn: &Connection) -> Result<(), String> {
    let series: Vec<(String, String, String)> = {
        let mut s = conn
            .prepare("SELECT DISTINCT symbol, timeframe, source FROM historical_candles")
            .map_err(|e| e.to_string())?;
        let rows = s
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?
    };

    for (sym, tf, src) in series {
        let utc_grid = normalize_candle_source(&src) == "propr";
        let canon_tf = normalize_timeframe(&tf);
        let step_ms = timeframe_ms(&canon_tf);
        if step_ms <= 60_000 {
            continue;
        }
        let rows: Vec<(i64, f64)> = {
            let mut stmt = conn
                .prepare("SELECT timestamp, COALESCE(volume, 0) FROM historical_candles WHERE symbol = ?1 AND timeframe = ?2 AND source = ?3 ORDER BY timestamp ASC")
                .map_err(|e| e.to_string())?;
            let mapped = stmt
                .query_map(params![sym, tf, src], |r| Ok((r.get(0)?, r.get(1)?)))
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
                if should_replace_overlapping_bar(prev.0, prev.1, curr.0, curr.1, &canon_tf, &sym, utc_grid) {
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
                .prepare_cached("DELETE FROM historical_candles WHERE symbol = ?1 AND timeframe = ?2 AND source = ?3 AND timestamp = ?4")
                .map_err(|e| e.to_string())?;
            for ts in to_del {
                del.execute(params![sym, tf, src, ts]).map_err(|e| e.to_string())?;
            }
            conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

fn sanitize_closed_market_candles(conn: &Connection) -> Result<(), String> {
    // Propr/Hyperliquid perps trade through the TradFi "closed" windows, so their rows are never purged here.
    let rows: Vec<(String, String, i64)> = {
        let mut stmt = conn
            .prepare(
                "SELECT symbol, timeframe, timestamp FROM historical_candles
                 WHERE timeframe IN ('m1','m2','m3','m5','m15','m30','h1','h2','h4')
                   AND source != 'propr'
                 ORDER BY timestamp ASC",
            )
            .map_err(|e| e.to_string())?;
        let mapped = stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
            .map_err(|e| e.to_string())?;
        mapped.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?
    };

    let mut to_del = Vec::new();
    for (sym, tf, ts) in rows {
        let step_ms = timeframe_ms(&normalize_timeframe(&tf));
        if is_candle_interval_hard_closed(&sym, ts, step_ms) {
            to_del.push((sym, tf, ts));
        }
    }

    if !to_del.is_empty() {
        conn.execute_batch("BEGIN").map_err(|e| e.to_string())?;
        let mut del = conn
            .prepare_cached("DELETE FROM historical_candles WHERE symbol = ?1 AND timeframe = ?2 AND source != 'propr' AND timestamp = ?3")
            .map_err(|e| e.to_string())?;
        for (sym, tf, ts) in to_del {
            del.execute(params![sym, tf, ts]).map_err(|e| e.to_string())?;
        }
        conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;
    }
    Ok(())
}

impl CandleDb {
    pub fn open(data_dir: &Path) -> Result<Self, String> {
        fs::create_dir_all(data_dir)
            .map_err(|e| format!("Create data dir {}: {}", data_dir.display(), e))?;
        let target = data_dir.join("market-history.sqlite");
        Self::open_path(&target)
    }

    pub fn open_path(target: &Path) -> Result<Self, String> {
        let conn = Connection::open(target)
            .map_err(|e| format!("Open {} failed: {}", target.display(), e))?;
        let mut db = init_candle_schema(conn, true)?;
        let read_flags =
            rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX;
        if let Ok(rc) = Connection::open_with_flags(target, read_flags) {
            if rc
                .execute_batch(
                    "PRAGMA busy_timeout = 5000;
                     PRAGMA cache_size = -32000;
                     PRAGMA query_only = ON;",
                )
                .is_ok()
            {
                db.read_conn = Some(Mutex::new(rc));
            }
        }
        Ok(db)
    }

    fn read_lock(&self) -> parking_lot::MutexGuard<'_, Connection> {
        if let Some(ref rc) = self.read_conn {
            rc.lock()
        } else {
            self.conn.lock()
        }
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
        self.save_candles_batch_for_source(symbol, timeframe, "gate", bars, now_ms)
    }

    pub fn save_candles_batch_for_source(
        &self,
        symbol: &str,
        timeframe: &str,
        source: &str,
        bars: &[CandleBar],
        now_ms: i64,
    ) -> Result<usize, String> {
        if bars.is_empty() {
            return Ok(0);
        }
        let sym = symbol.trim().to_uppercase();
        let canon_tf = normalize_timeframe(timeframe);
        let norm_src = normalize_candle_source(source);
        let step_ms = timeframe_ms(&canon_tf);
        let min_step_ms = (step_ms as f64 * 0.70).floor() as i64;
        let max_allowed_ts = now_ms + 60_000;
        let utc_grid = norm_src == "propr";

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
            if bar.timestamp <= 0 {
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
            if utc_grid {
                // Hyperliquid has no TradFi session breaks, and stale session-aligned rows
                // (e.g. 14:00Z h4) must never be stored next to the real UTC-grid bars.
                if !is_utc_grid_bar(ts, &canon_tf) {
                    continue;
                }
            } else if step_ms <= 14_400_000 && is_candle_interval_hard_closed(&sym, ts, step_ms) {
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
                        utc_grid,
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
                        "DELETE FROM historical_candles WHERE symbol = ?1 AND timeframe = ?2 AND source = ?3 AND timestamp >= ?4 AND timestamp <= ?5",
                    )
                    .map_err(|e| e.to_string())?;
                for i in 1..valid.len() {
                    let ts = valid[i].timestamp;
                    if ts - valid[i - 1].timestamp <= max_contig_delta {
                        seg_end = ts + min_step_ms;
                    } else {
                        del_stmt
                            .execute(params![sym, canon_tf, norm_src, seg_start, seg_end])
                            .map_err(|e| e.to_string())?;
                        seg_start = ts - min_step_ms;
                        seg_end = ts + min_step_ms;
                    }
                }
                del_stmt
                    .execute(params![sym, canon_tf, norm_src, seg_start, seg_end])
                    .map_err(|e| e.to_string())?;
            }

            let mut ins = conn
                .prepare_cached(
                    "INSERT OR REPLACE INTO historical_candles
                     (symbol, timeframe, source, timestamp, open, high, low, close, volume)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                )
                .map_err(|e| e.to_string())?;
            let mut count = 0;
            for bar in &valid {
                ins.execute(params![
                    sym,
                    canon_tf,
                    norm_src,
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

    pub fn query_candles_strict_source(
        &self,
        filter: &QueryCandlesFilter<'_>,
        source: HistoricalCandleSource,
        min_bars: usize,
    ) -> Result<SourcedCandlesResult, String> {
        let bars = self.query_historical_candles_for_source(filter, Some(source.as_str()))?;
        let has_enough = bars.len() >= min_bars;
        Ok(SourcedCandlesResult {
            bars,
            requested_source: source,
            resolved_source: has_enough.then_some(source),
            fallback_used: false,
            fallback_reason: None,
            status: if has_enough {
                CandleQueryStatus::Ok
            } else {
                CandleQueryStatus::InsufficientData
            },
        })
    }

    pub fn query_candles_strict_source_asc(
        &self,
        filter: &QueryCandlesFilter<'_>,
        source: HistoricalCandleSource,
        min_bars: usize,
    ) -> Result<SourcedCandlesResult, String> {
        let sym = filter.symbol.trim().to_uppercase();
        let canon_tf = normalize_timeframe(filter.timeframe);
        let norm_src = normalize_candle_source(source.as_str());
        let now_tol = filter.now_ms + 60_000;
        let upper = filter
            .before_ts
            .or(filter.to_ts)
            .map(|u| u.min(now_tol))
            .unwrap_or(now_tol);

        let mut where_clause = String::from(
            "WHERE symbol = ?1 AND timeframe = ?2 AND timestamp >= 946684800000 AND timestamp <= ?3 AND source = ?4",
        );
        let mut params_vec: Vec<rusqlite::types::Value> = vec![
            sym.into(),
            canon_tf.into(),
            upper.into(),
            norm_src.to_string().into(),
        ];
        if let Some(f) = filter.from_ts {
            params_vec.push(f.into());
            where_clause.push_str(&format!(" AND timestamp >= ?{}", params_vec.len()));
        }
        if let Some(b) = filter.before_ts {
            params_vec.push(b.into());
            where_clause.push_str(&format!(" AND timestamp < ?{}", params_vec.len()));
        }

        let sql = if let Some(lim) = filter.limit.filter(|&l| l > 0) {
            params_vec.push((lim as i64).into());
            format!(
                "SELECT timestamp, open, high, low, close, volume FROM historical_candles {} ORDER BY timestamp ASC LIMIT ?{}",
                where_clause,
                params_vec.len()
            )
        } else {
            format!(
                "SELECT timestamp, open, high, low, close, volume FROM historical_candles {} ORDER BY timestamp ASC",
                where_clause
            )
        };

        let conn = self.read_lock();
        let mut stmt = conn.prepare_cached(&sql).map_err(|e| e.to_string())?;
        let bars = stmt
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

        let has_enough = bars.len() >= min_bars;
        Ok(SourcedCandlesResult {
            bars,
            requested_source: source,
            resolved_source: has_enough.then_some(source),
            fallback_used: false,
            fallback_reason: None,
            status: if has_enough {
                CandleQueryStatus::Ok
            } else {
                CandleQueryStatus::InsufficientData
            },
        })
    }

    pub fn query_candles_with_fallback(
        &self,
        filter: &QueryCandlesFilter<'_>,
        preferred: HistoricalCandleSource,
        fallbacks: &[HistoricalCandleSource],
        min_bars: usize,
    ) -> Result<SourcedCandlesResult, String> {
        let preferred_res = self.query_candles_strict_source(filter, preferred, min_bars)?;
        if preferred_res.status == CandleQueryStatus::Ok {
            return Ok(preferred_res);
        }
        for &fb in fallbacks {
            if fb == preferred {
                continue;
            }
            let fb_res = self.query_candles_strict_source(filter, fb, min_bars)?;
            if fb_res.status == CandleQueryStatus::Ok {
                return Ok(SourcedCandlesResult {
                    bars: fb_res.bars,
                    requested_source: preferred,
                    resolved_source: Some(fb),
                    fallback_used: true,
                    fallback_reason: Some(format!(
                        "preferred source '{}' had insufficient bars ({} < {min_bars}); fell back to '{}'",
                        preferred.as_str(),
                        preferred_res.bars.len(),
                        fb.as_str()
                    )),
                    status: CandleQueryStatus::Ok,
                });
            }
        }
        Ok(preferred_res)
    }

    pub fn query_historical_candles_for_source(
        &self,
        filter: &QueryCandlesFilter<'_>,
        source: Option<&str>,
    ) -> Result<Vec<CandleBar>, String> {
        let sym = filter.symbol.trim().to_uppercase();
        let canon_tf = normalize_timeframe(filter.timeframe);
        let norm_src = source.map(normalize_candle_source);
        let utc_grid = norm_src == Some("propr");
        let now_tol = filter.now_ms + 60_000;
        let upper = filter
            .before_ts
            .or(filter.to_ts)
            .map(|u| u.min(now_tol))
            .unwrap_or(now_tol);

        let mut where_clause = String::from(
            "WHERE symbol = ?1 AND timeframe = ?2 AND timestamp >= 946684800000 AND timestamp <= ?3",
        );
        let mut params_vec: Vec<rusqlite::types::Value> = vec![
            sym.clone().into(),
            canon_tf.clone().into(),
            upper.into(),
        ];
        if let Some(src) = norm_src {
            params_vec.push(src.to_string().into());
            where_clause.push_str(&format!(" AND source = ?{}", params_vec.len()));
        }
        if let Some(f) = filter.from_ts {
            params_vec.push(f.into());
            where_clause.push_str(&format!(" AND timestamp >= ?{}", params_vec.len()));
        }
        if let Some(b) = filter.before_ts {
            params_vec.push(b.into());
            where_clause.push_str(&format!(" AND timestamp < ?{}", params_vec.len()));
        }

        let sql = if let Some(lim) = filter.limit.filter(|&l| l > 0) {
            params_vec.push((lim as i64).into());
            if norm_src.is_some() {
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
                    "SELECT timestamp, open, high, low, close, volume FROM (
                        SELECT timestamp, open, high, low, close, MAX(volume) AS volume
                        FROM historical_candles {} GROUP BY timestamp ORDER BY timestamp DESC LIMIT ?{}
                     ) ORDER BY timestamp ASC",
                    where_clause,
                    params_vec.len()
                )
            }
        } else if norm_src.is_some() {
            format!(
                "SELECT timestamp, open, high, low, close, volume FROM historical_candles {} ORDER BY timestamp ASC",
                where_clause
            )
        } else {
            format!(
                "SELECT timestamp, open, high, low, close, MAX(volume) AS volume FROM historical_candles {} GROUP BY timestamp ORDER BY timestamp ASC",
                where_clause
            )
        };

        let conn = self.read_lock();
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
                    utc_grid,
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
        let conn = self.read_lock();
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
        let conn = self.read_lock();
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

    pub fn ping(&self) -> Result<(), String> {
        let conn = self.conn.lock();
        let one: i64 = conn
            .query_row("SELECT 1", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if one == 1 {
            Ok(())
        } else {
            Err(format!("Unexpected ping value: {one}"))
        }
    }

    pub fn checkpoint_truncate(&self) -> Result<(), String> {
        let conn = self.conn.lock();
        conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
            .map_err(|e| e.to_string())
    }

    pub fn backup_into(&self, dest: &Path) -> Result<crate::db::backup::BackupReport, String> {
        let conn = self.conn.lock();
        crate::db::backup::backup_connection_atomic(&conn, dest)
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
            .query_candles_strict_source(
                &QueryCandlesFilter {
                    symbol: "XAUUSD",
                    timeframe: "4h",
                    from_ts: None,
                    to_ts: None,
                    before_ts: None,
                    limit: Some(10),
                    now_ms: weekend_ms + 3_600_000,
                },
                HistoricalCandleSource::Gate,
                1,
            )
            .unwrap()
            .bars;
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

    #[test]
    fn test_negative_timestamps_cme_break_sol_crypto_and_startup_closed_purge() {
        let db = CandleDb::open_in_memory().expect("open candle db");
        // Thursday 2026-06-11 21:30:00Z = 17:30 NY (inside CME daily break 17:00-18:00 NY)
        // Forex EURUSD is OPEN, Metals XAUUSD is HARD CLOSED
        let cme_break_ms = 1_781_213_400_000_i64;
        let now_ms = cme_break_ms + 3_600_000;

        let saved_xau = db
            .save_candles_batch(
                "XAUUSD",
                "m5",
                &[
                    CandleBar { timestamp: i64::MIN, open: 3200.0, high: 3205.0, low: 3199.0, close: 3202.0, volume: 1.0 },
                    CandleBar { timestamp: -10_000_000_000_000_000, open: 3200.0, high: 3205.0, low: 3199.0, close: 3202.0, volume: 1.0 },
                    CandleBar { timestamp: cme_break_ms, open: 3200.0, high: 3205.0, low: 3199.0, close: 3202.0, volume: 10.0 },
                ],
                now_ms,
            )
            .unwrap();
        assert_eq!(saved_xau, 0, "XAUUSD during CME 17:30 NY daily break and negative timestamps must be rejected");

        let saved_eur = db
            .save_candles_batch(
                "EURUSD",
                "m5",
                &[CandleBar { timestamp: cme_break_ms, open: 1.10, high: 1.11, low: 1.09, close: 1.105, volume: 10.0 }],
                now_ms,
            )
            .unwrap();
        assert_eq!(saved_eur, 1, "EURUSD during 17:30 NY is open");

        // Saturday 2026-06-13 12:00:00Z -> SOL crypto accepted 24/7
        let weekend_ms = 1_781_352_000_000_i64;
        let saved_sol = db
            .save_candles_batch(
                "SOLUSD",
                "m15",
                &[CandleBar { timestamp: weekend_ms, open: 180.0, high: 182.0, low: 179.0, close: 181.0, volume: 50.0 }],
                weekend_ms + 3_600_000,
            )
            .unwrap();
        assert_eq!(saved_sol, 1, "SOLUSD is 24/7 crypto");

        // Startup purge removes pre-existing Saturday bar when reopening DB with user_version < 2
        let dir = std::env::temp_dir().join(format!("charterm_candle_purge_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join("market-history.sqlite");
        {
            let c = Connection::open(&db_path).unwrap();
            c.execute_batch(&format!(
                "CREATE TABLE historical_candles (symbol TEXT NOT NULL, timeframe TEXT NOT NULL, timestamp INTEGER NOT NULL, open REAL NOT NULL, high REAL NOT NULL, low REAL NOT NULL, close REAL NOT NULL, volume REAL DEFAULT 0, PRIMARY KEY (symbol, timeframe, timestamp));
                 INSERT INTO historical_candles VALUES ('XAUUSD', 'h1', {}, 3200, 3210, 3195, 3205, 10);
                 PRAGMA user_version = 1;",
                weekend_ms
            ))
            .unwrap();
        }
        let reopened = CandleDb::open(&dir).unwrap();
        let remaining = reopened
            .query_candles_strict_source(
                &QueryCandlesFilter {
                    symbol: "XAUUSD",
                    timeframe: "h1",
                    from_ts: None,
                    to_ts: None,
                    before_ts: None,
                    limit: None,
                    now_ms: weekend_ms + 3_600_000,
                },
                HistoricalCandleSource::Gate,
                0,
            )
            .unwrap()
            .bars;
        assert_eq!(remaining.len(), 0, "Startup migration v2 must purge closed Saturday intraday bar");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_v2_migration_and_source_isolation() {
        let dir = std::env::temp_dir().join(format!("charterm_candle_v3_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join("market-history.sqlite");
        let t0 = 1_781_154_000_000_i64;
        {
            let c = Connection::open(&db_path).unwrap();
            c.execute_batch(&format!(
                "CREATE TABLE historical_candles (symbol TEXT NOT NULL, timeframe TEXT NOT NULL, timestamp INTEGER NOT NULL, open REAL NOT NULL, high REAL NOT NULL, low REAL NOT NULL, close REAL NOT NULL, volume REAL DEFAULT 0, PRIMARY KEY (symbol, timeframe, timestamp));
                 INSERT INTO historical_candles VALUES ('XAUUSD', 'h1', {}, 3200, 3210, 3195, 3205, 10);
                 PRAGMA user_version = 2;",
                t0
            ))
            .unwrap();
        }

        let db = CandleDb::open(&dir).unwrap();
        // Existing v2 row migrated as 'gate'
        let gate_rows = db
            .query_historical_candles_for_source(
                &QueryCandlesFilter {
                    symbol: "XAUUSD",
                    timeframe: "h1",
                    from_ts: None,
                    to_ts: None,
                    before_ts: None,
                    limit: None,
                    now_ms: t0 + 3_600_000,
                },
                Some("gate"),
            )
            .unwrap();
        assert_eq!(gate_rows.len(), 1);
        assert_eq!(gate_rows[0].close, 3205.0);

        // Save 'mt5' and 'propr' bars at the exact same timestamp without overwriting 'gate'
        db.save_candles_batch_for_source(
            "XAUUSD",
            "h1",
            "mt5",
            &[CandleBar { timestamp: t0, open: 3201.0, high: 3211.0, low: 3196.0, close: 3207.0, volume: 25.0 }],
            t0 + 3_600_000,
        )
        .unwrap();
        db.save_candles_batch_for_source(
            "XAUUSD",
            "h1",
            "propr",
            &[CandleBar { timestamp: t0, open: 3202.0, high: 3212.0, low: 3197.0, close: 3209.0, volume: 30.0 }],
            t0 + 3_600_000,
        )
        .unwrap();

        let mt5_rows = db
            .query_historical_candles_for_source(
                &QueryCandlesFilter {
                    symbol: "XAUUSD",
                    timeframe: "h1",
                    from_ts: None,
                    to_ts: None,
                    before_ts: None,
                    limit: None,
                    now_ms: t0 + 3_600_000,
                },
                Some("mt5"),
            )
            .unwrap();
        assert_eq!(mt5_rows.len(), 1);
        assert_eq!(mt5_rows[0].close, 3207.0);

        let gate_after = db
            .query_historical_candles_for_source(
                &QueryCandlesFilter {
                    symbol: "XAUUSD",
                    timeframe: "h1",
                    from_ts: None,
                    to_ts: None,
                    before_ts: None,
                    limit: None,
                    now_ms: t0 + 3_600_000,
                },
                Some("gate"),
            )
            .unwrap();
        assert_eq!(gate_after.len(), 1);
        assert_eq!(gate_after[0].close, 3205.0);

        let _ = fs::remove_dir_all(&dir);
    }
    fn propr_bar(ts: i64, close: f64) -> CandleBar {
        CandleBar { timestamp: ts, open: close - 1.0, high: close + 2.0, low: close - 2.0, close, volume: 5.0 }
    }

    #[test]
    fn test_propr_rows_use_utc_grid_and_survive_tradfi_closed_windows() {
        let db = CandleDb::open_in_memory().unwrap();
        let now = 1_797_264_000_000_i64; // 2026-12-14 16:00Z
        // 2026-12-12 12:00Z and 13:00Z are inside the TradFi weekend close, but Hyperliquid trades.
        let saturday = [propr_bar(1_797_076_800_000, 3700.0), propr_bar(1_797_080_400_000, 3701.0)];
        assert_eq!(db.save_candles_batch_for_source("XAUUSD", "h1", "propr", &saturday, now).unwrap(), 2);
        assert_eq!(db.save_candles_batch_for_source("XAUUSD", "h1", "gate", &saturday, now).unwrap(), 0);

        // h4 on 2026-12-14: real HL bar 12:00Z, stale NY-session bar 14:00Z must be rejected.
        let h4 = [propr_bar(1_797_249_600_000, 26_500.0), propr_bar(1_797_256_800_000, 26_540.0)];
        assert_eq!(db.save_candles_batch_for_source("XYZ100", "h4", "propr", &h4, now).unwrap(), 1);
        let rows = db
            .query_historical_candles_for_source(
                &QueryCandlesFilter {
                    symbol: "XYZ100",
                    timeframe: "h4",
                    from_ts: None,
                    to_ts: None,
                    before_ts: None,
                    limit: None,
                    now_ms: now,
                },
                Some("propr"),
            )
            .unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].timestamp, 1_797_249_600_000);
    }

    #[test]
    fn test_propr_overlap_keeps_utc_grid_bar_not_session_canonical() {
        // 12:00Z is the Hyperliquid bar, 14:00Z the NY-session-canonical (winter) one.
        assert!(!should_replace_overlapping_bar(1_797_249_600_000, 1.0, 1_797_256_800_000, 9.0, "h4", "XYZ100", true));
        assert!(should_replace_overlapping_bar(1_797_256_800_000, 9.0, 1_797_249_600_000, 1.0, "h4", "XYZ100", true));
        // Non-Propr sources keep the session-canonical preference.
        assert!(should_replace_overlapping_bar(1_797_249_600_000, 1.0, 1_797_256_800_000, 1.0, "h4", "XYZ100", false));
    }

    #[test]
    fn strict_source_never_mixes_gate_and_propr_ohlc_or_volume() {
        let db = CandleDb::open_in_memory().unwrap();
        let ts = 1_797_249_600_000_i64; // Monday 2026-12-14 12:00Z (TradFi open)
        let gate_bar = CandleBar {
            timestamp: ts,
            open: 3420.0,
            high: 3422.5,
            low: 3419.5,
            close: 3421.85,
            volume: 100.0,
        };
        let propr_bar = CandleBar {
            timestamp: ts,
            open: 3424.0,
            high: 3426.0,
            low: 3423.0,
            close: 3425.0,
            volume: 900.0,
        };
        assert_eq!(
            db.save_candles_batch_for_source("XAUUSD", "m5", "gate", &[gate_bar.clone()], ts + 60_000)
                .unwrap(),
            1
        );
        assert_eq!(
            db.save_candles_batch_for_source("XAUUSD", "m5", "propr", &[propr_bar.clone()], ts + 60_000)
                .unwrap(),
            1
        );

        let filter = QueryCandlesFilter {
            symbol: "XAUUSD",
            timeframe: "m5",
            from_ts: Some(ts),
            to_ts: Some(ts),
            before_ts: None,
            limit: Some(10),
            now_ms: ts + 60_000,
        };

        let gate_res = db
            .query_candles_strict_source(&filter, HistoricalCandleSource::Gate, 1)
            .unwrap();
        assert_eq!(gate_res.status, CandleQueryStatus::Ok);
        assert_eq!(gate_res.resolved_source, Some(HistoricalCandleSource::Gate));
        assert!(!gate_res.fallback_used);
        assert_eq!(gate_res.bars, vec![gate_bar]);

        let propr_res = db
            .query_candles_strict_source(&filter, HistoricalCandleSource::Propr, 1)
            .unwrap();
        assert_eq!(propr_res.status, CandleQueryStatus::Ok);
        assert_eq!(propr_res.resolved_source, Some(HistoricalCandleSource::Propr));
        assert_eq!(propr_res.bars, vec![propr_bar]);

        let mt5_res = db
            .query_candles_strict_source(&filter, HistoricalCandleSource::Mt5, 1)
            .unwrap();
        assert_eq!(mt5_res.status, CandleQueryStatus::InsufficientData);
        assert!(mt5_res.bars.is_empty());
        assert_eq!(mt5_res.resolved_source, None);

        let fb_res = db
            .query_candles_with_fallback(
                &filter,
                HistoricalCandleSource::Mt5,
                &[HistoricalCandleSource::Gate],
                1,
            )
            .unwrap();
        assert_eq!(fb_res.status, CandleQueryStatus::Ok);
        assert!(fb_res.fallback_used);
        assert_eq!(fb_res.requested_source, HistoricalCandleSource::Mt5);
        assert_eq!(fb_res.resolved_source, Some(HistoricalCandleSource::Gate));
        assert!(fb_res.fallback_reason.is_some());
        assert_eq!(fb_res.bars.len(), 1);
        assert!((fb_res.bars[0].close - 3421.85).abs() < 1e-6);
        assert!((fb_res.bars[0].volume - 100.0).abs() < 1e-6);
    }

    #[test]
    fn strict_source_never_splices_partial_overlap_windows() {
        let db = CandleDb::open_in_memory().unwrap();
        let base_ts = 1_797_249_600_000_i64; // Monday 2026-12-14 12:00Z
        let gate_bars: Vec<CandleBar> = (0..3)
            .map(|i| CandleBar {
                timestamp: base_ts + i * 300_000,
                open: 3420.0,
                high: 3422.0,
                low: 3419.0,
                close: 3421.0 + i as f64,
                volume: 50.0,
            })
            .collect();
        let propr_bars: Vec<CandleBar> = (0..10)
            .map(|i| CandleBar {
                timestamp: base_ts + i * 300_000,
                open: 3425.0,
                high: 3427.0,
                low: 3424.0,
                close: 3426.0 + i as f64,
                volume: 500.0,
            })
            .collect();
        let now = base_ts + 20 * 300_000;
        db.save_candles_batch_for_source("XAUUSD", "m5", "gate", &gate_bars, now)
            .unwrap();
        db.save_candles_batch_for_source("XAUUSD", "m5", "propr", &propr_bars, now)
            .unwrap();

        let filter = QueryCandlesFilter {
            symbol: "XAUUSD",
            timeframe: "m5",
            from_ts: Some(base_ts),
            to_ts: Some(now),
            before_ts: None,
            limit: Some(50),
            now_ms: now,
        };
        let gate_res = db
            .query_candles_strict_source(&filter, HistoricalCandleSource::Gate, 5)
            .unwrap();
        assert_eq!(gate_res.status, CandleQueryStatus::InsufficientData);
        assert_eq!(gate_res.bars.len(), 3);
        assert_eq!(gate_res.resolved_source, None);
        assert!(gate_res.bars.iter().all(|b| (b.volume - 50.0).abs() < 1e-6));

        assert_eq!(
            HistoricalCandleSource::parse_strict("gate_tradfi"),
            Some(HistoricalCandleSource::Gate)
        );
        assert_eq!(
            HistoricalCandleSource::parse_strict("propr-ws"),
            Some(HistoricalCandleSource::Propr)
        );
        assert_eq!(
            HistoricalCandleSource::parse_strict("mt5"),
            Some(HistoricalCandleSource::Mt5)
        );
        assert_eq!(HistoricalCandleSource::parse_strict("unknown"), None);
    }
}
