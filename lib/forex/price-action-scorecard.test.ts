import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  scorePriceActionSetup,
  type PriceActionScorecardInput,
} from "./price-action-scorecard";

describe("scorePriceActionSetup - 9-Point Playbook Scorecard", () => {
  it("scores 9/9 for a flawless Grade A setup", () => {
    const input: PriceActionScorecardInput = {
      direction: "buy",
      htfBias: "bullish",
      zoneFreshness: "untested",
      candle: {
        relativeAtr: 1.4,
        closeThird: "top_third",
        isDisplacement: true,
      },
      hasLiquiditySweepOrDol: true,
      isInKillzone: true,
      hasHighImpactNewsSoon: false,
      riskRewardRatio: 2.8,
    };

    const res = scorePriceActionSetup(input);
    assert.equal(res.totalScore, 9);
    assert.equal(res.grade, "A");
    assert.equal(res.executable, true);
    assert.equal(res.suggestedRiskPct, 1.0);
    assert.equal(res.items.length, 7);
  });

  it("scores Grade B (5-6 points) and advises SKIP_B", () => {
    const input: PriceActionScorecardInput = {
      direction: "buy",
      htfBias: "bullish", // 2 pts
      zoneFreshness: "tested_once", // 1 pt
      candle: {
        relativeAtr: 0.9,
        closeThird: "top_third",
        isDisplacement: false,
      }, // 1 pt
      hasLiquiditySweepOrDol: false, // 0 pts
      isInKillzone: true, // 1 pt
      hasHighImpactNewsSoon: false, // 1 pt
      riskRewardRatio: 1.6, // 0 pts (< 2R)
    };

    const res = scorePriceActionSetup(input);
    assert.equal(res.totalScore, 6);
    assert.equal(res.grade, "B");
    assert.equal(res.executable, false);
    assert.equal(res.suggestedRiskPct, 0);
    assert.match(res.actionVi, /Grade B/i);
    assert.match(res.actionVi, /bỏ qua|kiên nhẫn/i);
  });

  it("scores Grade C (< 5 points) and advises REJECT_C", () => {
    const input: PriceActionScorecardInput = {
      direction: "sell",
      htfBias: "bullish", // 0 pts (counter-trend)
      zoneFreshness: "tested_multiple", // 0 pts
      candle: {
        relativeAtr: 0.4, // compression / low range
        closeThird: "middle_third",
        isDisplacement: false,
      }, // 0 pts
      hasLiquiditySweepOrDol: false, // 0 pts
      isInKillzone: false, // 0 pts
      hasHighImpactNewsSoon: false, // 1 pt
      riskRewardRatio: 1.2, // 0 pts
    };

    const res = scorePriceActionSetup(input);
    assert.equal(res.totalScore, 1);
    assert.equal(res.grade, "C");
    assert.equal(res.executable, false);
    assert.equal(res.suggestedRiskPct, 0);
    assert.match(res.actionVi, /Grade C/i);
  });

  it("evaluates HTF bias correctly: aligned=2, neutral=1, opposite=0", () => {
    const base: PriceActionScorecardInput = {
      direction: "sell",
      htfBias: "bearish",
      zoneFreshness: "untested",
      candle: { relativeAtr: 1.0, closeThird: "bottom_third" },
      hasLiquiditySweepOrDol: true,
      isInKillzone: true,
      hasHighImpactNewsSoon: false,
      riskRewardRatio: 2.5,
    };

    assert.equal(scorePriceActionSetup({ ...base, htfBias: "bearish" }).items[0]?.score, 2);
    assert.equal(scorePriceActionSetup({ ...base, htfBias: "neutral" }).items[0]?.score, 1);
    assert.equal(scorePriceActionSetup({ ...base, htfBias: "bullish" }).items[0]?.score, 0);
  });

  it("evaluates Zone freshness: untested=2, tested_once=1, tested_multiple=0", () => {
    const base: PriceActionScorecardInput = {
      direction: "buy",
      htfBias: "bullish",
      zoneFreshness: "untested",
      candle: { relativeAtr: 1.0, closeThird: "top_third" },
      hasLiquiditySweepOrDol: true,
      isInKillzone: true,
      hasHighImpactNewsSoon: false,
      riskRewardRatio: 2.5,
    };

    assert.equal(scorePriceActionSetup({ ...base, zoneFreshness: "untested" }).items[1]?.score, 2);
    assert.equal(scorePriceActionSetup({ ...base, zoneFreshness: "tested_once" }).items[1]?.score, 1);
    assert.equal(scorePriceActionSetup({ ...base, zoneFreshness: "tested_multiple" }).items[1]?.score, 0);
  });
});
