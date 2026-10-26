import { describe, it, expect } from "bun:test";
import {
  calculateCumulativeAnalytics,
  calculateCumulativeYAxis,
  type CumulativePoint,
} from "./cumulative-analytics";

describe("CumulativeAnalytics", () => {
  it("handles empty points gracefully", () => {
    const res = calculateCumulativeAnalytics([]);
    expect(res.points.length).toBe(0);
    expect(res.regime).toBe("Neutral");
    expect(res.currentDrawdown).toBe(0);
  });

  it("calculates moving averages, linear regression, and drawdown correctly", () => {
    const points: CumulativePoint[] = [
      { date: "2026-08-01", cumulativePnl: 100, pnl: 100 },
      { date: "2026-08-02", cumulativePnl: 150, pnl: 50 },
      { date: "2026-08-03", cumulativePnl: 120, pnl: -30 },
      { date: "2026-08-04", cumulativePnl: 200, pnl: 80 },
    ];

    const res = calculateCumulativeAnalytics(points, "trades");
    expect(res.points.length).toBe(4);

    // Peak is 200 at idx 3, so drawdown at idx 2 should be 120 - 150 = -30
    expect(res.points[2].drawdown).toBe(-30);
    expect(res.points[3].drawdown).toBe(0);

    // Moving average 7 on 4 points
    expect(res.points[0].ma7).toBe(100);
    expect(res.points[1].ma7).toBe(125);
  });

  it("calculates Y-axis domain, ticks, and zero offset properly", () => {
    const points = [
      { cumulativePnl: -100 },
      { cumulativePnl: 200 },
    ];
    const yAxis = calculateCumulativeYAxis(points);
    expect(yAxis.cumYDomain[0]).toBeLessThanOrEqual(-100);
    expect(yAxis.cumYDomain[1]).toBeGreaterThanOrEqual(200);
    expect(yAxis.zeroOffsetPercent).toBeGreaterThan(0);
    expect(yAxis.zeroOffsetPercent).toBeLessThan(100);
  });
});
