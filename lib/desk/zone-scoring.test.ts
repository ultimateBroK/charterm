import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TradingCandle } from "@/lib/charts/types";
import {
  computeReachableCorridor,
  formatZoneQualityLabels,
  isZoneReachable,
  scoreSmcZoneReaction,
  scoreSrZoneReaction,
} from "./zone-scoring";

const sampleCandles: TradingCandle[] = Array.from({ length: 30 }, (_, i) => ({
  time: 1710000000 + i * 900,
  open: 2150 + (i % 4),
  high: 2165 + (i % 4),
  low: 2140 + (i % 4),
  close: 2155 + (i % 4),
}));

describe("zone-scoring (Reachability & Reaction Probability)", () => {
  it("keeps zones inside reachable ATR corridor and enforces directional pullback/rally validity", () => {
    const corridor = computeReachableCorridor(2160, sampleCandles, 10);
    assert.ok(corridor);

    // Bullish demand zone below price within 14 ATR -> reachable
    assert.equal(isZoneReachable(2110, 2120, corridor, "bull"), true);
    // Bullish demand zone far above price (> +0.65 ATR) -> already passed / invalid direction
    assert.equal(isZoneReachable(2200, 2210, corridor, "bull"), false);

    // Bearish supply zone above price within 14 ATR -> reachable
    assert.equal(isZoneReachable(2210, 2220, corridor, "bear"), true);
    // Bearish supply zone far below price -> invalid direction
    assert.equal(isZoneReachable(2100, 2110, corridor, "bear"), false);

    // Prehistoric zone 300 points (~30 ATR) away -> outside reachable corridor
    assert.equal(isZoneReachable(1800, 1810, corridor, "bull"), false);
  });

  it("ranks fresh displaced OB with FVG + HTF confluence as Tier A high reaction (★)", () => {
    const corridor = computeReachableCorridor(2160, sampleCandles, 10);

    const tierA = scoreSmcZoneReaction(
      {
        bottom: 2142,
        top: 2148,
        mitigated: false,
        displacement: true,
        hasFvg: true,
        kind: "ob",
      },
      {
        corridor,
        confluenceLevels: [2145], // Aligns with PDL/SSL
      },
    );

    const tierC = scoreSmcZoneReaction(
      {
        bottom: 2040,
        top: 2045,
        mitigated: false,
        displacement: false,
        hasFvg: false,
        kind: "ob",
      },
      {
        corridor,
        confluenceLevels: [],
      },
    );

    assert.equal(tierA.tier, "A+");
    assert.equal(tierA.isInstitutional, true);
    assert.equal(tierA.isHighReaction, true);
    assert.equal(tierA.shouldRender, true);
    assert.ok(tierA.score >= 80);
    assert.ok(tierA.reasonsEn.includes("Impulse"));
    assert.ok(tierA.reasonsEn.includes("HTF"));

    assert.equal(tierC.tier, "C");
    assert.equal(tierC.shouldRender, false);
    assert.ok(tierA.score > tierC.score);
    assert.ok(tierA.visualProximity > tierC.visualProximity);

    const formatted = formatZoneQualityLabels({
      title: "+OB (Demand)",
      shortTag: "+OB",
      grade: tierA,
      isEn: true,
    });
    assert.ok(formatted.label.includes("★ A+"));
    assert.ok(formatted.compactLabel.startsWith("+OB ★"));
    assert.ok(formatted.hoverLabel.includes("/100"));
    assert.ok(formatted.hoverLabel.includes("Impulse"));
  });

  it("ranks multi-touch S/R zone confluent with HTF/OB as Tier A high reaction", () => {
    const corridor = computeReachableCorridor(2160, sampleCandles, 10);

    const strongSr = scoreSrZoneReaction(
      {
        bottom: 2140,
        top: 2146,
        touches: 3,
        hasAioOrigin: true,
      },
      {
        corridor,
        confluenceLevels: [2143],
      },
    );

    const weakSr = scoreSrZoneReaction(
      {
        bottom: 2055,
        top: 2060,
        touches: 1,
        hasAioOrigin: false,
      },
      {
        corridor,
        confluenceLevels: [],
      },
    );

    assert.equal(strongSr.tier, "A+");
    assert.equal(strongSr.isInstitutional, true);
    assert.equal(strongSr.isHighReaction, true);
    assert.equal(strongSr.shouldRender, true);
    assert.equal(weakSr.tier, "C");
    assert.equal(weakSr.shouldRender, false);
    assert.ok(strongSr.score > weakSr.score);
  });

  it("prioritizes measured S/R flip + wick/impulse reactions and prunes untested or chopped zones", () => {
    const corridor = computeReachableCorridor(2160, sampleCandles, 10);

    const focalFlip = scoreSrZoneReaction(
      {
        bottom: 2142,
        top: 2147,
        reactionCount: 2,
        isFlip: true,
        hasStrongWick: true,
        departureAtr: 2.6,
        isMajorSwing: true,
        hasAioOrigin: false,
      },
      {
        corridor,
        confluenceLevels: [2145],
      },
    );

    const untestedAio = scoreSrZoneReaction(
      {
        bottom: 2150,
        top: 2154,
        reactionCount: 0,
        hasAioOrigin: true,
      },
      {
        corridor,
        confluenceLevels: [],
      },
    );

    const choppedZone = scoreSrZoneReaction(
      {
        bottom: 2155,
        top: 2159,
        reactionCount: 2,
        sliceThroughCount: 4,
        chopped: true,
        hasAioOrigin: true,
      },
      {
        corridor,
        confluenceLevels: [],
      },
    );

    assert.equal(focalFlip.tier, "A+");
    assert.equal(focalFlip.shouldRender, true);
    assert.ok(
      typeof focalFlip.reactionProbability === "number" &&
        focalFlip.reactionProbability >= 80 &&
        focalFlip.reactionProbability <= 95,
    );
    assert.ok(focalFlip.reasonsEn.includes("S/R Flip"));
    assert.ok(focalFlip.reasonsEn.includes("Wick Reject"));
    assert.equal(untestedAio.tier, "C");
    assert.equal(untestedAio.shouldRender, false);
    assert.ok((untestedAio.reactionProbability ?? 0) < 48);
    assert.equal(choppedZone.tier, "C");
    assert.equal(choppedZone.shouldRender, false);

    const colorOnly = formatZoneQualityLabels({
      title: "",
      shortTag: "",
      grade: focalFlip,
      isEn: true,
      omitTitle: true,
      asProbabilityPercent: true,
    });
    assert.equal(colorOnly.label.includes("Support"), false);
    assert.equal(colorOnly.label.includes("Resistance"), false);
    assert.ok(colorOnly.label.startsWith("★ A+ · "));
    assert.ok(colorOnly.label.endsWith("%"));
    assert.ok(colorOnly.compactLabel.startsWith("★ "));
    assert.ok(colorOnly.hoverLabel.includes("P(React)"));
  });
});
