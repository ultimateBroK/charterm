"use client";

import { memo, useCallback, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";
import { computeCountdownState } from "@/lib/forex/use-candle-countdown";
import { TZ_UTC7 } from "@/lib/time/display";
import type { AuroraChartProps, Candle, TimelineMark } from "@auroragl/core";
import { createSessionLayerPlugin } from "@auroragl/sessions";
import {
  useAuroraChartState,
  useAuroraScaleAndLegend,
  useAuroraRenderLoop,
  useAuroraEngineSetup,
  useAuroraResizeGlide,
  useAuroraDrawingActions,
  useAuroraPointerEvents,
  type AuroraChartReactProps,
  type AuroraToolbarSlotProps,
  type ResolvedAuroraChartProps,
} from "@auroragl/react";
import { AuroraDrawingToolbar } from "./aurora/drawing-toolbar";
import { AuroraChartOverlays } from "./aurora/aurora-chart-overlays";

export { normalizeCandles } from "@auroragl/core";

const DEFAULT_SESSION_LAYERS = [createSessionLayerPlugin()];

const EMPTY_CANDLES: Candle[] = [];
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
  syncTime = false,
  syncDateRange = false,
  viewportSync,
  layoutGlideScale,
  priceScale,
  showScaleReset = true,
  hideBottomLegend = false,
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
  locale: propLocale,
  timeZone: propTimeZone,
  storage,
  crosshairSync,
  countdownProvider: propCountdownProvider,
  layers,
  renderToolbar,
}: AuroraChartReactProps<ReactNode> & { hideBottomLegend?: boolean }) {
  const { resolvedTheme } = useTheme();
  const { locale: hostLocale } = useI18n();
  const locale = propLocale ?? (hostLocale === "vi" ? "vi" : "en");
  const isDark = propIsDark !== undefined ? propIsDark : resolvedTheme !== "light";
  const timeZone = propTimeZone ?? TZ_UTC7;
  const countdownProvider = propCountdownProvider ?? ((target) => {
    const res = computeCountdownState(target.timeframe, target.symbol, {
      ignoreHolidayClosed: target.ignoreHolidayClosed,
      source: target.source,
    });
    return { countdownStr: res.countdownStr, isClosed: res.isClosed };
  });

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
    layers: layers ?? DEFAULT_SESSION_LAYERS,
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
    stayInDrawingModeRef,
    setStayInDrawingMode,
    hideAllDrawings,
    drawingHistory,
    drawingRedoHistory,
    drawings,
    defaultDrawingColor,
    handleDefaultDrawingColorChange,
    selectedDrawingId,
    selectedDrawing,
    selectedDrawingIds,
    selectedDrawings,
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

  const toolbarSlotProps: AuroraToolbarSlotProps = {
    isOpen: drawingToolbarOpen,
    locale,
    onToggleOpen: () => setDrawingToolbarOpen((v) => !v),
    activeTool,
    onSelectTool: (tool) => {
      draftRef.current = null;
      measurePreviewRef.current = null;
      snapIndicatorRef.current = null;
      setActiveTool(tool);
      drawHudOnlyRef.current();
    },
    magnetMode,
    onCycleMagnet: actions.handleCycleMagnet,
    stayInDrawingMode,
    onToggleStayInDrawingMode: () => {
      const next = !stayInDrawingModeRef.current;
      setStayInDrawingMode(next);
      announceStatus(
        next
          ? (isVi ? "Giữ chế độ vẽ liên tục" : "Stay in drawing mode ON")
          : (isVi ? "Tự về con trỏ sau khi vẽ" : "Stay in drawing mode OFF"),
      );
    },
    hideAllDrawings,
    onToggleHideAllDrawings: actions.handleToggleHideAllDrawings,
    canUndo: drawingHistory.length > 0,
    onUndo: actions.handleUndoDrawing,
    canRedo: drawingRedoHistory.length > 0,
    onRedo: actions.handleRedoDrawing,
    hasDrawings: drawings.length > 0,
    onClearDrawings: actions.handleClearDrawings,
    isDark: theme.isDark,
    decimals,
    defaultColor: defaultDrawingColor,
    onDefaultColorChange: handleDefaultDrawingColorChange,
    selectedDrawingId,
    selectedDrawing,
    selectedDrawingIds,
    selectedDrawings,
    allDrawings: drawings,
    autoEditLabelId,
    onClearAutoEditLabelId: handleClearAutoEditLabelId,
    onSelectDrawingFromManager: actions.handleSelectAndFocusDrawing,
    onUpdateDrawingById: (id, patch) => actions.handleUpdateDrawing(id, patch),
    onReorderDrawing: actions.handleReorderDrawing,
    onReorderSelectedDrawings: actions.handleReorderSelectedDrawings,
    onDeleteDrawingById: (id) => {
      hoveredDrawingRef.current = null;
      actions.commitDrawings(
        drawings.filter((d) => d.id !== id),
        isVi ? "Đã xóa hình vẽ" : "Drawing deleted",
        selectedDrawingIds.includes(id)
          ? selectedDrawingIds.filter((sid) => sid !== id)
          : undefined,
      );
    },
    onExportDrawings: actions.handleExportDrawings,
    onImportDrawings: actions.handleImportDrawings,
    onUpdateSelectedDrawing: actions.handleUpdateSelectedDrawing,
    onCloneSelected: () => actions.handleCloneDrawing(),
    onDeleteSelected: actions.handleDeleteSelectedDrawing,
    drawingCount: drawings.length,
    statusMessage,
    hideFloatingTriggers: hideFloatingDrawingTriggers,
    onSideDrawerOpenChange: onDrawingSideDrawerOpenChange,
  };

  const rootRef = useRef<HTMLDivElement>(null);
  const initialPriceScaleW = rt.getPriceScaleWidth(1024);

  useEffect(() => {
    const canvasHost = rootRef.current?.closest<HTMLElement>('[data-slot="desk-chart-canvas"]');
    if (!canvasHost) return;
    canvasHost.style.setProperty("--aurora-price-scale-width", `${initialPriceScaleW}px`);
    canvasHost.style.setProperty("--aurora-time-scale-height", `${rt.timeScaleHeight}px`);
    return () => {
      canvasHost.style.removeProperty("--aurora-price-scale-width");
      canvasHost.style.removeProperty("--aurora-time-scale-height");
    };
  }, [initialPriceScaleW, rt.timeScaleHeight]);

  return (
    <div
      ref={rootRef}
      data-aurora-root=""
      className={cn(
        "@container/aurora relative flex w-full select-none flex-col sm:flex-row overflow-hidden rounded-none font-sans [contain:layout_style]",
        fitContainerHeight && "h-full min-h-0",
        className,
      )}
      style={
        {
          height: fitContainerHeight ? "100%" : calculatedHeight,
          backgroundColor: theme.background,
          "--aurora-price-scale-width": `${initialPriceScaleW}px`,
          "--aurora-time-scale-height": `${rt.timeScaleHeight}px`,
        } as CSSProperties
      }
    >
      {enableDrawingTools &&
        (renderToolbar ? renderToolbar(toolbarSlotProps) : <AuroraDrawingToolbar {...toolbarSlotProps} />)}

      <AuroraChartOverlays
        props={resolvedProps}
        rt={rt}
        actions={actions}
        pointer={pointer}
        scheduleHudDraw={scheduleHudDraw}
        hideBottomLegend={hideBottomLegend}
      />
    </div>
  );
});
