import "@/lib/db/suppress-sqlite-warning";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { OhlcBar } from "./analyze";
import { normalizeTimeframe, TIMEFRAME_MS, TIMEFRAME_SECONDS } from "./candle-aggregator";
import { isCandleIntervalMarketClosed } from "./market-schedule";

export { TIMEFRAME_SECONDS };

let candleDb: DatabaseSync | null = null;
let insertStmt: StatementSync | null = null;
let hasSanitizedCandles = false;

function getDbPath(): string {
  const isTest =
    process.env.NODE_ENV === "test" ||
    Boolean(process.env.VITEST) ||
    Boolean(process.env.NODE_TEST_CONTEXT);
  if (isTest) {
    return ":memory:";
  }
  const dir = path.join(process.cwd(), "data");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, "market-history.sqlite");
}

/**
 * Scans SQLite historical_candles and purges overlapping duplicate twin bars
 * caused by conflicting feed session alignments (e.g. Gate 17:00 NY vs MT5 UTC+2).
 * For H4: preserves canonical 01:00, 05:00, 09:00, 13:00, 17:00, 21:00 UTC (hour % 4 === 1).
 * For D1: preserves canonical 21:00 UTC (17:00 NY close).
 * Returns the count of deleted duplicate bars.
 */
export function sanitizeOverlappingCandles(db: DatabaseSync): number {
  const seriesStmt = db.prepare(`
    SELECT DISTINCT symbol, timeframe FROM historical_candles
  `);
  const series = seriesStmt.all() as Array<{ symbol: string; timeframe: string }>;

  const deleteStmt = db.prepare(`
    DELETE FROM historical_candles WHERE symbol = ? AND timeframe = ? AND timestamp = ?
  `);

  let totalDeleted = 0;

  for (const s of series) {
    const sym = s.symbol.toUpperCase();
    const tf = s.timeframe.toLowerCase();
    const canonTf = normalizeTimeframe(tf);
    const stepMs = TIMEFRAME_MS[canonTf] ?? 60_000;
    if (stepMs <= 60_000) continue;

    const rowsStmt = db.prepare(`
      SELECT timestamp, volume FROM historical_candles
      WHERE symbol = ? AND timeframe = ?
      ORDER BY timestamp ASC
    `);
    const rows = rowsStmt.all(sym, tf) as Array<{ timestamp: number; volume: number }>;
    if (rows.length <= 1) continue;

    const minStepMs = Math.floor(stepMs * 0.70);
    const timestampsToDelete = new Set<number>();

    let prev = rows[0]!;
    for (let i = 1; i < rows.length; i++) {
      const curr = rows[i]!;
      if (curr.timestamp - prev.timestamp < minStepMs) {
        let deleteTs: number;
        if (canonTf === "h4") {
          const prevCanonical = new Date(prev.timestamp).getUTCHours() % 4 === 1;
          const currCanonical = new Date(curr.timestamp).getUTCHours() % 4 === 1;

          if (prevCanonical && !currCanonical) {
            deleteTs = curr.timestamp;
          } else if (!prevCanonical && currCanonical) {
            deleteTs = prev.timestamp;
            prev = curr;
          } else {
            if ((curr.volume ?? 0) > (prev.volume ?? 0)) {
              deleteTs = prev.timestamp;
              prev = curr;
            } else {
              deleteTs = curr.timestamp;
            }
          }
        } else if (canonTf === "d1") {
          const prevCanonical = new Date(prev.timestamp).getUTCHours() === 21;
          const currCanonical = new Date(curr.timestamp).getUTCHours() === 21;

          if (prevCanonical && !currCanonical) {
            deleteTs = curr.timestamp;
          } else if (!prevCanonical && currCanonical) {
            deleteTs = prev.timestamp;
            prev = curr;
          } else {
            if ((curr.volume ?? 0) > (prev.volume ?? 0)) {
              deleteTs = prev.timestamp;
              prev = curr;
            } else {
              deleteTs = curr.timestamp;
            }
          }
        } else {
          if ((curr.volume ?? 0) > (prev.volume ?? 0)) {
            deleteTs = prev.timestamp;
            prev = curr;
          } else {
            deleteTs = curr.timestamp;
          }
        }
        timestampsToDelete.add(deleteTs);
      } else {
        prev = curr;
      }
    }

    if (timestampsToDelete.size > 0) {
      db.exec("BEGIN TRANSACTION;");
      try {
        for (const ts of timestampsToDelete) {
          deleteStmt.run(sym, tf, ts);
          totalDeleted++;
        }
        db.exec("COMMIT;");
      } catch (err) {
        db.exec("ROLLBACK;");
        throw err;
      }
    }
  }

  return totalDeleted;
}

