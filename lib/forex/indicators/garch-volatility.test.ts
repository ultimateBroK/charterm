import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeGarchVolatility } from "./garch-volatility";

describe("GARCH(1,1) Volatility Estimator", () => {
  it("returns fallback defaults for insufficient data", () => {
    const res = computeGarchVolatility([100]);
    assert.equal(res.regime, "normal");
    assert.equal(res.dynamicMultiplier, 2.0);
  });

  it("detects high volatility regime and scales dynamic multiplier", () => {
    // Generate quiet prices followed by sudden huge volatility spikes
    const closes: number[] = [];
    let p = 100;
    for (let i = 0; i < 50; i++) {
      p += (Math.random() - 0.5) * 0.1;
      closes.push(p);
    }
    // High volatility spikes
    for (let i = 0; i < 20; i++) {
      p += (i % 2 === 0 ? 1 : -1) * 5.0;
      closes.push(p);
    }

    const res = computeGarchVolatility(closes);

    assert.ok(res.volatilityRatio > 1.0);
    assert.ok(res.dynamicMultiplier > 2.0);
  });
});
