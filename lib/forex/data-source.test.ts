import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_FOREX_DATA_SOURCE,
  dataSourceLabel,
  isForexDataSource,
  parseForexDataSource,
} from "./data-source";
import { analysisBarsOf } from "./series-bars";
import type { ForexSeriesResult } from "./series-fetcher";
import type { OhlcBar } from "./analyze";

describe("data-source", () => {
  it("default source is gate", () => {
    assert.equal(DEFAULT_FOREX_DATA_SOURCE, "gate");
  });

  it("isForexDataSource guard", () => {
    assert.equal(isForexDataSource("gate"), true);
    assert.equal(isForexDataSource("other"), false);
    assert.equal(isForexDataSource(null), false);
    assert.equal(isForexDataSource(42), false);
  });

  it("parseForexDataSource returns gate for gate", () => {
    assert.equal(parseForexDataSource("gate"), "gate");
  });

  it("parseForexDataSource falls back for unknown", () => {
    assert.equal(parseForexDataSource("nope"), "gate");
    assert.equal(parseForexDataSource(null), "gate");
    assert.equal(parseForexDataSource(undefined), "gate");
  });

  it("dataSourceLabel is Gate", () => {
    assert.equal(dataSourceLabel(), "Gate");
    assert.equal(dataSourceLabel("gate"), "Gate");
  });
});

describe("analysisBarsOf", () => {
  const chartBars: OhlcBar[] = [
    { open: 1, high: 2, low: 0.5, close: 1.5, timestamp: 1 },
  ];
  const fullBars: OhlcBar[] = [
    { open: 1, high: 2, low: 0.5, close: 1.5, timestamp: 1 },
    { open: 1.5, high: 2.5, low: 1, close: 2, timestamp: 2 },
  ];

  function mk(full?: OhlcBar[]): ForexSeriesResult {
    return {
      symbol: "EURUSD",
      label: "EUR / USD",
      instrument: "eurusd",
      timeframe: "h1",
      from: "x",
      to: "y",
      bars: chartBars,
      fullBars: full,
      analysisBars: full ? full.length : chartBars.length,
      source: "gate",
      // minimal analysis (unused by analysisBarsOf)
      analysis: {} as ForexSeriesResult["analysis"],
    };
  }

  it("prefers fullBars when present and non-empty", () => {
    assert.equal(analysisBarsOf(mk(fullBars)), fullBars);
  });

  it("falls back to chart bars when fullBars missing", () => {
    assert.equal(analysisBarsOf(mk(undefined)), chartBars);
  });

  it("falls back to chart bars when fullBars empty", () => {
    assert.equal(analysisBarsOf(mk([])), chartBars);
  });
});
