import React from "react";
import { describe, expect, it } from "bun:test";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SplitChartHeaderIslands } from "./split-chart-header-islands";
import { ChartDecisionStrip } from "@/components/desk/chart-decision-strip";
import { DeskChartFrame } from "@/components/charts/desk-chart-frame";
import { DEFAULT_CALM_MODE } from "@/lib/desk/chart-calm-mode";
import { DEFAULT_INDICATOR_PARAMS } from "@/lib/desk/indicator-params";
import { DEFAULT_INDICATORS } from "@/lib/desk/indicator-profiles";

const baseProps = {
  isVi: true,
  chartTheme: "light" as const,
  chartBackground: "#ffffff",
  symbol: "XAUUSD",
  timeframe: "m5",
  dataSource: "mt5" as const,
  onSelectSymbol: () => {},
  onSelectTimeframe: () => {},
  onOpenCommandPalette: () => {},
  seriesStyle: "candles" as const,
  onSeriesStyleChange: () => {},
  indicators: DEFAULT_INDICATORS,
  onIndicatorsChange: () => {},
  muted: {},
  onMutedChange: () => {},
  params: DEFAULT_INDICATOR_PARAMS,
  activeIndicatorCount: 6,
  calmMode: DEFAULT_CALM_MODE,
  onCalmModeChange: () => {},
  onOpenIndicatorSettings: () => {},
  onOpenFeedSettings: () => {},
  isFullscreen: false,
  onToggleFullscreen: () => {},
  brokerDeltaStr: null,
  autoRefreshSec: 5,
};

describe("SplitChartHeaderIslands & consolidated split HUD", () => {
  it("renders all 3 floating frosted islands scoped to chart polarity with L/R TF endpoints (PA B)", () => {
    const html = renderToString(
      <SplitChartHeaderIslands
        {...baseProps}
        focusedPaneId="pane-0"
        leftTimeframe="m5"
        rightTimeframe="h1"
      />,
    );

    const text = html.replace(/<!-- -->/g, "");
    expect(html).toContain('data-slot="split-seamless-header"');
    expect(html).toContain("grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]");
    expect(html).toContain('data-chart-theme="light"');
    expect(html).toContain('data-slot="split-island-identity"');
    expect(html).toContain("justify-self-start");
    expect(html).toContain('data-slot="split-island-timeframe"');
    expect(html).toContain("justify-self-center");
    expect(html).toContain('data-slot="split-island-tools"');
    expect(html).toContain("justify-self-end");
    expect(text).toContain("L:M5");
    expect(text).toContain("R:H1");
    expect(html).toContain('data-testid="split-fx-calm-trigger"');
  });

  it("highlights right TF endpoint when focusedPaneId is pane-1", () => {
    const html = renderToString(
      <SplitChartHeaderIslands
        {...baseProps}
        focusedPaneId="pane-1"
        leftTimeframe="m5"
        rightTimeframe="m30"
        timeframe="m30"
      />,
    );

    const text = html.replace(/<!-- -->/g, "");
    expect(text).toContain("L:M5");
    expect(text).toContain("R:M30");
    expect(html).toMatch(/data-slot="split-tf-endpoint-right"[^>]*bg-primary/);
    expect(html).not.toMatch(/data-slot="split-tf-endpoint-left"[^>]*bg-primary/);
  });

  it("renders ChartDecisionStrip with inline MTF at all widths and omits EMA when hideEma is true", () => {
    const html = renderToString(
      <ChartDecisionStrip
        isVi={false}
        hideEma={true}
        summary={{
          currentPrice: 3646.27,
          decimals: 2,
          emaPeriod: 89,
          emaValue: 3642.51,
          aboveEma: true,
          nearestSupport: { label: "R2", price: 3643, distance: -2.6 },
          nearestResistance: { label: "R3", price: 3665.4, distance: 19.8 },
          mtfBullCount: 2,
          mtfTotalCount: 10,
        }}
      />,
    );

    const text = html.replace(/<!-- -->/g, "");
    expect(text).toContain("MTF");
    expect(text).toContain("2/10");
    expect(text).toContain("R2");
    expect(text).toContain("R3");
    expect(text).not.toContain("EMA89");
    expect(text).not.toContain("hidden @[680px]/aurora:inline-flex");
  });

  it("suppresses DeskChartFrame built-in header when hideHeader is true and applies forcedTopInsetPx", () => {
    const html = renderToString(
      <DeskChartFrame
        isVi={false}
        surface="flush"
        seamlessHeader={true}
        hideHeader={true}
        forcedTopInsetPx={42}
        toolbarTestId="hidden-toolbar"
        leftSlot={<span>Hidden Left</span>}
      >
        <div>Split Canvas</div>
      </DeskChartFrame>,
    );

    expect(html).not.toContain('data-testid="hidden-toolbar"');
    expect(html).not.toContain("Hidden Left");
    expect(html).toContain("--desk-chart-top-inset:42px");
    expect(html).toContain("Split Canvas");
  });

  it("removes floating TF focus stamps from inside split panes (PA B) and switches focus on click only", () => {
    const paneSrc = readFileSync(
      resolve(process.cwd(), "components/panels/terminal-canvas/terminal-chart-pane.tsx"),
      "utf8",
    );
    expect(paneSrc).not.toContain("split-pane-tf-stamp");
    expect(paneSrc).not.toContain("onPointerEnter");
    expect(paneSrc).toContain("onPointerDownCapture={isSplit && !isActive ? onActivate : undefined}");
  });
});
