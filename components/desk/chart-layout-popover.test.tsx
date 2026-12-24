import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_CHART_LAYOUT_PREFS } from "@/lib/desk/chart-layout";
import { ChartLayoutPanelContent, ChartLayoutPopover } from "./chart-layout-popover";

describe("ChartLayoutPopover", () => {
  it("renders the toolbar trigger cleanly", () => {
    const html = renderToStaticMarkup(
      <ChartLayoutPopover
        prefs={DEFAULT_CHART_LAYOUT_PREFS}
        onModeChange={() => {}}
        onSyncChange={() => {}}
        isCompactMobile={false}
        isVi={false}
      />,
    );
    expect(html).toContain('data-testid="chart-layout-trigger"');
  });

  it("renders only rows 1 and 2 plus all 5 SYNC IN LAYOUT toggles", () => {
    const html = renderToStaticMarkup(
      <ChartLayoutPanelContent
        prefs={{ ...DEFAULT_CHART_LAYOUT_PREFS, mode: "split-vertical" }}
        onModeChange={() => {}}
        onSyncChange={() => {}}
        isCompactMobile={false}
        isVi={false}
      />,
    );

    expect(html).toContain('data-testid="layout-mode-single"');
    expect(html).toContain('data-testid="layout-mode-split-vertical"');
    expect(html).toContain('data-testid="layout-mode-split-horizontal"');
    expect(html).not.toContain('data-testid="layout-mode-grid-4"');
    expect(html).toContain("SYNC IN LAYOUT");
    expect(html).toContain("Symbol");
    expect(html).toContain("Interval");
    expect(html).toContain("Crosshair");
    expect(html).toContain("Time");
    expect(html).toContain("Date range");
    expect(html).toContain("Drawings");
  });

  it("notes auto-stacking on compact mobile viewports", () => {
    const html = renderToStaticMarkup(
      <ChartLayoutPanelContent
        prefs={{ ...DEFAULT_CHART_LAYOUT_PREFS, mode: "split-vertical" }}
        onModeChange={() => {}}
        onSyncChange={() => {}}
        isCompactMobile={true}
        isVi={true}
      />,
    );

    expect(html).toContain("tự xếp dọc");
    expect(html).toContain("ĐỒNG BỘ TRONG BỐ CỤC");
  });
});
