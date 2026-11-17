import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "./analyze";
import {
  aggregateOhlcBars,
  buildSeriesResultFromBars,
  mergeM5IntoSeries,
} from "./build-series-result";

const HOUR = 3600_000;

function series(n: number, base = 1.1, start = 0): OhlcBar[] {
  return Array.from({ length: n }, (_, i) => {
    const c = base + i * 0.001;
    return {
      timestamp: start + i * HOUR,
      open: c,
      high: c + 0.0005,
      low: c - 0.0005,
      close: c + 0.0002,
    };
  });
}

describe("buildSeriesResultFromBars", () => {
  const baseOpts = {
    symbol: "EURUSD" as const,
    instrument: "eurusd",
    timeframe: "h1" as const,
    fromIso: "2026-07-01T00:00:00.000Z",
    toIso: "2026-07-02T00:00:00.000Z",
    maxChartBars: 100,
    source: "gate" as const,
  };

  it("returns error for empty bars", () => {
    const r = buildSeriesResultFromBars({ ...baseOpts, bars: [] });
    assert.ok("error" in r);
  });

  it("builds a rounded result with fullBars + analysis", () => {
    const bars = series(10);
    const r = buildSeriesResultFromBars({ ...baseOpts, bars });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.symbol, "EURUSD");
    assert.equal(r.label, "EUR / USD");
    assert.equal(r.analysisBars, 10);
    assert.equal(r.fullBars!.length, 10);
    assert.equal(r.bars.length, 10); // <= maxChartBars → all
    assert.equal(r.cached, false);
    // rounding to 5 decimals
    assert.equal(r.bars[0]!.open, Number(bars[0]!.open.toFixed(5)));
    assert.equal(typeof r.analysis.last, "number");
  });

  it("samples down to the last maxChartBars bars", () => {
    const bars = series(50);
    const r = buildSeriesResultFromBars({ ...baseOpts, bars, maxChartBars: 20 });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.bars.length, 20);
    assert.equal(r.fullBars!.length, 50);
    // last chart bar equals last full bar (rounded)
    assert.equal(r.bars.at(-1)!.timestamp, bars.at(-1)!.timestamp);
    assert.equal(r.bars[0]!.timestamp, bars[30]!.timestamp);
  });

  it("passes through cached=true", () => {
    const r = buildSeriesResultFromBars({
      ...baseOpts,
      bars: series(6),
      cached: true,
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.cached, true);
  });
  it("sanitizes overlapping twin bars spaced less than 0.70 * periodMs", () => {
    // Summer EDT (July 2024): canonical TradFi H4 bars align to 17:00 EDT = 21:00 UTC (13:00, 17:00, 21:00)
    const t13 = Date.UTC(2024, 6, 10, 13, 0, 0);
    const t14 = Date.UTC(2024, 6, 10, 14, 0, 0); // 1h later, conflicts with H4 (14.4Ms)
    const t17 = Date.UTC(2024, 6, 10, 17, 0, 0);

    const bars: OhlcBar[] = [
      { timestamp: t13, open: 1.08, high: 1.085, low: 1.079, close: 1.082, volume: 100 },
      { timestamp: t14, open: 1.082, high: 1.086, low: 1.080, close: 1.084, volume: 80 },
      { timestamp: t17, open: 1.084, high: 1.088, low: 1.081, close: 1.086, volume: 120 },
    ];

    const r = buildSeriesResultFromBars({
      ...baseOpts,
      timeframe: "h4",
      bars,
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    // The conflicting t14 bar must be purged, leaving 2 canonical bars (t13 and t17)
    assert.equal(r.bars.length, 2);
    assert.equal(r.bars[0]!.timestamp, t13);
    assert.equal(r.bars[1]!.timestamp, t17);
    assert.equal(r.fullBars!.length, 2);
  });

  it("retains EST canonical H4 bars (22:00 UTC / 02:00 / 14:00) during winter", () => {
    const t13 = Date.UTC(2026, 10, 10, 13, 0, 0);
    const t14 = Date.UTC(2026, 10, 10, 14, 0, 0); // Canonical EST H4 (22:00 + 4*4h = 14:00)
    const t18 = Date.UTC(2026, 10, 10, 18, 0, 0);

    const bars: OhlcBar[] = [
      { timestamp: t13, open: 1.08, high: 1.085, low: 1.079, close: 1.082, volume: 200 },
      { timestamp: t14, open: 1.082, high: 1.086, low: 1.080, close: 1.084, volume: 50 },
      { timestamp: t18, open: 1.084, high: 1.088, low: 1.081, close: 1.086, volume: 50 },
    ];

    const r = buildSeriesResultFromBars({
      ...baseOpts,
      timeframe: "h4",
      bars,
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.bars.length, 2);
    assert.equal(r.bars[0]!.timestamp, t14);
    assert.equal(r.bars[1]!.timestamp, t18);
  });
});

describe("aggregateOhlcBars", () => {
  it("returns [] for empty bars", () => {
    assert.deepEqual(aggregateOhlcBars([], HOUR), []);
  });

  it("returns [] for non-positive period", () => {
    assert.deepEqual(aggregateOhlcBars(series(3), 0), []);
    assert.deepEqual(aggregateOhlcBars(series(3), -1), []);
  });

  it("aggregates two 1h bars into one 2h bucket with OHLC", () => {
    const bars: OhlcBar[] = [
      { timestamp: 0, open: 10, high: 12, low: 9, close: 11, volume: 100 },
      { timestamp: HOUR, open: 11, high: 15, low: 8, close: 13, volume: 50 },
    ];
    const agg = aggregateOhlcBars(bars, 2 * HOUR);
    assert.equal(agg.length, 1);
    assert.equal(agg[0]!.open, 10);
    assert.equal(agg[0]!.close, 13);
    assert.equal(agg[0]!.high, 15);
    assert.equal(agg[0]!.low, 8);
    assert.equal(agg[0]!.volume, 150);
  });

  it("leaves volume undefined when no bars carry it", () => {
    const bars: OhlcBar[] = [
      { timestamp: 0, open: 10, high: 12, low: 9, close: 11 },
      { timestamp: HOUR, open: 11, high: 15, low: 8, close: 13 },
    ];
    const agg = aggregateOhlcBars(bars, 2 * HOUR);
    assert.equal(agg[0]!.volume, undefined);
  });

  it("sorts unsorted input into ascending buckets", () => {
    const bars: OhlcBar[] = [
      { timestamp: 4 * HOUR, open: 3, high: 3, low: 3, close: 3 },
      { timestamp: 0, open: 1, high: 1, low: 1, close: 1 },
      { timestamp: 2 * HOUR, open: 2, high: 2, low: 2, close: 2 },
    ];
    const agg = aggregateOhlcBars(bars, 2 * HOUR);
    assert.equal(agg.length, 3);
    assert.ok(agg[0]!.timestamp < agg[1]!.timestamp);
    assert.ok(agg[1]!.timestamp < agg[2]!.timestamp);
  });
});

describe("mergeM5IntoSeries", () => {
  const main: OhlcBar[] = [
    { timestamp: 0, open: 10, high: 11, low: 9, close: 10.5, volume: 5 },
  ];

  it("returns main bars when m5 is empty", () => {
    assert.equal(mergeM5IntoSeries(main, [], HOUR), main);
  });

  it("returns main bars when period <= 5m", () => {
    const m5: OhlcBar[] = [{ timestamp: 0, open: 1, high: 2, low: 0, close: 1 }];
    assert.equal(mergeM5IntoSeries(main, m5, 5 * 60 * 1000), main);
  });

  it("merges m5 into an existing higher-TF bucket (extends hi/lo/close)", () => {
    const m5: OhlcBar[] = [
      { timestamp: 10 * 60_000, open: 10.5, high: 12, low: 8, close: 11.8, volume: 2 },
    ];
    const merged = mergeM5IntoSeries(main, m5, HOUR);
    assert.equal(merged.length, 1);
    assert.equal(merged[0]!.high, 12);
    assert.equal(merged[0]!.low, 8);
    assert.equal(merged[0]!.close, 11.8);
    assert.equal(merged[0]!.volume, 7);
  });

  it("creates a new bucket for m5 bars beyond the main range", () => {
    const m5: OhlcBar[] = [
      { timestamp: HOUR + 60_000, open: 20, high: 21, low: 19, close: 20.5, volume: 3 },
    ];
    const merged = mergeM5IntoSeries(main, m5, HOUR);
    assert.equal(merged.length, 2);
    assert.equal(merged[1]!.timestamp, HOUR);
    assert.equal(merged[1]!.open, 20);
  });
});
