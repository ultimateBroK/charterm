import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";

import { ChartIndicatorLegend } from "./chart-indicator-legend";
import { DEFAULT_INDICATOR_PARAMS } from "@/lib/desk/indicator-params";
import { DEFAULT_INDICATORS, PRESETS } from "@/lib/desk/indicator-profiles";
import { I18nProvider } from "@/lib/i18n";

describe("ChartIndicatorLegend", () => {
  it("renders active curated indicator rows with TradingView-style action buttons and hides removed indicators", () => {
    const html = renderToString(
      <I18nProvider locale="vi">
        <ChartIndicatorLegend
          indicators={{
            ...DEFAULT_INDICATORS,
            pp: true,
            ema: true,
            trend_signals: true,
            vwap: true,
            sr: true,
          }}
          onIndicatorsChange={() => {}}
          muted={{}}
          onMutedChange={() => {}}
          params={DEFAULT_INDICATOR_PARAMS}
          onParamsChange={() => {}}
          collapsed={false}
          onCollapsedChange={() => {}}
        />
      </I18nProvider>,
    );

    expect(html).toContain('data-testid="chart-indicator-legend"');
    expect(html).toContain("HTF Key Levels");
    expect(html).toContain("Điểm Xoay Pivot");
    expect(html).toContain("Đường EMA 89");
    expect(html).toContain("Trend Signals Pro");
    expect(html).not.toContain("Anchored VWAP");
    expect(html).not.toContain("Vùng Hỗ Trợ / Kháng Cự");
    expect(html).toContain('data-testid="indicator-settings-btn-ema"');
    expect(html).toContain('data-testid="indicator-source-btn-ema"');
    expect(html).toContain('data-testid="indicator-remove-btn-ema"');
    expect(html).toContain('data-testid="indicator-legend-collapse-btn"');
    expect(html).toContain('data-testid="indicator-legend-mute-all-btn"');
    expect(html).not.toContain('data-testid="indicator-calm-btn"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-expanded="true"');
  });

  it("renders compact collapsed summary badge and active mute-all warning state when all indicators are muted", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <ChartIndicatorLegend
          indicators={{ ...DEFAULT_INDICATORS, pp: true }}
          onIndicatorsChange={() => {}}
          muted={{ pp: true }}
          onMutedChange={() => {}}
          params={DEFAULT_INDICATOR_PARAMS}
          onParamsChange={() => {}}
          collapsed={true}
          onCollapsedChange={() => {}}
        />
      </I18nProvider>,
    );

    expect(html).toContain('data-testid="indicator-legend-collapse-btn"');
    expect(html).toContain('data-testid="indicator-legend-mute-all-btn"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("1/2");

    const allMutedHtml = renderToString(
      <I18nProvider locale="vi">
        <ChartIndicatorLegend
          indicators={{ ...DEFAULT_INDICATORS, pp: true }}
          onIndicatorsChange={() => {}}
          muted={{ htf: true, pp: true }}
          onMutedChange={() => {}}
          params={DEFAULT_INDICATOR_PARAMS}
          onParamsChange={() => {}}
          collapsed={true}
          onCollapsedChange={() => {}}
        />
      </I18nProvider>,
    );

    expect(allMutedHtml).toContain("0/2");
    expect(allMutedHtml).toContain('data-testid="indicator-legend-mute-all-btn"');
    expect(allMutedHtml).toContain('aria-pressed="true"');
    expect(allMutedHtml).toContain("Hiện lại toàn bộ chỉ báo");
  });

  it("uses PanelUI transitions, motion/react, semantic tokens, and suppresses green focus rings and header indicator dropdown", () => {
    const src = readFileSync(
      join(process.cwd(), "components/desk/chart-indicator-legend.tsx"),
      "utf8",
    );
    const combinedSrc = [
      src,
      readFileSync(join(process.cwd(), "components/desk/indicator-legend/constants.ts"), "utf8"),
      readFileSync(join(process.cwd(), "components/desk/indicator-legend/primitives.tsx"), "utf8"),
      readFileSync(join(process.cwd(), "components/desk/indicator-legend/param-inputs.tsx"), "utf8"),
      readFileSync(join(process.cwd(), "components/desk/indicator-legend/style-tab.tsx"), "utf8"),
    ].join("\n");

    expect(src).toContain('from "motion/react"');
    expect(src).toContain("CollapsibleContent");
    expect(src).toContain("ToggleChevron");
    expect(src).toContain("AnimatedHeightSwitch");
    expect(src).toContain("focus-visible:ring-0");
    expect(src).toContain("[--ring:transparent]");
    expect(src).toContain("hud-glass-sheen");
    expect(src).toContain("FROSTED_POPOVER_SURFACE");
    expect(src).toContain("sm:w-[368px]");
    expect(combinedSrc).toContain("ConfigSection");
    expect(combinedSrc).toContain("SegmentedTray");
    // Specific indicator config header stays locked to the chosen indicator without an indicator switcher Select
    expect(src).toContain('data-testid="indicator-config-title"');
    expect(combinedSrc).not.toContain("selectItems");
    expect(combinedSrc).not.toContain("indicator-config-minimize-btn");
    expect(src).toContain('data-testid="indicator-config-close-btn"');
    expect(combinedSrc).toContain('data-testid={`pivot-level-toggle-${k}`}');
    expect(src).toContain("max-h-[calc(100%-var(--desk-chart-top-inset,0px)-2.25rem)]");
    expect(src).toContain("min-h-0 flex-1");

    const paletteRe =
      /\b(bg|text|border|ring)-(emerald|amber|rose|red|green|blue|sky|cyan|indigo|violet|purple|zinc|slate)-[0-9]+/;
    expect(paletteRe.test(combinedSrc)).toBe(false);
  });

  it("hides collapse chevron and + Indicators pill when no indicators are active", () => {
    const emptyHtml = renderToString(
      <I18nProvider locale="en">
        <ChartIndicatorLegend
          indicators={PRESETS.clean}
          onIndicatorsChange={() => {}}
          muted={{}}
          onMutedChange={() => {}}
          params={DEFAULT_INDICATOR_PARAMS}
          onParamsChange={() => {}}
          collapsed={false}
          onCollapsedChange={() => {}}
        />
      </I18nProvider>,
    );

    expect(emptyHtml).toBe("");

    const withSlotHtml = renderToString(
      <I18nProvider locale="en">
        <ChartIndicatorLegend
          indicators={PRESETS.clean}
          onIndicatorsChange={() => {}}
          muted={{}}
          onMutedChange={() => {}}
          params={DEFAULT_INDICATOR_PARAMS}
          onParamsChange={() => {}}
          collapsed={false}
          onCollapsedChange={() => {}}
          extraBelowSlot={<div data-testid="extra-slot">EXTRA</div>}
        />
      </I18nProvider>,
    );

    expect(withSlotHtml).toContain('data-testid="extra-slot"');
    expect(withSlotHtml).not.toContain('data-testid="indicator-legend-collapse-btn"');
    expect(withSlotHtml).not.toContain('data-testid="indicator-legend-mute-all-btn"');
    expect(withSlotHtml).not.toContain('data-testid="indicator-legend-add-btn"');
    expect(withSlotHtml).not.toContain("Indicators");
  });

  it("hides the desktop legend stack while obstructed by an open drawing side drawer", () => {
    const html = renderToString(
      <I18nProvider locale="vi">
        <ChartIndicatorLegend
          indicators={{ ...DEFAULT_INDICATORS, pp: true }}
          onIndicatorsChange={() => {}}
          muted={{}}
          onMutedChange={() => {}}
          params={DEFAULT_INDICATOR_PARAMS}
          onParamsChange={() => {}}
          collapsed={false}
          onCollapsedChange={() => {}}
          obstructed={true}
        />
      </I18nProvider>,
    );

    expect(html).toContain('data-testid="indicator-legend-stack"');
    expect(html).toContain("sm:opacity-0");
    expect(html).toContain("sm:invisible");
  });
});
