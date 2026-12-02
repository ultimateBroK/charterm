import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import { detectFvg } from "./fvg";
import { detectLiquidity, identifyDrawOnLiquidity } from "./liquidity";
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

  it("calculates Mean Threshold 50% and identifies Breaker Blocks correctly", () => {
    const bars: OhlcBar[] = [
      { timestamp: 1000, open: 100, high: 105, low: 99, close: 104, volume: 100 },
      { timestamp: 2000, open: 104, high: 110, low: 103, close: 108, volume: 100 }, // Swing high at 110
      { timestamp: 3000, open: 108, high: 108.5, low: 102, close: 103, volume: 100 }, // Bear candle (Open=108, Close=103 -> MT = 105.5)
      { timestamp: 4000, open: 103, high: 115, low: 102.5, close: 114, volume: 250 }, // Breakout bar above 110
      { timestamp: 5000, open: 114, high: 114.5, low: 101, close: 102, volume: 150 }, // Retest closing below MT (102 < 105.5) -> Flipped Breaker!
    ];
    const swings = detectSwings(bars, 1);
    const obs = detectOrderBlocks(bars, swings, { decimals: 2 });
    assert.ok(obs.length > 0);
    const ob = obs[0]!;
    assert.equal(ob.meanThreshold, 105.5);
    assert.equal(ob.status, "breaker");
    assert.equal(ob.isBreaker, true);
  });

  it("keeps OB active when price dips below Mean Threshold BEFORE swing break (breakIndex+1 fix)", () => {
    const bars: OhlcBar[] = [
      { timestamp: 1000, open: 100, high: 104, low: 99, close: 103, volume: 100 },
      { timestamp: 2000, open: 103, high: 110, low: 102, close: 108, volume: 100 }, // Swing high @ 110
      { timestamp: 3000, open: 109, high: 109.5, low: 103, close: 104, volume: 100 }, // Bear OB (MT = 106.5)
      { timestamp: 4000, open: 101, high: 106, low: 100.5, close: 102, volume: 100 }, // Pre-break bull pause closing at 102 < MT 106.5
      { timestamp: 5000, open: 102, high: 114, low: 101.5, close: 113, volume: 220 }, // Break bar > 110
      { timestamp: 6000, open: 113, high: 116, low: 111, close: 115, volume: 180 }, // Continues higher, never retests OB
    ];
    const swings = detectSwings(bars, 1);
    const obs = detectOrderBlocks(bars, swings, { decimals: 2 });
    const bullOb = obs.find((o) => o.direction === "bull" && o.index === 2);
    assert.ok(bullOb, "expected bull OB at index 2 to exist");
    assert.equal(bullOb!.status, "active");
    assert.equal(bullOb!.isBreaker, false);
  });
});

describe("Canonical ICT Enhancements", () => {
  it("verifies BSL above highs and SSL below lows and DOL targeting", () => {
    const pools = [
      { side: "buy_side", level: 1.105, swept: false, members: 2, startIndex: 5, endIndex: 10 },
      { side: "sell_side", level: 1.085, swept: false, members: 2, startIndex: 3, endIndex: 8 },
    ];
    const dol = identifyDrawOnLiquidity(1.095, pools, 4);
    assert.ok(dol.bsl);
    assert.ok(dol.ssl);
    assert.equal(dol.bsl?.level, 1.105);
    assert.equal(dol.ssl?.level, 1.085);
    assert.ok(dol.bsl?.distancePct! > 0);
    assert.ok(dol.ssl?.distancePct! > 0);
  });

  it("calculates Consequent Encroachment (CE) and Inversion FVG", () => {
    const bars: OhlcBar[] = [
      { timestamp: 1000, open: 100, high: 102, low: 99, close: 101, volume: 100 }, // bar 0 (high = 102)
      { timestamp: 2000, open: 101, high: 110, low: 101, close: 109, volume: 200 }, // bar 1 (impulsive bull)
      { timestamp: 3000, open: 109, high: 112, low: 106, close: 111, volume: 100 }, // bar 2 (low = 106) -> FVG [102, 106], CE = 104
      { timestamp: 4000, open: 111, high: 111.5, low: 100, close: 100.5, volume: 150 }, // bar 3 (close 100.5 < bottom 102 -> Inversion FVG)
    ];
    const fvgs = detectFvg(bars, { decimals: 2 });
    assert.ok(fvgs.length > 0);
    const f = fvgs[0]!;
    assert.equal(f.bottom, 102);
    assert.equal(f.top, 106);
    assert.equal(f.ce, 104);
    assert.equal(f.mitigated, true);
    assert.equal(f.inversion, true);
  });

  it("tags wide displacement FVGs qualified=true and micro-gaps qualified=false", () => {
    const bars: OhlcBar[] = [];
    for (let i = 0; i < 15; i++) {
      const baseP = 100 + i * 0.2;
      bars.push({
        timestamp: Date.UTC(2026, 6, 1) + i * 3600_000,
        open: baseP,
        high: baseP + 1.0,
        low: baseP - 1.0,
        close: baseP + 0.3,
        volume: 100,
      });
    }
    // Micro gap around bar 16 (prev.high = 104.2, cur range small, gap = 0.1)
    bars.push({ timestamp: Date.UTC(2026, 6, 1) + 15 * 3600_000, open: 103.5, high: 104.2, low: 103.0, close: 104.0, volume: 100 });
    bars.push({ timestamp: Date.UTC(2026, 6, 1) + 16 * 3600_000, open: 104.0, high: 104.8, low: 103.9, close: 104.7, volume: 100 });
    bars.push({ timestamp: Date.UTC(2026, 6, 1) + 17 * 3600_000, open: 104.7, high: 105.2, low: 104.3, close: 105.0, volume: 100 });

    // Wide displacement FVG at bar 19 (ATR ~ 2.0; midRange = 4.0 >= 0.85*ATR, gap = 1.6 >= 0.25*ATR)
    bars.push({ timestamp: Date.UTC(2026, 6, 1) + 18 * 3600_000, open: 105.0, high: 105.5, low: 104.8, close: 105.2, volume: 100 });
    bars.push({ timestamp: Date.UTC(2026, 6, 1) + 19 * 3600_000, open: 105.2, high: 109.2, low: 105.1, close: 108.9, volume: 250 });
    bars.push({ timestamp: Date.UTC(2026, 6, 1) + 20 * 3600_000, open: 108.9, high: 110.0, low: 107.1, close: 109.5, volume: 150 });

    const fvgs = detectFvg(bars, { decimals: 2 });
    const micro = fvgs.find((f) => f.index === 16);
    const wide = fvgs.find((f) => f.index === 19);
    assert.ok(micro && wide);
    assert.equal(micro!.qualified, false);
    assert.equal(wide!.qualified, true);
    // Qualified unmitigated FVG is ranked ahead of micro gap
    assert.equal(fvgs[0]!.index, 19);
  });
});

