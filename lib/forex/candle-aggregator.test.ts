import { describe, expect, it } from "bun:test";
import {
  LiveCandleAggregator,
  aggregateTick,
  aggregateM1Bar,
  getBucketTimes,
  isCanonicalSessionBar,
  normalizeTimeframe,
  fillCandleGaps,
  type LiveCandle,
  type TradingCandle,
  TIMEFRAME_MS,
} from "./candle-aggregator";

describe("candle-aggregator", () => {
  describe("timeframe normalization and bucketing", () => {
    it("normalizes various timeframe formats correctly", () => {
      expect(normalizeTimeframe("1m")).toBe("m1");
      expect(normalizeTimeframe("5m")).toBe("m5");
      expect(normalizeTimeframe("15m")).toBe("m15");
      expect(normalizeTimeframe("1h")).toBe("h1");
      expect(normalizeTimeframe("4h")).toBe("h4");
      expect(normalizeTimeframe("1d")).toBe("d1");
      expect(normalizeTimeframe("M1")).toBe("m1");
      expect(normalizeTimeframe("H1")).toBe("h1");
      expect(normalizeTimeframe("m5")).toBe("m5");
      expect(normalizeTimeframe("2m")).toBe("m2");
      expect(normalizeTimeframe("3m")).toBe("m3");
      expect(normalizeTimeframe("10m")).toBe("m10");
      expect(normalizeTimeframe("M2")).toBe("m2");
      expect(normalizeTimeframe("M10")).toBe("m10");
    });

    it("calculates correct bucket times for M1 and M5", () => {
      // 2026-04-20 12:34:56.789 UTC
      const ts = Date.UTC(2026, 3, 20, 12, 34, 56, 789);
      const m1Bucket = getBucketTimes(ts, "m1");
      // M1 bucket should be 12:34:00
      expect(m1Bucket.bucketMs).toBe(Date.UTC(2026, 3, 20, 12, 34, 0));
      expect(m1Bucket.bucketSec).toBe(m1Bucket.bucketMs / 1000);

      const m5Bucket = getBucketTimes(ts, "m5");
      // M5 bucket should be 12:30:00
      expect(m5Bucket.bucketMs).toBe(Date.UTC(2026, 3, 20, 12, 30, 0));
      expect(m5Bucket.bucketSec).toBe(m5Bucket.bucketMs / 1000);

      const h1Bucket = getBucketTimes(ts, "h1");
      // H1 bucket should be 12:00:00
      expect(h1Bucket.bucketMs).toBe(Date.UTC(2026, 3, 20, 12, 0, 0));
      expect(h1Bucket.bucketSec).toBe(h1Bucket.bucketMs / 1000);

      // M2 bucket for 12:34:56 should be 12:34:00 (since 34 is even)
      const m2Bucket = getBucketTimes(ts, "m2");
      expect(m2Bucket.bucketMs).toBe(Date.UTC(2026, 3, 20, 12, 34, 0));

      // M3 bucket for 12:34:56 should be 12:33:00 (floor(34/3)*3 = 33)
      const m3Bucket = getBucketTimes(ts, "m3");
      expect(m3Bucket.bucketMs).toBe(Date.UTC(2026, 3, 20, 12, 33, 0));

      // M10 bucket for 12:34:56 should be 12:30:00 (floor(34/10)*10 = 30)
      const m10Bucket = getBucketTimes(ts, "m10");
      expect(m10Bucket.bucketMs).toBe(Date.UTC(2026, 3, 20, 12, 30, 0));
    });
  });

  describe("aggregateTick", () => {
    it("creates a new candle from the first tick", () => {
      const baseMs = 1700000000000;
      const res = aggregateTick(
        null,
        { symbol: "EURUSD", price: 1.085, volume: 2, timestamp: baseMs, source: "mt5" },
        "m1"
      );
      expect(res.current.symbol).toBe("EURUSD");
      expect(res.current.open).toBe(1.085);
      expect(res.current.high).toBe(1.085);
      expect(res.current.low).toBe(1.085);
      expect(res.current.close).toBe(1.085);
      expect(res.current.volume).toBe(2);
      expect(res.current.isClosed).toBe(false);
      expect(res.current.source).toBe("mt5");
      expect(res.closed).toBeUndefined();
    });

    it("updates within the same bucket without creating new candle", () => {
      const baseMs = 1700000000000; // aligned bucket
      const first = aggregateTick(
        null,
        { symbol: "EURUSD", price: 1.085, volume: 1, timestamp: baseMs + 5000 },
        "m1"
      ).current;

      const second = aggregateTick(
        first,
        { symbol: "EURUSD", price: 1.089, volume: 2, timestamp: baseMs + 15000 },
        "m1"
      );
      expect(second.current.high).toBe(1.089);
      expect(second.current.low).toBe(1.085);
      expect(second.current.close).toBe(1.089);
      expect(second.current.volume).toBe(3);
      expect(second.closed).toBeUndefined();

      const third = aggregateTick(
        second.current,
        { symbol: "EURUSD", price: 1.082, volume: 1, timestamp: baseMs + 25000 },
        "m1"
      );
      expect(third.current.high).toBe(1.089);
      expect(third.current.low).toBe(1.082);
      expect(third.current.close).toBe(1.082);
      expect(third.current.open).toBe(1.085);
      expect(third.closed).toBeUndefined();
    });

    it("closes previous candle and emits new candle when crossing timeframe boundary", () => {
      const baseMs = 1700000000000;
      const first = aggregateTick(
        null,
        { symbol: "EURUSD", price: 1.085, timestamp: baseMs + 10000 },
        "m1"
      ).current;

      // Next tick 65s later -> next M1 bucket
      const nextTickTime = baseMs + 65000;
      const result = aggregateTick(
        first,
        { symbol: "EURUSD", price: 1.088, timestamp: nextTickTime },
        "m1"
      );

      expect(result.closed).toBeDefined();
      expect(result.closed!.isClosed).toBe(true);
      expect(result.closed!.close).toBe(1.085);
      expect(result.closed!.time).toBe(Math.floor(baseMs / 60000) * 60);

      expect(result.current.isClosed).toBe(false);
      expect(result.current.open).toBe(1.088);
      expect(result.current.high).toBe(1.088);
      expect(result.current.low).toBe(1.088);
      expect(result.current.close).toBe(1.088);
      expect(result.current.time).toBe(Math.floor(nextTickTime / 60000) * 60);
    });

    it("preserves non-consecutive gap open when tick jumps > 1.5 steps", () => {
      const baseMs = 1700000000000;
      const first = aggregateTick(
        null,
        { symbol: "EURUSD", price: 1.085, timestamp: baseMs + 10000 },
        "m1"
      ).current;

      // Next tick 3 minutes later -> non-consecutive gap
      const nextTickTime = baseMs + 190000;
      const result = aggregateTick(
        first,
        { symbol: "EURUSD", price: 1.092, timestamp: nextTickTime },
        "m1"
      );

      expect(result.closed?.close).toBe(1.085);
      expect(result.current.open).toBe(1.092);
      expect(result.current.close).toBe(1.092);
    });
  });

  describe("aggregateM1Bar into higher timeframe (e.g. M5)", () => {
    it("aggregates consecutive M1 bars into an M5 bar accurately", () => {
      const startMs = 1700000000000; // assume 12:00:00
      const bucketSec = Math.floor(startMs / 300000) * 300; // M5 bucket start

      let currentCandle: any = null;

      // 5 M1 bars:
      // Bar 1: O=100, H=105, L=98, C=103, V=10
      const b1 = aggregateM1Bar(currentCandle, "XAUUSD", {
        time: bucketSec,
        open: 100,
        high: 105,
        low: 98,
        close: 103,
        volume: 10,
        source: "mt5",
      }, "m5");
      currentCandle = b1.current;
      expect(currentCandle.open).toBe(100);
      expect(currentCandle.high).toBe(105);
      expect(currentCandle.low).toBe(98);
      expect(currentCandle.close).toBe(103);
      expect(b1.closed).toBeUndefined();

      // Bar 2: H=110, L=101, C=108, V=20
      const b2 = aggregateM1Bar(currentCandle, "XAUUSD", {
        time: bucketSec + 60,
        open: 103,
        high: 110,
        low: 101,
        close: 108,
        volume: 20,
      }, "m5");
      currentCandle = b2.current;
      expect(currentCandle.open).toBe(100);
      expect(currentCandle.high).toBe(110);
      expect(currentCandle.low).toBe(98);
      expect(currentCandle.close).toBe(108);

      // Bar 3: H=109, L=92, C=95
      const b3 = aggregateM1Bar(currentCandle, "XAUUSD", {
        time: bucketSec + 120,
        open: 108,
        high: 109,
        low: 92,
        close: 95,
        volume: 15,
      }, "m5");
      currentCandle = b3.current;
      expect(currentCandle.low).toBe(92);
      expect(currentCandle.close).toBe(95);

      // Bar 4: H=99, L=94, C=97
      const b4 = aggregateM1Bar(currentCandle, "XAUUSD", {
        time: bucketSec + 180,
        open: 95,
        high: 99,
        low: 94,
        close: 97,
        volume: 8,
      }, "m5");
      currentCandle = b4.current;

      // Bar 5: H=102, L=96, C=101
      const b5 = aggregateM1Bar(currentCandle, "XAUUSD", {
        time: bucketSec + 240,
        open: 97,
        high: 102,
        low: 96,
        close: 101,
        volume: 12,
      }, "m5");
      currentCandle = b5.current;

      expect(currentCandle.open).toBe(100);
      expect(currentCandle.high).toBe(110);
      expect(currentCandle.low).toBe(92);
      expect(currentCandle.close).toBe(101);
      expect(currentCandle.isClosed).toBe(false);

      // Now next M1 bar is at bucketSec + 300 (starts new M5 candle)
      const b6 = aggregateM1Bar(currentCandle, "XAUUSD", {
        time: bucketSec + 300,
        open: 101,
        high: 104,
        low: 100,
        close: 103,
        volume: 5,
      }, "m5");

      expect(b6.closed).toBeDefined();
      expect(b6.closed!.open).toBe(100);
      expect(b6.closed!.high).toBe(110);
      expect(b6.closed!.low).toBe(92);
      expect(b6.closed!.close).toBe(101);
      expect(b6.closed!.isClosed).toBe(true);

      expect(b6.current.open).toBe(101);
      expect(b6.current.high).toBe(104);
      expect(b6.current.low).toBe(100);
      expect(b6.current.close).toBe(103);
      expect(b6.current.isClosed).toBe(false);
      expect(b6.current.time).toBe(bucketSec + 300);
    });
  });

  describe("LiveCandleAggregator class", () => {
    it("handles multiple symbols and timeframes independently", () => {
      const agg = new LiveCandleAggregator();

      agg.seedFromHistory("EURUSD", "m1", {
        time: 1700000000,
        open: 1.08,
        high: 1.09,
        low: 1.07,
        close: 1.085,
        volume: 50,
      });

      const eurusd = agg.getCandle("EURUSD", "m1");
      expect(eurusd).not.toBeNull();
      expect(eurusd?.close).toBe(1.085);

      expect(agg.getCandle("GBPUSD", "m1")).toBeNull();

      agg.processTick("GBPUSD", "m5", {
        price: 1.25,
        volume: 1,
        timestamp: 1700000000000,
        source: "gate",
      });

      const gbpusd = agg.getCandle("gbpusd", "5m");
      expect(gbpusd).not.toBeNull();
      expect(gbpusd?.close).toBe(1.25);
      expect(gbpusd?.source).toBe("gate");

      agg.clear("EURUSD");
      expect(agg.getCandle("EURUSD", "m1")).toBeNull();
      expect(agg.getCandle("GBPUSD", "m5")).not.toBeNull();

      agg.clear();
      expect(agg.getCandle("GBPUSD", "m5")).toBeNull();
    });
  });

  describe("fillCandleGaps", () => {
    const sampleBaseCandles: TradingCandle[] = [
      { time: 1000, open: 1.1, high: 1.15, low: 1.05, close: 1.12, volume: 10 },
      { time: 1060, open: 1.12, high: 1.18, low: 1.11, close: 1.16, volume: 15 },
      { time: 1120, open: 1.16, high: 1.2, low: 1.14, close: 1.18, volume: 20 },
    ];

    it("returns empty array if baseCandles is empty and liveCandle is null", () => {
      expect(fillCandleGaps([], null, "m1")).toEqual([]);
    });

    it("returns baseCandles if liveCandle is null", () => {
      expect(fillCandleGaps(sampleBaseCandles, null, "m1")).toBe(sampleBaseCandles);
    });

    it("returns single live candle if baseCandles is empty", () => {
      const live: LiveCandle = {
        symbol: "EURUSD",
        timeframe: "m1",
        time: 1120,
        open: 1.16,
        high: 1.22,
        low: 1.15,
        close: 1.21,
        volume: 5,
        isClosed: false,
        timestamp: 1120500,
        source: "gate",
      };
      const res = fillCandleGaps([], live, "m1");
      expect(res.length).toBe(1);
      expect(res[0]?.time).toBe(1120);
      expect(res[0]?.close).toBe(1.21);
    });

    it("updates within the same bucket by overlaying live bounds on the last bar", () => {
      const live: LiveCandle = {
        symbol: "EURUSD",
        timeframe: "m1",
        time: 1120, // Same bucket as sampleBaseCandles[2]
        open: 1.16,
        high: 1.25, // Higher than lastBar.high (1.20)
        low: 1.13,  // Lower than lastBar.low (1.14)
        close: 1.24,
        volume: 5,
        isClosed: false,
        timestamp: 1120500,
        source: "gate",
      };
      const res = fillCandleGaps(sampleBaseCandles, live, "m1");
      expect(res.length).toBe(3);
      const last = res[2]!;
      expect(last.time).toBe(1120);
      expect(last.open).toBe(1.16);
      expect(last.high).toBe(1.25);
      expect(last.low).toBe(1.13);
      expect(last.close).toBe(1.24);
      expect(last.volume).toBe(25); // 20 + 5
    });

    it("appends next consecutive candle (1 step) directly without filler candles", () => {
      const live: LiveCandle = {
        symbol: "EURUSD",
        timeframe: "m1",
        time: 1180, // 1120 + 60
        open: 1.18,
        high: 1.22,
        low: 1.17,
        close: 1.2,
        volume: 8,
        isClosed: false,
        timestamp: 1180500,
        source: "gate",
      };
      const res = fillCandleGaps(sampleBaseCandles, live, "m1");
      expect(res.length).toBe(4);
      expect(res[3]?.time).toBe(1180);
      expect(res[3]?.close).toBe(1.2);
    });

    it("fills gap with synthetic doji candles when live candle jumps 3 steps ahead", () => {
      const live: LiveCandle = {
        symbol: "EURUSD",
        timeframe: "m1",
        time: 1300, // 1120 -> 1180 -> 1240 -> 1300 (3 steps ahead)
        open: 1.18,
        high: 1.25,
        low: 1.18,
        close: 1.23,
        volume: 12,
        isClosed: false,
        timestamp: 1300500,
        source: "gate",
      };
      const res = fillCandleGaps(sampleBaseCandles, live, "m1");
      // Original 3 bars + 2 filler bars (1180, 1240) + 1 live bar (1300) = 6 bars
      expect(res.length).toBe(6);

      // Filler bar 1
      expect(res[3]?.time).toBe(1180);
      expect(res[3]?.open).toBe(1.18);
      expect(res[3]?.high).toBe(1.18);
      expect(res[3]?.low).toBe(1.18);
      expect(res[3]?.close).toBe(1.18);
      expect(res[3]?.volume).toBe(0);

      // Filler bar 2
      expect(res[4]?.time).toBe(1240);
      expect(res[4]?.open).toBe(1.18);
      expect(res[4]?.high).toBe(1.18);
      expect(res[4]?.low).toBe(1.18);
      expect(res[4]?.close).toBe(1.18);
      expect(res[4]?.volume).toBe(0);

      // Live bar
      expect(res[5]?.time).toBe(1300);
      expect(res[5]?.close).toBe(1.23);
    });

    it("handles millisecond timestamps correctly without inflating gap size", () => {
      const baseWithMs: TradingCandle[] = [
        { time: 1700000000000, open: 1.1, high: 1.15, low: 1.05, close: 1.12 },
      ];
      const liveWithMs: LiveCandle = {
        symbol: "EURUSD",
        timeframe: "m1",
        time: 1700000180000, // 1700000000s + 180s = 3 steps
        open: 1.12,
        high: 1.16,
        low: 1.11,
        close: 1.15,
        volume: 5,
        isClosed: false,
        timestamp: 1700000180500,
        source: "gate",
      };
      const res = fillCandleGaps(baseWithMs, liveWithMs, "m1");
      // 1 base + 2 fillers + 1 live = 4 candles
      expect(res.length).toBe(4);
      expect(res[1]?.time).toBe(1700000060);
      expect(res[2]?.time).toBe(1700000120);
      expect(res[3]?.time).toBe(1700000180);
    });

    it("does not synthesize flat dojis when gap is large (> 3 steps, e.g. weekend or session break)", () => {
      // Last base candle at 1120. Live candle at 1120 + 60 * 10 = 1720 (10 steps ahead)
      const live: LiveCandle = {
        symbol: "EURUSD",
        timeframe: "m1",
        time: 1720,
        open: 1.25,
        high: 1.30,
        low: 1.24,
        close: 1.28,
        volume: 25,
        isClosed: false,
        timestamp: 1720500,
        source: "gate",
      };
      const res = fillCandleGaps(sampleBaseCandles, live, "m1");
      // Original 3 base bars + 1 live bar = 4 bars (NO artificial flat dojis generated)
      expect(res.length).toBe(4);
      expect(res[0]?.time).toBe(1000);
      expect(res[1]?.time).toBe(1060);
      expect(res[2]?.time).toBe(1120);
      expect(res[3]?.time).toBe(1720);
      expect(res[3]?.close).toBe(1.28);
    });

    it("correctly updates running candle bounds when live candle has same timestamp", () => {
      const live: LiveCandle = {
        symbol: "EURUSD",
        timeframe: "m1",
        time: 1120, // same timestamp as last candle in sampleBaseCandles
        open: 1.15,
        high: 1.25, // higher than 1.18
        low: 1.10,  // lower than 1.14
        close: 1.22,
        volume: 10,
        isClosed: false,
        timestamp: 1120500,
        source: "gate",
      };
      const res = fillCandleGaps(sampleBaseCandles, live, "m1");
      expect(res.length).toBe(3);
      const last = res[2]!;
      expect(last.time).toBe(1120);
      expect(last.high).toBe(1.25);
      expect(last.low).toBe(1.10);
      expect(last.close).toBe(1.22);
      expect(last.volume).toBe(30); // 20 + 10
    });

    it("refuses to append live candle when it falls in market closed hours for forex/metals", () => {
      const saturdaySec = Math.floor(new Date("2026-03-28T12:00:00Z").getTime() / 1000);
      const liveWeekend: LiveCandle = {
        symbol: "XAUUSD",
        timeframe: "m1",
        time: saturdaySec,
        open: 2600,
        high: 2605,
        low: 2595,
        close: 2602,
        volume: 15,
        isClosed: false,
        timestamp: saturdaySec * 1000,
        source: "gate",
      };

      const res = fillCandleGaps(sampleBaseCandles, liveWeekend, "m1");
      expect(res).toBe(sampleBaseCandles);
      expect(res.length).toBe(3);
    });

    it("merges a real live candle during holiday_closed while still refusing weekend_closed", () => {
      const holidaySec = Math.floor(new Date("2026-11-27T20:00:00Z").getTime() / 1000);
      const baseAtHoliday: TradingCandle[] = [
        { time: holidaySec - 60, open: 3638, high: 3641, low: 3637, close: 3640, volume: 10 },
      ];
      const liveHoliday: LiveCandle = {
        symbol: "XAUUSD",
        timeframe: "m1",
        time: holidaySec,
        open: 3640,
        high: 3643,
        low: 3639,
        close: 3642,
        volume: 12,
        isClosed: false,
        timestamp: holidaySec * 1000,
        source: "mt5",
      };

      const res = fillCandleGaps(baseAtHoliday, liveHoliday, "m1");
      expect(res.length).toBe(2);
      expect(res[1]!.time).toBe(holidaySec);
      expect(res[1]!.close).toBe(3642);
    });

    it("allows appending live candle for 24/7 crypto symbols on weekends", () => {
      const saturdaySec = Math.floor(new Date("2026-03-28T12:00:00Z").getTime() / 1000);
      const liveCrypto: LiveCandle = {
        symbol: "BTCUSD",
        timeframe: "m1",
        time: saturdaySec,
        open: 85000,
        high: 85500,
        low: 84900,
        close: 85200,
        volume: 50,
        isClosed: false,
        timestamp: saturdaySec * 1000,
        source: "gate-ws",
      };

      const res = fillCandleGaps(sampleBaseCandles, liveCrypto, "m1");
      expect(res.length).toBe(4);
      const last = res[3]!;
      expect(last.time).toBe(saturdaySec);
      expect(last.close).toBe(85200);
    });

    it("updates existing candle instead of creating duplicate bar when live candle is within stepSec * 0.70", () => {
      const baseH4: TradingCandle[] = [
        {
          time: Math.floor(Date.UTC(2024, 0, 10, 17, 0, 0) / 1000),
          open: 2030,
          high: 2035,
          low: 2028,
          close: 2033,
          volume: 50,
        },
      ];
      // Incoming tick 1 hour later (18:00 UTC) on H4 (stepSec = 14400s)
      const liveH4: LiveCandle = {
        symbol: "XAUUSD",
        timeframe: "h4",
        time: Math.floor(Date.UTC(2024, 0, 10, 18, 0, 0) / 1000),
        open: 2033,
        high: 2038,
        low: 2031,
        close: 2036,
        volume: 30,
        isClosed: false,
        timestamp: Date.UTC(2024, 0, 10, 18, 0, 0),
        source: "mt5",
      };

      const res = fillCandleGaps(baseH4, liveH4, "h4");
      // Must remain 1 candle, updated in-place, NOT 2 overlapping candles
      expect(res.length).toBe(1);
      expect(res[0]!.time).toBe(baseH4[0]!.time);
      expect(res[0]!.high).toBe(2038);
      expect(res[0]!.close).toBe(2036);
      expect(res[0]!.volume).toBe(80);
    });

    it("aligns H4 and D1 buckets to New York session close (21:00 UTC)", () => {
      // Wednesday 14:30 UTC
      const ts = Date.UTC(2024, 0, 10, 14, 30, 0);
      const h4Bucket = getBucketTimes(ts, "h4");
      // Expected 13:00 UTC
      expect(new Date(h4Bucket.bucketMs).getUTCHours()).toBe(13);

      // Wednesday 22:15 UTC
      const tsNight = Date.UTC(2024, 0, 10, 22, 15, 0);
      const h4BucketNight = getBucketTimes(tsNight, "h4");
      // Expected 21:00 UTC
      expect(new Date(h4BucketNight.bucketMs).getUTCHours()).toBe(21);

      // Wednesday 03:00 UTC
      const tsMorning = Date.UTC(2024, 0, 10, 3, 0, 0);
      const h4BucketMorning = getBucketTimes(tsMorning, "h4");
      // Expected 01:00 UTC
      expect(new Date(h4BucketMorning.bucketMs).getUTCHours()).toBe(1);

      // D1 test: Wednesday 12:00 UTC belongs to Tuesday 21:00 UTC bucket
      const d1Bucket = getBucketTimes(ts, "d1");
      expect(new Date(d1Bucket.bucketMs).getUTCHours()).toBe(21);
      expect(new Date(d1Bucket.bucketMs).getUTCDate()).toBe(9);

      // Wednesday 21:30 UTC belongs to Wednesday 21:00 UTC bucket
      const d1BucketNext = getBucketTimes(tsNight, "d1");
      expect(new Date(d1BucketNext.bucketMs).getUTCHours()).toBe(21);
      expect(new Date(d1BucketNext.bucketMs).getUTCDate()).toBe(10);
    });

    it("aligns TradFi DST rollover (22:00 EST / 21:00 EDT) and Crypto UTC (00:00) when symbol is provided", () => {
      // Winter EST: 2026-11-16 14:30 UTC -> 17:00 NY = 22:00 UTC
      const estTs = Date.UTC(2026, 10, 16, 14, 30, 0);
      expect(new Date(getBucketTimes(estTs, "h4", "XAUUSD").bucketMs).getUTCHours()).toBe(14);
      expect(new Date(getBucketTimes(estTs, "d1", "XAUUSD").bucketMs).getUTCHours()).toBe(22);
      expect(new Date(getBucketTimes(estTs, "d1", "XAUUSD").bucketMs).getUTCDate()).toBe(15);
      expect(new Date(getBucketTimes(estTs, "h8", "XAUUSD").bucketMs).getUTCHours()).toBe(14);
      expect(new Date(getBucketTimes(Date.UTC(2026, 10, 16, 13, 30, 0), "h8", "XAUUSD").bucketMs).getUTCHours()).toBe(6);

      // Summer EDT: 2026-07-15 14:30 UTC -> 17:00 NY = 21:00 UTC
      const edtTs = Date.UTC(2026, 6, 15, 14, 30, 0);
      expect(new Date(getBucketTimes(edtTs, "h4", "XAUUSD").bucketMs).getUTCHours()).toBe(13);
      expect(new Date(getBucketTimes(edtTs, "d1", "XAUUSD").bucketMs).getUTCHours()).toBe(21);
      expect(new Date(getBucketTimes(edtTs, "d1", "XAUUSD").bucketMs).getUTCDate()).toBe(14);

      // Crypto 24/7: always aligned to 00:00 UTC
      expect(new Date(getBucketTimes(estTs, "h4", "BTCUSD").bucketMs).getUTCHours()).toBe(12);
      expect(new Date(getBucketTimes(estTs, "d1", "BTCUSD").bucketMs).getUTCHours()).toBe(0);
      expect(new Date(getBucketTimes(estTs, "d1", "BTCUSD").bucketMs).getUTCDate()).toBe(16);
    });

    it("handles millisecond bar.time in aggregateM1Bar and ignores invalid OHLC", () => {
      const tsSec = Math.floor(Date.UTC(2026, 10, 16, 14, 30, 0) / 1000);
      const res = aggregateM1Bar(
        null,
        "XAUUSD",
        { time: tsSec * 1000, open: 3860, high: 3865, low: 3859, close: 3864, source: "mt5" },
        "m1",
      );
      expect(res.current.time).toBe(tsSec);
      expect(res.current.close).toBe(3864);

      const bad = aggregateM1Bar(
        res.current,
        "XAUUSD",
        { time: tsSec + 60, open: 0, high: 3870, low: 3850, close: NaN, source: "mt5" },
        "m1",
      );
      expect(bad.current.close).toBe(3864);
      expect(bad.current.time).toBe(tsSec);
    });

    it("aggregateM1Bar preserves true OHLC of consecutive higher-timeframe bar without inventing wicks", () => {
      const startSec = Math.floor(Date.UTC(2026, 10, 17, 15, 0, 0) / 1000);
      // 15:00 M5 candle closes at 3857.93
      const m5Prev = aggregateM1Bar(
        null,
        "XAUUSD",
        {
          time: startSec + 240,
          open: 3859.55,
          high: 3863.38,
          low: 3856.43,
          close: 3857.93,
          source: "gate-tradfi-ws",
        },
        "m5",
      ).current;

      // First M1 update for 15:05 bucket arrives with o=3858.18, h=3858.50, l=3858.18, c=3858.40
      const m5Next = aggregateM1Bar(
        m5Prev,
        "XAUUSD",
        {
          time: startSec + 300,
          open: 3858.18,
          high: 3858.50,
          low: 3858.18,
          close: 3858.40,
          source: "gate-tradfi-ws",
        },
        "m5",
      );

      expect(m5Next.closed?.close).toBe(3857.93);
      // Must preserve true open/low instead of stretching low down to 3857.93
      expect(m5Next.current.open).toBe(3858.18);
      expect(m5Next.current.low).toBe(3858.18);
      expect(m5Next.current.high).toBe(3858.50);
      expect(m5Next.current.close).toBe(3858.40);
    });

    it("fillCandleGaps preserves live bar open/high/low without stretching wicks to prior close", () => {
      const t1518 = Math.floor(Date.UTC(2026, 10, 18, 8, 18, 0) / 1000);
      const t1519 = t1518 + 60;
      const base: TradingCandle[] = [
        { time: t1518, open: 3761.2, high: 3761.4, low: 3760.7, close: 3761.1, volume: 10 },
      ];
      const live: LiveCandle = {
        symbol: "XAUUSD",
        timeframe: "m1",
        time: t1519,
        open: 3762.08,
        high: 3762.08,
        low: 3761.5,
        close: 3762.08,
        volume: 5,
        isClosed: false,
        timestamp: t1519 * 1000 + 10000,
        source: "mt5",
      };

      const res = fillCandleGaps(base, live, "m1");
      expect(res.length).toBe(2);
      expect(res[1]!.open).toBe(3762.08);
      expect(res[1]!.low).toBe(3761.5);
      expect(res[1]!.high).toBe(3762.08);
      expect(res[1]!.close).toBe(3762.08);
    });
  });
});

