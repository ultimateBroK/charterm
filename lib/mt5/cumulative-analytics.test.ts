import { describe, it, expect } from "bun:test";
import {
  calculateCumulativeAnalytics,
  calculateCumulativeYAxis,
  resolveChartDotLabelProps,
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

  it("preserves final day, aggregates intraday trades, and emits valid monthDividers in weekdays and calendar modes", () => {
    const points: CumulativePoint[] = [
      {
        date: "15/10 22:43",
        fullDate: "2026-10-15",
        ts: Date.UTC(2026, 9, 15, 19, 43, 12),
        pnl: -40.64,
        cumulativePnl: -40.64,
      },
      {
        date: "16/10 09:15",
        fullDate: "2026-10-16",
        ts: Date.UTC(2026, 9, 16, 6, 15, 0),
        pnl: 100,
        cumulativePnl: 59.36,
        isPeak: true,
      },
      {
        date: "16/10 15:20",
        fullDate: "2026-10-16",
        ts: Date.UTC(2026, 9, 16, 12, 20, 0),
        pnl: -20,
        cumulativePnl: 39.36,
      },
      {
        date: "16/11 16:35",
        fullDate: "2026-11-16",
        ts: Date.UTC(2026, 10, 16, 13, 35, 30),
        pnl: -120.32,
        cumulativePnl: -80.96,
      },
    ];

    const trading = calculateCumulativeAnalytics(points, "trading");
    expect(trading.points).toHaveLength(4);
    expect(trading.monthDividers).toEqual([{ date: "16/11 16:35", label: "Nov" }]);

    const weekdays = calculateCumulativeAnalytics(points, "weekdays");
    expect(weekdays.points).toHaveLength(23);
    expect(weekdays.points[0].date).toBe("15/10");
    expect(weekdays.points[1].date).toBe("16/10");
    expect(weekdays.points[1].pnl).toBe(80); // 100 + (-20)
    expect(weekdays.points[1].cumulativePnl).toBe(39.36);
    expect(weekdays.points[1].isPeak).toBe(true);
    expect(weekdays.points[weekdays.points.length - 1].date).toBe("16/11");
    expect(weekdays.points[weekdays.points.length - 1].cumulativePnl).toBe(-80.96);
    expect(weekdays.monthDividers).toEqual([{ date: "02/11", label: "Nov" }]);

    const calendar = calculateCumulativeAnalytics(points, "calendar");
    expect(calendar.points).toHaveLength(33);
    expect(calendar.points[calendar.points.length - 1].date).toBe("16/11");
    expect(calendar.points[calendar.points.length - 1].cumulativePnl).toBe(-80.96);
    expect(calendar.monthDividers).toEqual([{ date: "01/11", label: "Nov" }]);
  });

  it("keeps cumulative Y-axis ticks bounded and readable for large balances ($122k, $10M+)", () => {
    const mid = calculateCumulativeYAxis([
      { cumulativePnl: 0 },
      { cumulativePnl: 122_983.75 },
    ]);
    expect(mid.cumYDomain[0]).toBe(0);
    expect(mid.cumYDomain[1]).toBeGreaterThanOrEqual(122_983.75);
    expect(mid.cumYTicks).toBeDefined();
    expect(mid.cumYTicks!.length).toBeGreaterThanOrEqual(3);
    expect(mid.cumYTicks!.length).toBeLessThanOrEqual(10);

    const huge = calculateCumulativeYAxis([
      { cumulativePnl: 0 },
      { cumulativePnl: 10_122_983.75 },
    ]);
    expect(huge.cumYDomain[0]).toBe(0);
    expect(huge.cumYDomain[1]).toBeGreaterThanOrEqual(10_122_983.75);
    expect(huge.cumYTicks).toBeDefined();
    expect(huge.cumYTicks!.length).toBeGreaterThanOrEqual(3);
    expect(huge.cumYTicks!.length).toBeLessThanOrEqual(10);

    const negOnly = calculateCumulativeYAxis([
      { cumulativePnl: -250_000 },
      { cumulativePnl: 0 },
    ]);
    expect(negOnly.cumYDomain[1]).toBe(0);
    expect(negOnly.cumYDomain[0]).toBeLessThanOrEqual(-250_000);
  });

  it("keeps Best Day above top and Worst Day below bottom with clear padding instead of flipping into bar bodies", () => {
    const best = resolveChartDotLabelProps({
      value: "Best Day",
      index: 0,
      total: 4,
      y: 3.21,
      yMin: -12,
      yMax: 3.5,
      preferredPosition: "top",
      fill: "#00df81",
    });
    expect(best.position).toBe("top");
    expect(best.dy).toBeLessThanOrEqual(-8);
    expect(best.textAnchor).toBe("start");

    const worst = resolveChartDotLabelProps({
      value: "Worst Day",
      index: 3,
      total: 4,
      y: -10.48,
      yMin: -12,
      yMax: 3.5,
      preferredPosition: "bottom",
      fill: "#f43f5e",
    });
    expect(worst.position).toBe("bottom");
    expect(worst.dy).toBeGreaterThanOrEqual(8);
    expect(worst.textAnchor).toBe("end");
  });
});