/**
 * Scans SQLite historical_candles and purges intraday bars (<= H4)
 * that fall within closed market hours (e.g. weekend closed, holiday closed).
 */
export function sanitizeClosedMarketCandles(db: DatabaseSync): number {
  let totalDeleted = 0;
  const intradayTimeframes = ["m1", "m2", "m3", "m5", "m15", "m30", "h1", "h2", "h4"];
  const placeholders = intradayTimeframes.map(() => "?").join(",");

  // Fast SQL pre-filter: only inspect timestamps on weekends (Sat, Sun) or Friday >= 21:00 UTC
  // Cuts scan time on 150k+ rows database from ~4.7s down to ~40ms
  const candidateRows = db
    .prepare(
      `SELECT symbol, timeframe, timestamp FROM historical_candles
       WHERE timeframe IN (${placeholders})
         AND (
           strftime('%w', timestamp / 1000, 'unixepoch') IN ('0', '6')
           OR (strftime('%w', timestamp / 1000, 'unixepoch') = '5' AND strftime('%H', timestamp / 1000, 'unixepoch') >= '21')
           OR (strftime('%w', timestamp / 1000, 'unixepoch') = '0' AND strftime('%H', timestamp / 1000, 'unixepoch') < '22')
         )
       ORDER BY timestamp ASC`
    )
    .all(...intradayTimeframes) as Array<{ symbol: string; timeframe: string; timestamp: number }>;

  const deleteStmt = db.prepare(
    "DELETE FROM historical_candles WHERE symbol = ? AND timeframe = ? AND timestamp = ?"
  );

  const toDelete: Array<{ symbol: string; timeframe: string; timestamp: number }> = [];
  for (const row of candidateRows) {
    const sym = row.symbol.trim().toUpperCase();
    const stepMs = TIMEFRAME_MS[normalizeTimeframe(row.timeframe)] ?? 60_000;
    if (isCandleIntervalMarketClosed(sym, row.timestamp, stepMs)) {
      toDelete.push(row);
    }
  }

  if (toDelete.length > 0) {
    db.exec("BEGIN TRANSACTION;");
    try {
      for (const r of toDelete) {
        deleteStmt.run(r.symbol, r.timeframe, r.timestamp);
        totalDeleted++;
      }
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }
  }

  return totalDeleted;
}

/**
 * Initialize or get the singleton SQLite database instance for market candle history.
 * Isolated in ./data/market-history.sqlite to prevent lock contention with application DB.
 */
