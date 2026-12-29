import { expect, test } from "bun:test";
import { computeWilsonInterval, computeLosingStreakProbability, calculateCumulativeAnalytics } from "../src";

test("reports uncertainty and handles empty trade histories", () => {
  expect(computeWilsonInterval(5, 10)).toEqual({ lowerPct: 23.7, upperPct: 76.3, halfWidthPct: 26.3 });
  expect(computeLosingStreakProbability(50, 2, 2)).toBe(25);
  expect(calculateCumulativeAnalytics([]).currentDrawdown).toBe(0);
});

import { calculateTradeOverview } from "../src";

test("overview accepts normalized rows without MT5, honors the clock and preserves input order", () => {
  const nowMs = Date.UTC(2026, 11, 29, 12);
  const rows = [-40, 100].map((netPnl, i) => ({
    ticket: i, netPnl, symbol: "ABC", type: "BUY" as const, commission: 0, swap: 0,
    volume: 1, openPrice: 100, closePrice: 100 + netPnl,
    openTime: nowMs - 120000, closeTime: nowMs - i * 60000,
  }));
  const result = calculateTradeOverview(rows, { baseBalance: 10000, nowMs });
  expect(result?.netPnL).toBe(60);
  expect(result?.quantMetrics?.tradesToday).toBe(2);
  expect(result?.quantMetrics?.maxDrawdownUsd).toBe(-40);
  expect(rows[0]?.netPnl).toBe(-40);
});
