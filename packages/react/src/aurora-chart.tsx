"use client";

import { memo, useCallback, type ReactNode } from "react";
import {
  colorToRgba,
  isMatchingCapturedPointer,
  type Candle,
  type TimelineMark,
} from "@auroragl/core";
import {
  useAuroraChartState,
  type AuroraChartRuntime,
  type ResolvedAuroraChartProps,
} from "./aurora-chart-state";
import type { AuroraChartReactProps, AuroraToolbarSlotProps } from "./ui-headless";
import { useAuroraDrawingActions, type AuroraDrawingActions } from "./use-aurora-drawing-actions";
import { useAuroraEngineSetup } from "./use-aurora-engine-setup";
import { useAuroraPointerEvents } from "./use-aurora-pointer-events";
import { useAuroraRenderLoop } from "./use-aurora-render-loop";
import { useAuroraResizeGlide } from "./use-aurora-resize-glide";
import { useAuroraScaleAndLegend } from "./use-aurora-scale-and-legend";

export interface AuroraOverlaysSlotProps {
  props: ResolvedAuroraChartProps;
  rt: AuroraChartRuntime;
  actions: AuroraDrawingActions;
  scheduleHudDraw: () => void;
}

export type StandaloneAuroraChartProps = AuroraChartReactProps<ReactNode> & {
  /** Optional custom overlays slot (defaults to pure built-in OHLC legend + canvas stage) */
  renderOverlays?: (slotProps: AuroraOverlaysSlotProps) => ReactNode;
};

const EMPTY_CANDLES: Candle[] = [];
const EMPTY_LINES: NonNullable<StandaloneAuroraChartProps["lines"]> = [];
const EMPTY_LEVELS: NonNullable<StandaloneAuroraChartProps["levels"]> = [];
const EMPTY_MARKERS: NonNullable<StandaloneAuroraChartProps["markers"]> = [];
const EMPTY_BOXES: NonNullable<StandaloneAuroraChartProps["boxes"]> = [];
const EMPTY_SEGMENTS: NonNullable<StandaloneAuroraChartProps["segments"]> = [];
const EMPTY_POLYLINES: NonNullable<StandaloneAuroraChartProps["polylines"]> = [];
const EMPTY_BANDS: NonNullable<StandaloneAuroraChartProps["bands"]> = [];
const EMPTY_PANES: NonNullable<StandaloneAuroraChartProps["panes"]> = [];
const EMPTY_MARKS: TimelineMark[] = [];

/**
 * Standalone, zero-PanelUI React wrapper around Aurora Engine (@auroragl/core).
 */
