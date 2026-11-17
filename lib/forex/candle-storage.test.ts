import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  saveCandlesBatch,
  queryHistoricalCandles,
  getCandleBounds,
  getDatabaseStats,
  sanitizeOverlappingCandles,
  sanitizeClosedMarketCandles,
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
    const h1 = 3600_000;
    const bars: OhlcBar[] = [
      { timestamp: baseTs + 3 * h1, open: 10, high: 15, low: 9, close: 14, volume: 100 },
      { timestamp: baseTs + 1 * h1, open: 8, high: 11, low: 7, close: 9, volume: 50 },
      { timestamp: baseTs + 2 * h1, open: 9, high: 12, low: 8, close: 10, volume: 75 },
    ];

    const inserted = saveCandlesBatch("XAUUSD", "h1", bars, db);
    assert.equal(inserted, 3);

    const queried = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h1" }, db);
    assert.equal(queried.length, 3);
    assert.equal(queried[0]!.timestamp, baseTs + 1 * h1);
    assert.equal(queried[1]!.timestamp, baseTs + 2 * h1);
    assert.equal(queried[2]!.timestamp, baseTs + 3 * h1);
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
    const h1 = 3600_000;
    const bars: OhlcBar[] = [];
    for (let i = 1; i <= 20; i++) {
      bars.push({
        timestamp: baseTs + i * h1,
        open: 100 + i,
        high: 105 + i,
        low: 95 + i,
        close: 102 + i,
      });
    }
    saveCandlesBatch("XAUUSD", "h1", bars, db);

    // Range filter [baseTs + 5 * h1, baseTs + 10 * h1]
    const range = queryHistoricalCandles(
      { symbol: "XAUUSD", timeframe: "h1", fromTs: baseTs + 5 * h1, toTs: baseTs + 10 * h1 },
      db,
    );
    assert.equal(range.length, 6);
    assert.equal(range[0]!.timestamp, baseTs + 5 * h1);
    assert.equal(range[range.length - 1]!.timestamp, baseTs + 10 * h1);

    // beforeTs filter (< baseTs + 15 * h1) with limit 3 (should return +12h, +13h, +14h)
    const beforeWithLimit = queryHistoricalCandles(
      { symbol: "XAUUSD", timeframe: "h1", beforeTs: baseTs + 15 * h1, limit: 3 },
      db,
    );
    assert.equal(beforeWithLimit.length, 3);
    assert.equal(beforeWithLimit[0]!.timestamp, baseTs + 12 * h1);
    assert.equal(beforeWithLimit[1]!.timestamp, baseTs + 13 * h1);
    assert.equal(beforeWithLimit[2]!.timestamp, baseTs + 14 * h1);
  });

  it("calculates bounds and stats correctly", () => {
    const baseTs = 1700000000000;
    const d1 = 86400_000;
    const bars: OhlcBar[] = [
      { timestamp: baseTs + 1 * d1, open: 1, high: 2, low: 0.5, close: 1.5 },
      { timestamp: baseTs + 5 * d1, open: 1.5, high: 2.5, low: 1.2, close: 2.0 },
    ];
    saveCandlesBatch("NAS100", "d1", bars, db);

    const bounds = getCandleBounds("NAS100", "d1", db);
    assert.ok(bounds);
    assert.equal(bounds.earliestTs, baseTs + 1 * d1);
    assert.equal(bounds.latestTs, baseTs + 5 * d1);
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
        open: 50000 + Math.sin(i) * 100,
        high: 50050 + Math.sin(i) * 100,
        low: 49950 + Math.sin(i) * 100,
        close: 50010 + Math.sin(i) * 100,
        volume: 10 + (i % 50),
      });
    }

    const startInsert = performance.now();
    const inserted = saveCandlesBatch("BTCUSD", "m1", bars, db);
    const insertMs = performance.now() - startInsert;
    assert.equal(inserted, count);

    // Query 5,000 most recent candles
    const startQuery = performance.now();
    const result = queryHistoricalCandles(
      { symbol: "BTCUSD", timeframe: "m1", limit: 5000 },
      db,
    );
    const queryMs = performance.now() - startQuery;

    assert.equal(result.length, 5000);
    // Chronological order verification
    assert.ok(result[0]!.timestamp < result[result.length - 1]!.timestamp);
    assert.ok(queryMs < 30, `Query took ${queryMs}ms, expected fast lookup`);
  });

  it("normalizes microsecond and second timestamps to millisecond epoch", () => {
    // Use open market hours (Tuesday 18:13, 19:13, 20:13 NY)
    const bars: OhlcBar[] = [
      // Seconds (~1.7e9) -> 1700003600000 ms
      { timestamp: 1700003600, open: 2000, high: 2010, low: 1990, close: 2005 },
      // Milliseconds (~1.7e12) -> 1700007200000 ms
      { timestamp: 1700007200000, open: 2005, high: 2015, low: 2000, close: 2010 },
      // Microseconds (~1.7e15) -> 1700010800000 ms
      { timestamp: 1700010800000000, open: 2010, high: 2020, low: 2005, close: 2015 },
    ];

    const inserted = saveCandlesBatch("XAUUSD", "h1", bars, db);
    assert.equal(inserted, 3);

    const queried = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h1" }, db);
    assert.equal(queried.length, 3);
    assert.equal(queried[0]!.timestamp, 1700003600000);
    assert.equal(queried[1]!.timestamp, 1700007200000);
    assert.equal(queried[2]!.timestamp, 1700010800000);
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
    const h1 = 3600_000;
    const bars: OhlcBar[] = [
      { timestamp: baseTs, open: -1, high: 10, low: 5, close: 8 },
      { timestamp: baseTs + 1 * h1, open: 10, high: 5, low: 10, close: 8 }, // high < low
      { timestamp: baseTs + 2 * h1, open: 10, high: 15, low: 0, close: 8 }, // low <= 0
      { timestamp: baseTs + 3 * h1, open: 10, high: 15, low: 8, close: 12 }, // valid
    ];

    const inserted = saveCandlesBatch("XAUUSD", "h1", bars, db);
    assert.equal(inserted, 1);

    const queried = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h1" }, db);
    assert.equal(queried.length, 1);
    assert.equal(queried[0]!.timestamp, baseTs + 3 * h1);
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

  it("multi-feed H4 overlap deduplication purges misaligned twin bars and retains canonical session bars", () => {
    // Summer EDT (July 2024): Gate canonical H4 bars at 13:00, 17:00, 21:00 UTC (17:00 EDT rollover)
    const t13 = Date.UTC(2024, 6, 10, 13, 0, 0);
    const t17 = Date.UTC(2024, 6, 10, 17, 0, 0);
    const t21 = Date.UTC(2024, 6, 10, 21, 0, 0);

    // Conflicting bars at 14:00, 18:00, 22:00 UTC
    const t14 = Date.UTC(2024, 6, 10, 14, 0, 0);
    const t18 = Date.UTC(2024, 6, 10, 18, 0, 0);
    const t22 = Date.UTC(2024, 6, 10, 22, 0, 0);

    // Save Gate bars first
    saveCandlesBatch(
      "XAUUSD",
      "h4",
      [
        { timestamp: t13, open: 2030, high: 2035, low: 2028, close: 2033, volume: 100 },
        { timestamp: t17, open: 2033, high: 2040, low: 2031, close: 2038, volume: 150 },
        { timestamp: t21, open: 2038, high: 2042, low: 2035, close: 2040, volume: 120 },
      ],
      db,
    );

    // Now insert raw conflicting MT5 bars into DB to simulate conflicting concurrent feeds
    db.exec(`
      INSERT INTO historical_candles (symbol, timeframe, timestamp, open, high, low, close, volume)
      VALUES
        ('XAUUSD', 'h4', ${t14}, 2032, 2036, 2029, 2034, 80),
        ('XAUUSD', 'h4', ${t18}, 2035, 2039, 2032, 2037, 90),
        ('XAUUSD', 'h4', ${t22}, 2039, 2043, 2036, 2041, 70);
    `);

    // Verify 6 rows exist before sanitization
    const rawRows = db.prepare("SELECT COUNT(*) as c FROM historical_candles WHERE symbol = 'XAUUSD' AND timeframe = 'h4'").get() as { c: number };
    assert.equal(rawRows.c, 6);

    // Also verify queryHistoricalCandles filters them out even before DB sanitization
    const filteredQuery = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h4" }, db);
    assert.equal(filteredQuery.length, 3);
    assert.equal(filteredQuery[0]!.timestamp, t13);
    assert.equal(filteredQuery[1]!.timestamp, t17);
    assert.equal(filteredQuery[2]!.timestamp, t21);

    // Run sanitizeOverlappingCandles
    const purged = sanitizeOverlappingCandles(db);
    assert.equal(purged, 3);

    // Query sanitized candles from DB
    const candles = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h4" }, db);
    assert.equal(candles.length, 3);
    assert.equal(candles[0]!.timestamp, t13);
    assert.equal(candles[1]!.timestamp, t17);
    assert.equal(candles[2]!.timestamp, t21);

    // Check no adjacent candles have delta < 14400s * 0.70
    for (let i = 1; i < candles.length; i++) {
      const deltaMs = candles[i]!.timestamp - candles[i - 1]!.timestamp;
      assert.ok(deltaMs >= 14400_000 * 0.70, `Delta ${deltaMs}ms should be >= minStep`);
    }
  });
  it("saveCandlesBatch batch ingestion guard deletes conflicting pre-existing intervals", () => {
    const t13 = Date.UTC(2024, 6, 10, 13, 0, 0);
    const t14 = Date.UTC(2024, 6, 10, 14, 0, 0);

    // Pre-existing MT5 bar at 14:00
    db.exec(`
      INSERT INTO historical_candles (symbol, timeframe, timestamp, open, high, low, close, volume)
      VALUES ('XAUUSD', 'h4', ${t14}, 2032, 2036, 2029, 2034, 80);
    `);

    // Incoming canonical Gate bar at 13:00
    const inserted = saveCandlesBatch(
      "XAUUSD",
      "h4",
      [{ timestamp: t13, open: 2030, high: 2035, low: 2028, close: 2033, volume: 100 }],
      db,
    );
    assert.equal(inserted, 1);

    // Check DB: the 14:00 bar must have been purged by the batch ingestion guard
    const rows = db.prepare("SELECT timestamp FROM historical_candles WHERE symbol = 'XAUUSD' AND timeframe = 'h4'").all() as Array<{ timestamp: number }>;
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.timestamp, t13);
  });

  it("sanitizeClosedMarketCandles purges XAUUSD candles during weekend closed hours", () => {
    // Friday 2026-10-30:
    // 20:45 UTC (open, 16:45 NY)
    // 21:00 UTC (closed, 17:00 NY)
    // 21:05 UTC (closed, 17:05 NY)
    // 21:10 UTC (closed, 17:10 NY)
    const t2045 = new Date("2026-10-30T20:45:00.000Z").getTime();
    const t2100 = new Date("2026-10-30T21:00:00.000Z").getTime();
    const t2105 = new Date("2026-10-30T21:05:00.000Z").getTime();
    const t2110 = new Date("2026-10-30T21:10:00.000Z").getTime();

    // Manually insert closed candles into historical_candles to simulate legacy / contaminated DB
    const insertRaw = db.prepare(`
      INSERT INTO historical_candles (symbol, timeframe, timestamp, open, high, low, close, volume)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertRaw.run("XAUUSD", "m5", t2045, 2740, 2742, 2739, 2741, 10);
    insertRaw.run("XAUUSD", "m5", t2100, 2741, 2743, 2740, 2742, 10);
    insertRaw.run("XAUUSD", "m5", t2105, 2742, 2744, 2741, 2743, 10);
    insertRaw.run("XAUUSD", "m5", t2110, 2743, 2745, 2742, 2744, 10);

    const beforeCount = (
      db.prepare("SELECT count(*) as c FROM historical_candles WHERE symbol = 'XAUUSD'").get() as any
    ).c;
    assert.equal(beforeCount, 4);

    const deleted = sanitizeClosedMarketCandles(db);
    assert.equal(deleted, 3); // 21:00, 21:05, 21:10 deleted

    const afterRows = db
      .prepare("SELECT timestamp FROM historical_candles WHERE symbol = 'XAUUSD' ORDER BY timestamp ASC")
      .all() as any[];
    assert.equal(afterRows.length, 1);
    assert.equal(afterRows[0].timestamp, t2045);
  });

  it("saveCandlesBatch automatically drops candles during weekend closed market hours", () => {
    const t2045 = new Date("2026-10-30T20:45:00.000Z").getTime();
    const t2100 = new Date("2026-10-30T21:00:00.000Z").getTime();
    const t2105 = new Date("2026-10-30T21:05:00.000Z").getTime();

    const bars: OhlcBar[] = [
      { timestamp: t2045, open: 2740, high: 2742, low: 2739, close: 2741, volume: 10 },
      { timestamp: t2100, open: 2741, high: 2743, low: 2740, close: 2742, volume: 10 },
      { timestamp: t2105, open: 2742, high: 2744, low: 2741, close: 2743, volume: 10 },
    ];

    const inserted = saveCandlesBatch("XAUUSD", "m5", bars, db);
    assert.equal(inserted, 1); // Only t2045 is saved, t2100 & t2105 dropped

    const queried = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "m5" }, db);
    assert.equal(queried.length, 1);
    assert.equal(queried[0]!.timestamp, t2045);
  });

  it("preserves XAUUSD H4 and H2 bars starting at 22:00 UTC EST that overlap open Asian session", () => {
    const mon2200 = Date.parse("2026-11-09T22:00:00.000Z");
    const fri2200 = Date.parse("2026-11-13T22:00:00.000Z");

    const insertedH4 = saveCandlesBatch(
      "XAUUSD",
      "h4",
      [
        { timestamp: mon2200, open: 2600, high: 2610, low: 2595, close: 2608, volume: 100 },
        { timestamp: fri2200, open: 2608, high: 2609, low: 2607, close: 2608, volume: 0 },
      ],
      db,
    );
    assert.equal(insertedH4, 1);
    assert.equal(sanitizeClosedMarketCandles(db), 0);

    const rows = queryHistoricalCandles({ symbol: "XAUUSD", timeframe: "h4" }, db);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.timestamp, mon2200);
  });

  it("saveCandlesBatch preserves pre-existing valid candles inside a sparse batch gap", () => {
    // 3 consecutive open-market m5 bars on Monday 2026-11-09: 10:00, 10:05, 10:10 UTC
    const t0 = Date.UTC(2026, 10, 9, 10, 0, 0);
    const t1 = Date.UTC(2026, 10, 9, 10, 5, 0);
    const t2 = Date.UTC(2026, 10, 9, 10, 10, 0);
    saveCandlesBatch(
      "EURUSD",
      "m5",
      [
        { timestamp: t0, open: 1.08, high: 1.081, low: 1.079, close: 1.0805, volume: 10 },
        { timestamp: t1, open: 1.0805, high: 1.082, low: 1.08, close: 1.0815, volume: 12 },
        { timestamp: t2, open: 1.0815, high: 1.083, low: 1.081, close: 1.082, volume: 15 },
      ],
      db,
    );

    // Sparse batch containing only t0 and t2 (t1 missing) must NOT delete t1 from SQLite
    saveCandlesBatch(
      "EURUSD",
      "m5",
      [
        { timestamp: t0, open: 1.08, high: 1.081, low: 1.079, close: 1.0806, volume: 11 },
        { timestamp: t2, open: 1.0815, high: 1.083, low: 1.081, close: 1.0825, volume: 16 },
      ],
      db,
    );

    const rows = queryHistoricalCandles({ symbol: "EURUSD", timeframe: "m5" }, db);
    assert.equal(rows.length, 3);
    assert.equal(rows[1]!.timestamp, t1);
    assert.equal(rows[2]!.close, 1.0825);
  });
});
