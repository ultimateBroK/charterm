import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { calculateLossPerLot, calculatePositionSizeTool } from "./calculate-position-size";
import { getRiskExposureTool } from "./get-risk-exposure";
import { getTradeAnalyticsTool } from "./get-trade-analytics";
import { exportTradeJournalTool } from "./export-trade-journal";

const EXEC_OPTS = { toolCallId: "test-id", messages: [] } as never;

describe("Risk & Analytics Tools (MT5 MCP Integration)", () => {
  describe("calculateLossPerLot", () => {
    it("calculates Gold (XAUUSD) loss per lot correctly", () => {
      // Entry = 2350, SL = 2340 -> Diff = 10 USD. 1 Lot Gold = 100 oz -> Loss = $1000 per lot.
      const res = calculateLossPerLot("XAUUSD", 2350, 2340);
      assert.equal(res.lossPerLot, 1000);
      assert.equal(res.distancePips, 100);
    });

    it("calculates Forex (EURUSD) loss per lot correctly", () => {
      // Entry = 1.0850, SL = 1.0820 -> Diff = 0.0030 (30 pips). 1 Lot = 100,000 EUR -> Loss = $300 per lot.
      const res = calculateLossPerLot("EURUSD", 1.0850, 1.0820);
      assert.equal(res.lossPerLot, 300);
      assert.equal(res.distancePips, 30);
    });

    it("calculates BTCUSD loss per lot correctly", () => {
      // Entry = 60000, SL = 59000 -> Diff = 1000 USD. 1 Lot = 1 BTC -> Loss = $1000 per lot.
      const res = calculateLossPerLot("BTCUSD", 60000, 59000);
      assert.equal(res.lossPerLot, 1000);
      assert.equal(res.distancePips, 1000);
    });
  });

  describe("calculatePositionSizeTool", () => {
    it("has valid schema and handles custom balance calculation", async () => {
      const res = (await calculatePositionSizeTool.execute!(
        {
          symbol: "XAUUSD",
          entryPrice: 2350,
          slPrice: 2340,
          riskPercent: 1.0,
          accountBalance: 10000,
        },
        EXEC_OPTS,
      )) as any;

      assert.equal(res.symbol, "XAUUSD");
      assert.equal(res.targetRiskDollars, 100); // 1% of $10,000 = $100
      assert.equal(res.recommendedLot, 0.10); // $100 / $1000 per lot = 0.10 Lot
      assert.equal(res.actualRiskUsd, 100);
      assert.ok(res.summaryVi.includes("0.10 Lot"));
    });

    it("returns error if Entry and SL are equal", async () => {
      const res = (await calculatePositionSizeTool.execute!(
        {
          symbol: "EURUSD",
          entryPrice: 1.0850,
          slPrice: 1.0850,
          riskPercent: 1.0,
        },
        EXEC_OPTS,
      )) as any;

      assert.ok(res.error?.includes("bằng nhau"));
    });
  });

  describe("getRiskExposureTool", () => {
    it("has valid schema", () => {
      assert.ok(getRiskExposureTool.inputSchema);
    });
  });

  describe("getTradeAnalyticsTool", () => {
    it("has valid schema", () => {
      assert.ok(getTradeAnalyticsTool.inputSchema);
    });
  });

  describe("exportTradeJournalTool", () => {
    it("has valid schema", () => {
      assert.ok(exportTradeJournalTool.inputSchema);
    });
  });
});
