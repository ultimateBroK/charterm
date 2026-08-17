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
    assert.ok(res.convergenceStatus.uciScore > 50, `uci=${res.convergenceStatus.uciScore}`);
    assert.equal(res.convergenceStatus.bias, "bullish");
  });

  it("nhận diện Triple Convergence khi các phân hệ đồng thuận xu hướng", () => {
    const strongTrendCloses = Array.from({ length: 150 }, (_, i) => 2000 + i * 5);
    const inverseDxy = Array.from({ length: 150 }, (_, i) => 105 - i * 0.1);

    const res = computeHybridForecast(strongTrendCloses, null, inverseDxy, {
      fitLength: 100,
      forecastBars: 20,
      autoLength: false,
    });

    assert.equal(res.convergenceStatus.bias, "bullish");
    assert.ok(res.convergenceStatus.agreementCount >= 3);
    assert.ok(res.convergenceStatus.uciScore >= 70);
  });
});
