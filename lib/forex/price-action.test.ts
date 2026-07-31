import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { analyzePriceAction } from "./price-action";

type Bar = { open: number; high: number; low: number; close: number };

function mkBar(open: number, high: number, low: number, close: number): Bar {
  return { open, high, low, close };
}

// neutral filler candle (close === open → neither bull nor bear)
const N = mkBar(10, 10.5, 9.5, 10);

function ids(bars: Bar[]): string[] {
  const r = analyzePriceAction(bars, 2);
  assert.ok(r, "expected non-null analysis");
  return r!.patterns.map((p) => p.id);
}

// Build OHLC bars from [high, low] swing pairs (open/close = midpoint).
function fromHL(pairs: Array<[number, number]>): Bar[] {
  return pairs.map(([h, l]) => {
    const mid = (h + l) / 2;
    return mkBar(mid, h, l, mid);
  });
}

describe("analyzePriceAction guards", () => {
  it("returns null for fewer than 5 bars", () => {
    assert.equal(analyzePriceAction([N, N, N, N]), null);
  });

  it("returns null when valid bars fall below 5 after cleaning", () => {
    const bad = mkBar(NaN, 1, 0, 1);
    const inverted = mkBar(1, 0, 5, 1); // high < low → dropped
    assert.equal(analyzePriceAction([N, N, N, bad, inverted]), null);
  });

  it("skips pattern detection when last candle has zero range", () => {
    const flat = mkBar(10, 10, 10, 10);
    const r = analyzePriceAction([N, N, N, N, flat], 2)!;
    assert.ok(r);
    assert.equal(r.patterns.length, 0);
    assert.equal(r.lastCandle.range, 0);
  });
});

describe("analyzePriceAction single-candle patterns", () => {
  it("detects bullish pinbar (hammer)", () => {
    const bars = [N, N, N, N, mkBar(10, 10.3, 9, 10.2)];
    assert.ok(ids(bars).includes("pinbar_bull"));
  });

  it("detects bearish pinbar (shooting star)", () => {
    const bars = [N, N, N, N, mkBar(10, 11, 9.7, 9.8)];
    assert.ok(ids(bars).includes("pinbar_bear"));
  });

  it("detects bullish engulfing", () => {
    const bars = [
      N,
      N,
      N,
      mkBar(10.5, 10.6, 9.9, 10), // prev bearish
      mkBar(9.9, 10.7, 9.8, 10.6), // last bullish, engulfs
    ];
    assert.ok(ids(bars).includes("engulfing_bull"));
  });

  it("detects bearish engulfing", () => {
    const bars = [
      N,
      N,
      N,
      mkBar(10, 10.6, 9.9, 10.5), // prev bullish
      mkBar(10.6, 10.7, 9.8, 9.9), // last bearish, engulfs
    ];
    assert.ok(ids(bars).includes("engulfing_bear"));
  });

  it("detects inside bar", () => {
    const bars = [
      N,
      N,
      N,
      mkBar(10, 12, 8, 10), // wide mother bar
      mkBar(9.9, 10.6, 9.4, 10.5), // contained
    ];
    assert.ok(ids(bars).includes("inside_bar"));
  });

  it("detects doji", () => {
    const bars = [N, N, N, N, mkBar(10, 10.5, 9.5, 10.02)];
    assert.ok(ids(bars).includes("doji"));
  });
});

describe("analyzePriceAction structure bias", () => {
  it("bullish structure (higher highs / higher lows)", () => {
    const bars = fromHL([
      [10, 8],
      [11, 9],
      [12, 10],
      [15, 11], // swing high 15
      [12, 9],
      [11, 8],
      [10, 5], // swing low 5
      [12, 8],
      [14, 10],
      [18, 12], // swing high 18 > 15
      [15, 11],
      [14, 10],
      [13, 9], // swing low 9 > 5
      [15, 12],
      [16, 13],
    ]);
    const r = analyzePriceAction(bars, 2)!;
    assert.equal(r.structure.bias, "bullish");
    assert.equal(r.structure.higherHighs, true);
    assert.equal(r.structure.higherLows, true);
  });

  it("bearish structure (lower highs / lower lows)", () => {
    const bars = fromHL([
      [20, 15],
      [19, 14],
      [18, 13],
      [22, 16], // swing high 22
      [18, 13],
      [17, 12],
      [16, 9], // swing low 9
      [15, 11],
      [14, 12],
      [19, 13], // swing high 19 < 22
      [15, 11],
      [14, 10],
      [13, 7], // swing low 7 < 9
      [15, 10],
      [16, 11],
    ]);
    const r = analyzePriceAction(bars, 2)!;
    assert.equal(r.structure.bias, "bearish");
    assert.equal(r.structure.lowerHighs, true);
    assert.equal(r.structure.lowerLows, true);
  });

  it("mixed HH + LL collapses to neutral bias", () => {
    const bars = fromHL([
      [10, 8],
      [11, 9],
      [12, 7],
      [15, 10], // swing high 15
      [12, 6],
      [11, 5],
      [10, 3], // swing low 3
      [12, 7],
      [14, 9],
      [18, 11], // swing high 18 (HH)
      [15, 8],
      [14, 6],
      [13, 2], // swing low 2 (LL)
      [15, 7],
      [16, 8],
    ]);
    const r = analyzePriceAction(bars, 2)!;
    assert.equal(r.structure.higherHighs, true);
    assert.equal(r.structure.lowerLows, true);
    assert.equal(r.structure.bias, "neutral");
  });

  it("flat range series yields sideways/neutral structure", () => {
    const bars = fromHL(
      Array.from({ length: 10 }, () => [10.2, 9.8] as [number, number]),
    );
    const r = analyzePriceAction(bars, 2)!;
    assert.equal(r.structure.bias, "neutral");
    assert.match(r.summary, /range-bound|sideways/);
  });
});
