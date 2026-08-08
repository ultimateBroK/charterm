import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeHybridForecast } from "./hybrid-forecast";

describe("computeHybridForecast", () => {
  it("tính toán điểm Confluence Score và bias cho xu hướng tăng", () => {
    const closes = Array.from({ length: 120 }, (_, i) => 100 + i * 1.2 + Math.sin(i) * 0.5);
    const dxyCloses = Array.from({ length: 120 }, (_, i) => 105 - i * 0.8);

    const res = computeHybridForecast(closes, null, dxyCloses, {
      fitLength: 100,
      forecastBars: 10,
      autoLength: false,
    });

    assert.ok(res.confluenceScore >= 60, `score=${res.confluenceScore}`);
    assert.equal(res.confluenceBias, "bullish");
    assert.ok(res.dxyCorrelation !== null && res.dxyCorrelation < 0);
    assert.equal(res.kalmanPoints.length, 120);
  });
});
