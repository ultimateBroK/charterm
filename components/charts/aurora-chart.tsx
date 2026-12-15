"use client";

import { memo, useCallback } from "react";
import { cn } from "@/lib/utils";
import type { TimelineMark, TradingCandle } from "@/lib/charts/types";
import type { AuroraChartProps } from "./aurora/types";
import { AuroraDrawingToolbar } from "./aurora/drawing-toolbar";
import {
  useAuroraChartState,
  type ResolvedAuroraChartProps,
} from "./aurora/aurora-chart-state";
import { useAuroraScaleAndLegend } from "./aurora/use-aurora-scale-and-legend";
import { useAuroraRenderLoop } from "./aurora/use-aurora-render-loop";
import { useAuroraEngineSetup } from "./aurora/use-aurora-engine-setup";
import { useAuroraResizeGlide } from "./aurora/use-aurora-resize-glide";
import { useAuroraDrawingActions } from "./aurora/use-aurora-drawing-actions";
import { useAuroraPointerEvents } from "./aurora/use-aurora-pointer-events";
import { AuroraChartOverlays } from "./aurora/aurora-chart-overlays";

export { normalizeCandles } from "./aurora/normalize-candles";

const EMPTY_CANDLES: TradingCandle[] = [];
const EMPTY_LINES: NonNullable<AuroraChartProps["lines"]> = [];
const EMPTY_LEVELS: NonNullable<AuroraChartProps["levels"]> = [];
const EMPTY_MARKERS: NonNullable<AuroraChartProps["markers"]> = [];
const EMPTY_BOXES: NonNullable<AuroraChartProps["boxes"]> = [];
const EMPTY_SEGMENTS: NonNullable<AuroraChartProps["segments"]> = [];
const EMPTY_POLYLINES: NonNullable<AuroraChartProps["polylines"]> = [];
const EMPTY_BANDS: NonNullable<AuroraChartProps["bands"]> = [];
const EMPTY_PANES: NonNullable<AuroraChartProps["panes"]> = [];
const EMPTY_MARKS: TimelineMark[] = [];

