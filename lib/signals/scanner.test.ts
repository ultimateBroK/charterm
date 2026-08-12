import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { evaluateShortTermTrend } from "./short-term";
import { AVAILABLE_AUTO_SIGNAL_PAIRS, DEFAULT_AUTO_SIGNAL_CONFIG } from "./config";
import { computeSmcTradePlan } from "./dispatcher";

describe("Short-Term Trend Evaluator", () => {
  test("returns valid short-term trend evaluation with mock candle data", () => {
    const mockBars = Array.from({ length: 30 }, (_, i) => ({
      open: 1.1 + i * 0.0005,
      high: 1.101 + i * 0.0005,
      low: 1.0995 + i * 0.0005,
      close: 1.1008 + i * 0.0005,
      timestamp: Date.now() - (30 - i) * 15 * 60 * 1000,
    }));

    const result = evaluateShortTermTrend(mockBars, "m15", 5);
    assert.equal(result.timeframe, "m15");
    assert.ok(result.shortTermScore >= 1);
    assert.ok(result.shortTermScore <= 99);
    assert.ok(["bullish", "bearish", "neutral"].includes(result.bias));
    assert.ok(result.summaryVi !== undefined);
  });

  test("handles empty or insufficient bars gracefully", () => {
    const result = evaluateShortTermTrend([], "m5", 5);
    assert.equal(result.bias, "neutral");
    assert.equal(result.shortTermScore, 50);
  });
});

describe("SMC Trade Plan & Risk Reward Calculation", () => {
  test("guarantees Risk:Reward >= 1:1.5 for TP1 and tight Stop Loss anchored to SMC structure", () => {
    const lastPrice = 4410.27;
    const atrVal = 10.0;
    const mockSmc = {
      orderBlocks: [
        { direction: "bull", status: "active", bottom: 4405.0, top: 4410.0 },
      ],
      fvg: [],
      nearestLevels: { resistance: 4435.0 },
    };

    const plan = computeSmcTradePlan(true, lastPrice, atrVal, mockSmc, {}, 2);

    assert.ok(plan.slPrice < lastPrice);
    assert.ok(plan.tp1Price > lastPrice);
    assert.ok(parseFloat(plan.rrRatio1) >= 1.5);
    assert.ok(parseFloat(plan.rrRatio2) >= 2.5);

    // SL distance must be tight (not 50+ points away when TP is only 16)
    const slDist = lastPrice - plan.slPrice;
    const tp1Dist = plan.tp1Price - lastPrice;
    assert.ok(tp1Dist > slDist);
  });
});

describe("Auto Signal Config", () => {
  test("provides correct default pairs and config", () => {
    assert.ok(AVAILABLE_AUTO_SIGNAL_PAIRS.length > 5);
    assert.ok(DEFAULT_AUTO_SIGNAL_CONFIG.selectedPairs.includes("XAUUSD"));
    assert.equal(DEFAULT_AUTO_SIGNAL_CONFIG.minConfluenceScore, 70);
  });
});