export function getCandleDb(customPath?: string): DatabaseSync {
  if (candleDb && !customPath) return candleDb;

  const db = new DatabaseSync(customPath ?? getDbPath());
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA page_size = 4096;
    PRAGMA cache_size = -8000;
    PRAGMA journal_size_limit = 33554432;
  `);

  db.exec(`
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
      ON historical_candles(symbol, timeframe, timestamp DESC);
  `);

  // Schema version pragma: execute table-scanning startup sanitization only once per migration
  const SCHEMA_VERSION = 2;
  const userVerRow = db.prepare("PRAGMA user_version;").get() as { user_version: number } | undefined;
  const currentVersion = userVerRow?.user_version ?? 0;

  if (currentVersion < SCHEMA_VERSION) {
    db.exec(`
      DELETE FROM historical_candles
      WHERE timestamp > (unixepoch() * 1000) + 60000 OR timestamp < 946684800000;

      DELETE FROM historical_candles
      WHERE abs((high - max(open, close)) - 1.5) < 0.0001
        AND abs((min(open, close) - low) - 1.5) < 0.0001;

      DELETE FROM historical_candles
      WHERE symbol = 'XAUUSD' AND (close < 300 OR close > 20000);
      DELETE FROM historical_candles
      WHERE symbol = 'EURUSD' AND close > 50;

      PRAGMA user_version = ${SCHEMA_VERSION};
    `);

    if (!customPath && !hasSanitizedCandles) {
      sanitizeOverlappingCandles(db);
      sanitizeClosedMarketCandles(db);
      hasSanitizedCandles = true;
    }
  }
  if (!customPath) {
    candleDb = db;
    insertStmt = db.prepare(`
      INSERT OR REPLACE INTO historical_candles
        (symbol, timeframe, timestamp, open, high, low, close, volume)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?)
    `);
  }

  return db;
}

/**
 * Close database connection (useful in tests).
 */
export function closeCandleDb(): void {
  if (candleDb) {
    try {
      candleDb.close();
    } catch {
      // Ignore if already closed
    }
    candleDb = null;
    insertStmt = null;
  }
}
export function checkpointCandleDb(): void {
  if (!candleDb) return;
  try {
    candleDb.exec("PRAGMA wal_checkpoint(PASSIVE);");
  } catch {}
}

/**
 * Batch insert or update OHLC bars within a single atomic SQLite transaction.
 * Returns the count of successfully persisted bars.
 */
export function saveCandlesBatch(
  symbol: string,
  timeframe: string,
  bars: OhlcBar[],
  dbInstance?: DatabaseSync,
): number {
  if (!bars || bars.length === 0) return 0;

  const db = dbInstance ?? getCandleDb();
  const stmt = dbInstance
    ? dbInstance.prepare(`
        INSERT OR REPLACE INTO historical_candles
          (symbol, timeframe, timestamp, open, high, low, close, volume)
        VALUES
          (?, ?, ?, ?, ?, ?, ?, ?)
      `)
    : insertStmt ??
      db.prepare(`
        INSERT OR REPLACE INTO historical_candles
          (symbol, timeframe, timestamp, open, high, low, close, volume)
        VALUES
          (?, ?, ?, ?, ?, ?, ?, ?)
      `);

  let count = 0;
  const sym = symbol.toUpperCase();
  const tf = timeframe.toLowerCase();
  const canonTf = normalizeTimeframe(tf);
  const stepMs = TIMEFRAME_MS[canonTf] ?? 60_000;
  const minStepMs = Math.floor(stepMs * 0.70);

  const deleteRangeStmt =
    stepMs > 60_000
      ? db.prepare(`
          DELETE FROM historical_candles
          WHERE symbol = ? AND timeframe = ?
            AND timestamp >= ? AND timestamp <= ?
        `)
      : null;

  // 1. Validate and normalize raw bars
  const validBars: Array<{
    ts: number;
    open: number;
    high: number;
    low: number;
    close: number;
    vol: number;
  }> = [];

  const maxAllowedTs = Date.now() + 60_000;
  for (const bar of bars) {
    if (
      !Number.isFinite(bar.timestamp) ||
      !Number.isFinite(bar.open) ||
      !Number.isFinite(bar.high) ||
      !Number.isFinite(bar.low) ||
      !Number.isFinite(bar.close)
    ) {
      continue;
    }

    let ts = bar.timestamp;
    if (ts > 1e14) {
      // Microseconds to milliseconds
      ts = Math.floor(ts / 1000);
    } else if (ts < 1e11) {
      // Seconds to milliseconds
      ts = Math.floor(ts * 1000);
    } else {
      ts = Math.floor(ts);
    }

    // Epoch validation: require year 2000 up to Date.now() + 60s in milliseconds
    if (ts < 946684800000 || ts > maxAllowedTs) {
      continue;
    }

    // Price sanity validation
    if (
      bar.open <= 0 ||
      bar.high <= 0 ||
      bar.low <= 0 ||
      bar.close <= 0 ||
      bar.high < bar.low
    ) {
      continue;
    }
    // Intraday filter: drop candles whose entire interval falls during closed market hours
    if (stepMs <= 14400_000 && isCandleIntervalMarketClosed(sym, ts, stepMs)) {
      continue;
    }


    const vol = Number.isFinite(bar.volume) ? (bar.volume ?? 0) : 0;
    validBars.push({
      ts,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
      vol,
    });
  }

  if (validBars.length === 0) return 0;

  // 2. If stepMs > 60_000, sort and deduplicate internal overlapping bars within the batch
  let barsToInsert = validBars;
  if (stepMs > 60_000 && validBars.length > 1) {
    validBars.sort((a, b) => a.ts - b.ts);
    const cleaned: typeof validBars = [];
    for (const b of validBars) {
      if (cleaned.length === 0) {
        cleaned.push(b);
        continue;
      }
      const prev = cleaned[cleaned.length - 1]!;
      if (b.ts - prev.ts >= minStepMs) {
        cleaned.push(b);
      } else {
        let keepCurrent = false;
        if (canonTf === "h4") {
          const prevCanonical = new Date(prev.ts).getUTCHours() % 4 === 1;
          const currCanonical = new Date(b.ts).getUTCHours() % 4 === 1;
          if (!prevCanonical && currCanonical) keepCurrent = true;
          else if (prevCanonical && !currCanonical) keepCurrent = false;
          else keepCurrent = (b.vol ?? 0) > (prev.vol ?? 0);
        } else if (canonTf === "d1") {
          const prevCanonical = new Date(prev.ts).getUTCHours() === 21;
          const currCanonical = new Date(b.ts).getUTCHours() === 21;
          if (!prevCanonical && currCanonical) keepCurrent = true;
          else if (prevCanonical && !currCanonical) keepCurrent = false;
          else keepCurrent = (b.vol ?? 0) > (prev.vol ?? 0);
        } else {
          keepCurrent = (b.vol ?? 0) > (prev.vol ?? 0);
        }
        if (keepCurrent) {
          cleaned[cleaned.length - 1] = b;
        }
      }
    }
    barsToInsert = cleaned;
  }

  db.exec("BEGIN TRANSACTION;");
  try {
    if (deleteRangeStmt && barsToInsert.length > 0) {
      const minTs = barsToInsert[0]!.ts - minStepMs;
      const maxTs = barsToInsert[barsToInsert.length - 1]!.ts + minStepMs;
      deleteRangeStmt.run(sym, tf, minTs, maxTs);
    }

    for (const bar of barsToInsert) {
      stmt.run(sym, tf, bar.ts, bar.open, bar.high, bar.low, bar.close, bar.vol);
      count++;
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }

  return count;
}

export type QueryHistoricalCandlesOptions = {
  symbol: string;
  timeframe: string;
  fromTs?: number;
  toTs?: number;
  beforeTs?: number; // Candles strictly or inclusively before this timestamp
  limit?: number;
};

/**
 * Query historical candles ordered chronologically (timestamp ASC).
 * If `toTs` / `beforeTs` is supplied with a `limit`, returns the most recent `limit` candles
 * leading up to that point, sorted ascending.
 */
export function queryHistoricalCandles(
  options: QueryHistoricalCandlesOptions,
  dbInstance?: DatabaseSync,
): OhlcBar[] {
  const db = dbInstance ?? getCandleDb();
  const sym = options.symbol.toUpperCase();
  const tf = options.timeframe.toLowerCase();
  const limit = options.limit && options.limit > 0 ? options.limit : undefined;

  const upperLimit = options.beforeTs ?? options.toTs;
  const lowerLimit = options.fromTs;

  const nowTolerance = Date.now() + 60_000;
  const effectiveUpperLimit =
    upperLimit !== undefined && Number.isFinite(upperLimit)
      ? Math.min(upperLimit, nowTolerance)
      : nowTolerance;

  // Build query:
  // If limit is specified and we want latest bars up to upperLimit, query inner DESC then wrap ASC.
  let sql: string;
  const params: (string | number)[] = [sym, tf, Math.floor(effectiveUpperLimit)];

  let whereClause =
    "WHERE symbol = ? AND timeframe = ? AND timestamp >= 946684800000 AND timestamp <= ?";
  if (lowerLimit !== undefined && Number.isFinite(lowerLimit)) {
    whereClause += " AND timestamp >= ?";
    params.push(Math.floor(lowerLimit));
  }
  if (upperLimit !== undefined && Number.isFinite(upperLimit) && options.beforeTs !== undefined) {
    whereClause += " AND timestamp < ?";
    params.push(Math.floor(upperLimit));
  }

  if (limit) {
    // Select the latest `limit` bars matching condition, then order chronologically
    sql = `
      SELECT timestamp, open, high, low, close, volume
      FROM (
        SELECT timestamp, open, high, low, close, volume
        FROM historical_candles
        ${whereClause}
        ORDER BY timestamp DESC
        LIMIT ?
      )
      ORDER BY timestamp ASC
    `;
    params.push(limit);
  } else {
    sql = `
      SELECT timestamp, open, high, low, close, volume
      FROM historical_candles
      ${whereClause}
      ORDER BY timestamp ASC
    `;
  }

  const stmt = db.prepare(sql);
  const rows = stmt.all(...params) as Array<{
    timestamp: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }>;

  const canonTf = normalizeTimeframe(tf);
  const stepMs = TIMEFRAME_MS[canonTf] ?? 60_000;
  if (stepMs <= 60_000 || rows.length <= 1) {
    return rows.map((r) => ({
      timestamp: r.timestamp,
      open: r.open,
      high: r.high,
      low: r.low,
      close: r.close,
      volume: r.volume,
    }));
  }

  const minStepMs = Math.floor(stepMs * 0.70);
  const filteredRows: typeof rows = [];
  for (const r of rows) {
    if (filteredRows.length === 0) {
      filteredRows.push(r);
      continue;
    }
    const prev = filteredRows[filteredRows.length - 1]!;
    if (r.timestamp - prev.timestamp >= minStepMs) {
      filteredRows.push(r);
    } else {
      let keepCurrent = false;
      if (canonTf === "h4") {
        const prevCanonical = new Date(prev.timestamp).getUTCHours() % 4 === 1;
        const currCanonical = new Date(r.timestamp).getUTCHours() % 4 === 1;
        if (!prevCanonical && currCanonical) keepCurrent = true;
        else if (prevCanonical && !currCanonical) keepCurrent = false;
        else keepCurrent = (r.volume ?? 0) > (prev.volume ?? 0);
      } else if (canonTf === "d1") {
        const prevCanonical = new Date(prev.timestamp).getUTCHours() === 21;
        const currCanonical = new Date(r.timestamp).getUTCHours() === 21;
        if (!prevCanonical && currCanonical) keepCurrent = true;
        else if (prevCanonical && !currCanonical) keepCurrent = false;
        else keepCurrent = (r.volume ?? 0) > (prev.volume ?? 0);
      } else {
        keepCurrent = (r.volume ?? 0) > (prev.volume ?? 0);
      }
      if (keepCurrent) {
        filteredRows[filteredRows.length - 1] = r;
      }
    }
  }

  return filteredRows.map((r) => ({
    timestamp: r.timestamp,
    open: r.open,
    high: r.high,
    low: r.low,
    close: r.close,
    volume: r.volume,
  }));
}

export type CandleBounds = {
  earliestTs: number;
  latestTs: number;
  count: number;
};

/**
 * Get earliest, latest timestamp and count for a symbol + timeframe.
 */
export function getCandleBounds(
  symbol: string,
  timeframe: string,
  dbInstance?: DatabaseSync,
): CandleBounds | null {
  const db = dbInstance ?? getCandleDb();
  const maxTs = Date.now() + 60_000;
  const stmt = db.prepare(`
    SELECT
      MIN(timestamp) as earliestTs,
      MAX(timestamp) as latestTs,
      COUNT(*) as count
    FROM historical_candles
    WHERE symbol = ? AND timeframe = ?
      AND timestamp >= 946684800000 AND timestamp <= ?
  `);

  const row = stmt.get(symbol.toUpperCase(), timeframe.toLowerCase(), maxTs) as {
    earliestTs: number | null;
    latestTs: number | null;
    count: number;
  } | undefined;

  if (!row || row.count === 0 || row.earliestTs === null || row.latestTs === null) {
    return null;
  }

  return {
    earliestTs: row.earliestTs,
    latestTs: row.latestTs,
    count: row.count,
  };
}

/**
 * Summary of all cached symbols and timeframes in SQLite.
 */
export function getDatabaseStats(dbInstance?: DatabaseSync): {
  totalCandles: number;
  series: Array<{
    symbol: string;
    timeframe: string;
    count: number;
    earliestTs: number;
    latestTs: number;
  }>;
} {
  const db = dbInstance ?? getCandleDb();
  const totalStmt = db.prepare("SELECT COUNT(*) as total FROM historical_candles");
  const totalRow = totalStmt.get() as { total: number } | undefined;

  const seriesStmt = db.prepare(`
    SELECT
      symbol,
      timeframe,
      COUNT(*) as count,
      MIN(timestamp) as earliestTs,
      MAX(timestamp) as latestTs
    FROM historical_candles
    GROUP BY symbol, timeframe
    ORDER BY symbol ASC, timeframe ASC
  `);

  const rows = seriesStmt.all() as Array<{
    symbol: string;
    timeframe: string;
    count: number;
    earliestTs: number;
    latestTs: number;
  }>;

  return {
    totalCandles: totalRow?.total ?? 0,
    series: rows,
  };
}
