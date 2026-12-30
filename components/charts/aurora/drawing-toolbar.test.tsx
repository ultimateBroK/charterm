import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { AuroraDrawingToolbar } from "./drawing-toolbar";
import {
  DrawingObjectManagerPopover,
  DrawingPropertiesPopover,
} from "./drawing-inspector-popovers";
import { AuroraChartContextMenu } from "./aurora-chart-context-menu";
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
      <AuroraDrawingToolbar {...baseProps} locale="en" hideFloatingTriggers={true} />,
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
      <AuroraDrawingToolbar {...baseProps} locale="vi" hideFloatingTriggers={false} isOpen={false} />,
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
      <AuroraDrawingToolbar
        {...baseProps}
        locale="en"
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
      />,
    );
    expect(html).toContain('data-slot="aurora-drawing-quickbar"');
    expect(html).toContain("Stay in drawing mode");
    expect(html).toContain("Hide all drawings (Alt+H)");
    expect(html).toContain("Redo (Ctrl+Shift+Z)");
    expect(html).toContain("CE 50%");
    expect(html).toContain('aria-label="Extend right"');
    expect(html).not.toContain(">Extend<");
    expect(html).toContain("2px");
    expect(html).toContain("Clone drawing (Ctrl+D)");
    expect(html).toContain("Lock drawing");

    const toolbarSrc = readFileSync(
      join(process.cwd(), "components/charts/aurora/drawing-quick-actions.tsx"),
      "utf8",
    );
    expect(toolbarSrc).toContain("flex-nowrap items-center gap-0.5 overflow-x-auto scrollbar-none rounded-xl p-1");
    expect(toolbarSrc).not.toContain("flex-wrap items-center gap-1 rounded-2xl");
  });

  it("renders flush left-edge toggle handle when hidden and uses motion/react transitions", () => {
    const collapsedHtml = renderToString(
      <AuroraDrawingToolbar {...baseProps} locale="vi" hideFloatingTriggers={true} isOpen={false} />,
    );
    expect(collapsedHtml).toContain('data-slot="aurora-drawing-edge-toggle"');
    expect(collapsedHtml).toContain('data-testid="drawing-edge-open-btn"');
    expect(collapsedHtml).not.toContain('data-testid="drawing-left-rail"');

    const openHtml = renderToString(
      <AuroraDrawingToolbar {...baseProps} locale="vi" hideFloatingTriggers={true} isOpen={true} />,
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
      join(process.cwd(), "components/panels/terminal-canvas/terminal-chart-pane.tsx"),
      "utf8",
    );
    expect(canvasSrc).toContain("sm:left-[50px]");
    expect(src).toContain("hud-glass-sheen");
    expect(src).toContain("w-[46px]");
    expect(src).toContain(
      "sm:absolute sm:top-[var(--desk-chart-top-inset,0px)] sm:bottom-[var(--aurora-time-scale-height,26px)] sm:left-0",
    );
    expect(src).toContain("rounded-2xl");

    const stateSrc = readFileSync(
      join(process.cwd(), "packages/react/src/aurora-chart-state.ts"),
      "utf8",
    );
    expect(stateSrc).not.toContain("notifyChartLayoutGlide");
  });

  it("renders grouped rail with expandable lines flyout (arrow, extended_line, horizontal_ray, vertical, crossline, channel) and theme-aware color picker", () => {
    const htmlDark = renderToString(
      <AuroraDrawingToolbar
        {...baseProps}
        locale="vi"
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
      />,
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
      <AuroraDrawingToolbar
        {...baseProps}
        locale="vi"
        isOpen={true}
        isDark={false}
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
      />,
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
      <AuroraDrawingToolbar
        {...baseProps}
        locale="vi"
        isOpen={true}
        defaultOpenGroup="zones"
      />,
    );
    expect(htmlZones).toContain('data-testid="drawing-flyout-zones"');
    expect(htmlZones).toContain("Vùng FVG / OB (CE 50%)");
    expect(htmlZones).toContain("Hình chữ nhật");

    const html = renderToString(
      <AuroraDrawingToolbar
        {...baseProps}
        locale="vi"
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
      />,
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
    expect(managerHtml).toContain("Ngang: Key");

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

  it("renders multi-selection quickbar, batch properties popover, object tree highlights, and context menu actions", () => {
    const fvg1 = {
      id: "f1",
      type: "fvg_box" as const,
      t1: 1000,
      p1: 150,
      t2: 1200,
      p2: 130,
      lineWidth: 2,
      color: "#38bdf8",
    };
    const fvg2 = {
      id: "f2",
      type: "fvg_box" as const,
      t1: 1100,
      p1: 160,
      t2: 1300,
      p2: 140,
      lineWidth: 3,
      color: "#fbbf24",
    };
    const line1 = {
      id: "t1",
      type: "trendline" as const,
      t1: 1000,
      p1: 120,
      t2: 1250,
      p2: 170,
      lineWidth: 2,
    };

    const homogeneousHtml = renderToString(
      <AuroraDrawingToolbar
        {...baseProps}
        locale="vi"
        selectedDrawingId="f2"
        selectedDrawing={fvg2}
        selectedDrawingIds={["f1", "f2"]}
        selectedDrawings={[fvg1, fvg2]}
        onUpdateSelectedDrawing={() => {}}
        onCloneSelected={() => {}}
        onReorderSelectedDrawings={() => {}}
      />,
    );
    expect(homogeneousHtml).toContain('data-testid="drawing-multi-count"');
    expect(homogeneousHtml).toContain("2 đã chọn");
    expect(homogeneousHtml).toContain("~px");
    expect(homogeneousHtml).toContain("CE 50%");
    expect(homogeneousHtml).toContain("Ẩn các hình đã chọn");
    expect(homogeneousHtml).not.toContain("Sửa nhãn chữ");

    const mixedHtml = renderToString(
      <AuroraDrawingToolbar
        {...baseProps}
        locale="en"
        selectedDrawingId="t1"
        selectedDrawing={line1}
        selectedDrawingIds={["f1", "t1"]}
        selectedDrawings={[fvg1, line1]}
        onUpdateSelectedDrawing={() => {}}
      />,
    );
    expect(mixedHtml).toContain("2 selected");
    expect(mixedHtml).toContain("2px");
    expect(mixedHtml).not.toContain("CE 50%");

    const batchPropsHtml = renderToString(
      <DrawingPropertiesPopover
        drawing={fvg2}
        selectedDrawings={[fvg1, fvg2]}
        decimals={2}
        isVi={true}
        isOpenToolbar={true}
        onUpdate={() => {}}
        onReorder={() => {}}
        onClose={() => {}}
      />,
    );
    expect(batchPropsHtml).toContain("Thuộc tính chung (2)");
    expect(batchPropsHtml).toContain("Độ mờ nền");
    expect(batchPropsHtml).toContain("Thứ tự lớp");
    expect(batchPropsHtml).not.toContain("P1");

    const managerMultiHtml = renderToString(
      <DrawingObjectManagerPopover
        drawings={[fvg1, fvg2, line1]}
        selectedDrawingId="f2"
        selectedDrawingIds={["f1", "f2"]}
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
    expect(managerMultiHtml.match(/bg-primary\/15/g)?.length).toBe(2);

    const ctxHtml = renderToString(
      <AuroraChartContextMenu
        contextMenu={{
          x: 120,
          y: 120,
          clientX: 120,
          clientY: 120,
          price: 150,
          timeSec: 1100,
          barIndex: 2,
          drawingId: "f1",
        }}
        onClose={() => {}}
        drawings={[fvg1, fvg2]}
        selectedDrawingIds={["f1", "f2"]}
        decimals={2}
        isVi={true}
        handleUpdateDrawing={() => {}}
        handleUpdateDrawings={() => {}}
        handleCloneDrawing={() => {}}
        handleReorderDrawing={() => {}}
        handleReorderSelectedDrawings={() => {}}
        handleDeleteSelectedDrawing={() => {}}
        handleToggleHideAllDrawings={() => {}}
        setSelectedDrawingId={() => {}}
        commitDrawings={() => {}}
        setActiveTool={() => {}}
        handleUndoDrawing={() => {}}
        handleRedoDrawing={() => {}}
        canUndo={false}
        canRedo={false}
        handleJumpToLive={() => {}}
        handleResetScale={() => {}}
        handleResetAutoYOnly={() => {}}
        isManualYScale={false}
        effectivePriceScale={{ mode: "normal", autoScale: true, invertScale: false }}
        updatePriceScale={() => {}}
        hoveredDrawingRef={{ current: null }}
        handleCopySnapshot={async () => {}}
        handleDownloadSnapshot={() => {}}
        handleClearDrawings={() => {}}
        announceStatus={() => {}}
        scheduleHudDraw={() => {}}
        dimensions={{ width: 800, height: 500 }}
      />,
    );
    expect(ctxHtml).toContain("Nhân bản 2 hình vẽ");
    expect(ctxHtml).toContain("Khóa 2 hình vẽ");
    expect(ctxHtml).toContain("Đưa 2 hình lên trên cùng");
    expect(ctxHtml).toContain("Ẩn 2 hình vẽ");
    expect(ctxHtml).toContain("Xóa 2 hình vẽ");
  });

  it("elevates expanded drawing flyout/popovers in front of passive indicator legend without pushing legend sideways", () => {
    const html = renderToString(
      <AuroraDrawingToolbar
        {...baseProps}
        locale="vi"
        isOpen={true}
        defaultOpenGroup="lines"
      />,
    );
    expect(html).toContain('data-testid="drawing-flyout-lines"');
    expect(html).toContain("z-[26]");

    const legendSrc = readFileSync(
      join(process.cwd(), "components/desk/chart-indicator-legend.tsx"),
      "utf8",
    );
    expect(legendSrc).toContain('hasElevatedOverlay ? "z-30" : "z-[15]"');

    const canvasSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas/terminal-chart-pane.tsx"),
      "utf8",
    );
    expect(canvasSrc).toContain('sm:left-[50px]');
    expect(canvasSrc).not.toContain('sm:left-[284px]');
    expect(canvasSrc).toContain("onDrawingSideDrawerOpenChange={setIsDrawingSideDrawerOpen}");
    expect(canvasSrc).toContain("obstructed={isDrawingSideDrawerOpen}");

    const toolbarSrc = readFileSync(
      join(process.cwd(), "components/charts/aurora/drawing-toolbar.tsx"),
      "utf8",
    );
    expect(toolbarSrc).toContain('closest<HTMLElement>(\'[data-slot="terminal-chart-scene"]\')');
    expect(toolbarSrc).toContain("createPortal(floatingOverlays, portalTarget)");
  });

  it("stretches header and mobile bottom rail across full chart width including price scale with crisp frosted shell", () => {
    const src = readFileSync(
      join(process.cwd(), "components/charts/aurora/drawing-toolbar.tsx"),
      "utf8",
    );
    const frameSrc = readFileSync(
      join(process.cwd(), "components/charts/desk-chart-frame.tsx"),
      "utf8",
    );
    expect(frameSrc).toContain("left-0 right-0 top-0 z-[28]");
    expect(frameSrc).not.toContain("right-[var(--aurora-price-scale-width,0px)] top-0 z-[28]");
    expect(src).toContain("left-2 right-2 bottom-7 flex justify-center sm:hidden");
    expect(src).not.toContain("right-[62px]");
    expect(src).not.toContain("[mask-image:linear-gradient(to_right,black_calc(100%-14px),transparent)]");
  });

  it("anchors selected-drawing quickbar and properties popover below --desk-chart-top-inset above chart HUD layers", () => {
    const toolbarSrc = readFileSync(
      join(process.cwd(), "components/charts/aurora/drawing-quick-actions.tsx"),
      "utf8",
    );
    const popoverSrc = readFileSync(
      join(process.cwd(), "components/charts/aurora/drawing-inspector-popovers.tsx"),
      "utf8",
    );

    expect(toolbarSrc).toContain("top-[calc(var(--desk-chart-top-inset,0px)+4.5rem)]");
    expect(toolbarSrc).toContain("sm:top-[calc(var(--desk-chart-top-inset,0px)+0.5rem)]");
    expect(toolbarSrc).not.toContain("left-1/2 top-10 z-[15]");

    expect(popoverSrc).toContain("top-[calc(var(--desk-chart-top-inset,0px)+7rem)]");
    expect(popoverSrc).toContain("sm:top-[calc(var(--desk-chart-top-inset,0px)+3.25rem)]");
    expect(popoverSrc).not.toContain("left-1/2 top-[4.5rem] z-[16]");
  });
});
