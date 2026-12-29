import { expect, test } from "bun:test";
import { getBucketTimes, registerDynamicInstrument, sanitizeOhlcValues } from "../src";
import { getDynamicInstrumentMeta } from "../src/instruments";
import { sanitizeOhlcValues as sanitize } from "@auroragl/core/utils/time-ohlc";

test("chart and market feeds use the same OHLC normalizer", () => {
  expect(sanitizeOhlcValues).toBe(sanitize);
  expect(sanitize(5, 4, 6, 7)).toEqual({ open: 5, high: 7, low: 5, close: 7 });
  expect(sanitize(0, 2, 1, 2)).toBeNull();
});

test("subpaths share registered metadata", () => {
  registerDynamicInstrument({ symbol: "TEST42", label: "Test", decimals: 3, assetClass: "index" });
  expect(getDynamicInstrumentMeta("test42")?.decimals).toBe(3);
});

test("source determines the daily rollover for the same symbol", () => {
  const now = Date.UTC(2026, 6, 9, 23);
  expect(getBucketTimes(now, "d1", "XAUUSD", "propr").bucketMs).toBe(Date.UTC(2026, 6, 9));
  expect(getBucketTimes(now, "d1", "XAUUSD", "mt5").bucketMs).toBe(Date.UTC(2026, 6, 9, 21));
});

import { aggregateTick, aggregateM1Bar, LiveCandleAggregator } from "../src";

test("Propr M1 and ticks use UTC D1 and H4 in summer and winter", () => {
  for (const month of [0, 6]) {
    const timestamp = Date.UTC(2026, month, 9, 23);
    const symbol = "XAUUSD";
    const source = "propr-ws";
    for (const tf of ["d1", "h4"]) {
      const expected = Date.UTC(2026, month, 9, tf === "d1" ? 0 : 20) / 1000;
      expect(aggregateTick(null, { timestamp, symbol, source, price: 2000 }, tf).current.time).toBe(expected);
      expect(aggregateM1Bar(null, symbol, {
        time: timestamp / 1000, open: 1, high: 1, low: 1, close: 1, source,
      }, tf).current.time).toBe(expected);
    }
  }
});

test("a shared aggregator keeps each source's volume and OHLC separate", () => {
  const agg = new LiveCandleAggregator();
  const timestamp = Date.UTC(2026, 6, 9, 23);
  agg.processTick("XAUUSD", "1m", { timestamp, price: 2100, source: "mt5" });
  agg.processM1Bar("XAUUSD", "m1", {
    time: timestamp / 1000, open: 2000, close: 2000, low: 2000, high: 2000, source: "propr-ws",
  });
  expect(agg.getCandle("XAUUSD", "m1", "propr-ws")?.open).toBe(2000);
  expect(agg.getCandle("XAUUSD", "m1", "mt5")?.volume).toBe(1);
  expect(agg.getCandle("XAUUSD", "m1")).toBeNull();
  agg.clearTimeframe("XAUUSD", "1m", "mt5");
  expect(agg.getCandle("XAUUSD", "m1")?.open).toBe(2000);
});
