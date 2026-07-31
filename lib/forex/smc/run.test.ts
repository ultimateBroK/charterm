import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import { analyzeSmc, smcModelBrief } from "./run";

function zigzag(closes: number[]): OhlcBar[] {
  return closes.map((c, i) => ({
    timestamp: Date.UTC(2026, 6, 1) + i * 3600_000,
    open: c - 0.05,
    high: c + 0.15,
    low: c - 0.15,
    close: c,
    volume: 100,
  }));
}

// Rising, wavy path (produces swings + structure).
const RISING = [
  10, 10.2, 10.5, 10.3, 10.1, 9.8, 9.5, 9.7, 10, 10.4, 10.8, 10.6, 10.2, 9.9,
  9.6, 9.4, 9.8, 10.1, 10.5, 10.9, 11.2, 11, 10.7, 10.3, 10.5, 10.8, 11.1, 11.4,
  11.2, 11, 11.3, 11.6, 11.8, 11.5, 11.2, 11.4, 11.7, 12, 11.8, 11.5, 11.7, 12,
  12.3, 12.1, 11.9, 12.2, 12.5, 12.8, 12.6, 12.4,
];

describe("analyzeSmc", () => {
  it("returns a full structure pack with extremes", () => {
    const bars = zigzag(RISING);
    const smc = analyzeSmc(bars, { swingLength: 2, decimals: 2 });
    assert.equal(smc.bars, bars.length);
    assert.ok(Array.isArray(smc.swings));
    assert.ok(smc.swings.length <= 20); // sliced to last 20
    assert.ok(Array.isArray(smc.structure));
    assert.ok(Array.isArray(smc.fvg));
    assert.ok(Array.isArray(smc.orderBlocks));
    assert.ok(Array.isArray(smc.liquidity));
    // extremes computed from bar highs/lows
    const expectedHigh = Math.max(...bars.map((b) => b.high));
    const expectedLow = Math.min(...bars.map((b) => b.low));
    assert.equal(smc.extremes!.high, expectedHigh);
    assert.equal(smc.extremes!.low, expectedLow);
    assert.ok("nearestLevels" in smc);
  });

  it("honors includeLiquidity / includePremiumDiscount = false", () => {
    const bars = zigzag(RISING);
    const smc = analyzeSmc(bars, {
      swingLength: 2,
      decimals: 2,
      includeLiquidity: false,
      includePremiumDiscount: false,
    });
    assert.deepEqual(smc.liquidity, []);
    assert.equal(smc.premiumDiscount, null);
  });

  it("handles empty bars gracefully", () => {
    const smc = analyzeSmc([], { swingLength: 2 });
    assert.equal(smc.bars, 0);
    assert.deepEqual(smc.structure, []);
    assert.deepEqual(smc.extremes, { low: 0, high: 0 });
    assert.equal(smc.nearestLevels.support, undefined);
    assert.equal(smc.nearestLevels.resistance, undefined);
  });

  it("uses default swingLength/decimals when options omitted", () => {
    const smc = analyzeSmc(zigzag(RISING));
    assert.equal(smc.swingLength, 5);
  });
});

describe("smcModelBrief", () => {
  it("includes symbol, timeframe, extremes, and last", () => {
    const smc = analyzeSmc(zigzag(RISING), { swingLength: 2, decimals: 2 });
    const brief = smcModelBrief(smc, "EURUSD", "h1", { last: 12.4 });
    assert.match(brief, /EURUSD H1 SMC/);
    assert.match(brief, /last=12\.4/);
    assert.match(brief, /EXTREMES\[/);
    assert.match(brief, /swings=\d+ bars=\d+/);
    assert.match(brief, /FVG_active=\d+/);
    assert.match(brief, /OB=\d+/);
  });

  it("omits last when not provided and reports structure=none on empty", () => {
    const smc = analyzeSmc([], { swingLength: 2 });
    const brief = smcModelBrief(smc, "XAUUSD", "d1");
    assert.ok(!brief.includes("last="));
    assert.match(brief, /structure=none/);
    assert.match(brief, /XAUUSD D1 SMC/);
  });
});