export function useAuroraChartController({
  candles = EMPTY_CANDLES,
  chartStyle = "candles",
  lines = EMPTY_LINES,
  levels = EMPTY_LEVELS,
  markers = EMPTY_MARKERS,
  boxes = EMPTY_BOXES,
  segments = EMPTY_SEGMENTS,
  polylines = EMPTY_POLYLINES,
  bands = EMPTY_BANDS,
  panes = EMPTY_PANES,
  marks = EMPTY_MARKS,
  onMarkClick,
  height = 460,
  decimals = 2,
  className,
  visibleBars = 120,
  extraRightBars = 12,
  fitContainerHeight = false,
  paneId = "aurora-main",
  syncCrosshair = false,
  syncTime = false,
  syncDateRange = false,
  viewportSync,
  layoutGlideScale,
  priceScale,
  showScaleReset = true,
  countdown,
  countdownTarget,
  onLoadOlderCandles,
  isLoadingOlder = false,
  isDark = true,
  theme: propTheme,
  showGrid: propShowGrid,
  symbol,
  timeframe,
  enableDrawingTools = true,
  hideFloatingDrawingTriggers = false,
  drawingToolbarOpen: propDrawingToolbarOpen,
  onDrawingToolbarOpenChange,
  onDrawingSideDrawerOpenChange,
  activeDrawingTool: propActiveDrawingTool,
  onActiveDrawingToolChange,
  onDrawingCountChange,
  drawingStorageKey,
  syncDrawings = true,
  drawingSync,
  onPriceScaleChange,
  onOpenChartSettings,
  onReplayFromTime,
  showLatestOhlcLegend = true,
  locale = "en",
  timeZone,
  storage,
  crosshairSync,
  countdownProvider,
  layers,
  renderToolbar,
  renderOverlays,
}: StandaloneAuroraChartProps) {
  const resolvedProps: ResolvedAuroraChartProps = {
    candles,
    chartStyle,
    lines,
    levels,
    markers,
    boxes,
    segments,
    polylines,
    bands,
    panes,
    marks,
    onMarkClick,
    height,
    decimals,
    className,
    visibleBars,
    extraRightBars,
    fitContainerHeight,
    paneId,
    syncCrosshair,
    syncTime,
    syncDateRange,
    viewportSync,
    layoutGlideScale,
    priceScale,
    showScaleReset,
    countdown,
    countdownTarget,
    onLoadOlderCandles,
    isLoadingOlder,
    isDark,
    theme: propTheme,
    showGrid: propShowGrid,
    symbol,
    timeframe,
    enableDrawingTools,
    hideFloatingDrawingTriggers,
    drawingToolbarOpen: propDrawingToolbarOpen,
    onDrawingToolbarOpenChange,
    onDrawingSideDrawerOpenChange,
    activeDrawingTool: propActiveDrawingTool,
    onActiveDrawingToolChange,
    onDrawingCountChange,
    drawingStorageKey,
    syncDrawings,
    drawingSync,
    onPriceScaleChange,
    onOpenChartSettings,
    onReplayFromTime,
    showLatestOhlcLegend,
    locale,
    timeZone,
    storage,
    crosshairSync,
    countdownProvider,
    layers,
  };

  const rt = useAuroraChartState(resolvedProps);
  const scaleApi = useAuroraScaleAndLegend(resolvedProps, rt);
  const { drawFrame, scheduleHudDraw } = useAuroraRenderLoop(resolvedProps, rt, scaleApi);
  useAuroraEngineSetup(resolvedProps, rt, {
    drawFrame,
    applyCrosshairPosition: scaleApi.applyCrosshairPosition,
    updateDomLegend: scaleApi.updateDomLegend,
  });
  useAuroraResizeGlide(resolvedProps, rt);
  const actions = useAuroraDrawingActions(resolvedProps, rt);
  const pointer = useAuroraPointerEvents(resolvedProps, rt, actions, {
    setContainerCursor: scaleApi.setContainerCursor,
    scheduleHudDraw,
    applyCrosshairPosition: scaleApi.applyCrosshairPosition,
  });

  const { setAutoEditLabelId } = rt;
  const handleClearAutoEditLabelId = useCallback(() => setAutoEditLabelId(null), [setAutoEditLabelId]);

  const toolbarSlotProps: AuroraToolbarSlotProps = {
    isOpen: rt.drawingToolbarOpen,
    locale,
    onToggleOpen: () => rt.setDrawingToolbarOpen((v) => !v),
    activeTool: rt.activeTool,
    onSelectTool: (tool) => {
      rt.draftRef.current = null;
      rt.measurePreviewRef.current = null;
      rt.snapIndicatorRef.current = null;
      rt.setActiveTool(tool);
      rt.drawHudOnlyRef.current();
    },
    magnetMode: rt.magnetMode,
    onCycleMagnet: actions.handleCycleMagnet,
    stayInDrawingMode: rt.stayInDrawingMode,
    onToggleStayInDrawingMode: () => {
      const next = !rt.stayInDrawingModeRef.current;
      rt.setStayInDrawingMode(next);
      rt.announceStatus(
        next
          ? (rt.isVi ? "Giữ chế độ vẽ liên tục" : "Stay in drawing mode ON")
          : (rt.isVi ? "Tự về con trỏ sau khi vẽ" : "Stay in drawing mode OFF"),
      );
    },
    hideAllDrawings: rt.hideAllDrawings,
    onToggleHideAllDrawings: actions.handleToggleHideAllDrawings,
    canUndo: rt.drawingHistory.length > 0,
    onUndo: actions.handleUndoDrawing,
    canRedo: rt.drawingRedoHistory.length > 0,
    onRedo: actions.handleRedoDrawing,
    hasDrawings: rt.drawings.length > 0,
    onClearDrawings: actions.handleClearDrawings,
    isDark: rt.theme.isDark,
    decimals,
    defaultColor: rt.defaultDrawingColor,
    onDefaultColorChange: rt.handleDefaultDrawingColorChange,
    selectedDrawingId: rt.selectedDrawingId,
    selectedDrawing: rt.selectedDrawing,
    selectedDrawingIds: rt.selectedDrawingIds,
    selectedDrawings: rt.selectedDrawings,
    allDrawings: rt.drawings,
    autoEditLabelId: rt.autoEditLabelId,
    onClearAutoEditLabelId: handleClearAutoEditLabelId,
    onSelectDrawingFromManager: actions.handleSelectAndFocusDrawing,
    onUpdateDrawingById: (id, patch) => actions.handleUpdateDrawing(id, patch),
    onReorderDrawing: actions.handleReorderDrawing,
    onReorderSelectedDrawings: actions.handleReorderSelectedDrawings,
    onDeleteDrawingById: (id) => {
      rt.hoveredDrawingRef.current = null;
      actions.commitDrawings(
        rt.drawings.filter((d) => d.id !== id),
        rt.isVi ? "Đã xóa hình vẽ" : "Drawing deleted",
        rt.selectedDrawingIds.includes(id)
          ? rt.selectedDrawingIds.filter((sid) => sid !== id)
          : undefined,
      );
    },
    onExportDrawings: actions.handleExportDrawings,
    onImportDrawings: actions.handleImportDrawings,
    onUpdateSelectedDrawing: actions.handleUpdateSelectedDrawing,
    onCloneSelected: () => actions.handleCloneDrawing(),
    onDeleteSelected: actions.handleDeleteSelectedDrawing,
    drawingCount: rt.drawings.length,
    statusMessage: rt.statusMessage,
    hideFloatingTriggers: hideFloatingDrawingTriggers,
    onSideDrawerOpenChange: onDrawingSideDrawerOpenChange,
  };

  return { resolvedProps, rt, actions, pointer, scheduleHudDraw, toolbarSlotProps,
    renderToolbar, renderOverlays, className, enableDrawingTools, fitContainerHeight };
}

