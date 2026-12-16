"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
import {
  RotateCcwIcon,
  RotateCwIcon,
  ChevronsRightIcon,
  CameraIcon,
  CopyIcon,
  CheckIcon,
  EyeOffIcon,
  HistoryIcon,
  LockIcon,
  Trash2Icon,
  UnlockIcon,
  ArrowUpToLineIcon,
  ArrowDownToLineIcon,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FROSTED_PANEL_CARD, FROSTED_POPOVER_SURFACE, FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Spinner } from "@/components/panelui/spinner";
import { sanitizeOhlcValues, toUnixSeconds } from "@/lib/forex/candle";
import { formatFullDateTimeParts, groupByDateAndTime } from "@/lib/time/display";
import type {
  TradingCandle,
  TimelineMark,
} from "@/lib/charts/types";
import type { AuroraChartProps } from "./types";
import { CandleDataBuffer } from "./data-buffer";
import { AuroraGLPipeline } from "./gl-pipeline";
import { HUDController, type HoverData } from "./hud-controller";
import { GestureKinematicsController } from "./kinematics";
import {
  getEstimatedBarStep,
  logicalToScreenX,
  priceToScreenY,
  screenXToLogical,
  screenYToPrice,
  timeToLogical,
} from "./spatial-math";
import { CandleAnimator } from "./candle-animator";
import { beginLabelFrame, flushLabels, getLastPlacedLabelRects, reserveLabelRect, type LabelRect } from "./label-layer";
import { RollingTextController } from "./rolling-dom";
import {
  applyDrawingHandleDrag,
  cloneChartDrawing,
  computeEdgeAutoPanVelocity,
  createDefaultRiskRewardLevels,
  drawingsToPrimitives,
  filterActiveDragPrimitives,
  getDrawingHoverCursor,
  getDrawingStorageKey,
  getHideAllDrawingsStorageKey,
  getMagnetModeStorageKey,
  getStayInDrawingModeStorageKey,
  hitTestDrawings,
  isIgnoredMouseRelease,
  isMatchingCapturedPointer,
  loadChartDrawings,
  loadHideAllDrawings,
  loadMagnetMode,
  loadStayInDrawingMode,
  renderDrawingHud,
  resolveAngleLockedCoords,
  saveChartDrawings,
  saveHideAllDrawings,
  saveMagnetMode,
  saveStayInDrawingMode,
  screenPointToChartCoords,
  snapToCandleBuffer,
  type ChartDrawing,
  type ChartDrawingTool,
  type DrawingDraftState,
  type DrawingHandleKind,
  type DrawingHit,
  type MagnetMode,
} from "./drawings";
import { AuroraDrawingToolbar } from "./drawing-toolbar";
import type { TradingPriceScaleConfig } from "@/lib/charts/types";
import {
  colorToRgba,
  renderBands,
  renderBoxes,
  renderFallbackCandles,
  renderGrid,
  renderLevels,
  renderLines,
  renderLivePriceLine,
  renderMarkers,
  renderPolylines,
  renderSegments,
  renderSubPanes,
  renderTimelineMarks,
  renderZoomedOutLineChart,
  shouldRenderZoomedOutLineChart,
  type RenderedTimelineMarkHit,
} from "./primitives-renderer";
import {
  formatScaledPrice,
  generatePriceTicks,
  generateTimeTicks,
  type PriceTick,
  ScaleRenderer,
  type TimeTick,
} from "./scale-renderer";
import { getAuroraTheme, getContrastTextColor } from "./theme";
import type { ChartSeriesStyle, PaneLayout, PriceRange, ViewportState } from "./types";
import { computeCountdownState } from "@/lib/forex/use-candle-countdown";
import {
  CHART_LAYOUT_GLIDE_END_EVENT,
  CHART_LAYOUT_GLIDE_EVENT,
  CHART_LAYOUT_GLIDE_PLAY_EVENT,
  notifyChartLayoutGlide,
  projectPriceRangeForHeight,
  type ChartLayoutGlideDetail,
} from "@/lib/terminal/layout-glide";


