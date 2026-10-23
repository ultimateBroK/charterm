import { describe, expect, it } from "bun:test";
import { GET as getSignal, POST as postSignal } from "./route";
import { GET as getBacktest, POST as postBacktest } from "../price-action-backtest/route";

describe("Price Action Signal & Backtest API Routes", () => {
  it("POST /api/desk/price-action-signal returns valid signal structure", async () => {
    const req = new Request("http://localhost:3000/api/desk/price-action-signal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        symbol: "XAUUSD",
        timeframe: "m15",
        htfTimeframe: "h4",
        accountBalance: 25_000,
        riskPercent: 0.5,
      }),
    });

    const res = await postSignal(req);
    expect(res.status).toBe(200);

    const json = (await res.json()) as {
      success: boolean;
      data: {
        symbol: string;
        stance: string;
        executionStatus: string;
        confirmedBarTime?: number;
        scorecard: { maxPossibleScore: number };
      };
    };
    expect(json.success).toBe(true);
    expect(json.data.symbol).toBe("XAUUSD");
    expect(["buy", "sell", "wait"]).toContain(json.data.stance);
    expect(json.data.scorecard.maxPossibleScore).toBe(9);
    expect(["in_zone", "pending", "in_profit", "chased", "invalidated", "expired", "none"]).toContain(json.data.executionStatus);
    expect(json.data.confirmedBarTime).toBeDefined();
  });

  it("POST /api/desk/price-action-backtest returns 6-setup breakdown and equity curve", async () => {
    const req = new Request("http://localhost:3000/api/desk/price-action-backtest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        symbol: "XAUUSD",
        timeframe: "m15",
        barsCount: 100,
        initialBalance: 50_000,
        riskPercent: 0.5,
      }),
    });

    const res = await postBacktest(req);
    expect(res.status).toBe(200);

    const json = (await res.json()) as { success: boolean; data: { symbol: string; setupBreakdown: unknown[]; equityCurve: unknown[]; initialBalance: number } };
    expect(json.success).toBe(true);
    expect(json.data.symbol).toBe("XAUUSD");
    expect(json.data.initialBalance).toBe(50_000);
    expect(json.data.setupBreakdown.length).toBe(6);
    expect(json.data.equityCurve.length).toBeGreaterThanOrEqual(1);
  });
});
