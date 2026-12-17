import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { AuroraDrawingToolbar } from "./drawing-toolbar";
import {
  DrawingObjectManagerPopover,
  DrawingPropertiesPopover,
} from "./drawing-inspector-popovers";
import { buildCleanBoxes } from "@/lib/desk/chart-cleaner";
import { DEFAULT_INDICATORS } from "@/lib/desk/indicator-profiles";

const baseProps = {
  isOpen: true,
  onToggleOpen: () => {},
  activeTool: "cursor" as const,
  onSelectTool: () => {},
  magnetMode: "off" as const,
  onCycleMagnet: () => {},
  canUndo: true,
  onUndo: () => {},
  hasDrawings: true,
  onClearDrawings: () => {},
  selectedDrawingId: "d-1",
  onDeleteSelected: () => {},
  drawingCount: 2,
  statusMessage: "",
};

describe("AuroraDrawingToolbar layout & VI/EN localization", () => {
  it("renders English tool labels and quick actions under locale='en'", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <AuroraDrawingToolbar {...baseProps} hideFloatingTriggers={true} />
      </I18nProvider>,
    );
    expect(html).toContain("Cursor (Pan / Zoom)");
    expect(html).toContain("Measure price &amp; bars (Shift+Drag)");
    expect(html).toContain("Drawing selected");
    expect(html).toContain("Delete");
    expect(html).not.toContain("Con trỏ");
    expect(html).not.toContain("Đã chọn hình vẽ");
    expect(html).not.toContain('data-slot="aurora-drawing-triggers"');
  });

  it("renders Vietnamese tool labels and quick actions under locale='vi'", () => {
    const html = renderToString(
      <I18nProvider locale="vi">
        <AuroraDrawingToolbar {...baseProps} hideFloatingTriggers={false} isOpen={false} />
      </I18nProvider>,
    );
    expect(html).toContain('data-slot="aurora-drawing-triggers"');
    expect(html).toContain("Đo");
    expect(html).toContain("Vẽ");
    expect(html).toContain("Đã chọn hình vẽ");
    expect(html).toContain("left-2 top-1/2");
    expect(html).not.toContain("right-[68px]");
  });

  it("localizes Order Block and Breaker labels in buildCleanBoxes by locale", () => {
    const now = 1_760_000_000;
    const candles = [
      { time: now - 600, open: 3500, high: 3510, low: 3495, close: 3508 },
      { time: now - 300, open: 3508, high: 3520, low: 3505, close: 3515 },
      { time: now, open: 3515, high: 3522, low: 3510, close: 3518 },
    ];
    const suite = {
      smc: {
        bullObs: [{ top: 3505, bottom: 3495, startTime: now - 600, endTime: now, mitigated: false, displacement: true }],
        bearObs: [{ top: 3530, bottom: 3522, startTime: now - 600, endTime: now, mitigated: false, displacement: true }],
        bullBbs: [{ top: 3490, bottom: 3485, startTime: now - 600, endTime: now, mitigated: false, displacement: true }],
        bearBbs: [{ top: 3540, bottom: 3535, startTime: now - 600, endTime: now, mitigated: false, displacement: true }],
      },
    } as any;

    const enBoxes = buildCleanBoxes({
      suite,
      indicators: { ...DEFAULT_INDICATORS, ob: true },
      candles,
      currentPrice: 3518,
      locale: "en",
    });
    const enLabels = enBoxes.map((b) => b.label ?? "");
    expect(enLabels.some((l) => l.includes("+OB (Demand)"))).toBe(true);
    expect(enLabels.some((l) => l.includes("-OB (Supply)"))).toBe(true);
    expect(enLabels.some((l) => l.includes("+OB (Cầu)"))).toBe(false);
    expect(enLabels.some((l) => l.includes("-OB (Cung)"))).toBe(false);

    const viBoxes = buildCleanBoxes({
      suite,
      indicators: { ...DEFAULT_INDICATORS, ob: true },
      candles,
      currentPrice: 3518,
      locale: "vi",
    });
    const viLabels = viBoxes.map((b) => b.label ?? "");
    expect(viLabels.some((l) => l.includes("+OB (Cầu)"))).toBe(true);
    expect(viLabels.some((l) => l.includes("-OB (Cung)"))).toBe(true);
  });

  it("renders floating quick-action bar controls and toolbar toggles when selectedDrawing and handlers are provided", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <AuroraDrawingToolbar
          {...baseProps}
          stayInDrawingMode={true}
          onToggleStayInDrawingMode={() => {}}
          hideAllDrawings={false}
          onToggleHideAllDrawings={() => {}}
          canRedo={true}
          onRedo={() => {}}
          selectedDrawing={{
            id: "d-1",
            type: "fvg_box",
            t1: 1000,
            p1: 150,
            t2: 1200,
            p2: 130,
            color: "#38bdf8",
            lineWidth: 2,
            lineStyle: "dashed",
            showMidline: true,
            locked: false,
          }}
          onUpdateSelectedDrawing={() => {}}
          onCloneSelected={() => {}}
        />
      </I18nProvider>,
    );
    expect(html).toContain('data-slot="aurora-drawing-quickbar"');
    expect(html).toContain("Stay in drawing mode");
    expect(html).toContain("Hide all drawings (Alt+H)");
    expect(html).toContain("Redo (Ctrl+Shift+Z)");
    expect(html).toContain("CE 50%");
    expect(html).toContain("Extend");
    expect(html).toContain("2px");
    expect(html).toContain("Clone drawing (Ctrl+D)");
    expect(html).toContain("Lock drawing");

    const toolbarSrc = readFileSync(
      join(process.cwd(), "components/charts/aurora/drawing-toolbar.tsx"),
      "utf8",
    );
    expect(toolbarSrc).toContain("flex-nowrap items-center gap-0.5 overflow-x-auto scrollbar-none rounded-xl p-1");
    expect(toolbarSrc).not.toContain("flex-wrap items-center gap-1 rounded-2xl");
  });

  it("renders flush left-edge toggle handle when hidden and uses motion/react transitions", () => {
    const collapsedHtml = renderToString(
      <I18nProvider locale="vi">
        <AuroraDrawingToolbar {...baseProps} hideFloatingTriggers={true} isOpen={false} />
      </I18nProvider>,
    );
    expect(collapsedHtml).toContain('data-slot="aurora-drawing-edge-toggle"');
    expect(collapsedHtml).toContain('data-testid="drawing-edge-open-btn"');
    expect(collapsedHtml).not.toContain('data-testid="drawing-left-rail"');

    const openHtml = renderToString(
      <I18nProvider locale="vi">
        <AuroraDrawingToolbar {...baseProps} hideFloatingTriggers={true} isOpen={true} />
      </I18nProvider>,
    );
    expect(openHtml).toContain('data-slot="aurora-drawing-dock"');
    expect(openHtml).toContain('data-testid="drawing-left-rail"');
    expect(openHtml).toContain('data-testid="drawing-rail-collapse-btn"');
    expect(openHtml).not.toContain('data-testid="drawing-edge-open-btn"');

    const src = readFileSync(
      join(process.cwd(), "components/charts/aurora/drawing-toolbar.tsx"),
      "utf8",
    );
    expect(src).toContain('from "motion/react"');
    expect(src).toContain("AnimatePresence");

    const canvasSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas.tsx"),
      "utf8",
    );
    expect(canvasSrc).toContain("sm:left-[54px]");
    expect(src).toContain("hud-glass-sheen");
    expect(src).toContain("w-[46px]");
    expect(src).toContain("sm:absolute sm:inset-y-0 sm:left-0");
    expect(src).toContain("rounded-2xl");

    const stateSrc = readFileSync(
      join(process.cwd(), "components/charts/aurora/aurora-chart-state.ts"),
      "utf8",
    );
    expect(stateSrc).not.toContain("notifyChartLayoutGlide");
  });

  it("renders grouped rail with expandable lines flyout (arrow, extended_line, horizontal_ray, vertical, crossline, channel) and theme-aware color picker", () => {
    const htmlDark = renderToString(
      <I18nProvider locale="vi">
        <AuroraDrawingToolbar
          {...baseProps}
          isOpen={true}
          isDark={true}
          defaultOpenGroup="lines"
          defaultColor={null}
          onDefaultColorChange={() => {}}
          selectedDrawingId="draw-1"
          onUpdateSelectedDrawing={() => {}}
          selectedDrawing={{
            id: "draw-1",
            type: "fib_retracement",
            t1: 1000,
            p1: 120,
            t2: 1100,
            p2: 180,
          }}
        />
      </I18nProvider>,
    );
    expect(htmlDark).toContain('data-testid="drawing-group-lines"');
    expect(htmlDark).toContain('data-testid="drawing-group-expand-lines"');
    expect(htmlDark).toContain('data-testid="drawing-flyout-lines"');
    expect(htmlDark).toContain('data-testid="drawing-flyout-close-lines"');
    expect(htmlDark).toContain("ĐƯỜNG KẺ");
    expect(htmlDark).toContain("KÊNH GIÁ");
    expect(htmlDark).toContain("Đường kéo dài");
    expect(htmlDark).toContain("Mũi tên chỉ hướng");
    expect(htmlDark).toContain("Tia ngang");
    expect(htmlDark).toContain("Đường dọc");
    expect(htmlDark).toContain("Đường chữ thập");
    expect(htmlDark).toContain("Kênh giá song song");
    expect(htmlDark).toContain("Fibonacci Thoái lui");
    expect(htmlDark).toContain('data-testid="drawing-default-color-btn"');
    expect(htmlDark).toContain('aria-label="#f8fafc"');

    const htmlLight = renderToString(
      <I18nProvider locale="vi">
        <AuroraDrawingToolbar
          {...baseProps}
          isOpen={true}
          isDark={false}
          defaultColor={null}
          onDefaultColorChange={() => {}}
          selectedDrawingId="draw-1"
          onUpdateSelectedDrawing={() => {}}
          selectedDrawing={{
            id: "draw-1",
            type: "fib_retracement",
            t1: 1000,
            p1: 120,
            t2: 1100,
            p2: 180,
          }}
        />
      </I18nProvider>,
    );
    expect(htmlLight).toContain('aria-label="#0f172a"');
    expect(htmlLight).not.toContain('aria-label="#f8fafc"');

    const overlaysSrc = readFileSync(
      join(process.cwd(), "components/charts/aurora/aurora-chart-overlays.tsx"),
      "utf8",
    );
    expect(overlaysSrc).not.toContain("focus-visible:ring-1 focus-visible:ring-primary/50");
  });

  it("renders zones/annotation flyouts (rect, fvg_box, path, brush, text), extend-left control, object manager, and coordinates inspector", () => {
    const htmlZones = renderToString(
      <I18nProvider locale="vi">
        <AuroraDrawingToolbar
          {...baseProps}
          isOpen={true}
          defaultOpenGroup="zones"
        />
      </I18nProvider>,
    );
    expect(htmlZones).toContain('data-testid="drawing-flyout-zones"');
    expect(htmlZones).toContain("Vùng FVG / OB (CE 50%)");
    expect(htmlZones).toContain("Hình chữ nhật");

    const html = renderToString(
      <I18nProvider locale="vi">
        <AuroraDrawingToolbar
          {...baseProps}
          isOpen={true}
          defaultOpenGroup="annotation"
          allDrawings={[
            { id: "ch1", type: "channel", t1: 1000, p1: 120, t2: 1200, p2: 150, p3: 135 },
            { id: "h-hidden", type: "horizontal", t1: 1000, p1: 145, visible: false },
          ]}
          selectedDrawingId="ch1"
          selectedDrawing={{
            id: "ch1",
            type: "channel",
            t1: 1000,
            p1: 120,
            t2: 1200,
            p2: 150,
            p3: 135,
          }}
          onUpdateSelectedDrawing={() => {}}
        />
      </I18nProvider>,
    );
    expect(html).toContain('data-testid="drawing-flyout-annotation"');
    expect(html).toContain("Đường đa điểm");
    expect(html).toContain("Bút vẽ tự do");
    expect(html).toContain("Ghi chú văn bản");
    expect(html).toContain("Kéo dài sang trái");
    expect(html).toContain("Thông số &amp; Tọa độ");
    expect(html).toContain('data-testid="drawing-object-manager-btn"');

    const managerHtml = renderToString(
      <DrawingObjectManagerPopover
        drawings={[
          { id: "ch1", type: "channel", t1: 1000, p1: 120, t2: 1200, p2: 150, p3: 135 },
          { id: "h-hidden", type: "horizontal", t1: 1000, p1: 145, visible: false, label: "Key" },
        ]}
        selectedDrawingId="ch1"
        decimals={2}
        isDark={true}
        isVi={true}
        isDesktop={true}
        onClose={() => {}}
        onSelectDrawing={() => {}}
        onUpdateDrawing={() => {}}
        onDeleteDrawing={() => {}}
      />,
    );
    expect(managerHtml).toContain("Danh sách hình vẽ (2)");
    expect(managerHtml).toContain("Hiện hình vẽ");
    expect(managerHtml).toContain("Ngang · Key");

    const propsHtml = renderToString(
      <DrawingPropertiesPopover
        drawing={{
          id: "pos-1",
          type: "position_long",
          t1: 1000,
          p1: 2650,
          t2: 1200,
          stopPrice: 2640,
          targetPrice: 2670,
        }}
        decimals={2}
        isVi={true}
        isOpenToolbar={true}
        onUpdate={() => {}}
        onClose={() => {}}
      />,
    );
    expect(propsHtml).toContain("Entry");
    expect(propsHtml).toContain("SL");
    expect(propsHtml).toContain("TP");
    expect(propsHtml).toContain("1:2");
    expect(propsHtml).toContain("2650.00");
  });
});
