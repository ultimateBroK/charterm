import { describe, expect, it } from "bun:test";
import { generatePineScriptV6, generateMql5Ea } from "./export-strategy-code";

describe("export-strategy-code", () => {
  describe("generatePineScriptV6", () => {
    it("generates valid Pine Script v6 indicator code", () => {
      const code = generatePineScriptV6({
        symbol: "XAUUSD",
        timeframe: "M15",
        direction: "BUY",
        entryPrice: 2642.50,
        stopLoss: 2636.00,
        takeProfit: 2658.00,
        takeProfit2: 2668.00,
        lotSize: 0.45,
        riskReward: "1:2.38",
      });

      expect(code).toContain("//@version=6");
      expect(code).toContain('indicator("SMC Desk Plan - XAUUSD (BUY)", overlay=true)');
      expect(code).toContain("entryPrice = input.float(2642.50");
      expect(code).toContain("slPrice    = input.float(2636.00");
      expect(code).toContain("tp1Price   = input.float(2658.00");
      expect(code).toContain("tp2Price   = input.float(2668.00");
      expect(code).toContain("line.new");
      expect(code).toContain("table.cell");
    });

    it("generates SELL plan correctly", () => {
      const code = generatePineScriptV6({
        symbol: "EURUSD",
        direction: "SELL",
        entryPrice: 1.0850,
        stopLoss: 1.0880,
        takeProfit: 1.0790,
      });

      expect(code).toContain('indicator("SMC Desk Plan - EURUSD (SELL)", overlay=true)');
      expect(code).toContain("entryPrice = input.float(1.08");
      expect(code).toContain("isLong     = input.bool(false");
    });
  });

  describe("generateMql5Ea", () => {
    it("generates complete MQL5 Expert Advisor source code", () => {
      const ea = generateMql5Ea({
        symbol: "XAUUSD",
        direction: "BUY",
        entryPrice: 2642.50,
        stopLoss: 2636.00,
        takeProfit: 2658.00,
        lotSize: 0.45,
      });

      expect(ea).toContain("#include <Trade\\Trade.mqh>");
      expect(ea).toContain("InpLotSize       = 0.45");
      expect(ea).toContain("InpEntryPrice    = 2642.50");
      expect(ea).toContain("InpStopLoss      = 2636.00");
      expect(ea).toContain("InpTakeProfit    = 2658.00");
      expect(ea).toContain("OnInit()");
      expect(ea).toContain("OnTick()");
      expect(ea).toContain("ManageBreakeven");
      expect(ea).toContain('trade.Buy(InpLotSize, _Symbol, ask, InpStopLoss, InpTakeProfit');
    });

    it("handles SELL order direction in MQL5", () => {
      const ea = generateMql5Ea({
        symbol: "XAUUSD",
        direction: "SELL",
        entryPrice: 2650.00,
        stopLoss: 2655.00,
        takeProfit: 2635.00,
        lotSize: 1.0,
      });

      expect(ea).toContain('trade.Sell(InpLotSize, _Symbol, bid, InpStopLoss, InpTakeProfit');
    });
  });
});