export type ResolvedAuroraChartProps = {
  candles: TradingCandle[];
  chartStyle: ChartSeriesStyle;
  lines: NonNullable<AuroraChartProps["lines"]>;
  levels: NonNullable<AuroraChartProps["levels"]>;
  markers: NonNullable<AuroraChartProps["markers"]>;
  boxes: NonNullable<AuroraChartProps["boxes"]>;
  segments: NonNullable<AuroraChartProps["segments"]>;
  polylines: NonNullable<AuroraChartProps["polylines"]>;
  bands: NonNullable<AuroraChartProps["bands"]>;
  panes: NonNullable<AuroraChartProps["panes"]>;
  marks: TimelineMark[];
  onMarkClick: AuroraChartProps["onMarkClick"];
  height: number;
  decimals: number;
  className: AuroraChartProps["className"];
  visibleBars: number;
  extraRightBars: number;
  fitContainerHeight: boolean;
  paneId: string;
  syncCrosshair: boolean;
  priceScale: AuroraChartProps["priceScale"];
  showScaleReset: boolean;
  countdown: AuroraChartProps["countdown"];
  countdownTarget: AuroraChartProps["countdownTarget"];
  onLoadOlderCandles: AuroraChartProps["onLoadOlderCandles"];
  isLoadingOlder: boolean;
  isDark: AuroraChartProps["isDark"];
  theme: AuroraChartProps["theme"];
  showGrid: AuroraChartProps["showGrid"];
  symbol: AuroraChartProps["symbol"];
  timeframe: AuroraChartProps["timeframe"];
  enableDrawingTools: boolean;
  hideFloatingDrawingTriggers: boolean;
  drawingToolbarOpen: AuroraChartProps["drawingToolbarOpen"];
  onDrawingToolbarOpenChange: AuroraChartProps["onDrawingToolbarOpenChange"];
  activeDrawingTool: AuroraChartProps["activeDrawingTool"];
  onActiveDrawingToolChange: AuroraChartProps["onActiveDrawingToolChange"];
  onDrawingCountChange: AuroraChartProps["onDrawingCountChange"];
  drawingStorageKey: AuroraChartProps["drawingStorageKey"];
  onPriceScaleChange: AuroraChartProps["onPriceScaleChange"];
  onOpenChartSettings: AuroraChartProps["onOpenChartSettings"];
  onReplayFromTime: AuroraChartProps["onReplayFromTime"];
  showLatestOhlcLegend: boolean;
};

