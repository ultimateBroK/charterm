import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeSmcTradePlan } from "./dispatcher";

describe("Signal Dispatcher SMC Trade Plan Engine", () => {
  it("computes bullish trade plan with Order Block and proper RR ratios", () => {
    const lastPrice = 2400.0;
    const atrVal = 10.0;
    const smcRaw = {
      orderBlocks: [
        { status: "active", direction: "bull", bottom: 2392.0, top: 2398.0 },
      ],
      fvg: [],
      nearestLevels: { resistance: 2425.0 },
    };
    const sr = { resistances: [2430.0] };

    const plan = computeSmcTradePlan(true, lastPrice, atrVal, smcRaw, sr, 2);

    assert.ok(plan.slPrice < lastPrice);
    assert.ok(plan.tp1Price > lastPrice);
    assert.ok(plan.tp2Price > plan.tp1Price);
    assert.ok(parseFloat(plan.rrRatio1) >= 1.5);
    assert.ok(parseFloat(plan.rrRatio2) >= 2.5);
    assert.ok(plan.smcNoteVi.includes("Bullish OB"));
    assert.ok(plan.smcNoteEn.includes("Bullish OB"));
  });

  it("computes bearish trade plan with Fair Value Gap and proper RR ratios", () => {
    const lastPrice = 1.1000;
    const atrVal = 0.0040;
    const smcRaw = {
      orderBlocks: [],
      fvg: [
        { mitigated: false, direction: "bear", bottom: 1.1010, top: 1.1030 },
      ],
      nearestLevels: { support: 1.0920 },
    };
    const sr = { supports: [1.0900] };

    const plan = computeSmcTradePlan(false, lastPrice, atrVal, smcRaw, sr, 4);

    assert.ok(plan.slPrice > lastPrice);
    assert.ok(plan.tp1Price < lastPrice);
    assert.ok(plan.tp2Price < plan.tp1Price);
    assert.ok(parseFloat(plan.rrRatio1) >= 1.5);
    assert.ok(parseFloat(plan.rrRatio2) >= 2.5);
    assert.ok(plan.smcNoteVi.includes("Bearish FVG"));
    assert.ok(plan.smcNoteEn.includes("Bearish FVG"));
  });

  it("falls back to ATR-based boundaries when no SMC structures exist", () => {
    const lastPrice = 100.0;
    const atrVal = 2.0;
    const smcRaw = { orderBlocks: [], fvg: [], nearestLevels: {} };
    const sr = {};

    const planBuy = computeSmcTradePlan(true, lastPrice, atrVal, smcRaw, sr, 2);
    assert.ok(planBuy.slPrice < lastPrice);
    assert.ok(planBuy.tp1Price > lastPrice);

    const planSell = computeSmcTradePlan(false, lastPrice, atrVal, smcRaw, sr, 2);
    assert.ok(planSell.slPrice > lastPrice);
    assert.ok(planSell.tp1Price < lastPrice);
  });
});
