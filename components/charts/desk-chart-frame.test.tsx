import React from "react";
import { describe, expect, it } from "bun:test";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DeskChartFrame } from "./desk-chart-frame";
import { DeskSymbolPicker } from "@/components/desk/desk-symbol-picker";
import { ChartStyleButton } from "@/components/desk/chart-style-button";
import { TimeframeBar } from "@/components/desk/timeframe-bar";

describe("DeskChartFrame & DeskSymbolPicker PanelUI integration", () => {
  it("renders DeskChartFrame with PanelUI Frame default tray, Toolbar actions, and no sm:absolute", () => {
    const html = renderToString(
      <DeskChartFrame
        isVi={true}
        panelTestId="test-chart-panel"
        toolbarTestId="test-chart-toolbar"
        measureActive={true}
        onToggleMeasure={() => {}}
        drawingOpen={false}
        drawingCount={3}
        onToggleDrawing={() => {}}
        expanded={false}
        onToggleExpand={() => {}}
        expandLabel="Mở rộng biểu đồ"
        leftSlot={<span>XAUUSD·M5</span>}
        controlsSlot={<span>Controls</span>}
        footerSlot={<footer>Footer Strip</footer>}
      >
        <div>Chart Canvas</div>
      </DeskChartFrame>,
    );

    expect(html).toContain('data-slot="frame"');
    expect(html).toContain('data-variant="default"');
    expect(html).toContain('data-slot="frame-panel"');
    expect(html).toContain('data-slot="toolbar"');
    expect(html).toContain('data-testid="test-chart-panel"');
    expect(html).toContain('data-testid="test-chart-toolbar"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("Mở rộng biểu đồ");
    expect(html).toContain("3");
    expect(html).toContain("Footer Strip");
    expect(html).not.toContain("sm:absolute");
  });

  it("renders DeskChartFrame surface='flush' with Frame plain variant and hairline header", () => {
    const html = renderToString(
      <DeskChartFrame
        isVi={false}
        surface="flush"
        panelTestId="flush-chart-panel"
        toolbarTestId="flush-chart-toolbar"
        leftSlot={<span>XAUUSD·M15</span>}
      >
        <div>Flush Canvas</div>
      </DeskChartFrame>,
    );

    expect(html).toContain('data-slot="frame"');
    expect(html).toContain('data-variant="plain"');
    expect(html).toContain('border-b border-border/65');
    expect(html).toContain('rounded-none border-0 shadow-none');
    expect(html).not.toContain('rounded-2xl border');
  });

  it("renders DeskSymbolPicker cleanly in terminal mode", () => {
    const terminalHtml = renderToString(
      <DeskSymbolPicker
        symbol="XAUUSD"
        isVi={false}
        livePrice={2654.35}
        decimals={2}
        onSelect={() => {}}
      />,
    );
    expect(terminalHtml).toContain("XAUUSD");
    expect(terminalHtml).toContain("2654.35");
    expect(terminalHtml).toContain('data-slot="badge"');
  });

  it("wraps DeskChartFrame right controls with ml-auto and aligns narrow draw hiding to @[700px]/toolbar", () => {
    const html = renderToString(
      <DeskChartFrame
        isVi={false}
        surface="flush"
        hideDrawActionsOnNarrow={true}
        onToggleMeasure={() => {}}
        onToggleDrawing={() => {}}
        leftSlot={<span>XAUUSD</span>}
        controlsSlot={<span>Controls</span>}
      >
        <div>Canvas</div>
      </DeskChartFrame>,
    );

    expect(html).toContain("flex flex-wrap items-center justify-end gap-1.5 ml-auto min-w-0 max-w-full");
    expect(html).toContain("hidden @[700px]/toolbar:inline-flex");
  });

  it("renders TimeframeBar with ring-inset active pill and desk-phone-sq-sm dropdown chevron", () => {
    const html = renderToString(
      <TimeframeBar timeframe="m30" onTimeframeChange={() => {}} />,
    );

    expect(html).toContain("ring-inset");
    expect(html).toContain("desk-phone-sq-sm");
    expect(html).toContain("desk-phone-h-sm");
  });

  it("scopes data-chart-theme and --chart-surface-bg on the inner canvas wrapper when provided", () => {
    const html = renderToString(
      <DeskChartFrame
        isVi={false}
        surface="flush"
        chartTheme="light"
        chartBackground="#ffffff"
        leftSlot={<span>XAUUSD</span>}
      >
        <div>Light Paper Chart</div>
      </DeskChartFrame>,
    );

    expect(html).toContain('data-chart-theme="light"');
    expect(html).toContain("--chart-surface-bg:#ffffff");
  });

  it("renders telemetrySlot cleanly outside the machined Toolbar action dock", () => {
    const html = renderToString(
      <DeskChartFrame
        isVi={false}
        surface="flush"
        leftSlot={<span>GOLD</span>}
        telemetrySlot={<button type="button" data-testid="feed-pill">PROPR · $5,003.21</button>}
        onToggleExpand={() => {}}
      >
        <div>Canvas</div>
      </DeskChartFrame>,
    );

    const feedIdx = html.indexOf('data-testid="feed-pill"');
    const toolbarIdx = html.indexOf('data-slot="toolbar"');
    expect(feedIdx).toBeGreaterThan(-1);
    expect(toolbarIdx).toBeGreaterThan(feedIdx);
  });

  it("renders frosted cockpit island surfaces on DeskChartFrame, DeskSymbolPicker, TimeframeBar, and ChartStyleButton", () => {
    const html = renderToString(
      <DeskChartFrame
        isVi={false}
        surface="flush"
        onToggleMeasure={() => {}}
        onToggleDrawing={() => {}}
        onToggleExpand={() => {}}
        leftSlot={
          <DeskSymbolPicker
            symbol="SOLUSDT"
            isVi={false}
            surface="island"
            livePrice={57.82}
            decimals={2}
            onSelect={() => {}}
          />
        }
        controlsSlot={
          <div className="inline-flex items-center">
            <TimeframeBar timeframe="m5" surface="island" onTimeframeChange={() => {}} />
            <ChartStyleButton seriesStyle="candles" surface="island" onSeriesStyleChange={() => {}} />
          </div>
        }
      >
        <div>Canvas</div>
      </DeskChartFrame>,
    );

    expect(html).toContain("backdrop-blur-xl");
    expect(html).toContain("SOLUSDT");
    expect(html).toContain("57.82");
    expect(html).toContain("border-transparent bg-transparent");
    expect(html).toContain("data-slot=\"toolbar-separator\"");
  });

  it("connects seamless top header over the chart canvas without a hard divider border and sets --desk-chart-top-inset", () => {
    const html = renderToString(
      <DeskChartFrame
        isVi={false}
        surface="flush"
        seamlessHeader={true}
        chartBackground="#000000"
        leftSlot={<span>XAUUSD</span>}
      >
        <div>Seamless Canvas</div>
      </DeskChartFrame>,
    );

    expect(html).toContain('data-slot="desk-chart-seamless-header"');
    expect(html).toContain("right-[var(--aurora-price-scale-width,0px)]");
    expect(html).toContain("--desk-chart-top-inset:44px");
    expect(html).toContain("--chart-surface-bg:#000000");
    expect(html).not.toContain("border-b border-border/65");
    expect(html.indexOf('data-slot="desk-chart-canvas"')).toBeLessThan(
      html.indexOf('data-slot="desk-chart-seamless-header"'),
    );
  });

  it("renders separated rounded-xl frames for Terminal chart stage and bottom dock with a gap handle", () => {
    const src = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas.tsx"),
      "utf8",
    );
    expect(src).toContain('"bg-transparent h-full w-full overflow-hidden flex flex-col"');
    expect(src).toContain(
      '"h-full w-full rounded-xl overflow-hidden border border-border-strong/75 dark:border-white/[0.11]',
    );
    expect(src).toContain("aria-[orientation=horizontal]:h-1.5 bg-transparent");
  });
});