export function useAuroraChartState(props: ResolvedAuroraChartProps) {
  const {
    lines,
    levels,
    boxes,
    segments,
    polylines,
    bands,
    panes,
    marks,
    markers,
    onMarkClick,
    height,
    decimals,
    visibleBars,
    extraRightBars,
    fitContainerHeight,
    paneId,
    priceScale,
    countdown,
    onLoadOlderCandles,
    isLoadingOlder,
    isDark: propIsDark,
    theme: propTheme,
    showGrid: propShowGrid,
    symbol,
    enableDrawingTools,
    drawingToolbarOpen: propDrawingToolbarOpen,
    onDrawingToolbarOpenChange,
    activeDrawingTool: propActiveDrawingTool,
    onActiveDrawingToolChange,
    onDrawingCountChange,
    drawingStorageKey,
    onPriceScaleChange,
  } = props;

  const { resolvedTheme } = useTheme();
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isDark = propIsDark !== undefined ? propIsDark : (resolvedTheme !== "light");
  const theme = useMemo(() => propTheme ?? getAuroraTheme(isDark), [propTheme, isDark]);
  const effectiveShowGrid = propShowGrid ?? theme.showGrid ?? true;

  const containerRef = useRef<HTMLDivElement>(null);
  const backgroundCanvasRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const primitivesCanvasRef = useRef<HTMLCanvasElement>(null);
  const scalesCanvasRef = useRef<HTMLCanvasElement>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement>(null);
  const bgCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const primitivesCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const scalesCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const hudCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const timelineMarkHitsRef = useRef<RenderedTimelineMarkHit[]>([]);
  const onMarkClickRef = useRef(onMarkClick);
  onMarkClickRef.current = onMarkClick;
  const [hoveredMarkInfo, setHoveredMarkInfo] = useState<{
    marks: TimelineMark[];
    x: number;
    y: number;
  } | null>(null);
  const hoveredMarkInfoRef = useRef(hoveredMarkInfo);
  hoveredMarkInfoRef.current = hoveredMarkInfo;
  const [selectedMarkCluster, setSelectedMarkCluster] = useState<TimelineMark[] | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const [isAwayFromLive, setIsAwayFromLive] = useState(false);
  const [isManualYScale, setIsManualYScale] = useState(false);
  const [localPriceScale, setLocalPriceScale] = useState<TradingPriceScaleConfig>({});
  const effectivePriceScale = useMemo<TradingPriceScaleConfig>(
    () => ({ ...priceScale, ...localPriceScale }),
    [priceScale, localPriceScale],
  );
  const updatePriceScale = useCallback(
    (patch: Partial<TradingPriceScaleConfig>) => {
      setLocalPriceScale((prev) => {
        const merged = { ...priceScale, ...prev, ...patch };
        onPriceScaleChange?.(merged);
        return { ...prev, ...patch };
      });
    },
    [priceScale, onPriceScaleChange],
  );

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    clientX?: number;
    clientY?: number;
    chartRect?: { left: number; top: number; width: number; height: number };
    price: number | null;
    timeSec: number | null;
    barIndex: number;
    drawingId?: string | null;
  } | null>(null);

  // Interactive Drawing, Measure & Magnet State
  const resolvedDrawingKey = useMemo(
    () => drawingStorageKey ?? getDrawingStorageKey(symbol ? symbol.toUpperCase() : paneId),
    [drawingStorageKey, symbol, paneId],
  );
  const [internalDrawingToolbarOpen, setInternalDrawingToolbarOpen] = useState(false);
  const drawingToolbarOpen = propDrawingToolbarOpen ?? internalDrawingToolbarOpen;
  const setDrawingToolbarOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved = typeof next === "function" ? next(drawingToolbarOpen) : next;
      if (propDrawingToolbarOpen === undefined) {
        setInternalDrawingToolbarOpen(resolved);
      }
      onDrawingToolbarOpenChange?.(resolved);
    },
    [drawingToolbarOpen, propDrawingToolbarOpen, onDrawingToolbarOpenChange],
  );

  const prevDrawingRailOpenRef = useRef<boolean | null>(null);
  useIsomorphicLayoutEffect(() => {
    const prev = prevDrawingRailOpenRef.current;
    prevDrawingRailOpenRef.current = drawingToolbarOpen;
    if (prev === null || prev === drawingToolbarOpen) return;
    if (!enableDrawingTools || typeof window === "undefined") return;
    if (!window.matchMedia?.("(min-width: 640px)").matches) return;
    notifyChartLayoutGlide({
      axis: "x",
      deltaPx: drawingToolbarOpen ? -46 : 46,
      durationMs: 220,
      mode: "resize-track",
    });
  }, [drawingToolbarOpen, enableDrawingTools]);

  const [internalActiveTool, setInternalActiveTool] = useState<ChartDrawingTool>("cursor");
  const activeTool = propActiveDrawingTool ?? internalActiveTool;
  const setActiveTool = useCallback(
    (tool: ChartDrawingTool) => {
      if (propActiveDrawingTool === undefined) {
        setInternalActiveTool(tool);
      }
      onActiveDrawingToolChange?.(tool);
    },
    [propActiveDrawingTool, onActiveDrawingToolChange],
  );
  const drawingPrefScope = drawingStorageKey ?? paneId;
  const resolvedMagnetModeKey = useMemo(
    () => getMagnetModeStorageKey(drawingPrefScope),
    [drawingPrefScope],
  );
  const resolvedMagnetModeKeyRef = useRef(resolvedMagnetModeKey);
  resolvedMagnetModeKeyRef.current = resolvedMagnetModeKey;
  const [magnetMode, setMagnetModeState] = useState<MagnetMode>("off");
  const magnetModeRef = useRef(magnetMode);
  magnetModeRef.current = magnetMode;

  const resolvedStayInDrawingModeKey = useMemo(
    () => getStayInDrawingModeStorageKey(drawingPrefScope),
    [drawingPrefScope],
  );
  const resolvedStayInDrawingModeKeyRef = useRef(resolvedStayInDrawingModeKey);
  resolvedStayInDrawingModeKeyRef.current = resolvedStayInDrawingModeKey;
  const [stayInDrawingMode, setStayInDrawingModeState] = useState(false);
  const stayInDrawingModeRef = useRef(stayInDrawingMode);
  stayInDrawingModeRef.current = stayInDrawingMode;

  const resolvedHideAllDrawingsKey = useMemo(
    () => getHideAllDrawingsStorageKey(drawingPrefScope),
    [drawingPrefScope],
  );
  const resolvedHideAllDrawingsKeyRef = useRef(resolvedHideAllDrawingsKey);
  resolvedHideAllDrawingsKeyRef.current = resolvedHideAllDrawingsKey;
  const [hideAllDrawings, setHideAllDrawingsState] = useState(false);
  const hideAllDrawingsRef = useRef(hideAllDrawings);
  hideAllDrawingsRef.current = hideAllDrawings;

  useEffect(() => {
    const savedMagnet = loadMagnetMode(resolvedMagnetModeKey);
    magnetModeRef.current = savedMagnet;
    setMagnetModeState(savedMagnet);
  }, [resolvedMagnetModeKey]);

  useEffect(() => {
    const savedStay = loadStayInDrawingMode(resolvedStayInDrawingModeKey);
    stayInDrawingModeRef.current = savedStay;
    setStayInDrawingModeState(savedStay);
  }, [resolvedStayInDrawingModeKey]);

  useEffect(() => {
    const saved = loadHideAllDrawings(resolvedHideAllDrawingsKey);
    hideAllDrawingsRef.current = saved;
    setHideAllDrawingsState(saved);
  }, [resolvedHideAllDrawingsKey]);

  const setMagnetMode = useCallback(
    (next: MagnetMode | ((prev: MagnetMode) => MagnetMode)) => {
      const resolved =
        typeof next === "function" ? next(magnetModeRef.current) : next;
      magnetModeRef.current = resolved;
      setMagnetModeState(resolved);
      saveMagnetMode(resolvedMagnetModeKeyRef.current, resolved);
    },
    [],
  );

  const setStayInDrawingMode = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved =
        typeof next === "function" ? next(stayInDrawingModeRef.current) : next;
      stayInDrawingModeRef.current = resolved;
      setStayInDrawingModeState(resolved);
      saveStayInDrawingMode(resolvedStayInDrawingModeKeyRef.current, resolved);
    },
    [],
  );

  const setHideAllDrawings = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved =
        typeof next === "function" ? next(hideAllDrawingsRef.current) : next;
      hideAllDrawingsRef.current = resolved;
      setHideAllDrawingsState(resolved);
      saveHideAllDrawings(resolvedHideAllDrawingsKeyRef.current, resolved);
    },
    [],
  );
  const [defaultDrawingColor, setDefaultDrawingColor] = useState<string | null>(null);
  const defaultDrawingColorRef = useRef<string | null>(null);
  defaultDrawingColorRef.current = defaultDrawingColor;
  useEffect(() => {
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      const saved = window.localStorage.getItem("aurora:drawing-default-color");
      if (saved && saved.trim()) {
        setDefaultDrawingColor(saved.trim());
      }
    } catch {
      // ignore storage read error
    }
  }, []);
  const handleDefaultDrawingColorChange = useCallback((nextColor: string | null) => {
    setDefaultDrawingColor(nextColor);
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      if (nextColor) {
        window.localStorage.setItem("aurora:drawing-default-color", nextColor);
      } else {
        window.localStorage.removeItem("aurora:drawing-default-color");
      }
    } catch {
      // ignore storage write error
    }
  }, []);
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [drawingHistory, setDrawingHistory] = useState<ChartDrawing[][]>([]);
  const [drawingRedoHistory, setDrawingRedoHistory] = useState<ChartDrawing[][]>([]);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [autoEditLabelId, setAutoEditLabelId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drawingsHydratedRef = useRef<{ key: string; ready: boolean }>({ key: "", ready: false });

  const visibleDrawings = useMemo(
    () => (hideAllDrawings ? [] : drawings),
    [hideAllDrawings, drawings],
  );
  const selectedDrawing = useMemo(
    () => (selectedDrawingId ? visibleDrawings.find((d) => d.id === selectedDrawingId) ?? null : null),
    [selectedDrawingId, visibleDrawings],
  );

  const announceStatus = useCallback((msg: string) => {
    setStatusMessage("");
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    requestAnimationFrame(() => setStatusMessage(msg));
    statusTimerRef.current = setTimeout(() => setStatusMessage(""), 2400);
  }, []);

  useEffect(() => {
    hoveredDrawingRef.current = null;
    measurePreviewRef.current = null;
    cancelActiveDrawingInteractionRef.current();
    const loaded = loadChartDrawings(resolvedDrawingKey);
    drawingsHydratedRef.current = { key: resolvedDrawingKey, ready: false };
    setDrawings(loaded);
    setDrawingHistory([]);
    setDrawingRedoHistory([]);
    setSelectedDrawingId(null);
  }, [resolvedDrawingKey]);

  useEffect(() => {
    if (drawingsHydratedRef.current.key !== resolvedDrawingKey) return;
    if (!drawingsHydratedRef.current.ready) {
      drawingsHydratedRef.current.ready = true;
      onDrawingCountChange?.(drawings.length);
      return;
    }
    saveChartDrawings(resolvedDrawingKey, drawings);
    onDrawingCountChange?.(drawings.length);
  }, [resolvedDrawingKey, drawings, onDrawingCountChange]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;
  const visibleDrawingsRef = useRef(visibleDrawings);
  visibleDrawingsRef.current = visibleDrawings;
  const selectedDrawingIdRef = useRef(selectedDrawingId);
  selectedDrawingIdRef.current = selectedDrawingId;
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const draftRef = useRef<DrawingDraftState | null>(null);
  const draftDownTimeRef = useRef<number>(0);
  const measurePreviewRef = useRef<{ t1: number; p1: number; t2: number; p2: number } | null>(null);
  const isShiftMeasuringRef = useRef(false);
  const snapIndicatorRef = useRef<{ x: number; y: number } | null>(null);
  const activeDragDrawingRef = useRef<ChartDrawing | null>(null);
  const pendingDragCommitRef = useRef<{
    expectedDrawings: ChartDrawing[];
    originalDrawing: ChartDrawing | null;
  } | null>(null);
  const hoveredDrawingRef = useRef<DrawingHit | null>(null);
  const drawingHudRafRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const cancelActiveDrawingInteractionRef = useRef<(pointerId?: number) => boolean>(() => false);
  const lastPointerClientRef = useRef<{
    x: number;
    y: number;
    ctrlKey: boolean;
    shiftKey: boolean;
  } | null>(null);
  const syncActiveDrawingFromPointerRef = useRef<() => void>(() => { });
  const draggingHandleRef = useRef<{
    drawingId: string;
    handle: DrawingHandleKind;
    anchorStart?: { t: number; p: number; original: ChartDrawing };
    snapshotBefore: ChartDrawing[];
    moved: boolean;
    pointerId?: number;
  } | null>(null);

  const userPrimitives = useMemo(
    () => drawingsToPrimitives(visibleDrawings, decimals, theme.isDark),
    [visibleDrawings, decimals, theme.isDark],
  );
  const effectiveBoxes = useMemo(
    () => (userPrimitives.boxes.length > 0 ? [...boxes, ...userPrimitives.boxes] : boxes),
    [boxes, userPrimitives.boxes],
  );
  const effectiveSegments = useMemo(
    () => (userPrimitives.segments.length > 0 ? [...segments, ...userPrimitives.segments] : segments),
    [segments, userPrimitives.segments],
  );
  const effectiveLevels = useMemo(
    () => (userPrimitives.levels.length > 0 ? [...levels, ...userPrimitives.levels] : levels),
    [levels, userPrimitives.levels],
  );
  const effectivePolylines = useMemo(
    () => (userPrimitives.polylines.length > 0 ? [...polylines, ...userPrimitives.polylines] : polylines),
    [polylines, userPrimitives.polylines],
  );
  const userNotes = userPrimitives.notes;

  const getBgCtx = () => {
    if (!bgCtxRef.current && backgroundCanvasRef.current) {
      bgCtxRef.current = backgroundCanvasRef.current.getContext("2d");
    }
    return bgCtxRef.current;
  };
  const getPrimitivesCtx = () => {
    if (!primitivesCtxRef.current && primitivesCanvasRef.current) {
      primitivesCtxRef.current = primitivesCanvasRef.current.getContext("2d");
    }
    return primitivesCtxRef.current;
  };
  const getScalesCtx = () => {
    if (!scalesCtxRef.current && scalesCanvasRef.current) {
      scalesCtxRef.current = scalesCanvasRef.current.getContext("2d");
    }
    return scalesCtxRef.current;
  };
  const getHudCtx = () => {
    if (!hudCtxRef.current && hudCanvasRef.current) {
      hudCtxRef.current = hudCanvasRef.current.getContext("2d");
    }
    return hudCtxRef.current;
  };
  const [isWebGLSupported, setIsWebGLSupported] = useState<boolean>(true);
  const [glCanvasKey, setGlCanvasKey] = useState<number>(0);
  const lostContextRetryRef = useRef<number>(0);

  // Direct DOM refs for 120 FPS HUD updates without React re-renders
  const legendTitleRef = useRef<HTMLSpanElement>(null);
  const legendModeDotRef = useRef<HTMLSpanElement>(null);
  const legendOhlcContainerRef = useRef<HTMLDivElement>(null);
  const ohlcPillRef = useRef<HTMLDivElement>(null);
  const cornerScaleRef = useRef<HTMLDivElement>(null);
  const legendTimeRef = useRef<HTMLSpanElement>(null);
  const legendOpenRef = useRef<HTMLSpanElement>(null);
  const legendHighRef = useRef<HTMLSpanElement>(null);
  const legendLowRef = useRef<HTMLSpanElement>(null);
  const legendCloseRef = useRef<HTMLSpanElement>(null);
  const legendChangeRef = useRef<HTMLSpanElement>(null);

  // Imperative DOM rolling controllers for Y-axis badges & OHLC legend
  const scaleOverlayRef = useRef<HTMLDivElement>(null);
  const livePriceBadgeRef = useRef<HTMLDivElement>(null);
  const livePriceTextRef = useRef<HTMLSpanElement>(null);
  const countdownBadgeRef = useRef<HTMLDivElement>(null);
  const countdownTextRef = useRef<HTMLSpanElement>(null);
  const crosshairBadgeRef = useRef<HTMLDivElement>(null);
  const crosshairTextRef = useRef<HTMLSpanElement>(null);
  const livePriceCtrlRef = useRef<RollingTextController | null>(null);
  const countdownCtrlRef = useRef<RollingTextController | null>(null);
  const crosshairCtrlRef = useRef<RollingTextController | null>(null);
  const legendOpenCtrlRef = useRef<RollingTextController | null>(null);
  const legendHighCtrlRef = useRef<RollingTextController | null>(null);
  const legendLowCtrlRef = useRef<RollingTextController | null>(null);
  const legendCloseCtrlRef = useRef<RollingTextController | null>(null);
  const legendChangeCtrlRef = useRef<RollingTextController | null>(null);

  // Engine instances refs
  const bufferRef = useRef<CandleDataBuffer>(new CandleDataBuffer());
  const glPipelineRef = useRef<AuroraGLPipeline | null>(null);
  const scaleRendererRef = useRef<ScaleRenderer>(new ScaleRenderer());
  const hudControllerRef = useRef<HUDController | null>(null);
  const kinematicsRef = useRef<GestureKinematicsController | null>(null);
  const candleAnimatorRef = useRef<CandleAnimator>(new CandleAnimator({ pulseDecayRate: 5.0 }));
  // Viewport dimensions & state
  const viewportRef = useRef<ViewportState | null>(null);
  const effectiveDprRef = useRef<number>(1);
  const backingDprRef = useRef<number>(1);
  const backingSizeRef = useRef({ w: 0, h: 0, plotW: 0, plotH: 0, dpr: 1 });
  const needsFullBackingClearRef = useRef<boolean>(true);
  const hudWasEmptyRef = useRef<boolean>(true);
  const placedLabelRectsRef = useRef<LabelRect[]>([]);
  const isResizingRef = useRef<boolean>(false);
  const resizeSettleTimerRef = useRef<number | null>(null);
  const chartStageRef = useRef<HTMLDivElement>(null);
  const plotLayersRef = useRef<HTMLDivElement>(null);
  const activeGlideRef = useRef<{
    axis: "x" | "y" | "xy";
    mode: "resize-track" | "compositor";
    frozenW: number;
    frozenH: number;
    frozenPlotH: number;
    frozenPriceRange?: PriceRange;
    preRenderedExact: boolean;
    durationMs?: number;
    targetTranslateX?: number;
    expectedEndW?: number;
  } | null>(null);
  const pendingDrawAfterGlideRef = useRef(false);
  const pendingCountdownAfterGlideRef = useRef(false);
  const glideSettleTimerRef = useRef<number | null>(null);
  const initialH = fitContainerHeight ? height : height + panes.length * 96;
  const dimensionsRef = useRef({ width: 800, height: initialH });
  const hasInitializedRangeRef = useRef<boolean>(false);
  const visibleBarsRef = useRef(visibleBars);
  visibleBarsRef.current = visibleBars;
  const resolvedExtraRightBars =
    extraRightBars !== undefined
      ? extraRightBars
      : Math.min(12, Math.max(6, Math.round(visibleBars * 0.08)));
  const extraRightBarsRef = useRef(resolvedExtraRightBars);
  extraRightBarsRef.current = resolvedExtraRightBars;
  const prevCountRef = useRef<number>(0);
  const prevRawCountRef = useRef<number>(0);
  const prevFirstBarTimeRef = useRef<number | null>(null);
  const prevBarStepRef = useRef<number | null>(null);
  const onLoadOlderCandlesRef = useRef(onLoadOlderCandles);
  onLoadOlderCandlesRef.current = onLoadOlderCandles;
  const isLoadingOlderRef = useRef(isLoadingOlder);
  isLoadingOlderRef.current = isLoadingOlder;
  const lastLoadOlderRequestTimeRef = useRef<number>(0);

  // Layout calculations (narrow viewports reclaim 7px for candles while staying legible)
  const chartTextScale = theme.textScale && theme.textScale > 0 ? theme.textScale : 1;
  const getPriceScaleWidth = useCallback(
    (w: number) => Math.round((w < 640 ? 60 : 66) * Math.max(1, chartTextScale)),
    [chartTextScale],
  );
  const timeScaleHeight = Math.round(22 * Math.max(1, chartTextScale));
  const paneCount = panes.length;
  const panesRef = useRef(panes);
  panesRef.current = panes;
  const panesKey = panes.length === 0 ? "" : panes.map((p) => `${p.id}:${p.stretch ?? 1}`).join("|");
  const calculatedHeight = fitContainerHeight ? (dimensionsRef.current?.height || height) : height + paneCount * 96;

  const getMainPlotHeight = useCallback(
    (h: number) => {
      const totalPlotH = Math.max(10, h - timeScaleHeight);
      const currentPanes = panesRef.current;
      if (currentPanes.length === 0) return totalPlotH;
      const totalStretch = 3.2 + currentPanes.reduce((acc, p) => acc + (p.stretch ?? 1), 0);
      return Math.round((totalPlotH * 3.2) / totalStretch);
    },
    [panesKey, timeScaleHeight],
  );

  const getPaneLayouts = useCallback(
    (h: number) => {
      const currentPanes = panesRef.current;
      if (currentPanes.length === 0) return [];
      const totalPlotH = Math.max(10, h - timeScaleHeight);
      const totalStretch = 3.2 + currentPanes.reduce((acc, p) => acc + (p.stretch ?? 1), 0);
      const mainPlotH = Math.round((totalPlotH * 3.2) / totalStretch);
      const remPlotH = totalPlotH - mainPlotH;
      const subStretch = totalStretch - 3.2;

      const layouts: PaneLayout[] = [];
      let currentY = mainPlotH;

      for (let i = 0; i < currentPanes.length; i++) {
        const p = currentPanes[i]!;
        const stretch = p.stretch ?? 1;
        const pH = Math.round((remPlotH * stretch) / subStretch);
        layouts.push({
          id: p.id,
          top: currentY,
          height: pH,
          plotHeight: pH,
          isMain: false,
        });
        currentY += pH;
      }
      return layouts;
    },
    [panesKey, timeScaleHeight],
  );

  const countdownRef = useRef<string | undefined>(countdown);
  if (countdown !== undefined) {
    countdownRef.current = countdown;
  }
  const renderStateRef = useRef({
    chartStyle: props.chartStyle,
    rawCandles: props.candles,
    boxes: effectiveBoxes,
    segments: effectiveSegments,
    polylines: effectivePolylines,
    notes: userNotes,
    bands,
    lines,
    levels: effectiveLevels,
    markers,
    marks,
    panes,
    theme,
    showGrid: effectiveShowGrid,
    decimals,
    isWebGLSupported,
    countdown,
  });
  renderStateRef.current = {
    chartStyle: props.chartStyle,
    rawCandles: props.candles,
    boxes: effectiveBoxes,
    segments: effectiveSegments,
    polylines: effectivePolylines,
    notes: userNotes,
    bands,
    lines,
    levels: effectiveLevels,
    markers,
    panes,
    marks,
    theme,
    showGrid: effectiveShowGrid,
    decimals,
    isWebGLSupported,
    countdown: countdown ?? countdownRef.current,
  };
  const lastBgKeyRef = useRef<string>("");
  const lastBgRefsRef = useRef<{ bands: typeof bands; boxes: typeof boxes; theme: typeof theme } | null>(null);
  const indicatorFadeAlphaRef = useRef<number>(1);
  const indicatorFadeRafRef = useRef<number | null>(null);
  const lastOverlaySigRef = useRef<string | null>(null);
  const lastScalesKeyRef = useRef<string>("");
  const lastScalesRefsRef = useRef<{ levels: typeof levels; panes: typeof panes; theme: typeof theme } | null>(null);
  const lastHudKeyRef = useRef<string>("");
  const lastHudRefsRef = useRef<{
    drawings: ChartDrawing[];
    theme: typeof theme;
    boxes: typeof boxes;
    segments: typeof segments;
    activeDrag: ChartDrawing | null;
    draft: DrawingDraftState | null;
    measurePreview: { t1: number; p1: number; t2: number; p2: number } | null;
    snapIndicator: { x: number; y: number } | null;
    hoveredDrawing: DrawingHit | null;
  } | null>(null);
  const containerRectRef = useRef<DOMRect | null>(null);
  const lastCursorRef = useRef<string>("");
  const lastContainerBgRef = useRef<string>("");
  const pendingCrosshairRef = useRef<{ x: number | null; y: number | null } | null>(null);
  const hudRafRef = useRef<number | null>(null);
  const scaleOverlayCacheRef = useRef({
    width: -1,
    height: -1,
    liveDisplay: "",
    liveY: Number.NaN,
    liveBg: "",
    liveColor: "",
    liveShadow: "",
    cdDisplay: "",
    cdY: Number.NaN,
    cdBg: "",
    cdBorder: "",
    cdColor: "",
    crossDisplay: "",
    crossY: Number.NaN,
    crossBg: "",
    crossBorder: "",
    crossColor: "",
  });
  const cachedTimeTicksRef = useRef<{
    from: number;
    to: number;
    plotWidth: number;
    count: number;
    firstTime: number;
    penultimateTime: number;
    lastTime: number;
    ticks: TimeTick[];
  } | null>(null);


  const drawFrameRef = useRef<(includeCanvasBadges?: boolean) => void>(() => {});
  const drawHudOnlyRef = useRef<() => void>(() => {});
  const drawScalesOnlyRef = useRef<(vp: ViewportState, mainPlotH: number) => void>(() => {});
  const drawCountdownOnlyRef = useRef<() => void>(() => {});

  return {
    resolvedTheme,
    locale,
    isVi,
    isDark,
    theme,
    effectiveShowGrid,
    containerRef,
    backgroundCanvasRef,
    glCanvasRef,
    primitivesCanvasRef,
    scalesCanvasRef,
    hudCanvasRef,
    bgCtxRef,
    primitivesCtxRef,
    scalesCtxRef,
    hudCtxRef,
    timelineMarkHitsRef,
    onMarkClickRef,
    hoveredMarkInfo,
    setHoveredMarkInfo,
    hoveredMarkInfoRef,
    selectedMarkCluster,
    setSelectedMarkCluster,
    pointerDownPosRef,
    isAwayFromLive,
    setIsAwayFromLive,
    isManualYScale,
    setIsManualYScale,
    localPriceScale,
    setLocalPriceScale,
    effectivePriceScale,
    updatePriceScale,
    contextMenu,
    setContextMenu,
    resolvedDrawingKey,
    drawingToolbarOpen,
    setDrawingToolbarOpen,
    activeTool,
    setActiveTool,
    magnetMode,
    setMagnetMode,
    stayInDrawingMode,
    setStayInDrawingMode,
    hideAllDrawings,
    setHideAllDrawings,
    defaultDrawingColor,
    defaultDrawingColorRef,
    handleDefaultDrawingColorChange,
    drawings,
    setDrawings,
    drawingHistory,
    setDrawingHistory,
    drawingRedoHistory,
    setDrawingRedoHistory,
    selectedDrawingId,
    setSelectedDrawingId,
    autoEditLabelId,
    setAutoEditLabelId,
    statusMessage,
    announceStatus,
    drawingsHydratedRef,
    visibleDrawings,
    selectedDrawing,
    drawingsRef,
    visibleDrawingsRef,
    stayInDrawingModeRef,
    hideAllDrawingsRef,
    selectedDrawingIdRef,
    activeToolRef,
    magnetModeRef,
    draftRef,
    draftDownTimeRef,
    measurePreviewRef,
    isShiftMeasuringRef,
    snapIndicatorRef,
    activeDragDrawingRef,
    pendingDragCommitRef,
    hoveredDrawingRef,
    drawingHudRafRef,
    activePointerIdRef,
    cancelActiveDrawingInteractionRef,
    lastPointerClientRef,
    syncActiveDrawingFromPointerRef,
    draggingHandleRef,
    userPrimitives,
    effectiveBoxes,
    effectiveSegments,
    effectiveLevels,
    effectivePolylines,
    userNotes,
    getBgCtx,
    getPrimitivesCtx,
    getScalesCtx,
    getHudCtx,
    isWebGLSupported,
    setIsWebGLSupported,
    glCanvasKey,
    setGlCanvasKey,
    lostContextRetryRef,
    legendTitleRef,
    legendModeDotRef,
    legendOhlcContainerRef,
    ohlcPillRef,
    cornerScaleRef,
    legendTimeRef,
    legendOpenRef,
    legendHighRef,
    legendLowRef,
    legendCloseRef,
    legendChangeRef,
    scaleOverlayRef,
    livePriceBadgeRef,
    livePriceTextRef,
    countdownBadgeRef,
    countdownTextRef,
    crosshairBadgeRef,
    crosshairTextRef,
    livePriceCtrlRef,
    countdownCtrlRef,
    crosshairCtrlRef,
    legendOpenCtrlRef,
    legendHighCtrlRef,
    legendLowCtrlRef,
    legendCloseCtrlRef,
    legendChangeCtrlRef,
    bufferRef,
    glPipelineRef,
    scaleRendererRef,
    hudControllerRef,
    kinematicsRef,
    candleAnimatorRef,
    viewportRef,
    effectiveDprRef,
    backingDprRef,
    backingSizeRef,
    needsFullBackingClearRef,
    hudWasEmptyRef,
    placedLabelRectsRef,
    isResizingRef,
    resizeSettleTimerRef,
    chartStageRef,
    plotLayersRef,
    activeGlideRef,
    pendingDrawAfterGlideRef,
    pendingCountdownAfterGlideRef,
    glideSettleTimerRef,
    dimensionsRef,
    hasInitializedRangeRef,
    visibleBarsRef,
    resolvedExtraRightBars,
    extraRightBarsRef,
    prevCountRef,
    prevRawCountRef,
    prevFirstBarTimeRef,
    prevBarStepRef,
    onLoadOlderCandlesRef,
    isLoadingOlderRef,
    lastLoadOlderRequestTimeRef,
    chartTextScale,
    getPriceScaleWidth,
    timeScaleHeight,
    paneCount,
    panesRef,
    panesKey,
    calculatedHeight,
    getMainPlotHeight,
    getPaneLayouts,
    countdownRef,
    renderStateRef,
    lastBgKeyRef,
    lastBgRefsRef,
    indicatorFadeAlphaRef,
    indicatorFadeRafRef,
    lastOverlaySigRef,
    lastScalesKeyRef,
    lastScalesRefsRef,
    lastHudKeyRef,
    lastHudRefsRef,
    containerRectRef,
    lastCursorRef,
    lastContainerBgRef,
    pendingCrosshairRef,
    hudRafRef,
    scaleOverlayCacheRef,
    cachedTimeTicksRef,
    drawFrameRef,
    drawHudOnlyRef,
    drawScalesOnlyRef,
    drawCountdownOnlyRef,
  };
}

export type AuroraChartRuntime = ReturnType<typeof useAuroraChartState>;
