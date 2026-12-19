import { describe, expect, it } from "bun:test";
import { computeRadarDomain } from "./trading-radar-cards";

describe("computeRadarDomain", () => {
  it("builds a symmetric signed domain when any value is negative so vertices stay inside [0, 1]", () => {
    const domain = computeRadarDomain([
      { axis: "Sat", value: -0.21, highlight: null, profitPercent: -0.21, pnl: -10.5, trades: 13 },
      { axis: "Fri", value: 0.06, highlight: null, profitPercent: 0.06, pnl: 3.2, trades: 2 },
      { axis: "Wed", value: 0, highlight: null, profitPercent: 0, pnl: 0, trades: 0 },
    ]);
    expect(domain[0]).toBeLessThan(-0.21);
    expect(domain[1]).toBeGreaterThan(0.21);
    expect(domain[0]).toBeCloseTo(-domain[1], 6);

    for (const v of [-0.21, 0.06, 0]) {
      const f = (v - domain[0]) / (domain[1] - domain[0]);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
    }
  });

  it("keeps zero-anchored positive domain when all values are non-negative", () => {
    const domain = computeRadarDomain([
      { axis: "Mon", value: 1.5, highlight: null, profitPercent: 1.5, pnl: 150, trades: 3 },
      { axis: "Tue", value: 0, highlight: null, profitPercent: 0, pnl: 0, trades: 0 },
    ]);
    expect(domain[0]).toBe(0);
    expect(domain[1]).toBeGreaterThan(1.5);
  });
});
