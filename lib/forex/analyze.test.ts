import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { analyzeBars, formatPrice, type OhlcBar } from "./analyze";

function mkBars(closes: number[], opts?: { open0?: boolean; low0?: boolean }): OhlcBar[] {
  return closes.map((c, i) => ({
    timestamp: 1000 + i * 1000,
    open: i === 0 && opts?.open0 ? 0 : c,
    high: c + 1,
    low: i === 0 && opts?.low0 ? 0 : c - 1,
    close: c,
  }));
}

describe("analyzeBars", () => {
  it("returns null for empty input", () => {
    assert.equal(analyzeBars([]), null);
  });

  it("computes summary fields for multi-bar series", () => {
    const bars: OhlcBar[] = [
      { open: 100, high: 105, low: 99, close: 101, timestamp: 1 },
      { open: 101, high: 106, low: 100, close: 103, timestamp: 2 },
      { open: 103, high: 108, low: 102, close: 107, timestamp: 3 },
    ];
    const a = analyzeBars(bars)!;
    assert.ok(a);
    assert.equal(a.last, 107);
    assert.equal(a.open, 100);
    assert.equal(a.high, 108);
    assert.equal(a.low, 99);
    assert.equal(a.change, 7);
    assert.equal(a.bars, 3);
    assert.equal(a.range, 9);
  });

  it("marks trend up when changePct > 0.15", () => {
    const a = analyzeBars(mkBars([100, 100.5, 101]))!;
    assert.equal(a.trend, "up");
  });

  it("marks trend down when changePct < -0.15", () => {
    const bars: OhlcBar[] = [
      { open: 100, high: 100, low: 98, close: 99.5, timestamp: 1 },
      { open: 99.5, high: 99.5, low: 97, close: 98, timestamp: 2 },
    ];
    const a = analyzeBars(bars)!;
    assert.equal(a.trend, "down");
    assert.ok(a.change < 0);
  });

  it("marks trend sideways for tiny change", () => {
    const bars: OhlcBar[] = [
      { open: 100, high: 100.1, low: 99.9, close: 100.02, timestamp: 1 },
      { open: 100.02, high: 100.1, low: 99.9, close: 100.03, timestamp: 2 },
    ];
    const a = analyzeBars(bars)!;
    assert.equal(a.trend, "sideways");
  });

  it("handles open === 0 (changePct = 0)", () => {
    const bars: OhlcBar[] = [
      { open: 0, high: 5, low: 0, close: 2, timestamp: 1 },
      { open: 2, high: 6, low: 1, close: 3, timestamp: 2 },
    ];
    const a = analyzeBars(bars)!;
    assert.equal(a.changePct, 0);
    assert.equal(a.trend, "sideways");
  });

  it("handles low === 0 (rangePct = 0)", () => {
    const bars: OhlcBar[] = [
      { open: 5, high: 10, low: 0, close: 6, timestamp: 1 },
      { open: 6, high: 11, low: 2, close: 7, timestamp: 2 },
    ];
    const a = analyzeBars(bars)!;
    assert.equal(a.rangePct, 0);
  });

  it("skips returns where prev close is 0", () => {
    const bars: OhlcBar[] = [
      { open: 1, high: 1, low: 0, close: 0, timestamp: 1 },
      { open: 0, high: 2, low: 0, close: 1, timestamp: 2 },
      { open: 1, high: 3, low: 1, close: 2, timestamp: 3 },
    ];
    const a = analyzeBars(bars)!;
    assert.ok(Number.isFinite(a.volatilityPct));
  });

  it("single bar has zero volatility (stdev needs >= 2 returns)", () => {
    const a = analyzeBars([{ open: 100, high: 101, low: 99, close: 100, timestamp: 1 }])!;
    assert.equal(a.volatilityPct, 0);
    assert.equal(a.bars, 1);
  });

  it("caps SMA window at 20 bars", () => {
    const closes = Array.from({ length: 30 }, (_, i) => 100 + i);
    const a = analyzeBars(mkBars(closes))!;
    // sma over last 20 closes (110..129) → 119.5
    assert.equal(a.sma, 119.5);
  });
});

describe("formatPrice", () => {
  it("rounds to given decimals", () => {
    assert.equal(formatPrice(1.234567, 2), 1.23);
    assert.equal(formatPrice(1.235, 2), 1.24);
    assert.equal(formatPrice(100, 0), 100);
  });
});
