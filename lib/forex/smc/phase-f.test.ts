import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import { detectLiquidity } from "./liquidity";
import { computePremiumDiscount } from "./premium-discount";
import { analyzeMtfStructure } from "./mtf";
import { analyzeSmc, detectOrderBlocks, detectSwings } from "./index";

function bar(i: number, c: number): OhlcBar {
  return {
    timestamp: Date.UTC(2026, 6, 1) + i * 3600_000,
    open: c - 0.05,
    high: c + 0.2,
    low: c - 0.2,
    close: c,
    volume: 100,
  };
}

function zigzag(n = 40): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let c = 10;
  for (let i = 0; i < n; i++) {
    c += i % 8 < 4 ? 0.15 : -0.12;
    // inject equal highs for liquidity
    if (i === 10 || i === 18) c = 11.5;
    if (i === 12 || i === 20) c = 9.5;
    bars.push(bar(i, c));
  }
  return bars;
}

describe("liquidity", () => {
  it("detects clustered swing levels", () => {
    const bars = zigzag(50);
    const swings = detectSwings(bars, 2);
    const liq = detectLiquidity(bars, swings, { rangePercent: 0.05, decimals: 2 });
    assert.ok(Array.isArray(liq));
  });
});

describe("premiumDiscount", () => {
  it("classifies premium or discount zone", () => {
    const bars = zigzag(40);
    const swings = detectSwings(bars, 2);
    const pd = computePremiumDiscount(bars, swings, { decimals: 2 });
    assert.ok(pd);
    assert.ok(pd!.dealingRangeHigh > pd!.dealingRangeLow);
    assert.ok(["premium", "discount", "equilibrium"].includes(pd!.zone));
    assert.ok(["up", "down"].includes(pd!.impulse));
    assert.ok(pd!.levels.ote618 >= pd!.dealingRangeLow);
    assert.ok(pd!.levels.ote618 <= pd!.dealingRangeHigh);
  });

  it("OTE direction differs for up vs down impulse", () => {
    // Force clear up then down legs with wide swings
    const bars: OhlcBar[] = [];
    let c = 10;
    for (let i = 0; i < 30; i++) {
      if (i < 15) c += 0.2;
      else c -= 0.2;
      bars.push(bar(i, c));
    }
    const swings = detectSwings(bars, 2);
    const pd = computePremiumDiscount(bars, swings, { decimals: 2 });
    assert.ok(pd);
    const { dealingRangeHigh: H, dealingRangeLow: L, levels, impulse } = pd!;
    const range = H - L;
    if (impulse === "up") {
      // OTE from high: high - 0.618*range
      assert.ok(
        Math.abs(levels.ote618 - (H - range * 0.618)) < 0.05,
        `up OTE618 expected near ${H - range * 0.618}, got ${levels.ote618}`,
      );
    } else {
      assert.ok(
        Math.abs(levels.ote618 - (L + range * 0.618)) < 0.05,
        `down OTE618 expected near ${L + range * 0.618}, got ${levels.ote618}`,
      );
    }
    // ote618 and fib618 are no longer forced equal when impulse is up
    if (impulse === "up") {
      assert.notEqual(levels.ote618, levels.fib618);
    }
  });
});

describe("analyzeSmc extended", () => {
  it("includes liquidity and premiumDiscount", () => {
    const smc = analyzeSmc(zigzag(50), { swingLength: 2, decimals: 2 });
    assert.ok("liquidity" in smc);
    assert.ok("premiumDiscount" in smc);
  });
});

describe("mtf", () => {
  it("computes confluence narrative", () => {
    const htf = zigzag(40);
    const ltf = zigzag(50);
    const m = analyzeMtfStructure({
      htfBars: htf,
      ltfBars: ltf,
      htfTimeframe: "h4",
      ltfTimeframe: "h1",
      htfSwingLength: 2,
      ltfSwingLength: 2,
      decimals: 2,
    });
    assert.ok(m.narrative.includes("confluence="));
    assert.ok(["bullish", "bearish", "neutral"].includes(m.htf.bias));
  });
});

describe("orderBlock opposing candle", () => {
  it("returns blocks without throw on synthetic break", () => {
    const bars: OhlcBar[] = [];
    for (let i = 0; i < 20; i++) {
      let open = 10 + i * 0.05;
      let close = open + 0.03;
      let high = Math.max(open, close) + 0.02;
      let low = Math.min(open, close) - 0.02;
      if (i === 5) {
        high = 12;
        close = 11.8;
        open = 11.5;
        low = 11.4;
      }
      if (i === 8) {
        open = 11.7;
        close = 11.4;
        high = 11.75;
        low = 11.35;
      }
      if (i === 12) {
        open = 11.9;
        close = 12.3;
        high = 12.35;
        low = 11.85;
      }
      bars.push({
        timestamp: Date.UTC(2026, 6, 1) + i * 3600_000,
        open,
        high,
        low,
        close,
        volume: 100,
      });
    }
    const swings = detectSwings(bars, 2);
    const obs = detectOrderBlocks(bars, swings, { decimals: 2 });
    assert.ok(Array.isArray(obs));
  });
});
