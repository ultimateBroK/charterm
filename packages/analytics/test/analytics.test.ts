import { expect, test } from "bun:test";
import { computeWilsonInterval, computeLosingStreakProbability, calculateCumulativeAnalytics } from "../src";

test("reports uncertainty and handles empty trade histories", () => {
  expect(computeWilsonInterval(5, 10)).toEqual({ lowerPct: 23.7, upperPct: 76.3, halfWidthPct: 26.3 });
  expect(computeLosingStreakProbability(50, 2, 2)).toBe(25);
  expect(calculateCumulativeAnalytics([]).currentDrawdown).toBe(0);
});

import { calculateTradeOverview, overviewSessionName } from "../src";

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

test("live and historical overview use the same non-overlapping UTC sessions", () => {
  const hours = [0, 6, 7, 12, 13, 21, 22, 23];
  const rows = hours.map((h, ticket) => ({
    ticket, netPnl: 1, symbol: "ABC", type: "BUY" as const, commission: 0, swap: 0,
    volume: 1, openPrice: 100, closePrice: 101,
    openTime: Date.UTC(2026, 0, 1, h), closeTime: Date.UTC(2026, 0, 1, h, 30),
  }));
  const { sessions } = calculateTradeOverview(rows, { baseBalance: 10000, nowMs: Date.UTC(2026, 0, 2) })!;
  expect(hours.map(overviewSessionName)).toEqual(["Asia", "Asia", "London", "London", "New York", "New York", "Outside", "Outside"]);
  for (const session of Object.values(sessions)) expect(session.trades).toBe(2);
  expect(sessions.asia.timeRange).toBe("12 AM – 7 AM UTC");
});