export const AuroraChart = memo(function AuroraChart({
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
  priceScale,
  showScaleReset = true,
  countdown,
  countdownTarget,
  onLoadOlderCandles,
  isLoadingOlder = false,
  isDark: propIsDark,
  theme: propTheme,
  showGrid: propShowGrid,
  symbol,
  timeframe,
  enableDrawingTools = true,
  hideFloatingDrawingTriggers = false,
  drawingToolbarOpen: propDrawingToolbarOpen,
  onDrawingToolbarOpenChange,
  activeDrawingTool: propActiveDrawingTool,
  onActiveDrawingToolChange,
  onDrawingCountChange,
  drawingStorageKey,
  onPriceScaleChange,
  onOpenChartSettings,
  onReplayFromTime,
  showLatestOhlcLegend = true,
}: AuroraChartProps) {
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
    priceScale,
    showScaleReset,
    countdown,
    countdownTarget,
    onLoadOlderCandles,
    isLoadingOlder,
    isDark: propIsDark,
    theme: propTheme,
    showGrid: propShowGrid,
    symbol,
    timeframe,
    enableDrawingTools,
    hideFloatingDrawingTriggers,
    drawingToolbarOpen: propDrawingToolbarOpen,
    onDrawingToolbarOpenChange,
    activeDrawingTool: propActiveDrawingTool,
    onActiveDrawingToolChange,
    onDrawingCountChange,
    drawingStorageKey,
    onPriceScaleChange,
    onOpenChartSettings,
    onReplayFromTime,
    showLatestOhlcLegend,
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

  const {
    theme,
    isVi,
    calculatedHeight,
    drawingToolbarOpen,
    setDrawingToolbarOpen,
    activeTool,
    setActiveTool,
    magnetMode,
    stayInDrawingMode,
    setStayInDrawingMode,
    hideAllDrawings,
    drawingHistory,
    drawingRedoHistory,
    drawings,
    defaultDrawingColor,
    handleDefaultDrawingColorChange,
    selectedDrawingId,
    selectedDrawing,
    autoEditLabelId,
    setAutoEditLabelId,
    setSelectedDrawingId,
    hoveredDrawingRef,
    statusMessage,
    announceStatus,
    draftRef,
    measurePreviewRef,
    snapIndicatorRef,
    drawHudOnlyRef,
  } = rt;

  const handleClearAutoEditLabelId = useCallback(() => {
    setAutoEditLabelId(null);
  }, [setAutoEditLabelId]);

  return (
    <div
      className={cn(
        "@container/aurora relative flex w-full select-none flex-col sm:flex-row overflow-hidden rounded-none font-sans [contain:layout_style]",
        fitContainerHeight && "h-full min-h-0",
        className,
      )}
      style={{
        height: fitContainerHeight ? "100%" : calculatedHeight,
        backgroundColor: theme.background,
      }}
    >
      {enableDrawingTools && (
        <AuroraDrawingToolbar
          isOpen={drawingToolbarOpen}
          onToggleOpen={() => setDrawingToolbarOpen((v) => !v)}
          activeTool={activeTool}
          onSelectTool={(tool) => {
            draftRef.current = null;
            measurePreviewRef.current = null;
            snapIndicatorRef.current = null;
            setActiveTool(tool);
            drawHudOnlyRef.current();
          }}
          magnetMode={magnetMode}
          onCycleMagnet={actions.handleCycleMagnet}
          stayInDrawingMode={stayInDrawingMode}
          onToggleStayInDrawingMode={() => {
            setStayInDrawingMode((v) => {
              const next = !v;
              announceStatus(
                next
                  ? (isVi ? "Giữ chế độ vẽ liên tục" : "Stay in drawing mode ON")
                  : (isVi ? "Tự về con trỏ sau khi vẽ" : "Stay in drawing mode OFF"),
              );
              return next;
            });
          }}
          hideAllDrawings={hideAllDrawings}
          onToggleHideAllDrawings={actions.handleToggleHideAllDrawings}
          canUndo={drawingHistory.length > 0}
          onUndo={actions.handleUndoDrawing}
          canRedo={drawingRedoHistory.length > 0}
          onRedo={actions.handleRedoDrawing}
          hasDrawings={drawings.length > 0}
          onClearDrawings={actions.handleClearDrawings}
          isDark={theme.isDark}
          decimals={decimals}
          defaultColor={defaultDrawingColor}
          onDefaultColorChange={handleDefaultDrawingColorChange}
          selectedDrawingId={selectedDrawingId}
          selectedDrawing={selectedDrawing}
          allDrawings={drawings}
          autoEditLabelId={autoEditLabelId}
          onClearAutoEditLabelId={handleClearAutoEditLabelId}
          onSelectDrawingFromManager={actions.handleSelectAndFocusDrawing}
          onUpdateDrawingById={(id, patch) => actions.handleUpdateDrawing(id, patch)}
          onReorderDrawing={actions.handleReorderDrawing}
          onDeleteDrawingById={(id) => {
            hoveredDrawingRef.current = null;
            actions.commitDrawings(
              drawings.filter((d) => d.id !== id),
              isVi ? "Đã xóa hình vẽ" : "Drawing deleted",
              selectedDrawingId === id ? null : undefined,
            );
          }}
          onExportDrawings={actions.handleExportDrawings}
          onImportDrawings={actions.handleImportDrawings}
          onUpdateSelectedDrawing={actions.handleUpdateSelectedDrawing}
          onCloneSelected={() => actions.handleCloneDrawing()}
          onDeleteSelected={actions.handleDeleteSelectedDrawing}
          drawingCount={drawings.length}
          statusMessage={statusMessage}
          hideFloatingTriggers={hideFloatingDrawingTriggers}
        />
      )}

      <AuroraChartOverlays
        props={resolvedProps}
        rt={rt}
        actions={actions}
        pointer={pointer}
        scheduleHudDraw={scheduleHudDraw}
      />
    </div>
  );
});
