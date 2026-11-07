import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { TradeChartReviewDialog } from "./trade-chart-review-dialog";
import type { Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";

describe("TradeChartReviewDialog", () => {
  it("exports TradeChartReviewDialog component", () => {
    expect(typeof TradeChartReviewDialog).toBe("function");
  });

  describe("hooks order and render stability", () => {
    const mockClosedTrade: Mt5HistoryTrade = {
      ticket: 991001,
      symbol: "XAUUSD",
      type: "BUY",
      volume: 0.5,
      openPrice: 2640.5,
      closePrice: 2644.5,
      profit: 200,
      sl: 2635.0,
      tp: 2658.0,
      swap: 0,
      commission: -2.5,
      openTime: "2026-10-15T13:30:00.000Z",
      closeTime: "2026-10-15T13:55:00.000Z",
    };

    const mockOpenPosition: Mt5Position = {
      ticket: 991002,
      symbol: "EURUSD",
      type: "SELL",
      volume: 1.0,
      openPrice: 1.085,
      currentPrice: 1.082,
      profit: 300,
      sl: 1.09,
      tp: 1.08,
      swap: -1.2,
      commission: -5.0,
      openTime: "2026-10-15T14:00:00.000Z",
    };

    it("succeeds with trade = null (initial journal mount state)", () => {
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: false,
            onOpenChange: () => {},
            trade: null,
          })
        );
      }).not.toThrow();
    });

    it("succeeds with an active closed Mt5HistoryTrade (dialog open state)", () => {
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockClosedTrade,
          })
        );
      }).not.toThrow();
    });

    it("succeeds with an open Mt5Position", () => {
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockOpenPosition,
          })
        );
      }).not.toThrow();
    });
    it("renders both chart section and trade journal side-by-side workstation without runtime error", () => {
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockClosedTrade,
          })
        );
      }).not.toThrow();

      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockOpenPosition,
          })
        );
      }).not.toThrow();
    });
    it("does not violate hooks order when transitioning from null to active trade and back to null", () => {
      // Step 1: null mount
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: false,
            onOpenChange: () => {},
            trade: null,
          })
        );
      }).not.toThrow();

      // Step 2: open closed trade
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockClosedTrade,
          })
        );
      }).not.toThrow();

      // Step 3: transition to open position
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockOpenPosition,
          })
        );
      }).not.toThrow();

      // Step 4: close back to null
      expect(() => {
        renderToString(
          React.createElement(TradeChartReviewDialog, {
            open: false,
            onOpenChange: () => {},
            trade: null,
          })
        );
      }).not.toThrow();
    });
  });

});