describe("getBucketTimes with Propr source", () => {
  // 2026-12-14 14:10:00Z: NY winter grid puts h4 at 14:00Z, Hyperliquid at 12:00Z.
  const ts = Date.UTC(2026, 11, 14, 14, 10, 0);

  it("uses the plain UTC grid for TradFi-style perps when source is propr", () => {
    expect(getBucketTimes(ts, "h4", "XYZ100", "propr").bucketMs).toBe(Date.UTC(2026, 11, 14, 12));
    expect(getBucketTimes(ts, "h4", "XYZ100", "propr-ws").bucketMs).toBe(Date.UTC(2026, 11, 14, 12));
    expect(getBucketTimes(ts, "d1", "XYZ100", "propr").bucketMs).toBe(Date.UTC(2026, 11, 14, 0));
  });

  it("keeps the NY session grid for other sources", () => {
    expect(getBucketTimes(ts, "h4", "XYZ100").bucketMs).toBe(Date.UTC(2026, 11, 14, 14));
    expect(getBucketTimes(ts, "h4", "XYZ100", "mt5").bucketMs).toBe(Date.UTC(2026, 11, 14, 14));
  });

  it("treats UTC-grid bars as canonical for Propr and preserves propr-ws live candles on weekends & daily breaks", () => {
    const utcH4 = Date.UTC(2026, 11, 14, 12, 0, 0);
    const nyH4 = Date.UTC(2026, 11, 14, 14, 0, 0);
    expect(isCanonicalSessionBar(utcH4, "h4", "XYZ100", "propr")).toBe(true);
    expect(isCanonicalSessionBar(nyH4, "h4", "XYZ100", "propr")).toBe(false);

    // Saturday 12:00 UTC + Monday CME daily maintenance break 22:15 UTC (17:15 NY)
    const satSec = Math.floor(Date.UTC(2026, 11, 12, 12, 0, 0) / 1000);
    const cmeBreakSec = Math.floor(Date.UTC(2026, 11, 14, 22, 15, 0) / 1000);
    const base: TradingCandle[] = [
      { time: satSec - 14400, open: 26300, high: 26350, low: 26280, close: 26340, volume: 100 },
    ];
    const proprSat: LiveCandle = {
      symbol: "XYZ100",
      timeframe: "h4",
      time: satSec,
      open: 26340,
      high: 26365,
      low: 26330,
      close: 26359,
      volume: 330,
      isClosed: false,
      timestamp: satSec * 1000 + 60_000,
      source: "propr-ws",
    };
    const satRes = fillCandleGaps(base, proprSat, "h4");
    expect(satRes.length).toBe(2);
    expect(satRes[1]!.close).toBe(26359);

    const proprBreak: LiveCandle = {
      symbol: "XYZ100",
      timeframe: "m5",
      time: cmeBreakSec,
      open: 26540,
      high: 26552,
      low: 26535,
      close: 26548.5,
      volume: 42,
      isClosed: false,
      timestamp: cmeBreakSec * 1000 + 10_000,
      source: "propr-ws",
    };
    const breakRes = fillCandleGaps(
      [{ time: cmeBreakSec - 300, open: 26530, high: 26542, low: 26525, close: 26540, volume: 20 }],
      proprBreak,
      "m5",
    );
    expect(breakRes.length).toBe(2);
    expect(breakRes[1]!.close).toBe(26548.5);
  });
});
