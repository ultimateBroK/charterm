import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { SvgReplayViewer } from "@/components/trading/dialogs/svg-replay-viewer";
import { MetricBadgeStrip } from "@/components/trading/dialogs/metric-badge-strip";
import {
  computeBenchmarkMetrics,
  formatDateString,
  formatExecutionWindow,
  ShadowTradeInspectionDialog,
} from "./shadow-trade-inspection-dialog";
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

  it("renders SvgReplayViewer and benchmark metrics strictly in the selected locale and shows consistent net PnL on Disciplined SL trades", () => {
    const trade: Mt5HistoryTrade = {
      ticket: 54416030,
      symbol: "XAUUSD.x",
      type: "SELL",
      volume: 0.04,
      openPrice: 3630.63,
      closePrice: 3640.68,
      sl: 3640.63,
      tp: 3600.63,
      profit: -40.2,
      swap: 0,
      commission: -0.2,
      openTime: "2026-11-27T17:47:00.000Z",
      closeTime: "2026-11-27T17:55:00.000Z",
    };

    const comparison: ShadowTradeComparison = {
      ticket: 54416030,
      symbol: "XAUUSD.x",
      type: "SELL",
      volume: 0.04,
      openTime: trade.openTime!,
      closeTime: trade.closeTime,
      actualPnl: -40.4,
      shadowPnl: -40.4,
      deltaPnl: 0,
      actualDurationMin: 8,
      shadowDurationMin: 8,
      ruleViolated: null,
      reasonVi: "Lệnh khớp dừng lỗ (SL) đúng kế hoạch ban đầu.",
      reasonEn: "Trade closed at planned stop loss (SL) according to execution rules.",
      isReplayVerified: true,
    };

    const sampleBars = [
      { timestamp: Date.parse("2026-11-27T17:30:00.000Z"), open: 3631, high: 3642, low: 3629, close: 3641 },
      { timestamp: Date.parse("2026-11-27T18:00:00.000Z"), open: 3641, high: 3645, low: 3638, close: 3643 },
    ];

    const enHtml = renderToString(
      <I18nProvider locale="en">
        <div>
          <MetricBadgeStrip
            metrics={computeBenchmarkMetrics({
              trade,
              comparison,
              decimals: 2,
              actualPips: -100.5,
              shadowPips: -100.5,
              slPips: -100.0,
              shadowTargetLabel: "3640.68",
              effectiveShadowPnl: -40.4,
              isProtective: false,
              isDisciplined: true,
              isWinner: false,
              isVi: false,
            })}
          />
          <SvgReplayViewer
            svgContent={null}
            bars={sampleBars}
            loading={false}
            onReload={() => {}}
            onToggleFullscreen={() => {}}
            ticket={trade.ticket}
            symbol={trade.symbol}
          />
        </div>
      </I18nProvider>
    ).replace(/<!--.*?-->/g, "");

    expect(enHtml).toContain("M30 Candlestick Review");
    expect(enHtml).toContain("Expand");
    expect(enHtml).toContain("Actual Exit");
    expect(enHtml).toContain("Shadow Exit");
    expect(enHtml).toContain("-$40.40");
    expect(enHtml).not.toContain("-$40.20");
    expect(enHtml).not.toContain("+300.0p");
    expect(enHtml).not.toContain("Phóng to");
    expect(enHtml).not.toContain("Thu gọn");

    const viHtml = renderToString(
      <I18nProvider locale="vi">
        <div>
          <MetricBadgeStrip
            metrics={computeBenchmarkMetrics({
              trade,
              comparison,
              decimals: 2,
              actualPips: -100.5,
              shadowPips: -100.5,
              slPips: -100.0,
              shadowTargetLabel: "3640.68",
              effectiveShadowPnl: -40.4,
              isProtective: false,
              isDisciplined: true,
              isWinner: false,
              isVi: true,
            })}
          />
          <SvgReplayViewer
            svgContent={null}
            bars={sampleBars}
            loading={false}
            onReload={() => {}}
            onToggleFullscreen={() => {}}
            ticket={trade.ticket}
            symbol={trade.symbol}
          />
        </div>
      </I18nProvider>
    ).replace(/<!--.*?-->/g, "");

    expect(viHtml).toContain("Biểu đồ nến M30");
    expect(viHtml).toContain("Phóng to");
    expect(viHtml).toContain("Giá đóng thực tế");
    expect(viHtml).toContain("SL kế hoạch");
  });
});
