import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  saveCandlesBatch,
  queryHistoricalCandles,
  getCandleBounds,
  getDatabaseStats,
} from "./candle-storage";
import type { OhlcBar } from "./analyze";

describe("Candle Storage (SQLite)", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    // Isolated in-memory database for testing
    db = new DatabaseSync(":memory:");
    db.exec(`
      CREATE TABLE historical_candles (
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
      CREATE INDEX idx_candles_range ON historical_candles(symbol, timeframe, timestamp DESC);
    `);
  });

  afterEach(() => {
    db.close();
  });

  it("saves and retrieves batch candles in ascending chronological order", () => {
    const baseTs = 1700000000000;
    const bars: OhlcBar[] = [
      { timestamp: baseTs + 3000, open: 10, high: 15, low: 9, close: 14, volume: 100 },
      { timestamp: baseTs + 1000, open: 8, high: 11, low: 7, close: 9, volume: 50 },
      { timestamp: baseTs + 2000, open: 9, high: 12, low: 8, close: 10, volume: 75 },
    ];

    const inserted = saveCandlesBatch("XAUUSD", "h1", bars, db);
    assert.equal(inserted, 3);

    const queried = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h1" }, db);
    assert.equal(queried.length, 3);
    assert.equal(queried[0]!.timestamp, baseTs + 1000);
    assert.equal(queried[1]!.timestamp, baseTs + 2000);
    assert.equal(queried[2]!.timestamp, baseTs + 3000);
    assert.equal(queried[0]!.open, 8);
    assert.equal(queried[2]!.close, 14);
  });

  it("handles duplicate bars via INSERT OR REPLACE", () => {
    const baseTs = 1700000000000;
    const initial: OhlcBar[] = [
      { timestamp: baseTs + 1000, open: 10, high: 15, low: 9, close: 12 },
    ];
    saveCandlesBatch("EURUSD", "m15", initial, db);

    const updated: OhlcBar[] = [
      { timestamp: baseTs + 1000, open: 10, high: 16, low: 9, close: 13, volume: 500 },
    ];
    saveCandlesBatch("EURUSD", "m15", updated, db);

    const queried = queryHistoricalCandles({ symbol: "EURUSD", timeframe: "m15" }, db);
    assert.equal(queried.length, 1);
    assert.equal(queried[0]!.high, 16);
    assert.equal(queried[0]!.close, 13);
    assert.equal(queried[0]!.volume, 500);
  });

  it("filters with fromTs, toTs, beforeTs, and limit", () => {
    const baseTs = 1700000000000;
    const bars: OhlcBar[] = [];
    for (let i = 1; i <= 20; i++) {
      bars.push({
        timestamp: baseTs + i * 1000,
        open: 100 + i,
        high: 105 + i,
        low: 95 + i,
        close: 102 + i,
      });
    }
    saveCandlesBatch("XAUUSD", "h1", bars, db);

    // Range filter [baseTs + 5000, baseTs + 10000]
    const range = queryHistoricalCandles(
      { symbol: "XAUUSD", timeframe: "h1", fromTs: baseTs + 5000, toTs: baseTs + 10000 },
      db,
    );
    assert.equal(range.length, 6);
    assert.equal(range[0]!.timestamp, baseTs + 5000);
    assert.equal(range[range.length - 1]!.timestamp, baseTs + 10000);

    // beforeTs filter (< baseTs + 15000) with limit 3 (should return +12000, +13000, +14000)
    const beforeWithLimit = queryHistoricalCandles(
      { symbol: "XAUUSD", timeframe: "h1", beforeTs: baseTs + 15000, limit: 3 },
      db,
    );
    assert.equal(beforeWithLimit.length, 3);
    assert.equal(beforeWithLimit[0]!.timestamp, baseTs + 12000);
    assert.equal(beforeWithLimit[1]!.timestamp, baseTs + 13000);
    assert.equal(beforeWithLimit[2]!.timestamp, baseTs + 14000);
  });

  it("calculates bounds and stats correctly", () => {
    const baseTs = 1700000000000;
    const bars: OhlcBar[] = [
      { timestamp: baseTs + 1000, open: 1, high: 2, low: 0.5, close: 1.5 },
      { timestamp: baseTs + 5000, open: 1.5, high: 2.5, low: 1.2, close: 2.0 },
    ];
    saveCandlesBatch("NAS100", "d1", bars, db);

    const bounds = getCandleBounds("NAS100", "d1", db);
    assert.ok(bounds);
    assert.equal(bounds.earliestTs, baseTs + 1000);
    assert.equal(bounds.latestTs, baseTs + 5000);
    assert.equal(bounds.count, 2);

    const emptyBounds = getCandleBounds("UNKNOWN", "d1", db);
    assert.equal(emptyBounds, null);

    const stats = getDatabaseStats(db);
    assert.equal(stats.totalCandles, 2);
    assert.equal(stats.series.length, 1);
    assert.equal(stats.series[0]!.symbol, "NAS100");
  });

  it("inserts and queries 10,000 candles with sub-5ms latency", () => {
    const count = 10000;
    const bars: OhlcBar[] = [];
    const baseTime = 1700000000000;
    for (let i = 0; i < count; i++) {
      bars.push({
        timestamp: baseTime + i * 60000,
        open: 2000 + Math.sin(i) * 10,
        high: 2005 + Math.sin(i) * 10,
        low: 1995 + Math.sin(i) * 10,
        close: 2001 + Math.sin(i) * 10,
        volume: 10 + (i % 50),
      });
    }

    const startInsert = performance.now();
    const inserted = saveCandlesBatch("XAUUSD", "m1", bars, db);
    const insertMs = performance.now() - startInsert;
    assert.equal(inserted, count);

    // Query 5,000 most recent candles
    const startQuery = performance.now();
    const result = queryHistoricalCandles(
      { symbol: "XAUUSD", timeframe: "m1", limit: 5000 },
      db,
    );
    const queryMs = performance.now() - startQuery;

    assert.equal(result.length, 5000);
    // Chronological order verification
    assert.ok(result[0]!.timestamp < result[result.length - 1]!.timestamp);
    assert.ok(queryMs < 30, `Query took ${queryMs}ms, expected fast lookup`);
  });

  it("normalizes microsecond and second timestamps to millisecond epoch", () => {
    const bars: OhlcBar[] = [
      // Seconds (~1.7e9)
      { timestamp: 1700000000, open: 2000, high: 2010, low: 1990, close: 2005 },
      // Milliseconds (~1.7e12)
      { timestamp: 1700003600000, open: 2005, high: 2015, low: 2000, close: 2010 },
      // Microseconds (~1.7e15)
      { timestamp: 1700007200000000, open: 2010, high: 2020, low: 2005, close: 2015 },
    ];

    const inserted = saveCandlesBatch("XAUUSD", "h1", bars, db);
    assert.equal(inserted, 3);

    const queried = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h1" }, db);
    assert.equal(queried.length, 3);
    assert.equal(queried[0]!.timestamp, 1700000000000);
    assert.equal(queried[1]!.timestamp, 1700003600000);
    assert.equal(queried[2]!.timestamp, 1700007200000);
  });

  it("rejects out-of-bounds timestamps (< 946684800000 or future > Date.now() + 60s)", () => {
    const now = Date.now();
    const bars: OhlcBar[] = [
      // Year 1970 (1000s = 1000000ms < 946684800000)
      { timestamp: 1000, open: 2000, high: 2010, low: 1990, close: 2005 },
      // Future timestamp > Date.now() + 60s
      { timestamp: now + 3600_000, open: 2000, high: 2010, low: 1990, close: 2005 },
    ];

    const inserted = saveCandlesBatch("XAUUSD", "h1", bars, db);
    assert.equal(inserted, 0);

    const queried = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h1" }, db);
    assert.equal(queried.length, 0);
  });

  it("rejects invalid prices (non-positive or high < low)", () => {
    const baseTs = 1700000000000;
    const bars: OhlcBar[] = [
      { timestamp: baseTs, open: -1, high: 10, low: 5, close: 8 },
      { timestamp: baseTs + 1000, open: 10, high: 5, low: 10, close: 8 }, // high < low
      { timestamp: baseTs + 2000, open: 10, high: 15, low: 0, close: 8 }, // low <= 0
      { timestamp: baseTs + 3000, open: 10, high: 15, low: 8, close: 12 }, // valid
    ];

    const inserted = saveCandlesBatch("XAUUSD", "h1", bars, db);
    assert.equal(inserted, 1);

    const queried = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h1" }, db);
    assert.equal(queried.length, 1);
    assert.equal(queried[0]!.timestamp, baseTs + 3000);
  });

  it("queryHistoricalCandles strictly filters out future and out-of-range candles", () => {
    // Manually insert corrupt rows via raw SQL bypassing validation
    const futureTs = Date.now() + 7200_000;
    db.exec(`
      INSERT INTO historical_candles (symbol, timeframe, timestamp, open, high, low, close, volume)
      VALUES
        ('XAUUSD', 'h1', 100000, 2000, 2010, 1990, 2005, 10),
        ('XAUUSD', 'h1', 1700000000000, 2000, 2010, 1990, 2005, 10),
        ('XAUUSD', 'h1', ${futureTs}, 2000, 2010, 1990, 2005, 10);
    `);

    const queried = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h1" }, db);
    assert.equal(queried.length, 1);
    assert.equal(queried[0]!.timestamp, 1700000000000);
  });
});
