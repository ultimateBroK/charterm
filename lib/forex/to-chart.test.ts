import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "./analyze";
import type { ForexSeriesResult } from "./series-fetcher";
import {
  computeLineDomain,
  multiSeriesNormalizedChart,
  seriesToCandleChart,
  seriesToCloseChart,
  seriesToOhlcRangeChart,
} from "./to-chart";

const HOUR = 3600_000;

function mkSeries(
  symbol: ForexSeriesResult["symbol"],
  closes: number[],
  startTs = 0,
): ForexSeriesResult {
  const bars: OhlcBar[] = closes.map((c, i) => ({
    timestamp: startTs + i * HOUR,
    open: c,
    high: c + 1,
    low: c - 1,
    close: c,
  }));
  return {
    symbol,
    label: `${symbol} label`,
    instrument: symbol.toLowerCase(),
    timeframe: "h1",
    from: "2026-07-01T00:00:00.000Z",
    to: "2026-07-02T00:00:00.000Z",
    bars,
    fullBars: bars,
    analysisBars: bars.length,
    source: "gate",
    analysis: {} as ForexSeriesResult["analysis"],
  };
}

describe("computeLineDomain", () => {
  it("returns auto when no finite numbers", () => {
    assert.deepEqual(computeLineDomain([{ x: "a" }], ["x"]), ["auto", "auto"]);
    assert.deepEqual(computeLineDomain([], ["close"]), ["auto", "auto"]);
  });

  it("pads a normal range", () => {
    const d = computeLineDomain(
      [{ close: 10 }, { close: 20 }],
      ["close"],
      0.1,
    );
    assert.deepEqual(d, [9, 21]);
  });

  it("expands a flat domain", () => {
    const d = computeLineDomain([{ close: 5 }, { close: 5 }], ["close"]);
    assert.ok((d[0] as number) < 5 && (d[1] as number) > 5);
  });

  it("ignores non-numeric values within keys", () => {
    const d = computeLineDomain(
      [{ close: 10, other: "skip" }, { close: 12 }],
      ["close"],
      0,
    );
    assert.deepEqual(d, [10, 12]);
  });
});

describe("seriesToCandleChart", () => {
  it("builds candle payload with provided id", () => {
    const s = mkSeries("EURUSD", [1.1, 1.2, 1.3]);
    const chart = seriesToCandleChart(s, { id: "fixed-id" });
    assert.equal(chart.kind, "candle");
    assert.equal(chart.id, "fixed-id");
    assert.equal(chart.data.length, 3);
    assert.match(chart.description, /Gate/);
  });

  it("auto-generates id and notes cached", () => {
    const s = { ...mkSeries("EURUSD", [1.1, 1.2]), cached: true };
    const chart = seriesToCandleChart(s);
    assert.match(chart.id, /^candle-EURUSD-h1-/);
    assert.match(chart.description, /cached/);
  });
});

describe("seriesToCloseChart", () => {
  it("produces a line chart with close series + yDomain", () => {
    const s = mkSeries("EURUSD", [1.1, 1.15, 1.2]);
    const chart = seriesToCloseChart(s, { id: "close-1" });
    assert.equal(chart.type, "line");
    assert.equal(chart.id, "close-1");
    assert.equal(chart.data.length, 3);
    assert.ok("yDomain" in chart);
    assert.equal(chart.series[0]!.key, "close");
  });
});

describe("seriesToOhlcRangeChart", () => {
  it("produces high/low/close range chart", () => {
    const s = mkSeries("XAUUSD", [2000, 2010, 2020]);
    const chart = seriesToOhlcRangeChart(s, { id: "rng-1" });
    assert.equal(chart.id, "rng-1");
    assert.equal(chart.series.length, 3);
    const keys = chart.series.map((x) => x.key).sort();
    assert.deepEqual(keys, ["close", "high", "low"]);
  });
});

describe("multiSeriesNormalizedChart", () => {
  it("errors on empty series list", () => {
    const r = multiSeriesNormalizedChart([]);
    assert.ok("error" in r);
  });

  it("errors when fewer than 2 common timestamps", () => {
    const a = mkSeries("EURUSD", [1.1, 1.2], 0);
    const b = mkSeries("GBPUSD", [1.3, 1.4], 100 * HOUR); // no overlap
    const r = multiSeriesNormalizedChart([a, b]);
    assert.ok("error" in r);
  });

  it("normalizes shared timestamps to base 100", () => {
    const a = mkSeries("EURUSD", [1.0, 1.1, 1.2]);
    const b = mkSeries("GBPUSD", [2.0, 2.2, 2.4]);
    const r = multiSeriesNormalizedChart([a, b], { id: "cmp" });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.id, "cmp");
    assert.equal(r.data.length, 3);
    // first row is base 100 for both
    assert.equal(r.data[0]!.EURUSD, 100);
    assert.equal(r.data[0]!.GBPUSD, 100);
    // second EURUSD: 1.1/1.0*100 = 110
    assert.equal(r.data[1]!.EURUSD, 110);
    assert.equal(r.series.length, 2);
  });

  it("guards against a zero first close (row = 100)", () => {
    const a = mkSeries("EURUSD", [0, 1.1, 1.2]);
    const b = mkSeries("GBPUSD", [2.0, 2.2, 2.4]);
    const r = multiSeriesNormalizedChart([a, b]);
    assert.ok(!("error" in r));
    if ("error" in r) return;
    // EURUSD first close is 0 → normalized stays 100 across the board
    assert.equal(r.data[0]!.EURUSD, 100);
    assert.equal(r.data[1]!.EURUSD, 100);
  });
});
