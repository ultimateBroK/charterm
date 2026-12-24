import React from "react";
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import {
  TerminalChartDoorPortal,
  TerminalChartEmptyState,
  TerminalChartLoading,
  TerminalChartSyncBadge,
} from "./terminal-chart-loading";

describe("TerminalChartLoading, Trader Vault Doors & locale sync", () => {
  it("renders calm initial SVG candlestick boot skeleton without flashing scan lines", () => {
    const enHtml = renderToString(
      <I18nProvider locale="en">
        <TerminalChartLoading symbol="EURUSD" timeframe="h1" />
      </I18nProvider>,
    );

    expect(enHtml).toContain('data-slot="terminal-chart-loading"');
    expect(enHtml).toContain("<svg");
    expect(enHtml).toContain("EURUSD");
    expect(enHtml).toContain("H1");
    expect(enHtml).toContain("Loading chart data…");
    expect(enHtml).not.toContain("charterm-chart-scan");
    expect(enHtml).not.toContain("Đang tải dữ liệu biểu đồ");

    const viHtml = renderToString(
      <I18nProvider locale="vi">
        <TerminalChartLoading symbol="XAUUSD" timeframe="m15" />
      </I18nProvider>,
    );
    expect(viHtml).toContain("Đang tải dữ liệu biểu đồ…");
  });

  it("renders trader vault doors across closed, hold, and opening phases", () => {
    const closedEn = renderToString(
      <I18nProvider locale="en">
        <TerminalChartDoorPortal
          phase="closed"
          fromSymbol="NZDUSD"
          toSymbol="XPDUSD"
          timeframe="m15"
        />
      </I18nProvider>,
    );
    expect(closedEn).toContain('data-slot="terminal-chart-door-portal"');
    expect(closedEn).toContain('data-door-phase="closed"');
    expect(closedEn).toContain("z-[35]");
    expect(closedEn).toContain("[contain:layout_style_paint]");
    expect(closedEn).not.toContain("backdrop-blur-xl");
    expect(closedEn).toContain("BID · BOOK");
    expect(closedEn).toContain("ASK · TAPE");
    expect(closedEn).toContain("MARKET GATE");
    expect(closedEn).toContain("charterm-door-close-left");
    expect(closedEn).toContain("charterm-door-close-right");
    expect(closedEn).toContain("NZDUSD");
    expect(closedEn).toContain("XPDUSD");
    expect(closedEn).toContain("M15");
    expect(closedEn).toContain("Switching chart…");

    const holdVi = renderToString(
      <I18nProvider locale="vi">
        <TerminalChartDoorPortal
          phase="hold"
          toSymbol="XAUUSD"
          timeframe="h1"
        />
      </I18nProvider>,
    );
    expect(holdVi).toContain('data-door-phase="hold"');
    expect(holdVi).toContain("CỔNG THỊ TRƯỜNG");
    expect(holdVi).not.toContain("charterm-door-close-left");
    expect(holdVi).not.toContain("charterm-door-open-left");

    const openingVi = renderToString(
      <I18nProvider locale="vi">
        <TerminalChartDoorPortal
          phase="opening"
          toSymbol="XPDUSD"
          timeframe="m15"
        />
      </I18nProvider>,
    );
    expect(openingVi).toContain('data-door-phase="opening"');
    expect(openingVi).toContain("charterm-door-open-left");
    expect(openingVi).toContain("charterm-door-open-right");
    expect(openingVi).toContain("charterm-door-threshold-fade");
    expect(openingVi).toContain("charterm-door-seam-glow");
    expect(openingVi).toContain("Biểu đồ đã sẵn sàng");
  });

  it("renders TerminalChartSyncBadge in sync with active locale", () => {
    const enHtml = renderToString(
      <I18nProvider locale="en">
        <TerminalChartSyncBadge symbol="GBPUSD" timeframe="m5" />
      </I18nProvider>,
    );
    expect(enHtml).toContain('data-slot="terminal-chart-sync-badge"');
    expect(enHtml).toContain("GBPUSD · M5");
    expect(enHtml).toContain("Syncing candles…");

    const viHtml = renderToString(
      <I18nProvider locale="vi">
        <TerminalChartSyncBadge symbol="GBPUSD" timeframe="m5" />
      </I18nProvider>,
    );
    expect(viHtml).toContain("Đang đồng bộ nến…");
  });

  it("renders TerminalChartEmptyState with localized empty/error copy and retry button", () => {
    const emptyEn = renderToString(
      <I18nProvider locale="en">
        <TerminalChartEmptyState symbol="USDJPY" onRetry={() => {}} />
      </I18nProvider>,
    );
    expect(emptyEn).toContain("No candle data available.");
    expect(emptyEn).toContain("Retry");
    expect(emptyEn).not.toContain("Chưa có dữ liệu nến");

    const errorEn = renderToString(
      <I18nProvider locale="en">
        <TerminalChartEmptyState
          symbol="USDJPY"
          error="Failed to fetch"
          onRetry={() => {}}
        />
      </I18nProvider>,
    );
    expect(errorEn).toContain("Unable to load chart data");
    expect(errorEn).toContain("Unable to load market data.");

    const emptyVi = renderToString(
      <I18nProvider locale="vi">
        <TerminalChartEmptyState symbol="USDJPY" onRetry={() => {}} />
      </I18nProvider>,
    );
    expect(emptyVi).toContain("Chưa có dữ liệu nến.");
    expect(emptyVi).toContain("Thử lại");
  });

  it("guards TerminalCanvas paint-before-open RAF wait, AuroraChartOverlays, and _desk.index invariants", () => {
    const terminalCanvasSrc = readFileSync(
      path.join(process.cwd(), "components/panels/terminal-canvas/terminal-chart-pane.tsx"),
      "utf8",
    );
    expect(terminalCanvasSrc).not.toContain("Đang tải dữ liệu biểu đồ...");
    expect(terminalCanvasSrc).not.toContain("Chưa có dữ liệu nến.");
    expect(terminalCanvasSrc).toContain("TerminalChartLoading");
    expect(terminalCanvasSrc).toContain("TerminalChartDoorPortal");
    expect(terminalCanvasSrc).toContain("TerminalChartSyncBadge");
    expect(terminalCanvasSrc).toContain("TerminalChartEmptyState");
    expect(terminalCanvasSrc).toContain("requestAnimationFrame");
    expect(terminalCanvasSrc).toContain("lastDoorSignal");
    expect(terminalCanvasSrc).not.toContain("translate3d(0, 10px, 0)");

    const cssSrc = readFileSync(
      path.join(process.cwd(), "src/globals.css"),
      "utf8",
    );
    expect(cssSrc).not.toContain("charterm-chart-scan");
    expect(cssSrc).not.toContain("charterm-chart-scene-enter");
    expect(cssSrc).toContain("charterm-door-open-left");
    expect(cssSrc).toContain("charterm-door-open-right");
    expect(cssSrc).toContain("charterm-door-threshold-fade");

    const overlaysSrc = readFileSync(
      path.join(process.cwd(), "components/charts/aurora/aurora-chart-overlays.tsx"),
      "utf8",
    );
    expect(overlaysSrc).toContain('isVi ? "Đang tải…" : "Loading…"');

    const deskIndexSrc = readFileSync(
      path.join(process.cwd(), "src/routes/_desk.index.tsx"),
      "utf8",
    );
    expect(deskIndexSrc).toContain("prefetchQuery");
    expect(deskIndexSrc).not.toContain("await queryClient");
  });
});
