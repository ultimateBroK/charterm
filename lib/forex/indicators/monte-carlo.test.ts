import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeMonteCarlo } from "./monte-carlo";

describe("Monte Carlo Simulation Engine", () => {
  it("returns empty result for insufficient data", () => {
    const res = computeMonteCarlo([100]);
    assert.deepEqual(res.points, []);
    assert.equal(res.simulationsRun, 0);
  });

  it("computes Monte Carlo quantiles and simulation steps correctly", () => {
    const closes = Array.from({ length: 100 }, (_, i) => 100 + i * 0.5 + Math.sin(i));
    const res = computeMonteCarlo(closes, { forecastBars: 20, numSimulations: 500 });

    assert.equal(res.simulationsRun, 500);
    assert.equal(res.points.length, 20);

    const firstPt = res.points[0]!;
    assert.ok(firstPt.q10 <= firstPt.q50);
    assert.ok(firstPt.q50 <= firstPt.q90);
  });

  it("calculates SMC target hit probabilities accurately", () => {
    // Upward trend closes ending near 150
    const closes = Array.from({ length: 100 }, (_, i) => 100 + i * 0.5);
    const lastPrice = closes[closes.length - 1]!; // 149.5

    const targets = [
      { price: lastPrice + 1.0, label: "Bullish FVG Target" }, // Close to current price -> High probability
      { price: lastPrice + 200.0, label: "Far Target" },      // Extremely far -> Very low/0 probability
    ];

    const res = computeMonteCarlo(closes, {
      forecastBars: 30,
      numSimulations: 500,
      targets,
    });

    assert.equal(res.targetHitProbabilities.length, 2);
    const nearHit = res.targetHitProbabilities[0]!;
    const farHit = res.targetHitProbabilities[1]!;

    assert.ok(nearHit.hitProbability > 0.3);
    assert.ok(farHit.hitProbability < 0.05);
  });
});