export const AuroraChart = memo(function AuroraChart(props: StandaloneAuroraChartProps) {
  const { resolvedProps, rt, actions, pointer, scheduleHudDraw, toolbarSlotProps,
    renderToolbar, renderOverlays, className, enableDrawingTools, fitContainerHeight } =
    useAuroraChartController(props);

  return (
    <div
      className={className}
      data-aurora-theme={rt.theme.isDark ? "dark" : "light"}
      style={{
        position: "relative",
        display: "flex",
        width: "100%",
        height: fitContainerHeight ? "100%" : rt.calculatedHeight,
        minHeight: fitContainerHeight ? 0 : undefined,
        overflow: "hidden",
        userSelect: "none",
        backgroundColor: rt.theme.background,
      }}
    >
      {enableDrawingTools && renderToolbar ? renderToolbar(toolbarSlotProps) : null}

      <div
        style={{
          position: "relative",
          display: "flex",
          flex: 1,
          minWidth: 0,
          minHeight: 0,
          flexDirection: "column",
        }}
      >
        <div
          ref={rt.containerRef}
          tabIndex={0}
          onPointerDown={pointer.handleContainerPointerDown}
          onPointerMove={pointer.handleContainerPointerMove}
          onPointerUp={pointer.handleContainerPointerUp}
          onPointerCancel={(e) => {
            if (!isMatchingCapturedPointer(rt.activePointerIdRef.current, e.pointerId)) return;
            pointer.cancelActiveDrawingInteraction(e.pointerId);
          }}
          onPointerLeave={pointer.handleContainerPointerLeave}
          onClick={pointer.handleContainerClick}
          onDoubleClick={pointer.handleContainerDoubleClick}
          onContextMenu={pointer.handleContainerContextMenu}
          onKeyDown={pointer.handleContainerKeyDown}
          onKeyUp={pointer.handleContainerKeyUp}
          style={{
            position: "relative",
            flex: 1,
            minHeight: 0,
            width: "100%",
            overflow: "hidden",
            outline: "none",
            backgroundColor: rt.theme.background,
            touchAction: "none",
          }}
        >
          <div
            ref={rt.chartStageRef}
            style={{ position: "absolute", inset: 0, pointerEvents: "none", transformOrigin: "top left" }}
          >
            <div
              ref={rt.plotLayersRef}
              style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none", transformOrigin: "top left" }}
            >
              <canvas
                ref={rt.backgroundCanvasRef}
                style={{ position: "absolute", left: 0, top: 0, zIndex: 0, pointerEvents: "none" }}
              />
              <canvas
                key={rt.glCanvasKey}
                ref={rt.glCanvasRef}
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  zIndex: 1,
                  pointerEvents: "none",
                  display: rt.isWebGLSupported ? "block" : "none",
                }}
              />
              <canvas
                ref={rt.primitivesCanvasRef}
                style={{ position: "absolute", left: 0, top: 0, zIndex: 2, pointerEvents: "none" }}
              />
            </div>
            <canvas
              ref={rt.scalesCanvasRef}
              style={{ position: "absolute", left: 0, top: 0, zIndex: 3, pointerEvents: "none" }}
            />
            <canvas
              ref={rt.hudCanvasRef}
              style={{ position: "absolute", left: 0, top: 0, zIndex: 4, pointerEvents: "none" }}
            />
            <div
              ref={rt.scaleOverlayRef}
              aria-hidden="true"
              style={{ position: "absolute", right: 0, top: 0, zIndex: 5, pointerEvents: "none", overflow: "hidden" }}
            >
              <div ref={rt.livePriceBadgeRef} style={{ display: "none", position: "absolute", left: 2, right: 2, top: 0 }}>
                <span ref={rt.livePriceTextRef} />
              </div>
              <div ref={rt.countdownBadgeRef} style={{ display: "none", position: "absolute", left: 3, right: 3, top: 0 }}>
                <span ref={rt.countdownTextRef} />
              </div>
              <div ref={rt.crosshairBadgeRef} style={{ display: "none", position: "absolute", left: 2, right: 2, top: 0 }}>
                <span ref={rt.crosshairTextRef} />
              </div>
            </div>
          </div>

          <div
            ref={rt.ohlcPillRef}
            style={{
              position: "absolute",
              left: 8,
              top: 4,
              zIndex: 6,
              pointerEvents: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "2px 6px",
              borderRadius: 4,
              fontFamily: "monospace",
              fontSize: 11,
              backgroundColor: colorToRgba(rt.theme.background, rt.theme.isDark ? 0.78 : 0.94),
              color: rt.theme.text,
            }}
          >
            <span ref={rt.legendTitleRef} style={{ color: rt.theme.textMuted }}>OHLC</span>
            <div ref={rt.legendOhlcContainerRef} style={{ display: "none", alignItems: "center", gap: 8 }}>
              <span ref={rt.legendModeDotRef} />
              <span ref={rt.legendTimeRef} style={{ color: rt.theme.textMuted }} />
              <span ref={rt.legendOpenRef} />
              <span ref={rt.legendHighRef} />
              <span ref={rt.legendLowRef} />
              <span ref={rt.legendCloseRef} />
              <span ref={rt.legendChangeRef} />
            </div>
          </div>

          {renderOverlays ? renderOverlays({ props: resolvedProps, rt, actions, scheduleHudDraw }) : null}
        </div>
      </div>
    </div>
  );
});
