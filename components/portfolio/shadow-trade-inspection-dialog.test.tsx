import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { formatDateString, ShadowTradeInspectionDialog } from "./shadow-trade-inspection-dialog";

describe("ShadowTradeInspectionDialog & Timezone Sync", () => {
  it("exports ShadowTradeInspectionDialog component", () => {
    expect(typeof ShadowTradeInspectionDialog).toBe("function");
  });

  describe("formatDateString timezone synchronization", () => {
    it("correctly converts naive MT5 broker time (UTC+3) to UTC without local client timezone distortion", () => {
      // #46840351 ticket entry time: 2026-10-28T12:16:12 broker time (UTC+3)
      // Must format as 09:16 UTC (NOT 05:16 UTC which was the UTC+7 local distortion bug!)
      const formattedOpen = formatDateString("2026-10-28T12:16:12");
      expect(formattedOpen).toBe("09:16 UTC");

      // #46840351 ticket close time: 2026-10-28T15:11:58 broker time (UTC+3)
      // Must format as 12:11 UTC
      const formattedClose = formatDateString("2026-10-28T15:11:58");
      expect(formattedClose).toBe("12:11 UTC");
    });

    it("formats ISO string with Z timezone identifier accurately", () => {
      // Backend resolved UTC time: 2026-10-28T09:16:12.000Z
      const formattedResolved = formatDateString("2026-10-28T09:16:12.000Z");
      expect(formattedResolved).toBe("09:16 UTC");

      const formattedResolvedClose = formatDateString("2026-10-28T12:11:58.000Z");
      expect(formattedResolvedClose).toBe("12:11 UTC");
    });

    it("handles space-separated MT5 format YYYY.MM.DD HH:mm:ss", () => {
      const formatted = formatDateString("2026.10.28 12:16:12");
      expect(formatted).toBe("09:16 UTC");
    });

    it("handles null and undefined gracefully", () => {
      expect(formatDateString(null)).toBe("N/A");
      expect(formatDateString(undefined)).toBe("N/A");
      expect(formatDateString("")).toBe("N/A");
    });
  });

  describe("hooks order and render stability", () => {
    it("does not violate hooks order when transitioning between null trade and active trade", async () => {

      const mockTrade = {
        ticket: 881001,
        symbol: "XAUUSD",
        type: "BUY" as const,
        volume: 0.5,
        openPrice: 2640.5,
        closePrice: 2644.5,
        profit: 200,
        sl: 2635.0,
        tp: 2658.0,
        swap: 0,
        commission: 0,
        openTime: "2026-10-15T13:30:00.000Z",
        closeTime: "2026-10-15T13:55:00.000Z",
      };

      const mockComparison = {
        ticket: 881001,
        symbol: "XAUUSD",
        type: "BUY" as const,
        volume: 0.5,
        openTime: "2026-10-15T13:30:00.000Z",
        closeTime: "2026-10-15T13:55:00.000Z",
        actualPnl: 195.5,
        shadowPnl: 391.0,
        deltaPnl: 195.5,
        actualDurationMin: 25,
        shadowDurationMin: 38,
        ruleViolated: "EarlyExit" as const,
        reasonVi: "Chốt non",
        reasonEn: "Early exit",
      };

      // Render 1: trade and comparison are null (before clicking trade)
      expect(() => {
        renderToString(
          React.createElement(ShadowTradeInspectionDialog, {
            open: false,
            onOpenChange: () => {},
            trade: null,
            comparison: null,
          })
        );
      }).not.toThrow();

      // Render 2: active trade selected (open=true)
      expect(() => {
        renderToString(
          React.createElement(ShadowTradeInspectionDialog, {
            open: true,
            onOpenChange: () => {},
            trade: mockTrade,
            comparison: mockComparison,
          })
        );
      }).not.toThrow();

      // Render 3: closed back to null
      expect(() => {
        renderToString(
          React.createElement(ShadowTradeInspectionDialog, {
            open: false,
            onOpenChange: () => {},
            trade: null,
            comparison: null,
          })
        );
      }).not.toThrow();
    });
  });
});
