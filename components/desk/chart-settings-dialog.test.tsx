import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChartSettingsDialog } from "@/components/desk/chart-settings-dialog";
import { DEFAULT_INDICATORS, INDICATOR_PRESETS_META } from "@/lib/desk/indicator-profiles";
import { DEFAULT_CALM_MODE } from "@/lib/desk/chart-calm-mode";
import { DEFAULT_TRADE_OVERLAY_CONFIG } from "@/lib/desk/trade-overlays";
import { I18nProvider } from "@/lib/i18n";

describe("ChartSettingsDialog non-truncating layout", () => {
  it("avoids cramped side-by-side split, fixed w-48 groups, and label truncation", () => {
    const src = readFileSync(
      join(process.cwd(), "components/desk/chart-settings-dialog.tsx"),
      "utf8",
    );

    expect(src).not.toContain("md:col-span-5");
    expect(src).not.toContain("md:col-span-7");
    expect(src).not.toContain("w-48");
    expect(src).toContain("whitespace-normal");

    const tab2Start = src.indexOf('<Tabs.Content value="indicators"');
    const tab3Start = src.indexOf('<Tabs.Content value="overlays"');
    const tab4Start = src.indexOf('<Tabs.Content value="appearance"');
    const tab3End = src.indexOf("</Tabs.Content>", tab3Start);
    const tab4End = src.indexOf("</Tabs.Content>", tab4Start);

    const tab2Src = src.slice(tab2Start, tab3Start);
    expect(tab2Src).not.toContain("truncate");

    const tab3Src = src.slice(tab3Start, tab3End);
    expect(tab3Src).not.toContain("grid-cols-3 divide-x");
    expect(tab3Src).not.toContain("truncate");

    const tab4Src = src.slice(tab4Start, tab4End);
    expect(tab4Src).toContain("monochrome_paper");
    expect(tab4Src).toContain("chartAppearance.showGrid");
    expect(tab4Src).toContain("size-full");
    expect(tab4Src).not.toContain("w-full h-full");
    expect(tab4Src).not.toContain("truncate");
    expect(tab4Src).not.toContain("Text Size & Legibility");
    expect(tab4Src).not.toContain("Cỡ chữ & Độ nét hiển thị");
  });

  it("separates chart stage and bottom dock into distinct rounded-xl frames without double inner rounded corners", () => {
    const deskShellSrc = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    expect(deskShellSrc).toContain('isTerminal\n              ? "overflow-hidden px-1 py-0.5 [contain:layout_style]"');

    const deskChartFrameSrc = readFileSync(
      join(process.cwd(), "components/charts/desk-chart-frame.tsx"),
      "utf8",
    );
    expect(deskChartFrameSrc).toContain("group-data-[variant=plain]/frame:rounded-none");

    const terminalCanvasSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas.tsx"),
      "utf8",
    );
    const outerWrapperSrc = terminalCanvasSrc.slice(
      terminalCanvasSrc.indexOf("return ("),
      terminalCanvasSrc.indexOf("<ResizablePanelGroup"),
    );
    expect(outerWrapperSrc).toContain("bg-transparent");
    expect(outerWrapperSrc).not.toContain("rounded-xl border border-border");
    expect(terminalCanvasSrc).toContain(
      '"h-full w-full rounded-2xl overflow-hidden border border-border-strong/85 dark:border-white/[0.16]',
    );

    const auroraSrc = readFileSync(
      join(process.cwd(), "components/charts/aurora-chart.tsx"),
      "utf8",
    );
    expect(auroraSrc).toContain("overflow-hidden rounded-none font-sans");
  });

  it("renders without crashing and exposes full preset metadata labels", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <ChartSettingsDialog
          open={false}
          onOpenChange={() => {}}
          defaultTab="indicators"
          dataSource="gate"
          onDataSourceChange={() => {}}
          isLiveConnected={true}
          symbol="XAUUSD"
          chartLastPrice={2650.5}
          mt5LivePrice={2650.7}
          brokerDeltaStr="+0.20"
          autoRefreshSec={5}
          onAutoRefreshSecChange={() => {}}
          indicators={DEFAULT_INDICATORS}
          onIndicatorsChange={() => {}}
          tradeOverlayConfig={DEFAULT_TRADE_OVERLAY_CONFIG}
          onTradeOverlayConfigChange={() => {}}
          onRightMarginPresetChange={() => {}}
        />
      </I18nProvider>,
    );
    expect(typeof html).toBe("string");
    expect(INDICATOR_PRESETS_META.xau_session_edge.labelEn).toBe("Gold Session & Flip");
    expect(INDICATOR_PRESETS_META.pivot_range.labelEn).toBe("Pivot & Mean-Reversion");
    expect(INDICATOR_PRESETS_META.price_structure.labelEn).toBe("Price Structure");
    expect(INDICATOR_PRESETS_META.pa_sr.labelEn).toBe("Reaction Zones (S/R)");
  });

  it("shows only the 7 curated indicators in Tab 2 and omits the 5 removed indicators", () => {
    const src = readFileSync(
      join(process.cwd(), "components/desk/chart-settings-dialog.tsx"),
      "utf8",
    );
    expect(src).toContain("ACTIVE_INDICATOR_META_LIST");
    expect(src).toContain("settings-config-drawer-");
    expect(src).toContain('label: isVi ? "Chỉ báo" : "Indicators"');
    expect(src).not.toContain("Indicators & SMC");
    expect(src).not.toContain("Chỉ Báo & SMC");
    expect(src).not.toContain("Settings auto-saved");
    expect(src).not.toContain("Cài đặt tự động lưu");
  });

  it("renders calm mode & focus lens controls inside Appearance tab of ChartSettingsDialog", () => {
    const src = readFileSync(
      join(process.cwd(), "components/desk/chart-settings-dialog.tsx"),
      "utf8",
    );
    const tab4Start = src.indexOf('<Tabs.Content value="appearance"');
    const tab4End = src.indexOf("</Tabs.Content>", tab4Start);
    const tab4Src = src.slice(tab4Start, tab4End);
    expect(tab4Src).toContain("calm-preset-classic");
    expect(tab4Src).toContain("calm-preset-all");
    expect(tab4Src).toContain("calm-lens-");
    expect(tab4Src).toContain("calm-toggle-");
    expect(tab4Src).toContain("compactLegend");
    expect(tab4Src).toContain("hideBottomLegend");
    expect(tab4Src).not.toContain("truncate");

    const html = renderToString(
      <I18nProvider locale="en">
        <ChartSettingsDialog
          open={false}
          onOpenChange={() => {}}
          defaultTab="appearance"
          dataSource="gate"
          onDataSourceChange={() => {}}
          isLiveConnected={true}
          symbol="XAUUSD"
          chartLastPrice={2650.5}
          mt5LivePrice={2650.7}
          brokerDeltaStr="+0.20"
          autoRefreshSec={5}
          onAutoRefreshSecChange={() => {}}
          indicators={DEFAULT_INDICATORS}
          onIndicatorsChange={() => {}}
          tradeOverlayConfig={DEFAULT_TRADE_OVERLAY_CONFIG}
          onTradeOverlayConfigChange={() => {}}
          calmMode={DEFAULT_CALM_MODE}
          onCalmModeChange={() => {}}
        />
      </I18nProvider>,
    );
    expect(typeof html).toBe("string");
  });

  it("keeps chart alert banner compact without floating Playbook pill", () => {
    const terminalCanvasSrc =
      readFileSync(join(process.cwd(), "components/panels/terminal-canvas.tsx"), "utf8") +
      "\n" +
      readFileSync(join(process.cwd(), "components/panels/terminal-canvas/terminal-chart-pane.tsx"), "utf8");
    expect(terminalCanvasSrc).toContain(
      "const hasChartAlertBanner = showSlWarning;",
    );
    expect(terminalCanvasSrc).toContain("appToaster.add(");
    expect(terminalCanvasSrc).toContain("@container/chart");
    expect(terminalCanvasSrc).not.toContain("playbookOverlayEnabled");
  });
});
