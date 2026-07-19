import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import { computeEmaPack } from "./ema";
import { computePivotFib } from "./pivot-fib";
import { computeSupportResistance, findSwingPoints } from "./support-resistance";

function makeBars(n: number, start = 100): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let price = start;
  const t0 = Date.UTC(2026, 6, 1, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    // gentle uptrend with noise
    price = start + i * 0.1 + (i % 5 === 0 ? -0.3 : 0.05);
    const open = price - 0.05;
    const close = price + 0.05;
    bars.push({
      timestamp: t0 + i * 3600_000,
      open,
      high: Math.max(open, close) + 0.1,
      low: Math.min(open, close) - 0.1,
      close,
      volume: 100 + i,
    });
  }
  return bars;
}

describe("computeEmaPack", () => {
  it("computes EMA21/34/89 when enough bars", () => {
    const bars = makeBars(120);
    const pack = computeEmaPack(bars, { decimals: 5 });
    assert.ok(pack.ema21 != null);
    assert.ok(pack.ema34 != null);
    assert.ok(pack.ema89 != null);
    assert.notEqual(pack.alignment, "insufficient");
    assert.ok(pack.series.length > 0);
  });

  it("warns when short series", () => {
    const pack = computeEmaPack(makeBars(10));
    assert.equal(pack.ema89, null);
    assert.ok(pack.warnings.length > 0);
  });
});

describe("computePivotFib", () => {
  it("computes fib levels from multi-day data", () => {
    // two UTC days of hourly bars
    const bars: OhlcBar[] = [];
    for (let d = 0; d < 2; d++) {
      for (let h = 0; h < 24; h++) {
        const base = 1.1 + d * 0.01;
        bars.push({
          timestamp: Date.UTC(2026, 6, 10 + d, h, 0, 0),
          open: base,
          high: base + 0.005,
          low: base - 0.005,
          close: base + 0.001,
        });
      }
    }
    const p = computePivotFib(bars, { decimals: 5, period: "prior_day" });
    assert.ok(p);
    assert.equal(p!.method, "fibonacci");
    assert.ok(p!.r1 > p!.pivot);
    assert.ok(p!.s1 < p!.pivot);
    assert.ok(p!.r3 > p!.r2);
  });
});

describe("support-resistance", () => {
  it("finds swings on zigzag", () => {
    const bars: OhlcBar[] = [];
    const path = [10, 11, 12, 11, 10, 9, 10, 11, 12, 13, 12, 11, 10, 9, 8, 9, 10, 11, 12, 11, 10];
    for (let i = 0; i < path.length; i++) {
      const c = path[i]!;
      bars.push({
        timestamp: i * 1000,
        open: c,
        high: c + 0.2,
        low: c - 0.2,
        close: c,
      });
    }
    const swings = findSwingPoints(bars, 2);
    assert.ok(swings.length >= 1);
    const sr = computeSupportResistance(bars, { swingLength: 2, decimals: 2 });
    assert.equal(sr.method, "swing_cluster");
  });
});
