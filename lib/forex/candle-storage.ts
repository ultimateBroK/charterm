import "@/lib/db/suppress-sqlite-warning";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { OhlcBar } from "./analyze";

let candleDb: DatabaseSync | null = null;
let insertStmt: StatementSync | null = null;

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
    PRAGMA cache_size = -16000;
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

  // Startup database sanitization: purge corrupted mock artifacts & out-of-range timestamps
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
  `);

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

  db.exec("BEGIN TRANSACTION;");
  try {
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
      const maxAllowedTs = Date.now() + 60_000;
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

      const vol = Number.isFinite(bar.volume) ? (bar.volume ?? 0) : 0;
      stmt.run(sym, tf, ts, bar.open, bar.high, bar.low, bar.close, vol);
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

  return rows.map((r) => ({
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
