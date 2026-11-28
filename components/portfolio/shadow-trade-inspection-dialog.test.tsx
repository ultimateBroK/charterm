import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { formatDateString, formatExecutionWindow, ShadowTradeInspectionDialog } from "./shadow-trade-inspection-dialog";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import type { ShadowTradeComparison } from "@/lib/desk/behavioral-bias-engine";

describe("ShadowTradeInspectionDialog layout & presentation", () => {
  it("renders edge-clamped marker and context-matched prescription without Target TP: SL duplication", () => {
    const trade: Mt5HistoryTrade = {
      ticket: 51679736,
      symbol: "XAUUSD.x",
      type: "SELL",
      volume: 0.04,
      openPrice: 3857.01,
      closePrice: 3866.42,
      sl: 3867.01,
      tp: 3827.01,
      profit: -37.64,
      swap: 0,
      commission: -0.2,
      openTime: "2026-11-16T08:32:00.000Z",
      closeTime: "2026-11-16T10:38:00.000Z",
    };

    const comparison: ShadowTradeComparison = {
      ticket: 51679736,
      symbol: "XAUUSD.x",
      type: "SELL",
      volume: 0.04,
      openTime: trade.openTime!,
      closeTime: trade.closeTime,
      actualPnl: -37.84,
      shadowPnl: -40.0,
      deltaPnl: -2.16,
      actualDurationMin: 126,
      shadowDurationMin: 126,
      ruleViolated: "Revenge",
      reasonVi: "Quy tắc kỷ luật yêu cầu bỏ lệnh vào vội.",
      reasonEn: "Disciplined trading skips emotional re-entries.",
    };

    const html = renderToString(
      <ShadowTradeInspectionDialog
        trade={trade}
        comparison={comparison}
        open={true}
        onOpenChange={() => {}}
      />
    ).replace(/<!--.*?-->/g, "");

    // Must not render redundant double-prefix labels
    expect(html).not.toContain("Target TP: SL:");
    expect(html).not.toContain("Skipped (Bỏ lệnh)");
  });

  it("formats execution timestamps separated and merges shared dates in execution windows", () => {
    expect(formatDateString("2026-11-16T08:32:00.000Z")).toBe("2026-11-16 · 08:32 UTC");
    expect(formatDateString("2026-11-16T10:38:00.000Z")).toBe("2026-11-16 · 10:38 UTC");
    expect(formatDateString("2026-10-28 12:16:12")).toBe("2026-10-28 · 09:16 UTC");
    expect(formatExecutionWindow("2026-11-16T08:32:00.000Z", "2026-11-16T10:38:00.000Z")).toBe(
      "2026-11-16 · 08:32 → 10:38 UTC",
    );
    expect(formatExecutionWindow("2026-11-16T23:30:00.000Z", "2026-11-17T01:15:00.000Z")).toBe(
      "2026-11-16 · 23:30 → 2026-11-17 · 01:15 UTC",
    );
  });
});
