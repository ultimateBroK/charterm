import { describe, expect, test } from "bun:test";
import type { Account } from "./demo";
import { computeDemoAnalytics, exportDemoHistoryCsv } from "./demo-analytics";

function makeClosed(
  id: number,
  partial: Partial<Account["history"][number]> = {},
): Account["history"][number] {
  return {
    id,
    symbol: "XAUUSD",
    digits: 2,
    side: "buy",
    size: 10,
    stop: false,
    limit: null,
    sl: 264000,
    tp: 267000,
    placed: 1_700_000_000_000,
    entry: 265000,
    opened: 1_700_000_000_000,
    fee: 50,
    swap: 0,
    exit: 266000,
    closed: 1_700_000_060_000,
    reason: "manual",
    gross: 10000,
    ...partial,
  };
}

describe("computeDemoAnalytics", () => {
  test("handles empty history cleanly", () => {
    const res = computeDemoAnalytics({ initial: 1_000_000, history: [] });
    expect(res.totalTrades).toBe(0);
    expect(res.profitFactor).toBeNull();
    expect(res.winRate).toBe(0);
    expect(res.equityCurve).toHaveLength(1);
    expect(res.equityCurve[0].balanceUsd).toBe(10000);
    expect(res.biases).toEqual([]);
  });

  test("computes profit factor, win rate, drawdown, expectancy, and equity curve", () => {
    const history: Account["history"] = [
      makeClosed(1, { gross: 20050, fee: 50, closed: 1_700_000_060_000 }), // +$200
      makeClosed(2, { gross: -9950, fee: 50, closed: 1_700_000_120_000 }), // -$100
      makeClosed(3, { gross: 50, fee: 50, closed: 1_700_000_180_000 }), // $0 BE
      makeClosed(4, { gross: 10050, fee: 50, closed: 1_700_000_240_000 }), // +$100
    ];
    const res = computeDemoAnalytics({ initial: 1_000_000, history });
    expect(res.totalTrades).toBe(4);
    expect(res.winCount).toBe(2);
    expect(res.lossCount).toBe(1);
    expect(res.beCount).toBe(1);
    expect(res.winRate).toBe(50);
    expect(res.netPnl).toBe(200);
    expect(res.profitFactor).toBe(3);
    expect(res.maxDrawdownUsd).toBe(100);
    expect(res.maxDrawdownPct).toBeCloseTo((100 / 10200) * 100, 2);
    expect(res.expectancyUsd).toBe(50);
    expect(res.equityCurve.at(-1)?.balanceUsd).toBe(10200);
  });

  test("flags NoSL, Revenge, EarlyExit, Disposition, and Loss Streak biases", () => {
    const t0 = 1_700_000_000_000;
    const history: Account["history"] = [
      makeClosed(1, { sl: null, opened: t0, closed: t0 + 600_000, gross: -1000 }),
      makeClosed(2, { opened: t0 + 660_000, closed: t0 + 1_260_000, gross: -1000 }), // Revenge + 2nd loss
      makeClosed(3, { opened: t0 + 1_320_000, closed: t0 + 1_920_000, gross: -1000 }), // 3rd loss streak
      makeClosed(4, {
        opened: t0 + 5_000_000,
        closed: t0 + 5_060_000,
        entry: 265000,
        tp: 270000,
        exit: 265500, // 10% of TP distance -> EarlyExit
        gross: 500,
        reason: "manual",
      }),
      makeClosed(5, {
        opened: t0 + 6_000_000,
        closed: t0 + 6_060_000,
        gross: 800,
        reason: "TP",
      }),
    ];
    const res = computeDemoAnalytics({ initial: 1_000_000, history });
    const kinds = res.biases.map((b) => b.kind);
    expect(kinds).toContain("NoSL");
    expect(kinds).toContain("Revenge");
    expect(kinds).toContain("EarlyExit");
    expect(kinds).toContain("Disposition");
    expect(kinds).toContain("Streak");
  });

  test("exports safe RFC-4180 CSV neutralizing spreadsheet formulas", () => {
    const csv = exportDemoHistoryCsv([
      makeClosed(7, { reason: "=SUM(A1)", gross: 1050, fee: 50, swap: 10 }),
    ]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("id,symbol,side,lots");
    expect(lines[1]).toContain("'=SUM(A1)");
    expect(lines[1]).toContain("10.10"); // net = 1050 + 10 - 50 = 1010 cents
  });
});
