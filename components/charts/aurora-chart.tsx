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
import type { AuroraChartProps } from "./aurora/types";
import { CandleDataBuffer } from "./aurora/data-buffer";
import { AuroraGLPipeline } from "./aurora/gl-pipeline";
import { HUDController, type HoverData } from "./aurora/hud-controller";
import { GestureKinematicsController } from "./aurora/kinematics";
import {
  getEstimatedBarStep,
  logicalToScreenX,
  priceToScreenY,
  screenXToLogical,
  screenYToPrice,
  timeToLogical,
} from "./aurora/spatial-math";
import { CandleAnimator } from "./aurora/candle-animator";
import { beginLabelFrame, flushLabels, getLastPlacedLabelRects, reserveLabelRect, type LabelRect } from "./aurora/label-layer";
import { RollingTextController } from "./aurora/rolling-dom";
import {
  applyDrawingHandleDrag,
  cloneChartDrawing,
  computeEdgeAutoPanVelocity,
  createDefaultRiskRewardLevels,
  drawingsToPrimitives,
  filterActiveDragPrimitives,
  getDrawingHoverCursor,
  getDrawingStorageKey,
  hitTestDrawings,
  isIgnoredMouseRelease,
  isMatchingCapturedPointer,
  loadChartDrawings,
  renderDrawingHud,
  resolveAngleLockedCoords,
  saveChartDrawings,
  screenPointToChartCoords,
  snapToCandleBuffer,
  type ChartDrawing,
  type ChartDrawingTool,
  type DrawingDraftState,
  type DrawingHandleKind,
  type DrawingHit,
  type MagnetMode,
} from "./aurora/drawings";
import { AuroraDrawingToolbar } from "./aurora/drawing-toolbar";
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
} from "./aurora/primitives-renderer";
import {
  formatScaledPrice,
  generatePriceTicks,
  generateTimeTicks,
  type PriceTick,
  ScaleRenderer,
  type TimeTick,
} from "./aurora/scale-renderer";
import { getAuroraTheme, getContrastTextColor } from "./aurora/theme";
import type { PaneLayout, PriceRange, ViewportState } from "./aurora/types";
import { computeCountdownState } from "@/lib/forex/use-candle-countdown";
import {
  CHART_LAYOUT_GLIDE_END_EVENT,
  CHART_LAYOUT_GLIDE_EVENT,
  CHART_LAYOUT_GLIDE_PLAY_EVENT,
  notifyChartLayoutGlide,
  projectPriceRangeForHeight,
  type ChartLayoutGlideDetail,
} from "@/lib/terminal/layout-glide";

export function normalizeCandles(candles: TradingCandle[]): TradingCandle[] {
  if (!candles || candles.length === 0) return [];
  const n = candles.length;
  const valid: TradingCandle[] = [];
  let isSorted = true;
  let hasDuplicate = false;
  let prevTime = -Infinity;

  for (let i = 0; i < n; i++) {
    const c = candles[i];
    if (!c || !(c.time > 0)) continue;
    const clean = sanitizeOhlcValues(c.open, c.high, c.low, c.close);
    if (!clean) continue;
    const time = toUnixSeconds(c.time);
    const item =
      time === c.time &&
        clean.open === c.open &&
        clean.high === c.high &&
        clean.low === c.low &&
        clean.close === c.close
        ? c
        : { ...c, time, ...clean };
    if (time <= prevTime) {
      if (time === prevTime) hasDuplicate = true;
      else isSorted = false;
    }
    prevTime = time;
    valid.push(item);
  }

  if (valid.length <= 1) return valid;

  let deduped = valid;
  if (!isSorted) {
    valid.sort((a, b) => a.time - b.time);
    hasDuplicate = true;
  }

  if (hasDuplicate) {
    const d: TradingCandle[] = [];
    for (let i = 0; i < valid.length; i++) {
      const row = valid[i]!;
      if (d.length > 0 && d[d.length - 1]!.time === row.time) {
        d[d.length - 1] = row;
      } else {
        d.push(row);
      }
    }
    deduped = d;
  }

  if (deduped.length <= 1) return deduped;

  const deltas: number[] = [];
  for (let i = 1; i < Math.min(deduped.length, 50); i++) {
    const d = deduped[i]!.time - deduped[i - 1]!.time;
    if (d > 0) deltas.push(d);
  }
  deltas.sort((a, b) => a - b);
  const medianStep = deltas.length > 0 ? deltas[Math.floor(deltas.length / 2)]! : 60;
  const minStep = Math.max(30, Math.floor(medianStep * 0.70));

  let hasViolation = false;
  for (let i = 1; i < deduped.length; i++) {
    if (deduped[i]!.time - deduped[i - 1]!.time < minStep) {
      hasViolation = true;
      break;
    }
  }
  if (!hasViolation) return deduped;

  const filtered: TradingCandle[] = [];
  for (const c of deduped) {
    if (filtered.length === 0) {
      filtered.push(c);
      continue;
    }
    const prev = filtered[filtered.length - 1]!;
    if (c.time - prev.time >= minStep) {
      filtered.push(c);
    } else {
      const prevRange = prev.high - prev.low;
      const currRange = c.high - c.low;
      if (currRange > prevRange) {
        filtered[filtered.length - 1] = c;
      }
    }
  }
  return filtered;
}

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
  onReplayFromTime,
  showLatestOhlcLegend = true,
}: AuroraChartProps) {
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
      deltaPx: drawingToolbarOpen ? -34 : 34,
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
  const [magnetMode, setMagnetMode] = useState<MagnetMode>("off");
  const [stayInDrawingMode, setStayInDrawingMode] = useState(false);
  const [hideAllDrawings, setHideAllDrawings] = useState(false);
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
  const stayInDrawingModeRef = useRef(stayInDrawingMode);
  stayInDrawingModeRef.current = stayInDrawingMode;
  const hideAllDrawingsRef = useRef(hideAllDrawings);
  hideAllDrawingsRef.current = hideAllDrawings;
  const selectedDrawingIdRef = useRef(selectedDrawingId);
  selectedDrawingIdRef.current = selectedDrawingId;
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const magnetModeRef = useRef(magnetMode);
  magnetModeRef.current = magnetMode;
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
    boxes: effectiveBoxes,
    segments: effectiveSegments,
    polylines,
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
    boxes: effectiveBoxes,
    segments: effectiveSegments,
    polylines,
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

  const getCachedTimeTicks = useCallback((vp: ViewportState, times: Float64Array): TimeTick[] => {
    const count = times.length;
    const firstTime = count > 0 ? times[0]! : 0;
    const penultimateTime = count > 1 ? times[count - 2]! : 0;
    const lastTime = count > 0 ? times[count - 1]! : 0;
    const cached = cachedTimeTicksRef.current;
    if (
      cached &&
      cached.from === vp.logicalRange.from &&
      cached.to === vp.logicalRange.to &&
      cached.plotWidth === vp.dimensions.plotWidth &&
      cached.count === count &&
      cached.firstTime === firstTime &&
      cached.penultimateTime === penultimateTime &&
      cached.lastTime === lastTime
    ) {
      return cached.ticks;
    }
    const ticks = generateTimeTicks(vp.logicalRange, times, vp.dimensions.plotWidth);
    cachedTimeTicksRef.current = {
      from: vp.logicalRange.from,
      to: vp.logicalRange.to,
      plotWidth: vp.dimensions.plotWidth,
      count,
      firstTime,
      penultimateTime,
      lastTime,
      ticks,
    };
    return ticks;
  }, []);

  const setContainerCursor = useCallback((cursor: string) => {
    const el = containerRef.current;
    if (el && lastCursorRef.current !== cursor) {
      lastCursorRef.current = cursor;
      el.style.cursor = cursor;
    }
  }, []);

  const syncScaleOverlay = useCallback(
    (vp: ViewportState, totalPlotH: number) => {
      const overlay = scaleOverlayRef.current;
      if (!overlay) return;

      const cache = scaleOverlayCacheRef.current;
      const { priceScaleWidth } = vp.dimensions;
      if (cache.width !== priceScaleWidth) {
        cache.width = priceScaleWidth;
        overlay.style.width = `${priceScaleWidth}px`;
      }
      if (cache.height !== totalPlotH) {
        cache.height = totalPlotH;
        overlay.style.height = `${totalPlotH}px`;
      }

      const {
        theme: currentTheme,
        decimals: currentDecimals,
        countdown: currentCountdown,
      } = renderStateRef.current;
      const isDarkTheme = currentTheme.isDark !== false;
      const scaleMode = vp.priceScale?.mode;
      const basePrice = vp.basePrice;

      const layout = bufferRef.current.getLayout();
      const lastCandle = layout.count > 0 ? bufferRef.current.getCandle(layout.count - 1) : null;
      const lastPrice = lastCandle ? lastCandle.close : null;
      const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;

      const targetState = candleAnimatorRef.current.getTarget();
      const rollingLastPrice =
        lastCandle && targetState.time > 0 && targetState.time === lastCandle.time
          ? targetState.close
          : lastPrice;

      const liveBadge = livePriceBadgeRef.current;
      const liveTextEl = livePriceTextRef.current;
      const cdBadge = countdownBadgeRef.current;
      const cdTextEl = countdownTextRef.current;

      if (liveBadge && liveTextEl) {
        if (lastPrice != null && Number.isFinite(lastPrice)) {
          const y = priceToScreenY(lastPrice, vp.priceRange, totalPlotH);
          if (y >= 0 && y <= totalPlotH) {
            const badgeColor = isLastBull
              ? (currentTheme.livePriceBull ?? currentTheme.bull)
              : (currentTheme.livePriceBear ?? currentTheme.bear);
            const badgeTextColor = getContrastTextColor(badgeColor);
            const liveY = Math.round(y - 9);
            const liveShadow = "none";

            if (cache.liveDisplay !== "flex") {
              cache.liveDisplay = "flex";
              liveBadge.style.display = "flex";
            }
            if (cache.liveY !== liveY) {
              cache.liveY = liveY;
              liveBadge.style.transform = `translate3d(0, ${liveY}px, 0)`;
            }
            if (cache.liveBg !== badgeColor) {
              cache.liveBg = badgeColor;
              liveBadge.style.backgroundColor = badgeColor;
            }
            if (cache.liveColor !== badgeTextColor) {
              cache.liveColor = badgeTextColor;
              liveBadge.style.color = badgeTextColor;
            }
            if (cache.liveShadow !== liveShadow) {
              cache.liveShadow = liveShadow;
              liveBadge.style.boxShadow = liveShadow;
            }

            if (!livePriceCtrlRef.current) {
              livePriceCtrlRef.current = new RollingTextController(liveTextEl, 120);
            }
            const priceText = formatScaledPrice(
              rollingLastPrice ?? lastPrice,
              currentDecimals,
              scaleMode,
              basePrice,
            );
            livePriceCtrlRef.current.setValue(priceText, "number");

            if (cdBadge && cdTextEl) {
              if (currentCountdown && y + 26 <= totalPlotH) {
                const cdY = Math.round(y + 10);
                const cdBg = isDarkTheme ? "rgba(15, 23, 42, 0.92)" : currentTheme.badgeBg;
                const cdColor = isDarkTheme ? "#e2e8f0" : currentTheme.badgeText;

                if (cache.cdDisplay !== "flex") {
                  cache.cdDisplay = "flex";
                  cdBadge.style.display = "flex";
                }
                if (cache.cdY !== cdY) {
                  cache.cdY = cdY;
                  cdBadge.style.transform = `translate3d(0, ${cdY}px, 0)`;
                }
                if (cache.cdBg !== cdBg) {
                  cache.cdBg = cdBg;
                  cdBadge.style.backgroundColor = cdBg;
                }
                if (cache.cdBorder !== badgeColor) {
                  cache.cdBorder = badgeColor;
                  cdBadge.style.borderColor = badgeColor;
                }
                if (cache.cdColor !== cdColor) {
                  cache.cdColor = cdColor;
                  cdBadge.style.color = cdColor;
                }

                if (!countdownCtrlRef.current) {
                  countdownCtrlRef.current = new RollingTextController(cdTextEl, 180);
                }
                countdownCtrlRef.current.setValue(currentCountdown, "time");
              } else if (cache.cdDisplay !== "none") {
                cache.cdDisplay = "none";
                cdBadge.style.display = "none";
              }
            }
          } else {
            if (cache.liveDisplay !== "none") {
              cache.liveDisplay = "none";
              liveBadge.style.display = "none";
            }
            if (cdBadge && cache.cdDisplay !== "none") {
              cache.cdDisplay = "none";
              cdBadge.style.display = "none";
            }
          }
        } else {
          if (cache.liveDisplay !== "none") {
            cache.liveDisplay = "none";
            liveBadge.style.display = "none";
          }
          if (cdBadge && cache.cdDisplay !== "none") {
            cache.cdDisplay = "none";
            cdBadge.style.display = "none";
          }
        }
      }

      const crosshairPrice = hudControllerRef.current?.getHoverPrice() ?? null;
      const crossBadge = crosshairBadgeRef.current;
      const crossTextEl = crosshairTextRef.current;
      if (crossBadge && crossTextEl) {
        if (crosshairPrice != null && Number.isFinite(crosshairPrice)) {
          const crossYRaw = priceToScreenY(crosshairPrice, vp.priceRange, totalPlotH);
          if (crossYRaw >= 0 && crossYRaw <= totalPlotH) {
            const crossY = Math.round(crossYRaw - 9);
            if (cache.crossDisplay !== "flex") {
              cache.crossDisplay = "flex";
              crossBadge.style.display = "flex";
            }
            if (cache.crossY !== crossY) {
              cache.crossY = crossY;
              crossBadge.style.transform = `translate3d(0, ${crossY}px, 0)`;
            }
            if (cache.crossBg !== currentTheme.badgeBg) {
              cache.crossBg = currentTheme.badgeBg;
              crossBadge.style.backgroundColor = currentTheme.badgeBg;
            }
            if (cache.crossBorder !== currentTheme.border) {
              cache.crossBorder = currentTheme.border;
              crossBadge.style.borderColor = currentTheme.border;
            }
            if (cache.crossColor !== currentTheme.badgeText) {
              cache.crossColor = currentTheme.badgeText;
              crossBadge.style.color = currentTheme.badgeText;
            }

            if (!crosshairCtrlRef.current) {
              crosshairCtrlRef.current = new RollingTextController(crossTextEl, 0);
            }
            const crossText = formatScaledPrice(
              crosshairPrice,
              currentDecimals,
              scaleMode,
              basePrice,
            );
            crosshairCtrlRef.current.setValue(crossText, "number");
          } else if (cache.crossDisplay !== "none") {
            cache.crossDisplay = "none";
            crossBadge.style.display = "none";
          }
        } else if (cache.crossDisplay !== "none") {
          cache.crossDisplay = "none";
          crossBadge.style.display = "none";
        }
      }
    },
    [],
  );

  const applyCrosshairPosition = useCallback((screenX: number | null, screenY: number | null) => {
    if (!hudControllerRef.current || !viewportRef.current) return;
    const layout = bufferRef.current.getLayout();
    hudControllerRef.current.setPointerPosition(
      screenX,
      screenY,
      viewportRef.current,
      layout.buffer,
      layout.count,
      layout.times,
    );
    // Hit test timeline marks lane
    const hits = timelineMarkHitsRef.current;
    if (hits.length > 0 && screenX != null && screenY != null) {
      let foundHit: RenderedTimelineMarkHit | null = null;
      for (let i = 0; i < hits.length; i++) {
        const h = hits[i]!;
        if (Math.hypot(screenX - h.x, screenY - h.y) <= h.radius + 6) {
          foundHit = h;
          break;
        }
      }
      if (foundHit) {
        const prev = hoveredMarkInfoRef.current;
        if (
          !prev ||
          prev.x !== foundHit.x ||
          prev.y !== foundHit.y ||
          prev.marks !== foundHit.marks
        ) {
          setHoveredMarkInfo({
            marks: foundHit.marks,
            x: foundHit.x,
            y: foundHit.y,
          });
        }
      } else if (hoveredMarkInfoRef.current) {
        setHoveredMarkInfo(null);
      }
    } else if (hoveredMarkInfoRef.current) {
      setHoveredMarkInfo(null);
    }
  }, []);

  // Redraw full frame
  const drawFrame = useCallback((includeCanvasBadges = false) => {
    if (activeGlideRef.current) {
      pendingDrawAfterGlideRef.current = true;
      return;
    }
    if (hudRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(hudRafRef.current);
      hudRafRef.current = null;
    }
    if (drawingHudRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(drawingHudRafRef.current);
      drawingHudRafRef.current = null;
    }
    if (pendingCrosshairRef.current) {
      const pending = pendingCrosshairRef.current;
      pendingCrosshairRef.current = null;
      applyCrosshairPosition(pending.x, pending.y);
    }

    const vp = viewportRef.current;
    if (!vp) return;

    const {
      boxes,
      segments,
      polylines,
      bands,
      lines,
      levels,
      markers,
      panes,
      marks,
      theme,
      showGrid: currentShowGrid,
      decimals,
      isWebGLSupported,
      countdown,
    } = renderStateRef.current;

    const activeDrag = activeDragDrawingRef.current;
    const filterDrawings = pendingDragCommitRef.current?.originalDrawing
      ? [pendingDragCommitRef.current.originalDrawing]
      : visibleDrawingsRef.current;
    const {
      boxes: frameBoxes,
      segments: frameSegments,
      levels: frameLevels,
    } = filterActiveDragPrimitives(
      boxes,
      segments,
      levels,
      activeDrag,
      filterDrawings,
      decimals,
      theme.isDark,
    );

    const dpr = backingDprRef.current;
    const canvasDpr = backingDprRef.current;
    const { plotWidth } = vp.dimensions;
    const currentH = dimensionsRef.current.height;
    const totalPlotH = getMainPlotHeight(currentH);
    const paneLayouts = getPaneLayouts(currentH);
    const buffer = bufferRef.current;
    const layout = buffer.getLayout();
    const isInteracting = Boolean(kinematicsRef.current?.isInteracting());
    const isFastPass = isInteracting || isResizingRef.current;

    if (containerRef.current && lastContainerBgRef.current !== theme.background) {
      lastContainerBgRef.current = theme.background;
      containerRef.current.style.backgroundColor = theme.background;
    }
    if (ohlcPillRef.current) {
      ohlcPillRef.current.style.backgroundColor = colorToRgba(
        theme.background,
        theme.isDark ? 0.78 : 0.94,
      );
      ohlcPillRef.current.style.color = theme.text;
    }
    if (cornerScaleRef.current) {
      cornerScaleRef.current.style.backgroundColor = theme.scaleBackground;
      cornerScaleRef.current.style.borderColor = theme.border;
      cornerScaleRef.current.style.color = theme.scaleText;
    }

    const candleSpacing = Math.max(0.5, plotWidth / Math.max(1, vp.logicalRange.to - vp.logicalRange.from));
    const candleWidth = candleSpacing >= 3 ? Math.max(2, candleSpacing * 0.72) : Math.max(1, candleSpacing * 0.78);
    const isZoomedOutLineMode = shouldRenderZoomedOutLineChart(candleSpacing);

    // 1. Render Candlesticks (or clear WebGL canvas when zoomed out into Line Chart LOD mode)
    const glPipeline = glPipelineRef.current;
    if (isWebGLSupported && glPipeline) {
      if (isZoomedOutLineMode) {
        glPipeline.clear(plotWidth, totalPlotH, dpr);
      } else {
        glPipeline.render({
          logicalRange: vp.logicalRange,
          priceRange: vp.priceRange,
          plotWidth,
          plotHeight: totalPlotH,
          dpr,
          candleWidth,
          wickWidth: 1.0,
          cornerRadius: (theme.borderWidth ?? 0) > 0 ? 0.0 : 1.5,
          borderWidth: theme.borderWidth ?? 0,
          theme,
        });
      }
    }

    // Compute axis ticks once per frame and share between grid and axes
    let sharedPriceTicks: PriceTick[] | undefined;
    let sharedTimeTicks: TimeTick[] | undefined;
    const fullClear = isResizingRef.current || needsFullBackingClearRef.current;
    const clearW = fullClear
      ? Math.max(vp.dimensions.width, dimensionsRef.current.width, backingSizeRef.current.w)
      : vp.dimensions.width;
    const clearH = fullClear
      ? Math.max(vp.dimensions.height, dimensionsRef.current.height, backingSizeRef.current.h)
      : vp.dimensions.height;

    // 0. Render Background Canvas (Grid, Bands/Clouds, Box Background Fills) on z-[0]
    // Skip expensive full-canvas clear + grid/band/box redraw on live ticks when viewport/bg inputs are unchanged
    const overlayAlpha = indicatorFadeAlphaRef.current;
    const quantizedOverlayAlpha = overlayAlpha < 0.999 ? Math.round(overlayAlpha * 100) : 100;
    const bgCanvas = backgroundCanvasRef.current;
    if (bgCanvas) {
      const bgKey = `${vp.logicalRange.from.toFixed(4)}|${vp.logicalRange.to.toFixed(4)}|${vp.priceRange.min}|${vp.priceRange.max}|${vp.dimensions.width}|${vp.dimensions.height}|${canvasDpr}|${totalPlotH}|${decimals}|${layout.count}|${isFastPass ? 1 : 0}|${currentShowGrid ? 1 : 0}|${activeDrag?.id ?? ""}|${quantizedOverlayAlpha}`;
      const prevBgRefs = lastBgRefsRef.current;
      const bgRefsSame =
        prevBgRefs !== null &&
        prevBgRefs.bands === bands &&
        prevBgRefs.boxes === boxes &&
        prevBgRefs.theme === theme;
      if (fullClear || bgKey !== lastBgKeyRef.current || !bgRefsSame) {
        const bgCtx = getBgCtx();
        if (bgCtx) {
          bgCtx.save();
          bgCtx.scale(canvasDpr, canvasDpr);
          bgCtx.clearRect(0, 0, clearW, clearH);

          sharedPriceTicks = generatePriceTicks(vp.priceRange, totalPlotH, decimals);
          sharedTimeTicks = getCachedTimeTicks(vp, layout.times);

          // Grid
          if (currentShowGrid) {
            renderGrid(
              bgCtx,
              vp,
              theme,
              sharedPriceTicks.map((t) => t.price),
              sharedTimeTicks,
              totalPlotH,
            );
          }

          if (overlayAlpha < 0.999) {
            bgCtx.save();
            bgCtx.globalAlpha = overlayAlpha;
          }

          // Bands / Clouds (Linefill)
          renderBands(bgCtx, bands, vp, layout.times, totalPlotH, {
            fastPass: isFastPass,
            isDark: theme.isDark !== false,
          });

          // SMC Boxes (Fill pass behind candles)
          renderBoxes(bgCtx, frameBoxes, vp, layout.times, totalPlotH, "fill", {
            fastPass: isFastPass,
            isDark: theme.isDark !== false,
          });

          if (overlayAlpha < 0.999) {
            bgCtx.restore();
          }

          bgCtx.restore();
          lastBgKeyRef.current = bgKey;
          lastBgRefsRef.current = { bands, boxes, theme };
        }
      }
    }

    // 2. Render Primitives Canvas (Overlays, Lines, Levels, Live Price Line) on z-[2]
    const primCanvas = primitivesCanvasRef.current;
    if (primCanvas) {
      const ctx = getPrimitivesCtx();
      if (ctx) {
        ctx.save();
        ctx.scale(canvasDpr, canvasDpr);
        ctx.clearRect(0, 0, clearW, clearH);

        // Zoomed-out Line Chart LOD or Fallback Candles if WebGL2 is unavailable
        if (isZoomedOutLineMode) {
          renderZoomedOutLineChart(
            ctx,
            layout.buffer,
            layout.count,
            vp,
            theme,
            totalPlotH,
            { fastPass: isFastPass },
          );
        } else if (!isWebGLSupported || !glPipeline) {
          renderFallbackCandles(
            ctx,
            layout.buffer,
            layout.count,
            vp,
            theme,
            candleWidth,
            totalPlotH,
          );
        }

        // Labels from every renderer are queued, then collision-resolved in one flush
        beginLabelFrame();
        // Tier 9: protect top-left OHLC HUD and bottom timeline rail
        reserveLabelRect({
          x: 4,
          y: 2,
          w: Math.min(Math.round(plotWidth * 0.56), 340),
          h: 24,
        });
        const hasMarksRail = Boolean(marks && marks.length > 0);
        if (hasMarksRail) {
          reserveLabelRect({ x: 0, y: Math.max(0, totalPlotH - 28), w: plotWidth, h: 28 });
        }

        if (overlayAlpha < 0.999) {
          ctx.save();
          ctx.globalAlpha = overlayAlpha;
        }

        // SMC Boxes (Overlay pass: borders, midlines, labels)
        const reservePositionLane = frameSegments.some(
          (s) => s.labelLane === "position" || Boolean(s.id?.startsWith("pos-")),
        );
        renderBoxes(ctx, frameBoxes, vp, layout.times, totalPlotH, "overlay", {
          reservePositionLane,
          fastPass: isFastPass,
          isDark: theme.isDark !== false,
          textScale: theme.textScale,
        });

        // Indicator Lines
        renderLines(ctx, lines, vp, layout.times, totalPlotH, {
          fastPass: isFastPass,
          isDark: theme.isDark !== false,
        });

        // Polylines (Zigzag swings)
        renderPolylines(ctx, polylines, vp, layout.times, totalPlotH);

        // Segments (BOS, CHoCH, MSS displacement arrows, Liquidity rays)
        renderSegments(ctx, frameSegments, vp, layout.times, totalPlotH, theme, {
          fastPass: isFastPass,
        });

        if (overlayAlpha < 0.999) {
          ctx.restore();
        }

        // Live Price Line (dashed line connecting current candle to right price scale)
        const lastCandle = layout.count > 0 ? buffer.getCandle(layout.count - 1) : null;
        const lastPrice = lastCandle ? lastCandle.close : null;
        const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;
        const isLiveTickAnimating = candleAnimatorRef.current.isCurrentlyAnimating();
        renderLivePriceLine(
          ctx,
          vp,
          theme,
          lastPrice,
          isLastBull,
          layout.count - 1,
          totalPlotH,
          candleAnimatorRef.current.getPulse(),
          isFastPass || isLiveTickAnimating,
        );

        if (overlayAlpha < 0.999) {
          ctx.save();
          ctx.globalAlpha = overlayAlpha;
        }

        renderLevels(ctx, frameLevels, vp, theme, totalPlotH);

        // Markers
        renderMarkers(ctx, markers, vp, layout.times, totalPlotH, buffer, theme);

        flushLabels(ctx, plotWidth, totalPlotH);
        placedLabelRectsRef.current = getLastPlacedLabelRects();

        if (overlayAlpha < 0.999) {
          ctx.restore();
        }

        // Timeline Marks Lane (Vela-style Economic News, MT5 executions, Prop resets)
        timelineMarkHitsRef.current = renderTimelineMarks(
          ctx,
          marks,
          vp,
          layout.times,
          totalPlotH,
          theme,
          { fastPass: isFastPass },
        );

        // Sub-panes (RSI, ATR, Histograms)
        renderSubPanes(ctx, panes, paneLayouts, vp, layout.times, theme);

        ctx.restore();
      }
    }

    // 3. Render Scales (Right Price & Bottom Time axes)
    const scalesCanvas = scalesCanvasRef.current;
    if (scalesCanvas) {
      const crosshairLogical = hudControllerRef.current?.getHoverLogical() ?? null;
      const crosshairX = hudControllerRef.current?.getCrosshairX() ?? null;
      const useDomOverlay = !includeCanvasBadges && Boolean(scaleOverlayRef.current);
      const firstTime = layout.count > 0 ? (layout.times[0] ?? 0) : 0;
      const lastTime = layout.count > 0 ? (layout.times[layout.count - 1] ?? 0) : 0;
      const scalesKey = `${vp.logicalRange.from.toFixed(4)}|${vp.logicalRange.to.toFixed(4)}|${vp.priceRange.min}|${vp.priceRange.max}|${vp.priceScale?.mode ?? ""}|${vp.priceScale?.invertScale ? 1 : 0}|${vp.basePrice ?? ""}|${vp.dimensions.width}|${vp.dimensions.height}|${vp.dimensions.priceScaleWidth}|${canvasDpr}|${totalPlotH}|${decimals}|${layout.count}|${firstTime}|${lastTime}|${crosshairLogical ?? ""}|${crosshairX ?? ""}|${activeDrag?.id ?? ""}`;
      const prevScalesRefs = lastScalesRefsRef.current;
      const scalesRefsSame =
        prevScalesRefs !== null &&
        prevScalesRefs.levels === frameLevels &&
        prevScalesRefs.panes === panes &&
        prevScalesRefs.theme === theme;

      if (!fullClear && useDomOverlay && scalesKey === lastScalesKeyRef.current && scalesRefsSame) {
        syncScaleOverlay(vp, totalPlotH);
      } else {
        const ctx = getScalesCtx();
        if (ctx) {
          ctx.save();
          ctx.scale(canvasDpr, canvasDpr);
          ctx.clearRect(0, 0, clearW, clearH);

          const lastCandle = layout.count > 0 ? buffer.getCandle(layout.count - 1) : null;
          const lastPrice = lastCandle ? lastCandle.close : null;
          const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;
          const crosshairPrice = hudControllerRef.current?.getHoverPrice() ?? null;
          scaleRendererRef.current.renderPriceScale(
            ctx,
            vp,
            theme,
            decimals,
            lastPrice,
            isLastBull,
            crosshairPrice,
            frameLevels,
            countdown,
            candleAnimatorRef.current.getPulse(),
            useDomOverlay
              ? { skipLivePriceBadge: true, skipCrosshairBadge: true, precomputedTicks: sharedPriceTicks }
              : { precomputedTicks: sharedPriceTicks },
          );
          if (useDomOverlay) {
            syncScaleOverlay(vp, totalPlotH);
          }

          scaleRendererRef.current.renderSubPanePriceScales(
            ctx,
            vp,
            panes,
            paneLayouts,
            theme,
          );

          scaleRendererRef.current.renderTimeScale(
            ctx,
            vp,
            layout.times,
            theme,
            crosshairLogical,
            crosshairX,
            sharedTimeTicks ?? getCachedTimeTicks(vp, layout.times),
          );

          ctx.restore();
          if (useDomOverlay) {
            lastScalesKeyRef.current = scalesKey;
            lastScalesRefsRef.current = { levels: frameLevels, panes, theme };
          } else {
            lastScalesKeyRef.current = "";
          }
        }
      }
    }

    // 4. Render HUD & Crosshair lines (skip clearing/drawing when HUD is completely empty or unchanged)
    const hudCanvas = hudCanvasRef.current;
    const hud = hudControllerRef.current;
    if (hudCanvas && hud) {
      const crosshairX = hud.getCrosshairX();
      const hoverPrice = hud.getHoverPrice();
      const syncedTime = hud.getSyncedTime();
      const currentDrawings = visibleDrawingsRef.current;
      const currentSelectedId = selectedDrawingIdRef.current;
      const currentDraft = draftRef.current;
      const currentMeasure = measurePreviewRef.current;
      const currentSnap = snapIndicatorRef.current;
      const currentHovered = hoveredDrawingRef.current;

      const hasHudContent = Boolean(
        crosshairX != null ||
        hoverPrice != null ||
        syncedTime != null ||
        currentDrawings.length > 0 ||
        activeDrag ||
        currentDraft ||
        currentMeasure ||
        currentSnap,
      );
      const hudKey = hasHudContent
        ? `${vp.logicalRange.from.toFixed(4)}|${vp.logicalRange.to.toFixed(4)}|${vp.priceRange.min}|${vp.priceRange.max}|${vp.dimensions.width}|${vp.dimensions.height}|${canvasDpr}|${totalPlotH}|${decimals}|${crosshairX ?? ""}|${hoverPrice ?? ""}|${syncedTime ?? ""}|${currentSelectedId ?? ""}`
        : "";
      const prevHudRefs = lastHudRefsRef.current;
      const hudRefsSame =
        prevHudRefs !== null &&
        prevHudRefs.drawings === currentDrawings &&
        prevHudRefs.theme === theme &&
        prevHudRefs.boxes === frameBoxes &&
        prevHudRefs.segments === frameSegments &&
        prevHudRefs.activeDrag === activeDrag &&
        prevHudRefs.draft === currentDraft &&
        prevHudRefs.measurePreview === currentMeasure &&
        prevHudRefs.snapIndicator === currentSnap &&
        prevHudRefs.hoveredDrawing === currentHovered;

      const skipHudDraw =
        !fullClear &&
        hasHudContent &&
        hudKey === lastHudKeyRef.current &&
        hudRefsSame;

      if (!skipHudDraw && (hasHudContent || !hudWasEmptyRef.current || fullClear)) {
        const ctx = getHudCtx();
        if (ctx) {
          ctx.save();
          ctx.scale(canvasDpr, canvasDpr);
          ctx.clearRect(0, 0, clearW, clearH);
          if (hasHudContent) {
            hud.render(
              ctx,
              vp,
              theme,
              layout.times,
              layout.buffer,
              layout.count,
              frameBoxes,
              totalPlotH,
              frameSegments,
              placedLabelRectsRef.current,
            );
            renderDrawingHud(ctx, {
              viewport: vp,
              times: layout.times,
              plotHeight: totalPlotH,
              decimals,
              theme,
              drawings: currentDrawings,
              selectedDrawingId: currentSelectedId,
              liveDragDrawing: activeDrag,
              hoveredDrawing: currentHovered,
              draft: currentDraft,
              measurePreview: currentMeasure,
              snapIndicator: currentSnap,
            });
            lastHudKeyRef.current = hudKey;
            lastHudRefsRef.current = {
              drawings: currentDrawings,
              theme,
              boxes: frameBoxes,
              segments: frameSegments,
              activeDrag,
              draft: currentDraft,
              measurePreview: currentMeasure,
              snapIndicator: currentSnap,
              hoveredDrawing: currentHovered,
            };
          } else {
            lastHudKeyRef.current = "";
            lastHudRefsRef.current = null;
          }
          ctx.restore();
          hudWasEmptyRef.current = !hasHudContent;
        }
      }
    }

    if (!isResizingRef.current) {
      needsFullBackingClearRef.current = false;
    }
  }, [applyCrosshairPosition, getCachedTimeTicks, getMainPlotHeight, getPaneLayouts, syncScaleOverlay]);

  const drawFrameRef = useRef(drawFrame);
  drawFrameRef.current = drawFrame;

  const overlayRevealSig = useMemo(
    () =>
      `${effectiveBoxes.length}|${lines.map((l) => l.key).join(",")}|${effectiveSegments.length}|${bands.length}|${effectiveBoxes[0]?.id ?? ""}|${effectiveSegments[0]?.id ?? ""}`,
    [effectiveBoxes, lines, effectiveSegments, bands],
  );

  useEffect(() => {
    if (lastOverlaySigRef.current === null) {
      lastOverlaySigRef.current = overlayRevealSig;
      return;
    }
    if (lastOverlaySigRef.current === overlayRevealSig) return;
    lastOverlaySigRef.current = overlayRevealSig;

    const reducedMotion =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (reducedMotion || typeof requestAnimationFrame === "undefined" || typeof performance === "undefined") {
      indicatorFadeAlphaRef.current = 1;
      drawFrameRef.current();
      return;
    }

    if (indicatorFadeRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(indicatorFadeRafRef.current);
    }

    const startTime = performance.now();
    const durationMs = 180;
    indicatorFadeAlphaRef.current = 0.18;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - (1 - t) * (1 - t) * (1 - t);
      indicatorFadeAlphaRef.current = 0.18 + 0.82 * eased;
      drawFrameRef.current();
      if (t < 1) {
        indicatorFadeRafRef.current = requestAnimationFrame(step);
      } else {
        indicatorFadeAlphaRef.current = 1;
        indicatorFadeRafRef.current = null;
      }
    };
    indicatorFadeRafRef.current = requestAnimationFrame(step);

    return () => {
      if (indicatorFadeRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(indicatorFadeRafRef.current);
        indicatorFadeRafRef.current = null;
      }
    };
  }, [overlayRevealSig]);

  // Redraw chart synchronously on theme or grid change so View Transitions capture the new canvas frame immediately
  useIsomorphicLayoutEffect(() => {
    drawFrameRef.current();
  }, [theme, effectiveShowGrid]);

  // Redraw primitives whenever visual/overlay props update without re-attaching kinematics
  // (`candles` updates are handled separately with O(1) same-bar fast path below)
  useEffect(() => {
    if (
      pendingDragCommitRef.current &&
      drawingsRef.current === pendingDragCommitRef.current.expectedDrawings
    ) {
      pendingDragCommitRef.current = null;
      activeDragDrawingRef.current = null;
    }
    drawFrame();
  }, [effectiveBoxes, lines, effectiveLevels, markers, effectiveSegments, polylines, bands, panes, marks, decimals, effectivePriceScale, selectedDrawingId, drawFrame]);

  // Fast HUD-only redraw on mousemove (does NOT redraw WebGL or primitives)
  const drawHudOnly = useCallback(() => {
    if (activeGlideRef.current) {
      pendingDrawAfterGlideRef.current = true;
      return;
    }
    if (hudRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(hudRafRef.current);
      hudRafRef.current = null;
    }
    if (drawingHudRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(drawingHudRafRef.current);
      drawingHudRafRef.current = null;
    }
    if (pendingCrosshairRef.current) {
      const pending = pendingCrosshairRef.current;
      pendingCrosshairRef.current = null;
      applyCrosshairPosition(pending.x, pending.y);
    }
    const vp = viewportRef.current;
    if (!vp) return;
    const hudCanvas = hudCanvasRef.current;
    if (!hudCanvas || !hudControllerRef.current) return;
    const dpr = backingDprRef.current;
    const layout = bufferRef.current.getLayout();
    const currentH = dimensionsRef.current.height;
    const totalPlotH = getMainPlotHeight(currentH);
    const paneLayouts = getPaneLayouts(currentH);
    const {
      theme: currentTheme,
      decimals: currentDecimals,
      levels: currentLevels,
      countdown: currentCountdown,
      panes: currentPanes,
      boxes: currentBoxes,
      segments: currentSegments,
    } = renderStateRef.current;

    const activeDrag = activeDragDrawingRef.current;
    const filterDrawings = pendingDragCommitRef.current?.originalDrawing
      ? [pendingDragCommitRef.current.originalDrawing]
      : visibleDrawingsRef.current;
    const {
      boxes: frameBoxes,
      segments: frameSegments,
      levels: frameLevels,
    } = filterActiveDragPrimitives(
      currentBoxes,
      currentSegments,
      currentLevels,
      activeDrag,
      filterDrawings,
      currentDecimals,
      currentTheme.isDark,
    );

    // 1. Draw HUD crosshairs (recomputes synced X/legend if driven by remote crosshairBus)
    const ctx = getHudCtx();
    if (ctx) {
      hudWasEmptyRef.current = false;
      lastHudKeyRef.current = "";
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, vp.dimensions.width, vp.dimensions.height);
      hudControllerRef.current.render(
        ctx,
        vp,
        currentTheme,
        layout.times,
        layout.buffer,
        layout.count,
        frameBoxes,
        totalPlotH,
        frameSegments,
        placedLabelRectsRef.current,
      );
      renderDrawingHud(ctx, {
        viewport: vp,
        times: layout.times,
        plotHeight: totalPlotH,
        decimals: currentDecimals,
        theme: currentTheme,
        drawings: visibleDrawingsRef.current,
        selectedDrawingId: selectedDrawingIdRef.current,
        liveDragDrawing: activeDrag,
        hoveredDrawing: hoveredDrawingRef.current,
        draft: draftRef.current,
        measurePreview: measurePreviewRef.current,
        snapIndicator: snapIndicatorRef.current,
      });
      ctx.restore();
    }

    // 2. Draw Scales crosshair badges immediately (fast-path when DOM scale overlay handles price pill)
    const scalesCanvas = scalesCanvasRef.current;
    if (scalesCanvas) {
      const sCtx = getScalesCtx();
      if (sCtx) {
        lastScalesKeyRef.current = "";
        sCtx.save();
        sCtx.scale(dpr, dpr);

        const crosshairLogical = hudControllerRef.current.getHoverLogical();
        const crosshairX = hudControllerRef.current.getCrosshairX();
        const useDomOverlay = Boolean(scaleOverlayRef.current);
        const timeTicks = getCachedTimeTicks(vp, layout.times);

        if (useDomOverlay) {
          // Right price axis badges live in DOM overlay; only redraw the bottom time-scale strip
          const timeScaleTop = Math.max(vp.dimensions.plotHeight, vp.dimensions.height - vp.dimensions.timeScaleHeight);
          sCtx.clearRect(0, timeScaleTop, vp.dimensions.width, vp.dimensions.height - timeScaleTop);
          syncScaleOverlay(vp, totalPlotH);
          scaleRendererRef.current.renderTimeScale(
            sCtx,
            vp,
            layout.times,
            currentTheme,
            crosshairLogical,
            crosshairX,
            timeTicks,
          );
        } else {
          sCtx.clearRect(0, 0, vp.dimensions.width, vp.dimensions.height);

          const lastCandle = layout.count > 0 ? bufferRef.current.getCandle(layout.count - 1) : null;
          const lastPrice = lastCandle ? lastCandle.close : null;
          const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;
          const crosshairPrice = hudControllerRef.current.getHoverPrice();
          scaleRendererRef.current.renderPriceScale(
            sCtx,
            vp,
            currentTheme,
            currentDecimals,
            lastPrice,
            isLastBull,
            crosshairPrice,
            frameLevels,
            currentCountdown,
            candleAnimatorRef.current.getPulse(),
          );

          scaleRendererRef.current.renderSubPanePriceScales(
            sCtx,
            vp,
            currentPanes,
            paneLayouts,
            currentTheme,
          );

          scaleRendererRef.current.renderTimeScale(
            sCtx,
            vp,
            layout.times,
            currentTheme,
            crosshairLogical,
            crosshairX,
            timeTicks,
          );
        }

        sCtx.restore();
      }
    }
  }, [applyCrosshairPosition, getCachedTimeTicks, getMainPlotHeight, getPaneLayouts, syncScaleOverlay]);

  const drawHudOnlyRef = useRef(drawHudOnly);
  drawHudOnlyRef.current = drawHudOnly;

  const scheduleHudDraw = useCallback(() => {
    if (typeof requestAnimationFrame === "undefined") {
      drawHudOnlyRef.current();
      return;
    }
    if (drawingHudRafRef.current == null) {
      drawingHudRafRef.current = requestAnimationFrame(() => {
        drawingHudRafRef.current = null;
        drawHudOnlyRef.current();
      });
    }
  }, []);

  // Ultra-lightweight scale-axis redraw during vertical GPU layout glides (~0.3ms, skips WebGL/primitives)
  const drawScalesOnly = useCallback(
    (vp: ViewportState, mainPlotH: number) => {
      const scalesCanvas = scalesCanvasRef.current;
      if (!scalesCanvas) return;
      const sCtx = getScalesCtx();
      if (!sCtx) return;
      lastScalesKeyRef.current = "";

      const dpr = backingDprRef.current;
      const layout = bufferRef.current.getLayout();
      const paneLayouts = getPaneLayouts(vp.dimensions.height);
      const {
        theme: currentTheme,
        decimals: currentDecimals,
        levels: currentLevels,
        countdown: currentCountdown,
        panes: currentPanes,
      } = renderStateRef.current;

      sCtx.save();
      sCtx.scale(dpr, dpr);
      const clearW = Math.max(vp.dimensions.width, dimensionsRef.current.width, backingSizeRef.current.w);
      const clearH = Math.max(vp.dimensions.height, dimensionsRef.current.height, backingSizeRef.current.h);
      sCtx.clearRect(0, 0, clearW, clearH);

      const lastCandle = layout.count > 0 ? bufferRef.current.getCandle(layout.count - 1) : null;
      const lastPrice = lastCandle ? lastCandle.close : null;
      const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;
      const crosshairPrice = hudControllerRef.current?.getHoverPrice() ?? null;
      const crosshairLogical = hudControllerRef.current?.getHoverLogical() ?? null;
      const crosshairX = hudControllerRef.current?.getCrosshairX() ?? null;
      const useDomOverlay = Boolean(scaleOverlayRef.current);

      scaleRendererRef.current.renderPriceScale(
        sCtx,
        vp,
        currentTheme,
        currentDecimals,
        lastPrice,
        isLastBull,
        crosshairPrice,
        currentLevels,
        currentCountdown,
        candleAnimatorRef.current.getPulse(),
        useDomOverlay ? { skipLivePriceBadge: true, skipCrosshairBadge: true } : undefined,
      );
      if (useDomOverlay) {
        syncScaleOverlay(vp, mainPlotH);
      }

      scaleRendererRef.current.renderSubPanePriceScales(
        sCtx,
        vp,
        currentPanes,
        paneLayouts,
        currentTheme,
      );

      scaleRendererRef.current.renderTimeScale(
        sCtx,
        vp,
        layout.times,
        currentTheme,
        crosshairLogical,
        crosshairX,
        getCachedTimeTicks(vp, layout.times),
      );

      sCtx.restore();
    },
    [getCachedTimeTicks, getPaneLayouts, syncScaleOverlay],
  );
  const drawScalesOnlyRef = useRef(drawScalesOnly);
  drawScalesOnlyRef.current = drawScalesOnly;

  // Dedicated countdown-only redraw: updates only DOM overlay (0 canvas clears) or scales canvas fallback
  const drawCountdownOnly = useCallback(() => {
    if (activeGlideRef.current) {
      if (scaleOverlayRef.current) {
        pendingCountdownAfterGlideRef.current = true;
      } else {
        pendingDrawAfterGlideRef.current = true;
      }
      return;
    }
    const vp = viewportRef.current;
    if (!vp) return;
    const currentH = dimensionsRef.current.height;
    const totalPlotH = getMainPlotHeight(currentH);
    const useDomOverlay = Boolean(scaleOverlayRef.current);
    if (useDomOverlay) {
      syncScaleOverlay(vp, totalPlotH);
      return;
    }
    const scalesCanvas = scalesCanvasRef.current;
    if (!scalesCanvas) return;
    const sCtx = getScalesCtx();
    if (!sCtx) return;
    const dpr = backingDprRef.current;
    const layout = bufferRef.current.getLayout();
    const paneLayouts = getPaneLayouts(currentH);
    const {
      theme: currentTheme,
      decimals: currentDecimals,
      levels: currentLevels,
      countdown: currentCountdown,
      panes: currentPanes,
    } = renderStateRef.current;

    sCtx.save();
    sCtx.scale(dpr, dpr);
    sCtx.clearRect(0, 0, vp.dimensions.width, vp.dimensions.height);

    const lastCandle = layout.count > 0 ? bufferRef.current.getCandle(layout.count - 1) : null;
    const lastPrice = lastCandle ? lastCandle.close : null;
    const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;
    const crosshairPrice = hudControllerRef.current?.getHoverPrice() ?? null;
    const crosshairLogical = hudControllerRef.current?.getHoverLogical() ?? null;
    const crosshairX = hudControllerRef.current?.getCrosshairX() ?? null;
    scaleRendererRef.current.renderPriceScale(
      sCtx,
      vp,
      currentTheme,
      currentDecimals,
      lastPrice,
      isLastBull,
      crosshairPrice,
      currentLevels,
      currentCountdown,
      candleAnimatorRef.current.getPulse(),
      undefined,
    );

    scaleRendererRef.current.renderSubPanePriceScales(
      sCtx,
      vp,
      currentPanes,
      paneLayouts,
      currentTheme,
    );

    scaleRendererRef.current.renderTimeScale(
      sCtx,
      vp,
      layout.times,
      currentTheme,
      crosshairLogical,
      crosshairX,
      getCachedTimeTicks(vp, layout.times),
    );

    sCtx.restore();
  }, [getCachedTimeTicks, getMainPlotHeight, getPaneLayouts, syncScaleOverlay]);
  const drawCountdownOnlyRef = useRef(drawCountdownOnly);
  drawCountdownOnlyRef.current = drawCountdownOnly;

  // Redraw countdown timer without recalculating primitives or WebGL
  useEffect(() => {
    if (countdown !== undefined) {
      countdownRef.current = countdown;
      renderStateRef.current.countdown = countdown;
      drawCountdownOnly();
    }
  }, [countdown, drawCountdownOnly]);

  // Imperative 1s countdown ticker when countdownTarget is provided (zero React re-renders)
  const countdownTf = countdownTarget?.timeframe;
  const countdownSym = countdownTarget?.symbol;
  const countdownDisabled = countdownTarget?.disabled ?? false;
  const countdownIgnoreHoliday = countdownTarget?.ignoreHolidayClosed ?? false;
  const countdownSource = countdownTarget?.source ?? null;
  useEffect(() => {
    if (countdown !== undefined || !countdownTf) return;

    const syncCountdown = () => {
      if (countdownDisabled) {
        if (countdownRef.current !== undefined) {
          countdownRef.current = undefined;
          renderStateRef.current.countdown = undefined;
          drawCountdownOnly();
        }
        return;
      }
      const next = computeCountdownState(countdownTf, countdownSym, {
        ignoreHolidayClosed: countdownIgnoreHoliday,
        source: countdownSource,
      });
      const nextStr = next.isClosed || !next.countdownStr ? undefined : next.countdownStr;
      if (countdownRef.current !== nextStr) {
        countdownRef.current = nextStr;
        renderStateRef.current.countdown = nextStr;
        drawCountdownOnly();
      }
    };

    syncCountdown();
    if (countdownDisabled) return;

    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      syncCountdown();
    }, 1000);

    const onVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        syncCountdown();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    return () => {
      clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }, [countdown, countdownTf, countdownSym, countdownDisabled, countdownIgnoreHoliday, countdownSource, drawCountdownOnly]);
  // Direct DOM legend update (Zero React component re-renders)
  const updateDomLegend = useCallback((pointerHover: HoverData | null) => {
    let resolvedHover = pointerHover;
    if (!resolvedHover && showLatestOhlcLegend && bufferRef.current.count > 0) {
      const last = bufferRef.current.getCandle(bufferRef.current.count - 1);
      if (last) {
        const d = new Date(toUnixSeconds(last.time) * 1000);
        const timeStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
        const chg = last.close - last.open;
        const pct = last.open !== 0 ? (chg / last.open) * 100 : 0;
        resolvedHover = {
          timeStr,
          timeSec: last.time,
          open: last.open.toFixed(decimals),
          high: last.high.toFixed(decimals),
          low: last.low.toFixed(decimals),
          close: last.close.toFixed(decimals),
          changeStr: `${chg >= 0 ? "+" : ""}${chg.toFixed(decimals)} (${chg >= 0 ? "+" : ""}${pct.toFixed(2)}%)`,
          isUp: last.close >= last.open,
        };
      }
    }
    if (resolvedHover) {
      const hover = resolvedHover;
      if (legendTitleRef.current) legendTitleRef.current.style.display = "none";
      if (legendOhlcContainerRef.current) legendOhlcContainerRef.current.style.display = "flex";
      if (legendModeDotRef.current) {
        legendModeDotRef.current.className = pointerHover
          ? "size-1.5 shrink-0 rounded-full bg-primary"
          : hover.isUp
            ? "size-1.5 shrink-0 rounded-full bg-bull"
            : "size-1.5 shrink-0 rounded-full bg-bear";
      }
      if (legendTimeRef.current) legendTimeRef.current.textContent = hover.timeStr;
      const legendDuration = pointerHover ? 0 : 160;
      const syncLegendRoll = (
        el: HTMLSpanElement | null,
        ctrlRef: { current: RollingTextController | null },
        val: string,
      ) => {
        if (!el) return;
        if (!ctrlRef.current) {
          ctrlRef.current = new RollingTextController(el, legendDuration);
        } else {
          ctrlRef.current.setDuration(legendDuration);
        }
        ctrlRef.current.setValue(val, "number");
      };
      syncLegendRoll(legendOpenRef.current, legendOpenCtrlRef, hover.open);
      syncLegendRoll(legendHighRef.current, legendHighCtrlRef, hover.high);
      syncLegendRoll(legendLowRef.current, legendLowCtrlRef, hover.low);
      if (legendCloseRef.current) {
        syncLegendRoll(legendCloseRef.current, legendCloseCtrlRef, hover.close);
        legendCloseRef.current.className = hover.isUp
          ? "inline-flex items-center font-mono leading-none font-medium text-bull tabular-nums"
          : "inline-flex items-center font-mono leading-none font-medium text-bear tabular-nums";
      }
      if (legendChangeRef.current) {
        syncLegendRoll(legendChangeRef.current, legendChangeCtrlRef, hover.changeStr);
        legendChangeRef.current.className = hover.isUp
          ? "inline-flex items-center font-mono leading-none font-medium shrink-0 text-bull tabular-nums"
          : "inline-flex items-center font-mono leading-none font-medium shrink-0 text-bear tabular-nums";
      }
    } else {
      if (legendOhlcContainerRef.current) legendOhlcContainerRef.current.style.display = "none";
      if (legendTitleRef.current) legendTitleRef.current.style.display = "inline-flex";
    }
  }, [decimals, showLatestOhlcLegend]);

  // Handle data updates
  useEffect(() => {
    const buffer = bufferRef.current;
    const prevCount = prevCountRef.current;
    const prevRawCount = prevRawCountRef.current;
    const firstBar = candles.length > 0 ? candles[0] : null;
    const firstBarTime = firstBar && firstBar.time > 0 ? toUnixSeconds(firstBar.time) : null;
    const lastBar = candles.length > 0 ? candles[candles.length - 1] : null;
    const lastBarTime = lastBar && lastBar.time > 0 ? toUnixSeconds(lastBar.time) : null;

    const cleanLastBar = (() => {
      if (!lastBar || lastBarTime === null) return null;
      const clean = sanitizeOhlcValues(lastBar.open, lastBar.high, lastBar.low, lastBar.close);
      return clean ? { ...lastBar, time: lastBarTime, ...clean } : null;
    })();

    const approxEqualF32 = (a: number, b: number) =>
      Math.abs(a - b) <= Math.max(1e-5, Math.abs(b) * 1e-6);

    const historyHeadMatches = (() => {
      if (buffer.count === 0 || !firstBar) return false;
      const bufFirst = buffer.getCandle(0);
      if (!bufFirst || !approxEqualF32(bufFirst.close, firstBar.close)) return false;
      if (buffer.count >= 2 && candles.length >= 2) {
        const idx = candles.length === prevRawCount ? candles.length - 2 : prevRawCount - 1;
        const rawPrev = candles[idx];
        const bufPrev = buffer.getCandle(buffer.count === prevCount ? buffer.count - 2 : buffer.count - 1);
        if (rawPrev && bufPrev && !approxEqualF32(bufPrev.close, rawPrev.close)) {
          return false;
        }
      }
      return true;
    })();

    // 1. Same-bar tick update: O(1) bufferSubData (32 bytes) without memory allocation
    const isSameBarUpdate =
      prevCount > 0 &&
      prevRawCount > 0 &&
      candles.length === prevRawCount &&
      buffer.count === prevCount &&
      firstBarTime !== null &&
      prevFirstBarTimeRef.current === firstBarTime &&
      lastBarTime !== null &&
      buffer.getTime(buffer.count - 1) === lastBarTime &&
      cleanLastBar !== null &&
      historyHeadMatches;

    if (isSameBarUpdate && cleanLastBar) {
      if (!kinematicsRef.current) {
        buffer.updateLastCandle(cleanLastBar);
        drawFrame();
        return;
      }
      const prevOpen = buffer.getCandle(buffer.count - 1)?.open;
      candleAnimatorRef.current.updateTarget(cleanLastBar);
      if (
        !candleAnimatorRef.current.isCurrentlyAnimating() ||
        (prevOpen !== undefined && !approxEqualF32(prevOpen, cleanLastBar.open))
      ) {
        buffer.updateLastCandle(cleanLastBar);
        kinematicsRef.current.setCandleData(buffer.data, buffer.count, 8);
        viewportRef.current = kinematicsRef.current.getViewportState(effectiveDprRef.current);
        if (glPipelineRef.current) {
          glPipelineRef.current.updateLastCandle(buffer.data, buffer.count - 1);
        }
        if (hudControllerRef.current && hudControllerRef.current.getHoverData() !== null) {
          const layout = buffer.getLayout();
          hudControllerRef.current.refreshHoverData(layout.buffer, layout.count, layout.times);
        }
        drawFrame();
        return;
      }
      kinematicsRef.current.wakeUp();
      return;
    }

    // 2. Appended bar(s) update: update previously-forming bar and append new candle(s)
    const prevRawLast = prevRawCount > 0 && prevRawCount < candles.length ? candles[prevRawCount - 1] : null;
    const prevRawLastTime = prevRawLast && prevRawLast.time > 0 ? toUnixSeconds(prevRawLast.time) : null;
    const isAppendedBarsUpdate =
      prevCount >= 2 &&
      prevRawCount > 0 &&
      candles.length > prevRawCount &&
      candles.length <= prevRawCount + 5 &&
      buffer.count === prevCount &&
      firstBarTime !== null &&
      prevFirstBarTimeRef.current === firstBarTime &&
      prevRawLastTime !== null &&
      buffer.getTime(buffer.count - 1) === prevRawLastTime;

    if (isAppendedBarsUpdate && prevRawLast) {
      const minStep = prevBarStepRef.current
        ? Math.max(30, Math.floor(prevBarStepRef.current * 0.70))
        : 30;
      const cleanPrevLast = sanitizeOhlcValues(
        prevRawLast.open,
        prevRawLast.high,
        prevRawLast.low,
        prevRawLast.close,
      );
      if (cleanPrevLast) {
        buffer.updateLastCandle({
          ...prevRawLast,
          time: prevRawLastTime!,
          ...cleanPrevLast,
        });
      }

      let appendedCount = 0;
      let hasStepViolation = false;
      let lastAppended: TradingCandle | null = null;
      for (let i = prevRawCount; i < candles.length; i++) {
        const raw = candles[i];
        if (!raw || !(raw.time > 0)) continue;
        const clean = sanitizeOhlcValues(raw.open, raw.high, raw.low, raw.close);
        if (!clean) continue;
        const time = toUnixSeconds(raw.time);
        const lastBufTime = buffer.getTime(buffer.count - 1);
        if (lastBufTime !== null) {
          if (time <= lastBufTime) continue;
          if (time - lastBufTime < minStep) {
            hasStepViolation = true;
            break;
          }
        }
        const normalizedBar: TradingCandle = { ...raw, time, ...clean };
        buffer.appendCandle(normalizedBar);
        lastAppended = normalizedBar;
        appendedCount++;
      }
      if (!hasStepViolation && appendedCount > 0) {
        if (lastAppended) {
          candleAnimatorRef.current.updateTarget(lastAppended, true);
        }
        const layout = buffer.getLayout();
        if (glPipelineRef.current) {
          glPipelineRef.current.uploadCandles(layout.buffer, layout.count);
        }
        if (kinematicsRef.current) {
          kinematicsRef.current.setCandleData(layout.buffer, layout.count, 8);
          const currentRange = kinematicsRef.current.getLogicalRange();
          const delta = layout.count - prevCount;
          const extraBars = extraRightBarsRef.current ?? 12;
          const expectedTo = prevCount + extraBars;
          const isNearRightEdge = currentRange.to >= expectedTo - 5;
          if (isNearRightEdge && delta > 0) {
            kinematicsRef.current.setRange(
              {
                from: currentRange.from + delta,
                to: currentRange.to + delta,
              },
              true,
            );
          }
          viewportRef.current = kinematicsRef.current.getViewportState(effectiveDprRef.current);
        }
        prevCountRef.current = layout.count;
        prevRawCountRef.current = candles.length;
        drawFrame();
        return;
      }
      // Fall through to full normalize if trailing bars were same-timestamp, invalid, or violated minStep
    }

    // 3. Dataset change / initial load / large history load / prepended bars / sliding window refresh
    const prevTimesSnapshot = buffer.count > 0 ? buffer.getLayout().times.slice() : null;
    const deduped = normalizeCandles(candles);
    const prevLastTime =
      prevTimesSnapshot && prevTimesSnapshot.length > 0
        ? prevTimesSnapshot[prevTimesSnapshot.length - 1]!
        : null;
    const currentLastTime = deduped.length > 0 ? deduped[deduped.length - 1]!.time : null;
    const currentBarStep =
      deduped.length > 1
        ? getEstimatedBarStep(deduped.map((c) => c.time))
        : null;
    const barStepChanged =
      prevBarStepRef.current !== null &&
      currentBarStep !== null &&
      Math.abs(currentBarStep - prevBarStepRef.current) > Math.max(10, prevBarStepRef.current * 0.15);

    // Detect if this is prepended older history:
    // candles got longer, firstBarTime moved to the past, bar step is unchanged, and latest candle timestamp is essentially identical
    const isPrependedBarsUpdate =
      !barStepChanged &&
      hasInitializedRangeRef.current &&
      prevCount > 20 &&
      deduped.length > prevCount &&
      firstBarTime !== null &&
      prevFirstBarTimeRef.current !== null &&
      firstBarTime < prevFirstBarTimeRef.current &&
      prevLastTime !== null &&
      currentLastTime !== null &&
      Math.abs(currentLastTime - prevLastTime) <= Math.max(300, (currentBarStep ?? 60) * 2);

    // Detect sliding-window refresh (e.g. series poll dropped oldest N bars while retaining overlap)
    let slidingShiftIdx = -1;
    if (
      !barStepChanged &&
      !isPrependedBarsUpdate &&
      hasInitializedRangeRef.current &&
      prevTimesSnapshot &&
      prevCount > 20 &&
      deduped.length > 20 &&
      firstBarTime !== null &&
      prevFirstBarTimeRef.current !== null &&
      firstBarTime > prevFirstBarTimeRef.current &&
      prevLastTime !== null &&
      firstBarTime <= prevLastTime
    ) {
      const targetFirst = deduped[0]!.time;
      const matchTol = Math.max(1, Math.floor((currentBarStep ?? 60) * 0.25));
      for (let i = 1; i < prevTimesSnapshot.length; i++) {
        if (Math.abs(prevTimesSnapshot[i]! - targetFirst) <= matchTol) {
          slidingShiftIdx = i;
          break;
        }
      }
    }
    const isSlidingWindowUpdate = slidingShiftIdx > 0;

    const isDatasetChange =
      barStepChanged ||
      (!isPrependedBarsUpdate &&
        !isSlidingWindowUpdate &&
        prevFirstBarTimeRef.current !== null &&
        firstBarTime !== null &&
        prevFirstBarTimeRef.current !== firstBarTime);

    if (isDatasetChange || deduped.length === 0) {
      hasInitializedRangeRef.current = false;
    }

    buffer.setCandles(deduped);
    if (deduped.length > 0) {
      candleAnimatorRef.current.updateTarget(deduped[deduped.length - 1]!, true);
    } else {
      candleAnimatorRef.current.reset();
    }
    const layout = buffer.getLayout();
    if (glPipelineRef.current) {
      glPipelineRef.current.uploadCandles(layout.buffer, layout.count);
    }

    if (kinematicsRef.current) {
      if (isDatasetChange) {
        kinematicsRef.current.resetPriceScale();
      }
      kinematicsRef.current.setCandleData(layout.buffer, layout.count, 8);

      if (isPrependedBarsUpdate) {
        // Shift camera range by +delta to seamlessly retain visual viewport position and preserve active zoom easing
        const delta = layout.count - prevCount;
        kinematicsRef.current.shiftRange(delta);
      } else if (isSlidingWindowUpdate) {
        const currentRange = kinematicsRef.current.getLogicalRange();
        const extraBars = extraRightBarsRef.current ?? 12;
        const isNearRightEdge = currentRange.to >= prevCount + extraBars - 5;
        if (isNearRightEdge) {
          const span = Math.max(10, currentRange.to - currentRange.from);
          const to = layout.count + extraBars;
          kinematicsRef.current.setRange({ from: to - span, to }, true);
        } else {
          kinematicsRef.current.setRange(
            {
              from: currentRange.from - slidingShiftIdx,
              to: currentRange.to - slidingShiftIdx,
            },
            true,
          );
        }
      } else if (!hasInitializedRangeRef.current && layout.count > 0) {
        const to = layout.count + (extraRightBarsRef.current ?? 12);
        const from = to - visibleBarsRef.current;
        kinematicsRef.current.setRange({ from, to }, true);
        hasInitializedRangeRef.current = true;
      } else if (hasInitializedRangeRef.current && layout.count > prevCount && prevCount > 0) {
        const currentRange = kinematicsRef.current.getLogicalRange();
        const delta = layout.count - prevCount;
        const toExpected = prevCount + (extraRightBarsRef.current ?? 12);
        const isNearRightEdge = currentRange.to >= toExpected - 5;
        if (isNearRightEdge) {
          kinematicsRef.current.setRange(
            {
              from: currentRange.from + delta,
              to: currentRange.to + delta,
            },
            true,
          );
        }
      }
      viewportRef.current = kinematicsRef.current.getViewportState(effectiveDprRef.current);
    }
    prevCountRef.current = layout.count;
    prevRawCountRef.current = candles.length;
    prevFirstBarTimeRef.current = firstBarTime;
    prevBarStepRef.current = currentBarStep;
    drawFrame();
  }, [candles, drawFrame]);

  // Update view range when visibleBars or extraRightBars prop change without recreating engine
  useEffect(() => {
    if (!kinematicsRef.current) return;
    const layout = bufferRef.current.getLayout();
    if (layout.count > 0 && hasInitializedRangeRef.current) {
      const to = layout.count + resolvedExtraRightBars;
      const from = to - visibleBars;
      kinematicsRef.current.setRange({ from, to }, false);
      drawFrameRef.current();
    }
  }, [visibleBars, resolvedExtraRightBars]);

  // Setup HUD Controller
  useEffect(() => {
    const hud = new HUDController(
      paneId,
      syncCrosshair,
      decimals,
      updateDomLegend,
      () => drawHudOnlyRef.current(),
    );
    hudControllerRef.current = hud;

    return () => {
      hud.destroy();
      hudControllerRef.current = null;
    };
  }, [paneId, syncCrosshair, decimals, updateDomLegend]);

  // Sync priceScale configuration and drawing pan-pause without tearing down kinematics
  useEffect(() => {
    kinematicsRef.current?.setPriceScaleConfig(effectivePriceScale);
    drawFrameRef.current();
  }, [effectivePriceScale]);

  useEffect(() => {
    measurePreviewRef.current = null;
    hoveredDrawingRef.current = null;
    const hadActive = cancelActiveDrawingInteractionRef.current();
    if (!hadActive) {
      drawHudOnlyRef.current();
    }
  }, [activeTool]);

  useEffect(() => {
    updateDomLegend(hudControllerRef.current?.getHoverData() ?? null);
  }, [candles, updateDomLegend]);

  // Setup WebGL2 Pipeline (self-recovers if StrictMode/remount encounters a previously lost canvas context)
  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    if (!glCanvas) return;

    const vp = viewportRef.current;
    if (vp) {
      const dpr = backingDprRef.current || 1;
      const plotW = Math.max(vp.dimensions.plotWidth, backingSizeRef.current.plotW);
      const plotH = Math.max(vp.dimensions.plotHeight, backingSizeRef.current.plotH);
      const physW = Math.max(1, Math.round(plotW * dpr));
      const physH = Math.max(1, Math.round(plotH * dpr));
      glCanvas.width = physW;
      glCanvas.height = physH;
      glCanvas.style.width = `${physW / dpr}px`;
      glCanvas.style.height = `${physH / dpr}px`;
    }

    const pipeline = new AuroraGLPipeline();
    pipeline.onContextLost = () => {
      setIsWebGLSupported(false);
      drawFrameRef.current();
    };
    pipeline.onContextRestored = () => {
      setIsWebGLSupported(true);
      const layout = bufferRef.current.getLayout();
      if (layout.count > 0) {
        pipeline.uploadCandles(layout.buffer, layout.count);
      }
      drawFrameRef.current();
    };
    const ok = pipeline.init(glCanvas);
    if (ok) {
      lostContextRetryRef.current = 0;
      glPipelineRef.current = pipeline;
      setIsWebGLSupported(true);
      const layout = bufferRef.current.getLayout();
      if (layout.count > 0) {
        pipeline.uploadCandles(layout.buffer, layout.count);
      }
      drawFrameRef.current();
    } else if (pipeline.hasLostContext() && lostContextRetryRef.current < 2) {
      lostContextRetryRef.current += 1;
      pipeline.destroy();
      setGlCanvasKey((k) => k + 1);
      return;
    } else {
      setIsWebGLSupported(false);
    }

    return () => {
      if (glPipelineRef.current === pipeline) {
        glPipelineRef.current = null;
      }
      pipeline.destroy();
    };
  }, [glCanvasKey]);

  // Setup Kinematics Controller (Runs ONCE on mount, NEVER tears down on prop updates)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Kinematics Controller
    const controller = new GestureKinematicsController(
      {
        onViewportChange: (vp, effectiveDpr) => {
          viewportRef.current = vp;
          effectiveDprRef.current = effectiveDpr;
          syncActiveDrawingFromPointerRef.current?.();
          drawFrameRef.current();

          const layout = bufferRef.current.getLayout();
          if (layout.count > 0) {
            const away = vp.logicalRange.to < layout.count - 2;
            setIsAwayFromLive((prev) => (prev === away ? prev : away));
          }
          const manualY = controller.isManualScaled();
          setIsManualYScale((prev) => (prev === manualY ? prev : manualY));

          // Infinite history scroll trigger: when user pans close to earliest candle (left edge)
          if (
            vp.logicalRange.from < 25 &&
            onLoadOlderCandlesRef.current &&
            !isLoadingOlderRef.current &&
            Date.now() - lastLoadOlderRequestTimeRef.current > 1500
          ) {
            const layout = bufferRef.current.getLayout();
            if (layout.count > 0) {
              const earliestSec = layout.times[0]!;
              lastLoadOlderRequestTimeRef.current = Date.now();
              onLoadOlderCandlesRef.current(earliestSec);
            }
          }
        },
        onCrosshairMove: (screenX, screenY) => {
          if (screenX === null && screenY === null) {
            if (hudRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
              cancelAnimationFrame(hudRafRef.current);
              hudRafRef.current = null;
            }
            pendingCrosshairRef.current = null;
            applyCrosshairPosition(null, null);
            drawHudOnlyRef.current();
            return;
          }

          pendingCrosshairRef.current = { x: screenX, y: screenY };
          if (typeof requestAnimationFrame === "undefined") {
            const pending = pendingCrosshairRef.current;
            pendingCrosshairRef.current = null;
            applyCrosshairPosition(pending.x, pending.y);
            drawHudOnlyRef.current();
            return;
          }

          if (hudRafRef.current == null) {
            hudRafRef.current = requestAnimationFrame(() => {
              hudRafRef.current = null;
              const pending = pendingCrosshairRef.current;
              pendingCrosshairRef.current = null;
              if (!pending) return;
              applyCrosshairPosition(pending.x, pending.y);
              drawHudOnlyRef.current();
            });
          }
        },
        onFrameStep: (now) => {
          const animator = candleAnimatorRef.current;
          const updated = animator.step(now);
          if (!updated) return false;

          const buffer = bufferRef.current;
          if (buffer.count === 0) return false;

          const current = animator.getCurrent();
          buffer.updateLastCandle(current);
          const lastIdx = buffer.count - 1;
          if (glPipelineRef.current) {
            glPipelineRef.current.updateLastCandle(buffer.data, lastIdx);
          }
          if (hudControllerRef.current && hudControllerRef.current.getHoverData() !== null && viewportRef.current) {
            const layout = buffer.getLayout();
            hudControllerRef.current.refreshHoverData(
              layout.buffer,
              layout.count,
              layout.times,
            );
          }
          return true;
        },
      },
      {
        panMomentum: true,
        panFriction: 7.2,
        panMinFlingVelocity: 32.0,
        panMaxFlingVelocity: 3600.0,
        zoomEasing: true,
        zoomEaseRate: 18.5,
        autoScaleEasing: true,
        autoScaleEaseDeadband: 0.0005,
        idleAnimFrameIntervalMs: 32,
      },
    );

    kinematicsRef.current = controller;
    if (renderStateRef.current) {
      controller.setPriceScaleConfig(priceScale);
    }
    const initialLayout = bufferRef.current.getLayout();
    if (initialLayout.count > 0) {
      controller.setCandleData(initialLayout.buffer, initialLayout.count, 8);
      if (!hasInitializedRangeRef.current) {
        const to = initialLayout.count + (extraRightBarsRef.current ?? 12);
        const from = to - visibleBarsRef.current;
        controller.setRange({ from, to }, true);
        hasInitializedRangeRef.current = true;
      }
    }
    const invalidateContainerRect = () => {
      containerRectRef.current = null;
    };
    if (typeof window !== "undefined") {
      window.addEventListener("scroll", invalidateContainerRect, { passive: true, capture: true });
      window.addEventListener("resize", invalidateContainerRect, { passive: true });
    }
    controller.attach(container);

    return () => {
      if (hudRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(hudRafRef.current);
        hudRafRef.current = null;
      }
      if (drawingHudRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(drawingHudRafRef.current);
        drawingHudRafRef.current = null;
      }
      pendingCrosshairRef.current = null;
      if (typeof window !== "undefined") {
        window.removeEventListener("scroll", invalidateContainerRect, { capture: true });
        window.removeEventListener("resize", invalidateContainerRect);
      }
      controller.detach();
      kinematicsRef.current = null;
      hasInitializedRangeRef.current = false;
      bufferRef.current.destroy();

      const release2DCanvas = (
        c: HTMLCanvasElement | null,
        ctxRef: { current: CanvasRenderingContext2D | null },
      ) => {
        if (c) {
          if (ctxRef.current) {
            ctxRef.current.clearRect(0, 0, c.width, c.height);
          }
          c.width = 0;
          c.height = 0;
        }
        ctxRef.current = null;
      };
      release2DCanvas(backgroundCanvasRef.current, bgCtxRef);
      release2DCanvas(primitivesCanvasRef.current, primitivesCtxRef);
      release2DCanvas(scalesCanvasRef.current, scalesCtxRef);
      release2DCanvas(hudCanvasRef.current, hudCtxRef);
    };
  }, []);

  // Synchronous ResizeObserver: executes before browser paint on the same frame as CSS width transitions
  // so the WebGL & 2D canvases keep zero-lag seam alignment and right-anchored bar spacing without double redraw.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let lastW = 0;
    let lastH = 0;
    let lastPriceSyncH = 0;
    let activeVerticalResize = false;
    let lastExactW = 0;
    let lastExactH = 0;
    let lastDpr = 0;
    let lastPlotW = 0;
    let lastMainPlotH = 0;
    let hasSized = false;
    let snapCrispUntil = 0;

    const applyCanvasBackingSizes = (
      targetW: number,
      targetH: number,
      targetPlotW: number,
      targetPlotH: number,
      dpr: number,
      options?: { allowShrink?: boolean },
    ) => {
      const safeDpr = dpr > 0 ? dpr : 1;
      const backing = backingSizeRef.current;
      const dprChanged = safeDpr !== backing.dpr;
      const glCanvas = glCanvasRef.current;
      const glDesynced = glCanvas
        ? glCanvas.width < Math.round(targetPlotW * safeDpr) ||
        glCanvas.height < Math.round(targetPlotH * safeDpr) ||
        glCanvas.style.width !== `${glCanvas.width / safeDpr}px` ||
        glCanvas.style.height !== `${glCanvas.height / safeDpr}px`
        : false;
      const needsGrow =
        dprChanged ||
        glDesynced ||
        targetW > backing.w ||
        targetH > backing.h ||
        targetPlotW > backing.plotW ||
        targetPlotH > backing.plotH;

      if (!options?.allowShrink && !needsGrow) {
        return;
      }

      const useExactFit =
        Boolean(options?.allowShrink) ||
        !hasSized ||
        (!isResizingRef.current && !activeGlideRef.current);
      const resolvedW = useExactFit
        ? targetW
        : dprChanged
          ? targetW + 160
          : Math.max(backing.w, targetW + 160);
      const resolvedH = useExactFit
        ? targetH
        : dprChanged
          ? targetH + 120
          : Math.max(backing.h, targetH + 120);
      const resolvedPlotW = useExactFit
        ? targetPlotW
        : dprChanged
          ? targetPlotW + 160
          : Math.max(backing.plotW, targetPlotW + 160);
      const resolvedPlotH = useExactFit
        ? targetPlotH
        : dprChanged
          ? targetPlotH + 120
          : Math.max(backing.plotH, targetPlotH + 120);

      const setupCanvas = (c: HTMLCanvasElement | null) => {
        if (!c) return;
        const physW = Math.round(resolvedW * safeDpr);
        const physH = Math.round(resolvedH * safeDpr);
        const cssW = `${physW / safeDpr}px`;
        const cssH = `${physH / safeDpr}px`;
        if (c.width !== physW || c.height !== physH) {
          c.width = physW;
          c.height = physH;
        }
        if (c.style.width !== cssW || c.style.height !== cssH) {
          c.style.width = cssW;
          c.style.height = cssH;
        }
      };

      if (glCanvas) {
        const physPlotW = Math.round(resolvedPlotW * safeDpr);
        const physPlotH = Math.round(resolvedPlotH * safeDpr);
        const cssPlotW = `${physPlotW / safeDpr}px`;
        const cssPlotH = `${physPlotH / safeDpr}px`;
        if (glCanvas.width !== physPlotW || glCanvas.height !== physPlotH) {
          glCanvas.width = physPlotW;
          glCanvas.height = physPlotH;
        }
        if (glCanvas.style.width !== cssPlotW || glCanvas.style.height !== cssPlotH) {
          glCanvas.style.width = cssPlotW;
          glCanvas.style.height = cssPlotH;
        }
      }

      setupCanvas(backgroundCanvasRef.current);
      setupCanvas(primitivesCanvasRef.current);
      setupCanvas(scalesCanvasRef.current);
      setupCanvas(hudCanvasRef.current);

      backingSizeRef.current = {
        w: resolvedW,
        h: resolvedH,
        plotW: resolvedPlotW,
        plotH: resolvedPlotH,
        dpr: safeDpr,
      };
      needsFullBackingClearRef.current = true;
      hudWasEmptyRef.current = false;
      lastBgKeyRef.current = "";
      lastScalesKeyRef.current = "";
      lastHudKeyRef.current = "";
    };

    const clearHudForGlide = () => {
      const hudCanvas = hudCanvasRef.current;
      const hudCtx = getHudCtx();
      if (hudCanvas && hudCtx) {
        hudCtx.save();
        hudCtx.setTransform(1, 0, 0, 1, 0, 0);
        hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
        hudCtx.restore();
        hudWasEmptyRef.current = true;
        lastHudKeyRef.current = "";
      }
    };

    const syncSettledPriceRange = () => {
      if (
        lastW <= 0 ||
        lastH <= 0 ||
        lastH === lastPriceSyncH ||
        !kinematicsRef.current ||
        kinematicsRef.current.isManualScaled()
      ) {
        return;
      }
      const activePriceScaleW = getPriceScaleWidth(lastW);
      const currentMainPlotH = getMainPlotHeight(lastH);
      const panesTotalH = Math.max(0, lastH - timeScaleHeight - currentMainPlotH);
      kinematicsRef.current.setDimensions(
        lastW,
        lastH,
        lastDpr,
        activePriceScaleW,
        timeScaleHeight,
        panesTotalH,
        { silent: true, preserveBarSpacing: true, preservePriceRange: false },
      );
      const settledVp = kinematicsRef.current.getViewportState(lastDpr);
      kinematicsRef.current.syncPriceRangeForHeight(settledVp.targetPriceRange, false);
      viewportRef.current = kinematicsRef.current.getViewportState(lastDpr);
      lastPriceSyncH = lastH;
    };

    const settleActiveGlide = () => {
      if (glideSettleTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(glideSettleTimerRef.current);
        glideSettleTimerRef.current = null;
      }
      const glide = activeGlideRef.current;
      activeGlideRef.current = null;
      const hadPendingDraw = pendingDrawAfterGlideRef.current;
      pendingDrawAfterGlideRef.current = false;
      const hadPendingCountdown = pendingCountdownAfterGlideRef.current;
      pendingCountdownAfterGlideRef.current = false;

      if (chartStageRef.current) {
        chartStageRef.current.style.transition = "";
        chartStageRef.current.style.transform = "";
        chartStageRef.current.style.left = "";
        chartStageRef.current.style.right = "";
        chartStageRef.current.style.top = "";
        chartStageRef.current.style.bottom = "";
        chartStageRef.current.style.width = "";
        chartStageRef.current.style.height = "";
        chartStageRef.current.style.willChange = "";
      }
      if (plotLayersRef.current) {
        plotLayersRef.current.style.transform = "";
        plotLayersRef.current.style.willChange = "";
      }

      if (!glide) {
        activeVerticalResize = false;
        if (isResizingRef.current && lastW > 0 && lastH > 0) {
          if (resizeSettleTimerRef.current !== null && typeof window !== "undefined") {
            window.clearTimeout(resizeSettleTimerRef.current);
            resizeSettleTimerRef.current = null;
          }
          isResizingRef.current = false;
          syncSettledPriceRange();
          const backing = backingSizeRef.current;
          const shouldShrink = backing.w - lastW > 420 || backing.h - lastH > 120;
          applyCanvasBackingSizes(lastW, lastH, lastPlotW, lastMainPlotH, lastDpr, {
            allowShrink: shouldShrink,
          });
          kinematicsRef.current?.wakeUp();
          drawFrameRef.current();
        }
        return;
      }

      const backing = backingSizeRef.current;
      const shouldShrink = backing.w - lastW > 420 || backing.h - lastH > 120;

      // Expanding x-glide / xy-glide already rendered 1 crisp full-detail frame at target frozenW/frozenH
      if (
        (glide.axis === "x" || glide.axis === "xy") &&
        glide.preRenderedExact &&
        Math.abs(lastW - glide.frozenW) <= 2 &&
        Math.abs(lastH - glide.frozenH) <= 2 &&
        !hadPendingDraw &&
        !isResizingRef.current
      ) {
        dimensionsRef.current = { width: lastW, height: lastH };
        if (viewportRef.current) {
          viewportRef.current = {
            ...viewportRef.current,
            dimensions: {
              ...viewportRef.current.dimensions,
              width: lastW,
              height: lastH,
            },
          };
        }
        needsFullBackingClearRef.current = false;
        if (hadPendingCountdown) {
          drawCountdownOnlyRef.current();
        }
        kinematicsRef.current?.wakeUp();
        return;
      }

      if (lastW > 0 && lastH > 0) {
        dimensionsRef.current = { width: lastW, height: lastH };
        const activePriceScaleW = getPriceScaleWidth(lastW);
        const currentMainPlotH = getMainPlotHeight(lastH);
        const plotW = Math.max(10, lastW - activePriceScaleW);
        lastPlotW = plotW;
        lastMainPlotH = currentMainPlotH;

        if (kinematicsRef.current) {
          const panesTotalH = Math.max(0, lastH - timeScaleHeight - currentMainPlotH);
          const heightChangedDuringGlide = Math.abs(lastH - glide.frozenH) > 2;
          kinematicsRef.current.setDimensions(
            lastW,
            lastH,
            lastDpr,
            activePriceScaleW,
            timeScaleHeight,
            panesTotalH,
            {
              silent: true,
              preserveBarSpacing: true,
              preservePriceRange: glide.axis === "x" && !heightChangedDuringGlide,
            },
          );
          if (glide.axis === "y" || glide.axis === "xy") {
            const settledMidPriceRange =
              glide.frozenPriceRange && panes.length === 0
                ? projectPriceRangeForHeight(
                  glide.frozenPriceRange,
                  glide.frozenPlotH,
                  currentMainPlotH,
                )
                : undefined;
            if (settledMidPriceRange) {
              kinematicsRef.current.syncPriceRangeForHeight(
                settledMidPriceRange,
                false,
              );
            }
          } else {
            if (heightChangedDuringGlide && !kinematicsRef.current.isManualScaled()) {
              const settledVp = kinematicsRef.current.getViewportState(lastDpr);
              kinematicsRef.current.syncPriceRangeForHeight(settledVp.targetPriceRange, false);
            }
            kinematicsRef.current.wakeUp();
          }
          viewportRef.current = kinematicsRef.current.getViewportState(lastDpr);
        } else if (viewportRef.current) {
          viewportRef.current = {
            ...viewportRef.current,
            dimensions: {
              ...viewportRef.current.dimensions,
              width: lastW,
              height: lastH,
              dpr: lastDpr,
              priceScaleWidth: activePriceScaleW,
              plotWidth: plotW,
              plotHeight: Math.max(10, currentMainPlotH),
            },
          };
        }
        isResizingRef.current = false;
        applyCanvasBackingSizes(lastW, lastH, plotW, currentMainPlotH, lastDpr, {
          allowShrink: shouldShrink,
        });
        drawFrameRef.current();
      }
    };

    const handleGlideStart = (evt: Event) => {
      const detail = (evt as CustomEvent<ChartLayoutGlideDetail>).detail;
      if (!detail || !hasSized || lastW <= 0 || lastH <= 0) return;
      if (
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      if (resizeSettleTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(resizeSettleTimerRef.current);
        resizeSettleTimerRef.current = null;
      }
      if (glideSettleTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(glideSettleTimerRef.current);
        glideSettleTimerRef.current = null;
      }

      if (detail.mode === "snap-crisp") {
        if (activeGlideRef.current) {
          settleActiveGlide();
        }
        if (resizeSettleTimerRef.current !== null && typeof window !== "undefined") {
          window.clearTimeout(resizeSettleTimerRef.current);
          resizeSettleTimerRef.current = null;
        }
        isResizingRef.current = false;
        snapCrispUntil = typeof performance !== "undefined" ? performance.now() + 200 : Date.now() + 200;
        return;
      }

      if (detail.axis === "xy" && detail.mode === "resize-track") {
        const liveRect = container.getBoundingClientRect();
        const exactW = liveRect.width > 0 ? liveRect.width : lastExactW || lastW;
        const exactH = liveRect.height > 0 ? liveRect.height : lastExactH || lastH;
        const targetW =
          typeof detail.targetW === "number" && detail.targetW > 0
            ? Math.max(100, Math.round(detail.targetW))
            : typeof detail.deltaW === "number"
              ? Math.max(100, Math.round(exactW + detail.deltaW))
              : Math.max(100, Math.round(exactW));
        const targetH =
          typeof detail.targetH === "number" && detail.targetH > 0
            ? Math.max(100, Math.round(detail.targetH))
            : Math.max(100, Math.round(exactH + detail.deltaPx));
        const isGrowing = targetW > exactW + 2 || targetH > exactH + 2;

        if (plotLayersRef.current) {
          plotLayersRef.current.style.transform = "";
          plotLayersRef.current.style.willChange = "";
        }

        if (isGrowing) {
          const frozenW = Math.max(targetW, Math.round(exactW));
          const frozenH = Math.max(targetH, Math.round(exactH));
          const frozenPriceScaleW = getPriceScaleWidth(frozenW);
          const frozenPlotW = Math.max(10, frozenW - frozenPriceScaleW);
          const frozenPlotH = getMainPlotHeight(frozenH);
          const prevPlotH = getMainPlotHeight(lastH);
          const currentPriceRange = viewportRef.current?.priceRange
            ? { ...viewportRef.current.priceRange }
            : undefined;
          const extendedRange =
            currentPriceRange && panes.length === 0
              ? projectPriceRangeForHeight(currentPriceRange, prevPlotH, frozenPlotH)
              : currentPriceRange;

          activeGlideRef.current = null;
          isResizingRef.current = false;
          dimensionsRef.current = { width: frozenW, height: frozenH };
          if (kinematicsRef.current) {
            const panesTotalH = Math.max(0, frozenH - timeScaleHeight - frozenPlotH);
            kinematicsRef.current.setDimensions(
              frozenW,
              frozenH,
              lastDpr,
              frozenPriceScaleW,
              timeScaleHeight,
              panesTotalH,
              { silent: true, preserveBarSpacing: true },
            );
            if (extendedRange && panes.length === 0) {
              kinematicsRef.current.syncPriceRangeForHeight(extendedRange, false);
            } else if (!kinematicsRef.current.isManualScaled()) {
              const nextVp = kinematicsRef.current.getViewportState(lastDpr);
              kinematicsRef.current.syncPriceRangeForHeight(nextVp.targetPriceRange, false);
            }
            viewportRef.current = kinematicsRef.current.getViewportState(lastDpr);
          } else if (viewportRef.current) {
            viewportRef.current = {
              ...viewportRef.current,
              ...(extendedRange ? { priceRange: extendedRange } : {}),
              dimensions: {
                ...viewportRef.current.dimensions,
                width: frozenW,
                height: frozenH,
                dpr: lastDpr,
                priceScaleWidth: frozenPriceScaleW,
                plotWidth: frozenPlotW,
                plotHeight: Math.max(10, frozenPlotH),
              },
            };
          }

          applyCanvasBackingSizes(frozenW, frozenH, frozenPlotW, frozenPlotH, lastDpr);
          drawFrameRef.current();

          if (chartStageRef.current) {
            chartStageRef.current.style.willChange = "transform";
            chartStageRef.current.style.left = "auto";
            chartStageRef.current.style.right = "0px";
            chartStageRef.current.style.top = "0px";
            chartStageRef.current.style.bottom = "auto";
            chartStageRef.current.style.width = `${frozenW}px`;
            chartStageRef.current.style.height = `${frozenH}px`;
            chartStageRef.current.style.transform = "translateZ(0)";
          }

          if (viewportRef.current && currentPriceRange) {
            const startVp: ViewportState = {
              ...viewportRef.current,
              priceRange: currentPriceRange,
              dimensions: {
                ...viewportRef.current.dimensions,
                width: frozenW,
                height: lastH,
                dpr: lastDpr,
                priceScaleWidth: frozenPriceScaleW,
                plotWidth: frozenPlotW,
                plotHeight: Math.max(10, prevPlotH),
              },
            };
            dimensionsRef.current = { width: frozenW, height: lastH };
            viewportRef.current = startVp;
            drawScalesOnlyRef.current(startVp, prevPlotH);
          }

          activeGlideRef.current = {
            axis: "xy",
            mode: "resize-track",
            frozenW,
            frozenH,
            frozenPlotH,
            frozenPriceRange: extendedRange,
            preRenderedExact: true,
          };
        } else {
          const existing = activeGlideRef.current;
          const frozenW =
            existing?.axis === "xy" && existing.frozenW >= exactW
              ? existing.frozenW
              : Math.max(100, Math.round(exactW));
          const frozenH =
            existing?.axis === "xy" && existing.frozenH >= exactH
              ? existing.frozenH
              : Math.max(100, Math.round(exactH));
          const frozenPlotH =
            existing?.axis === "xy" && existing.frozenH >= exactH
              ? existing.frozenPlotH
              : getMainPlotHeight(frozenH);
          const frozenPriceRange =
            existing?.axis === "xy" && existing.frozenPriceRange
              ? existing.frozenPriceRange
              : viewportRef.current?.priceRange
                ? { ...viewportRef.current.priceRange }
                : undefined;

          if (chartStageRef.current) {
            chartStageRef.current.style.willChange = "transform";
            chartStageRef.current.style.left = "auto";
            chartStageRef.current.style.right = "0px";
            chartStageRef.current.style.top = "0px";
            chartStageRef.current.style.bottom = "auto";
            chartStageRef.current.style.width = `${frozenW}px`;
            chartStageRef.current.style.height = `${frozenH}px`;
            chartStageRef.current.style.transform = "translateZ(0)";
          }

          activeGlideRef.current = {
            axis: "xy",
            mode: "resize-track",
            frozenW,
            frozenH,
            frozenPlotH,
            frozenPriceRange,
            preRenderedExact: false,
          };
        }

        if (typeof window !== "undefined") {
          glideSettleTimerRef.current = window.setTimeout(
            settleActiveGlide,
            Math.max(140, (detail.durationMs || 280) + 140),
          );
        }
        return;
      }

      if (detail.mode === "live-resize" || detail.axis === "y") {
        if (activeGlideRef.current) {
          settleActiveGlide();
        }
        if (resizeSettleTimerRef.current !== null && typeof window !== "undefined") {
          window.clearTimeout(resizeSettleTimerRef.current);
          resizeSettleTimerRef.current = null;
        }
        const targetW =
          typeof detail.targetW === "number" && detail.targetW > 0
            ? Math.max(lastW, Math.round(detail.targetW))
            : lastW;
        const targetH =
          typeof detail.targetH === "number" && detail.targetH > 0
            ? Math.max(lastH, Math.round(detail.targetH))
            : detail.deltaPx > 0
              ? Math.max(lastH, Math.round(lastH + detail.deltaPx))
              : lastH;
        isResizingRef.current = true;
        activeVerticalResize =
          detail.axis === "y" || detail.axis === "xy"
            ? Math.abs(detail.deltaPx) > 2
            : false;
        if (
          targetW > backingSizeRef.current.w ||
          targetH > backingSizeRef.current.h
        ) {
          const targetPriceScaleW = getPriceScaleWidth(targetW);
          const targetPlotW = Math.max(10, targetW - targetPriceScaleW);
          const targetMainPlotH = getMainPlotHeight(targetH);
          applyCanvasBackingSizes(
            targetW,
            targetH,
            targetPlotW,
            targetMainPlotH,
            lastDpr,
          );
          drawFrameRef.current();
        }
        if (typeof window !== "undefined") {
          resizeSettleTimerRef.current = window.setTimeout(() => {
            resizeSettleTimerRef.current = null;
            settleActiveGlide();
          }, Math.max(180, (detail.durationMs || 300) + 140));
        }
        return;
      }

      if (detail.axis === "x") {
        const liveRect = container.getBoundingClientRect();
        const exactW = liveRect.width > 0 ? liveRect.width : lastExactW || lastW;
        const durationMs = detail.durationMs || 300;
        const mode = detail.mode ?? "resize-track";
        const targetW = Math.max(100, Math.round(exactW + detail.deltaPx));
        const existing = activeGlideRef.current;

        if (mode === "compositor") {
          if (existing?.axis === "x" && existing.mode === "compositor") {
            existing.durationMs = durationMs;
            existing.targetTranslateX = detail.deltaPx > 0 ? 0 : -Math.abs(detail.deltaPx);
            existing.preRenderedExact = detail.deltaPx > 0;
            existing.expectedEndW =
              detail.deltaPx > 0
                ? existing.frozenW
                : Math.max(100, Math.round(existing.frozenW - Math.abs(detail.deltaPx)));
          } else if (detail.deltaPx > 0) {
            const frozenW = targetW;
            const frozenH = lastH;
            const frozenPriceScaleW = getPriceScaleWidth(frozenW);
            const frozenPlotW = Math.max(10, frozenW - frozenPriceScaleW);
            const frozenPlotH = getMainPlotHeight(frozenH);

            activeGlideRef.current = null;
            isResizingRef.current = false;
            dimensionsRef.current = { width: frozenW, height: frozenH };
            if (kinematicsRef.current) {
              const panesTotalH = Math.max(0, frozenH - timeScaleHeight - frozenPlotH);
              kinematicsRef.current.setDimensions(
                frozenW,
                frozenH,
                lastDpr,
                frozenPriceScaleW,
                timeScaleHeight,
                panesTotalH,
                { silent: true, preserveBarSpacing: true, preservePriceRange: true },
              );
              viewportRef.current = kinematicsRef.current.getViewportState(lastDpr);
            } else if (viewportRef.current) {
              viewportRef.current = {
                ...viewportRef.current,
                dimensions: {
                  ...viewportRef.current.dimensions,
                  width: frozenW,
                  height: frozenH,
                  dpr: lastDpr,
                  priceScaleWidth: frozenPriceScaleW,
                  plotWidth: frozenPlotW,
                  plotHeight: Math.max(10, frozenPlotH),
                },
              };
            }

            clearHudForGlide();
            applyCanvasBackingSizes(frozenW, frozenH, frozenPlotW, frozenPlotH, lastDpr);
            drawFrameRef.current();

            if (chartStageRef.current) {
              chartStageRef.current.style.transition = "none";
              chartStageRef.current.style.willChange = "transform";
              chartStageRef.current.style.width = `${frozenW}px`;
              chartStageRef.current.style.transform = `translate3d(${Math.round(exactW - frozenW)}px, 0, 0)`;
            }
            activeGlideRef.current = {
              axis: "x",
              mode: "compositor",
              frozenW,
              frozenH,
              frozenPlotH,
              preRenderedExact: true,
              durationMs,
              targetTranslateX: 0,
              expectedEndW: frozenW,
            };
          } else {
            const frozenW = Math.max(100, Math.round(exactW));
            clearHudForGlide();
            if (chartStageRef.current) {
              chartStageRef.current.style.transition = "none";
              chartStageRef.current.style.willChange = "transform";
              chartStageRef.current.style.width = `${frozenW}px`;
              chartStageRef.current.style.transform = "translate3d(0px, 0, 0)";
            }
            activeGlideRef.current = {
              axis: "x",
              mode: "compositor",
              frozenW,
              frozenH: lastH,
              frozenPlotH: lastMainPlotH,
              preRenderedExact: false,
              durationMs,
              targetTranslateX: Math.round(detail.deltaPx),
              expectedEndW: Math.max(100, Math.round(frozenW + detail.deltaPx)),
            };
          }
        } else if (
          existing?.axis === "x" &&
          existing.mode === "resize-track" &&
          Math.abs(existing.frozenH - lastH) <= 2 &&
          existing.frozenW >= Math.max(exactW, targetW)
        ) {
          if (chartStageRef.current) {
            chartStageRef.current.style.willChange = "transform";
            chartStageRef.current.style.left = "auto";
            chartStageRef.current.style.right = "0px";
            chartStageRef.current.style.width = `${existing.frozenW}px`;
            chartStageRef.current.style.transform = "translateZ(0)";
          }
        } else if (detail.deltaPx > 0) {
          // Chart expanding (e.g., collapsing Cockpit): render 1 full-detail frame at target width upfront,
          // anchor right edge at right: 0px on a GPU layer so price scale & latest candles track moving container with 0px lag.
          const frozenW = targetW;
          const frozenH = lastH;
          const frozenPriceScaleW = getPriceScaleWidth(frozenW);
          const frozenPlotW = Math.max(10, frozenW - frozenPriceScaleW);
          const frozenPlotH = getMainPlotHeight(frozenH);

          activeGlideRef.current = null;
          isResizingRef.current = false;
          dimensionsRef.current = { width: frozenW, height: frozenH };
          if (kinematicsRef.current) {
            const panesTotalH = Math.max(0, frozenH - timeScaleHeight - frozenPlotH);
            kinematicsRef.current.setDimensions(
              frozenW,
              frozenH,
              lastDpr,
              frozenPriceScaleW,
              timeScaleHeight,
              panesTotalH,
              { silent: true, preserveBarSpacing: true, preservePriceRange: true },
            );
            viewportRef.current = kinematicsRef.current.getViewportState(lastDpr);
          } else if (viewportRef.current) {
            viewportRef.current = {
              ...viewportRef.current,
              dimensions: {
                ...viewportRef.current.dimensions,
                width: frozenW,
                height: frozenH,
                dpr: lastDpr,
                priceScaleWidth: frozenPriceScaleW,
                plotWidth: frozenPlotW,
                plotHeight: Math.max(10, frozenPlotH),
              },
            };
          }

          applyCanvasBackingSizes(frozenW, frozenH, frozenPlotW, frozenPlotH, lastDpr);
          drawFrameRef.current();

          if (chartStageRef.current) {
            chartStageRef.current.style.willChange = "transform";
            chartStageRef.current.style.left = "auto";
            chartStageRef.current.style.right = "0px";
            chartStageRef.current.style.width = `${frozenW}px`;
            chartStageRef.current.style.transform = "translateZ(0)";
          }
          activeGlideRef.current = {
            axis: "x",
            mode: "resize-track",
            frozenW,
            frozenH,
            frozenPlotH,
            preRenderedExact: true,
          };
        } else {
          // Chart shrinking (e.g., expanding Cockpit): keep current frame frozen and right-anchored at right: 0px on a GPU layer.
          const frozenW = Math.max(100, Math.round(exactW));
          if (chartStageRef.current) {
            chartStageRef.current.style.willChange = "transform";
            chartStageRef.current.style.left = "auto";
            chartStageRef.current.style.right = "0px";
            chartStageRef.current.style.width = `${frozenW}px`;
            chartStageRef.current.style.transform = "translateZ(0)";
          }
          activeGlideRef.current = {
            axis: "x",
            mode: "resize-track",
            frozenW,
            frozenH: lastH,
            frozenPlotH: lastMainPlotH,
            preRenderedExact: false,
          };
        }
      }

      if (typeof window !== "undefined") {
        glideSettleTimerRef.current = window.setTimeout(
          settleActiveGlide,
          Math.max(120, (detail.durationMs || 300) + 140),
        );
      }
    };

    const handleGlidePlay = () => {
      const glide = activeGlideRef.current;
      if (!glide || glide.mode !== "compositor" || glide.axis !== "x") return;
      const stage = chartStageRef.current;
      if (!stage) return;
      void stage.offsetWidth;
      const durationMs = glide.durationMs || 300;
      stage.style.transition = `transform ${durationMs}ms cubic-bezier(0.32, 0.72, 0, 1)`;
      stage.style.transform = `translate3d(${glide.targetTranslateX ?? 0}px, 0, 0)`;
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;

      const rect = entry.contentRect;
      const exactFallbackH = height + panes.length * 96;
      const exactW = Math.max(100, rect.width);
      const exactH = Math.max(
        100,
        fitContainerHeight && rect.height > 0 ? rect.height : exactFallbackH,
      );
      const w = Math.max(100, Math.floor(rect.width));
      const measuredH = rect.height > 0 ? Math.floor(rect.height) : exactFallbackH;
      const h = Math.max(100, fitContainerHeight ? measuredH : exactFallbackH);
      const dpr =
        typeof window !== "undefined"
          ? Math.min(Math.max(2, window.devicePixelRatio || 1), 2.5)
          : 1;

      if (activeGlideRef.current) {
        if (
          Math.abs(exactW - lastExactW) < 0.05 &&
          Math.abs(exactH - lastExactH) < 0.05 &&
          dpr === lastDpr
        ) {
          return;
        }
      } else if (w === lastW && h === lastH && dpr === lastDpr) {
        return;
      }

      const prevMeasuredH = lastH;
      const rawDeltaFromSync = Math.abs(h - lastPriceSyncH);
      if (isResizingRef.current && rawDeltaFromSync > 2) {
        activeVerticalResize = true;
      }
      const heightChanged =
        hasSized &&
        (rawDeltaFromSync > 2 ||
          (isResizingRef.current && activeVerticalResize && h !== prevMeasuredH));
      if (!hasSized || heightChanged) {
        lastPriceSyncH = h;
      }
      lastW = w;
      lastH = h;
      lastExactW = exactW;
      lastExactH = exactH;
      lastDpr = dpr;
      backingDprRef.current = dpr;
      containerRectRef.current = null;

      const currentMainPlotH = getMainPlotHeight(h);
      const activePriceScaleW = getPriceScaleWidth(w);
      const plotW = Math.max(10, w - activePriceScaleW);
      lastPlotW = plotW;
      lastMainPlotH = currentMainPlotH;

      const glide = activeGlideRef.current;
      if (glide) {
        if (glide.axis === "x" && glide.mode === "compositor") {
          if (glide.preRenderedExact) {
            return;
          }
          if (
            glide.expectedEndW !== undefined &&
            Math.abs(w - glide.expectedEndW) <= 8
          ) {
            settleActiveGlide();
          }
          return;
        }
        if (
          glide.axis === "x" &&
          dpr === backingSizeRef.current.dpr
        ) {
          if (Math.abs(h - glide.frozenH) <= 2) {
            return;
          }
          // Container height shifted mid-x-glide (e.g. responsive toolbar subHeader crossing a breakpoint):
          // re-sync height in 1 frame while keeping the horizontal glide active instead of aborting it.
          const frozenPriceScaleW = getPriceScaleWidth(glide.frozenW);
          const frozenPlotW = Math.max(10, glide.frozenW - frozenPriceScaleW);
          glide.frozenH = h;
          glide.frozenPlotH = currentMainPlotH;
          dimensionsRef.current = { width: glide.frozenW, height: h };
          if (kinematicsRef.current) {
            const panesTotalH = Math.max(0, h - timeScaleHeight - currentMainPlotH);
            kinematicsRef.current.setDimensions(
              glide.frozenW,
              h,
              dpr,
              frozenPriceScaleW,
              timeScaleHeight,
              panesTotalH,
              { silent: true, preserveBarSpacing: true },
            );
            if (!kinematicsRef.current.isManualScaled()) {
              const syncedVp = kinematicsRef.current.getViewportState(dpr);
              kinematicsRef.current.syncPriceRangeForHeight(syncedVp.targetPriceRange, false);
            }
            viewportRef.current = kinematicsRef.current.getViewportState(dpr);
          } else if (viewportRef.current) {
            viewportRef.current = {
              ...viewportRef.current,
              dimensions: {
                ...viewportRef.current.dimensions,
                width: glide.frozenW,
                height: h,
                dpr,
                priceScaleWidth: frozenPriceScaleW,
                plotWidth: frozenPlotW,
                plotHeight: Math.max(10, currentMainPlotH),
              },
            };
          }
          needsFullBackingClearRef.current = true;
          hudWasEmptyRef.current = false;
          applyCanvasBackingSizes(glide.frozenW, h, frozenPlotW, currentMainPlotH, dpr);
          const prevPending = pendingDrawAfterGlideRef.current;
          activeGlideRef.current = null;
          drawFrameRef.current();
          activeGlideRef.current = glide;
          pendingDrawAfterGlideRef.current = prevPending;
          return;
        }
        if (
          (glide.axis === "y" &&
            Math.abs(w - glide.frozenW) <= 2 &&
            dpr === backingSizeRef.current.dpr) ||
          (glide.axis === "xy" && dpr === backingSizeRef.current.dpr)
        ) {
          const frozenPriceScaleW = getPriceScaleWidth(glide.frozenW);
          const frozenPlotW = Math.max(10, glide.frozenW - frozenPriceScaleW);
          const midPriceRange =
            glide.frozenPriceRange && panes.length === 0
              ? projectPriceRangeForHeight(
                glide.frozenPriceRange,
                glide.frozenPlotH,
                currentMainPlotH,
              )
              : viewportRef.current?.priceRange;
          dimensionsRef.current = { width: glide.frozenW, height: h };
          if (viewportRef.current) {
            const midVp: ViewportState = {
              ...viewportRef.current,
              ...(midPriceRange ? { priceRange: midPriceRange } : {}),
              dimensions: {
                ...viewportRef.current.dimensions,
                width: glide.frozenW,
                height: h,
                dpr,
                priceScaleWidth: frozenPriceScaleW,
                plotWidth: frozenPlotW,
                plotHeight: Math.max(10, currentMainPlotH),
              },
            };
            viewportRef.current = midVp;
            drawScalesOnlyRef.current(midVp, currentMainPlotH);
          }
          return;
        }
        // Opposite axis or DPR changed unexpectedly during glide: settle cleanly and fall through
        settleActiveGlide();
      }

      needsFullBackingClearRef.current = true;
      hudWasEmptyRef.current = false;
      dimensionsRef.current = { width: w, height: h };

      if (kinematicsRef.current) {
        const panesTotalH = Math.max(0, h - timeScaleHeight - currentMainPlotH);
        kinematicsRef.current.setDimensions(
          w,
          h,
          dpr,
          activePriceScaleW,
          timeScaleHeight,
          panesTotalH,
          { silent: true, preserveBarSpacing: hasSized, preservePriceRange: hasSized && !heightChanged },
        );
        if ((!hasSized || heightChanged) && !kinematicsRef.current.isManualScaled()) {
          const syncedVp = kinematicsRef.current.getViewportState(dpr);
          kinematicsRef.current.syncPriceRangeForHeight(syncedVp.targetPriceRange, false);
        }
        viewportRef.current = kinematicsRef.current.getViewportState(dpr);
      } else if (viewportRef.current) {
        viewportRef.current = {
          ...viewportRef.current,
          dimensions: {
            ...viewportRef.current.dimensions,
            width: w,
            height: h,
            dpr,
            priceScaleWidth: activePriceScaleW,
            plotWidth: plotW,
            plotHeight: Math.max(10, currentMainPlotH),
          },
        };
      }

      if (!hasSized) {
        hasSized = true;
        applyCanvasBackingSizes(w, h, plotW, currentMainPlotH, dpr);
        drawFrameRef.current();
        return;
      }

      const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (snapCrispUntil > 0 && nowMs <= snapCrispUntil) {
        snapCrispUntil = 0;
        isResizingRef.current = false;
        if (resizeSettleTimerRef.current !== null && typeof window !== "undefined") {
          window.clearTimeout(resizeSettleTimerRef.current);
          resizeSettleTimerRef.current = null;
        }
        if (heightChanged && kinematicsRef.current && !kinematicsRef.current.isManualScaled()) {
          const nextVp = kinematicsRef.current.getViewportState(dpr);
          kinematicsRef.current.syncPriceRangeForHeight(nextVp.targetPriceRange, false);
          viewportRef.current = kinematicsRef.current.getViewportState(dpr);
        }
        const backing = backingSizeRef.current;
        const shouldShrink = backing.w - w > 420 || backing.h - h > 120;
        applyCanvasBackingSizes(w, h, plotW, currentMainPlotH, dpr, {
          allowShrink: shouldShrink,
        });
        drawFrameRef.current();
        return;
      }

      // Smooth zero-reallocation resize path: keep an over-allocated backing store with headroom
      // during 60fps+ CSS width/flex-grow transitions, then trim only on extreme shrink.
      isResizingRef.current = true;
      applyCanvasBackingSizes(w, h, plotW, currentMainPlotH, dpr);

      if (resizeSettleTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(resizeSettleTimerRef.current);
      }
      if (typeof window !== "undefined") {
        resizeSettleTimerRef.current = window.setTimeout(() => {
          resizeSettleTimerRef.current = null;
          if (activeGlideRef.current || !isResizingRef.current) {
            return;
          }
          isResizingRef.current = false;
          activeVerticalResize = false;
          syncSettledPriceRange();
          const backing = backingSizeRef.current;
          const shouldShrink = backing.w - lastW > 420 || backing.h - lastH > 120;
          applyCanvasBackingSizes(lastW, lastH, lastPlotW, lastMainPlotH, lastDpr, {
            allowShrink: shouldShrink,
          });
          drawFrameRef.current();
        }, 180);
      } else {
        isResizingRef.current = false;
      }

      drawFrameRef.current();
    });

    if (typeof window !== "undefined") {
      window.addEventListener(CHART_LAYOUT_GLIDE_EVENT, handleGlideStart);
      window.addEventListener(CHART_LAYOUT_GLIDE_PLAY_EVENT, handleGlidePlay);
      window.addEventListener(CHART_LAYOUT_GLIDE_END_EVENT, settleActiveGlide);
    }
    resizeObserver.observe(container);

    // Re-sync Canvas backing DPR immediately when browser zoom changes (e.g. 100% <-> 110%)
    let removeDprListener: (() => void) | null = null;
    const watchDevicePixelRatio = () => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
      const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      const onDprChange = () => {
        removeDprListener?.();
        removeDprListener = null;
        const rect = container.getBoundingClientRect();
        const nextW = Math.max(100, Math.floor(rect.width));
        const nextH = Math.max(100, fitContainerHeight && rect.height > 0 ? Math.floor(rect.height) : height + panesRef.current.length * 96);
        const nextDpr = Math.min(Math.max(2, window.devicePixelRatio || 1), 2.5);
        if (nextDpr !== lastDpr || nextW !== lastW || nextH !== lastH) {
          lastDpr = nextDpr;
          backingDprRef.current = nextDpr;
          lastW = nextW;
          lastH = nextH;
          const nextMainPlotH = getMainPlotHeight(nextH);
          const nextPriceScaleW = getPriceScaleWidth(nextW);
          const nextPlotW = Math.max(10, nextW - nextPriceScaleW);
          lastPlotW = nextPlotW;
          lastMainPlotH = nextMainPlotH;
          const nextPanesTotalH = Math.max(0, nextH - timeScaleHeight - nextMainPlotH);
          applyCanvasBackingSizes(nextW, nextH, nextPlotW, nextMainPlotH, nextDpr, { allowShrink: true });
          if (kinematicsRef.current) {
            kinematicsRef.current.setDimensions(
              nextW,
              nextH,
              nextDpr,
              nextPriceScaleW,
              timeScaleHeight,
              nextPanesTotalH,
              { preserveBarSpacing: true },
            );
            viewportRef.current = kinematicsRef.current.getViewportState(nextDpr);
          }
          drawFrameRef.current();
        }
        watchDevicePixelRatio();
      };
      mq.addEventListener?.("change", onDprChange, { once: true });
      removeDprListener = () => mq.removeEventListener?.("change", onDprChange);
    };
    watchDevicePixelRatio();

    return () => {
      removeDprListener?.();
      if (typeof window !== "undefined") {
        window.removeEventListener(CHART_LAYOUT_GLIDE_EVENT, handleGlideStart);
        window.removeEventListener(CHART_LAYOUT_GLIDE_PLAY_EVENT, handleGlidePlay);
        window.removeEventListener(CHART_LAYOUT_GLIDE_END_EVENT, settleActiveGlide);
      }
      if (resizeSettleTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(resizeSettleTimerRef.current);
        resizeSettleTimerRef.current = null;
      }
      if (glideSettleTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(glideSettleTimerRef.current);
        glideSettleTimerRef.current = null;
      }
      activeGlideRef.current = null;
      isResizingRef.current = false;
      resizeObserver.disconnect();
    };
  }, [fitContainerHeight, getMainPlotHeight, getPriceScaleWidth, height, paneCount, timeScaleHeight]);
  // Inactivity & visibility throttling: sleep RAF loop when tab is backgrounded or chart is off-screen
  useEffect(() => {
    if (typeof document === "undefined") return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        kinematicsRef.current?.stopLoop();
        candleAnimatorRef.current.snap();
      } else {
        kinematicsRef.current?.requestFrame();
        drawFrameRef.current();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;

        if (entry.isIntersecting) {
          kinematicsRef.current?.requestFrame();
          drawFrameRef.current();
        } else {
          kinematicsRef.current?.stopLoop();
        }
      },
      { threshold: 0 },
    );

    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, []);


  // Reset Scale Handler
  const handleResetScale = useCallback(() => {
    const layout = bufferRef.current.getLayout();
    if (!kinematicsRef.current || layout.count === 0) return;

    kinematicsRef.current.resetPriceScale();
    const to = layout.count + resolvedExtraRightBars;
    const from = to - visibleBars;
    kinematicsRef.current.setRange({ from, to }, false); // Smooth animation
  }, [visibleBars, resolvedExtraRightBars]);

  const handleJumpToLive = useCallback(() => {
    const layout = bufferRef.current.getLayout();
    if (!kinematicsRef.current || layout.count === 0) return;
    const current = kinematicsRef.current.getLogicalRange();
    const span = Math.max(10, current.to - current.from);
    const to = layout.count + resolvedExtraRightBars;
    kinematicsRef.current.setRange({ from: to - span, to }, false);
  }, [resolvedExtraRightBars]);

  const handleResetAutoYOnly = useCallback(() => {
    kinematicsRef.current?.resetPriceScale();
    setLocalPriceScale((prev) => ({ ...prev, autoScale: true }));
    onPriceScaleChange?.({ ...effectivePriceScale, autoScale: true });
    announceStatus("Đã bật Auto-Scale trục giá");
  }, [announceStatus, effectivePriceScale, onPriceScaleChange]);

  const captureSnapshotCanvas = useCallback((): HTMLCanvasElement | null => {
    const w = dimensionsRef.current.width;
    const h = dimensionsRef.current.height;
    const dpr = backingDprRef.current;
    if (w <= 0 || h <= 0) return null;

    drawFrameRef.current(true);

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = Math.round(w * dpr);
    exportCanvas.height = Math.round(h * dpr);
    const eCtx = exportCanvas.getContext("2d");
    if (!eCtx) {
      drawFrameRef.current(false);
      return null;
    }

    eCtx.fillStyle = theme.background;
    eCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    const layers = [
      backgroundCanvasRef.current,
      isWebGLSupported ? glCanvasRef.current : null,
      primitivesCanvasRef.current,
      scalesCanvasRef.current,
      hudCanvasRef.current,
    ];
    for (const layer of layers) {
      if (layer && layer.width > 0 && layer.height > 0) {
        eCtx.drawImage(layer, 0, 0);
      }
    }

    drawFrameRef.current(false);
    return exportCanvas;
  }, [isWebGLSupported, theme.background]);

  const handleDownloadSnapshot = useCallback(() => {
    const exportCanvas = captureSnapshotCanvas();
    if (!exportCanvas) return;
    const link = document.createElement("a");
    const slug = symbol ? `${symbol.toLowerCase()}-${timeframe || "chart"}` : "aurora-chart";
    link.download = `${slug}-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL("image/png");
    link.click();
    announceStatus("Đã tải ảnh biểu đồ PNG");
  }, [announceStatus, captureSnapshotCanvas, symbol, timeframe]);

  const handleCopySnapshot = useCallback(async () => {
    const exportCanvas = captureSnapshotCanvas();
    if (!exportCanvas) return;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof ClipboardItem !== "undefined") {
        const blob = await new Promise<Blob | null>((resolve) =>
          exportCanvas.toBlob((b) => resolve(b), "image/png"),
        );
        if (blob) {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          announceStatus("Đã sao chép ảnh biểu đồ vào clipboard");
          return;
        }
      }
      handleDownloadSnapshot();
    } catch {
      handleDownloadSnapshot();
    }
  }, [announceStatus, captureSnapshotCanvas, handleDownloadSnapshot]);

  const commitDrawings = useCallback(
    (nextDrawings: ChartDrawing[], msg: string, nextSelectedId?: string | null) => {
      setDrawingHistory((h) => [...h.slice(-29), drawingsRef.current]);
      setDrawingRedoHistory([]);
      setDrawings(nextDrawings);
      if (nextSelectedId !== undefined) {
        setSelectedDrawingId(nextSelectedId);
      }
      announceStatus(msg);
    },
    [announceStatus],
  );

  const pushDrawing = useCallback(
    (nextDrawing: ChartDrawing, msg: string) => {
      if (hideAllDrawingsRef.current) {
        setHideAllDrawings(false);
      }
      commitDrawings([...drawingsRef.current, nextDrawing], msg, nextDrawing.id);
    },
    [commitDrawings],
  );

  const handleUndoDrawing = useCallback(() => {
    if (drawingHistory.length === 0) return;
    const prev = drawingHistory[drawingHistory.length - 1]!;
    hoveredDrawingRef.current = null;
    setDrawingRedoHistory((r) => [...r.slice(-29), drawingsRef.current]);
    setDrawingHistory((h) => h.slice(0, -1));
    setDrawings(prev);
    setSelectedDrawingId(null);
    announceStatus(isVi ? "Đã hoàn tác hình vẽ" : "Undid drawing change");
  }, [announceStatus, drawingHistory, isVi]);

  const handleRedoDrawing = useCallback(() => {
    if (drawingRedoHistory.length === 0) return;
    const next = drawingRedoHistory[drawingRedoHistory.length - 1]!;
    hoveredDrawingRef.current = null;
    setDrawingHistory((h) => [...h.slice(-29), drawingsRef.current]);
    setDrawingRedoHistory((r) => r.slice(0, -1));
    setDrawings(next);
    setSelectedDrawingId(null);
    announceStatus(isVi ? "Đã làm lại hình vẽ" : "Redid drawing change");
  }, [announceStatus, drawingRedoHistory, isVi]);

  const handleUpdateDrawing = useCallback(
    (targetId: string, patch: Partial<ChartDrawing>, msg?: string) => {
      const current = drawingsRef.current;
      if (!current.some((d) => d.id === targetId)) return;
      const next = current.map((d) => (d.id === targetId ? { ...d, ...patch } : d));
      if (patch.visible === false && selectedDrawingIdRef.current === targetId) {
        hoveredDrawingRef.current = null;
        commitDrawings(next, msg ?? (isVi ? "Đã ẩn hình vẽ" : "Drawing hidden"), null);
        return;
      }
      commitDrawings(next, msg ?? (isVi ? "Đã cập nhật hình vẽ" : "Drawing updated"));
    },
    [commitDrawings, isVi],
  );

  const handleUpdateSelectedDrawing = useCallback(
    (patch: Partial<ChartDrawing>) => {
      if (!selectedDrawingId) return;
      handleUpdateDrawing(selectedDrawingId, patch);
    },
    [handleUpdateDrawing, selectedDrawingId],
  );

  const handleCloneDrawing = useCallback(
    (targetId?: string) => {
      const id = targetId ?? selectedDrawingIdRef.current;
      if (!id) return;
      const target = drawingsRef.current.find((d) => d.id === id);
      if (!target) return;
      const vp = viewportRef.current;
      const layout = bufferRef.current.getLayout();
      const barStep = layout.times.length >= 2 ? getEstimatedBarStep(layout.times) : 60;
      const priceSpan = vp ? Math.abs(vp.priceRange.max - vp.priceRange.min) : Math.abs(target.p1) * 0.01;
      const cloned = cloneChartDrawing(target, barStep * 2, priceSpan * 0.02);
      pushDrawing(cloned, isVi ? "Đã nhân bản hình vẽ" : "Drawing cloned");
    },
    [isVi, pushDrawing],
  );

  const handleReorderDrawing = useCallback(
    (targetId: string, direction: "front" | "back") => {
      const current = drawingsRef.current;
      const idx = current.findIndex((d) => d.id === targetId);
      if (idx === -1) return;
      const item = current[idx]!;
      const rest = [...current.slice(0, idx), ...current.slice(idx + 1)];
      const next = direction === "front" ? [...rest, item] : [item, ...rest];
      commitDrawings(
        next,
        direction === "front"
          ? (isVi ? "Đã đưa hình lên trên" : "Brought drawing to front")
          : (isVi ? "Đã đưa hình xuống dưới" : "Sent drawing to back"),
      );
    },
    [commitDrawings, isVi],
  );

  const handleToggleHideAllDrawings = useCallback(() => {
    setHideAllDrawings((prev) => {
      const next = !prev;
      if (next) {
        hoveredDrawingRef.current = null;
        setSelectedDrawingId(null);
      }
      announceStatus(
        next
          ? (isVi ? "Đã ẩn tất cả hình vẽ" : "All drawings hidden")
          : (isVi ? "Đã hiện lại hình vẽ" : "Drawings visible"),
      );
      return next;
    });
  }, [announceStatus, isVi]);

  const handleDeleteSelectedDrawing = useCallback(() => {
    if (!selectedDrawingId) return;
    hoveredDrawingRef.current = null;
    commitDrawings(
      drawingsRef.current.filter((d) => d.id !== selectedDrawingId),
      isVi ? "Đã xóa hình vẽ" : "Drawing deleted",
      null,
    );
  }, [commitDrawings, isVi, selectedDrawingId]);

  const handleClearDrawings = useCallback(() => {
    if (drawingsRef.current.length === 0) return;
    hoveredDrawingRef.current = null;
    activeDragDrawingRef.current = null;
    pendingDragCommitRef.current = null;
    draggingHandleRef.current = null;
    kinematicsRef.current?.setEdgePanVelocity(0);
    draftRef.current = null;
    measurePreviewRef.current = null;
    commitDrawings([], isVi ? "Đã xóa toàn bộ hình vẽ" : "Cleared all drawings", null);
  }, [commitDrawings, isVi]);

  const handleCycleMagnet = useCallback(() => {
    setMagnetMode((prev) => {
      const next: MagnetMode = prev === "off" ? "weak" : prev === "weak" ? "strong" : "off";
      announceStatus(`Hút nến OHLC: ${next}`);
      return next;
    });
  }, [announceStatus]);

  const captureContainerPointer = useCallback((pointerId: number) => {
    activePointerIdRef.current = pointerId;
    try {
      containerRef.current?.setPointerCapture?.(pointerId);
    } catch {
      /* ignore unsupported pointer capture */
    }
  }, []);

  const releaseContainerPointerCapture = useCallback((pointerId?: number | null) => {
    const id = pointerId ?? activePointerIdRef.current ?? draggingHandleRef.current?.pointerId ?? null;
    activePointerIdRef.current = null;
    if (id == null || !containerRef.current) return;
    try {
      const el = containerRef.current;
      if (typeof el.hasPointerCapture !== "function" || el.hasPointerCapture(id)) {
        el.releasePointerCapture?.(id);
      }
    } catch {
      /* ignore already-released or unsupported pointer capture */
    }
  }, []);

  const cancelActiveDrawingInteraction = useCallback(
    (pointerId?: number) => {
      if (
        pointerId != null &&
        !isMatchingCapturedPointer(activePointerIdRef.current, pointerId)
      ) {
        return false;
      }
      const hadActive = Boolean(
        activeDragDrawingRef.current ||
        pendingDragCommitRef.current ||
        draggingHandleRef.current ||
        draftRef.current ||
        isShiftMeasuringRef.current,
      );
      kinematicsRef.current?.setEdgePanVelocity(0);
      releaseContainerPointerCapture(pointerId);
      activeDragDrawingRef.current = null;
      pendingDragCommitRef.current = null;
      draggingHandleRef.current = null;
      draftRef.current = null;
      isShiftMeasuringRef.current = false;
      snapIndicatorRef.current = null;
      kinematicsRef.current?.setPanPaused(activeToolRef.current !== "cursor");
      setContainerCursor("crosshair");
      if (hadActive) {
        drawFrameRef.current();
      }
      return hadActive;
    },
    [releaseContainerPointerCapture, setContainerCursor],
  );
  cancelActiveDrawingInteractionRef.current = cancelActiveDrawingInteraction;

  const handleContainerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Shift" && (draftRef.current || draggingHandleRef.current)) {
        if (lastPointerClientRef.current) {
          lastPointerClientRef.current.shiftKey = true;
          syncActiveDrawingFromPointerRef.current();
          scheduleHudDraw();
        }
      }
      if (e.key === "Escape") {
        let consumed = false;
        if (contextMenu) {
          setContextMenu(null);
          consumed = true;
        }
        if (selectedMarkCluster) {
          setSelectedMarkCluster(null);
          consumed = true;
        }
        const wasShiftMeasuring = isShiftMeasuringRef.current;
        if (cancelActiveDrawingInteraction()) {
          if (wasShiftMeasuring) {
            measurePreviewRef.current = null;
            drawFrameRef.current();
          }
          e.stopPropagation();
          return;
        }
        if (measurePreviewRef.current) {
          measurePreviewRef.current = null;
          drawHudOnlyRef.current();
          e.stopPropagation();
          return;
        }
        if (activeTool !== "cursor") {
          setActiveTool("cursor");
          e.stopPropagation();
          return;
        }
        if (selectedDrawingId) {
          setSelectedDrawingId(null);
          e.stopPropagation();
          return;
        }
        if (consumed) {
          e.stopPropagation();
        }
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedDrawingId) {
        e.preventDefault();
        handleDeleteSelectedDrawing();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedoDrawing();
        } else {
          handleUndoDrawing();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedoDrawing();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d" && selectedDrawingId) {
        e.preventDefault();
        handleCloneDrawing(selectedDrawingId);
        return;
      }
      if (e.altKey && e.key.toLowerCase() === "d" && enableDrawingTools) {
        e.preventDefault();
        setDrawingToolbarOpen((v) => !v);
        return;
      }
      if (e.altKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        handleCycleMagnet();
        return;
      }
      if (e.altKey && e.key.toLowerCase() === "h" && enableDrawingTools) {
        e.preventDefault();
        handleToggleHideAllDrawings();
        return;
      }
      const ctrl = kinematicsRef.current;
      if (!ctrl) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        ctrl.panByBars(e.shiftKey ? -24 : -6);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        ctrl.panByBars(e.shiftKey ? 24 : 6);
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        ctrl.zoomByFactor(0.82);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        ctrl.zoomByFactor(1.22);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        handleResetScale();
      } else if (e.key === "g" || e.key === "G" || e.key === "End") {
        e.preventDefault();
        handleJumpToLive();
      }
    },
    [
      activeTool,
      cancelActiveDrawingInteraction,
      enableDrawingTools,
      handleCloneDrawing,
      handleCycleMagnet,
      handleDeleteSelectedDrawing,
      handleJumpToLive,
      handleRedoDrawing,
      handleResetScale,
      handleToggleHideAllDrawings,
      handleUndoDrawing,
      scheduleHudDraw,
      selectedDrawingId,
      setActiveTool,
      setDrawingToolbarOpen,
    ],
  );

  const handleContainerKeyUp = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Shift" && (draftRef.current || draggingHandleRef.current)) {
        if (lastPointerClientRef.current) {
          lastPointerClientRef.current.shiftKey = false;
          syncActiveDrawingFromPointerRef.current();
          scheduleHudDraw();
        }
      }
    },
    [scheduleHudDraw],
  );

  const resolveSnappedChartPoint = useCallback(
    (relX: number, relY: number, forceStrongMagnet = false) => {
      const vp = viewportRef.current;
      if (!vp) return null;
      const layout = bufferRef.current.getLayout();
      const plotH = getMainPlotHeight(dimensionsRef.current.height);
      const raw = screenPointToChartCoords(relX, relY, vp, layout.times, plotH);
      const snapRes = snapToCandleBuffer(
        raw.time,
        raw.price,
        relY,
        bufferRef.current,
        vp,
        plotH,
        magnetModeRef.current,
        forceStrongMagnet,
      );
      if (snapRes.snapped && snapRes.snapX != null && snapRes.snapY != null) {
        snapIndicatorRef.current = { x: snapRes.snapX, y: snapRes.snapY };
      } else {
        snapIndicatorRef.current = null;
      }
      return {
        time: snapRes.time,
        price: snapRes.price,
        logical: raw.logical,
        vp,
        plotH,
        layout,
      };
    },
    [getMainPlotHeight],
  );

  const applyDrawingPointerUpdate = useCallback(
    (relX: number, relY: number, ctrlKey: boolean, shiftKey: boolean): boolean => {
      const resolved = resolveSnappedChartPoint(relX, relY, ctrlKey);
      if (!resolved) return false;

      if (isShiftMeasuringRef.current && measurePreviewRef.current) {
        measurePreviewRef.current = {
          ...measurePreviewRef.current,
          t2: resolved.time,
          p2: resolved.price,
        };
        return true;
      }

      if (draftRef.current) {
        let nextTime = resolved.time;
        let nextPrice = resolved.price;
        if (
          shiftKey &&
          (draftRef.current.tool === "trendline" ||
            draftRef.current.tool === "ray" ||
            draftRef.current.tool === "arrow")
        ) {
          const lockedCoords = resolveAngleLockedCoords(
            draftRef.current.t1,
            draftRef.current.p1,
            relX,
            relY,
            resolved.vp,
            resolved.layout.times,
            resolved.plotH,
          );
          nextTime = lockedCoords.time;
          nextPrice = lockedCoords.price;
          snapIndicatorRef.current = null;
        }
        draftRef.current.t2 = nextTime;
        draftRef.current.p2 = nextPrice;
        return true;
      }

      if (draggingHandleRef.current && activeDragDrawingRef.current) {
        const drag = draggingHandleRef.current;
        const baseDrawing = drag.anchorStart ? drag.anchorStart.original : activeDragDrawingRef.current;
        let nextTime = resolved.time;
        let nextPrice = resolved.price;

        if (
          shiftKey &&
          (baseDrawing.type === "trendline" ||
            baseDrawing.type === "ray" ||
            baseDrawing.type === "arrow") &&
          (drag.handle === "p1" || drag.handle === "p2") &&
          baseDrawing.t2 != null &&
          baseDrawing.p2 != null
        ) {
          const anchorTime = drag.handle === "p1" ? baseDrawing.t2 : baseDrawing.t1;
          const anchorPrice = drag.handle === "p1" ? baseDrawing.p2 : baseDrawing.p1;
          const lockedCoords = resolveAngleLockedCoords(
            anchorTime,
            anchorPrice,
            relX,
            relY,
            resolved.vp,
            resolved.layout.times,
            resolved.plotH,
          );
          nextTime = lockedCoords.time;
          nextPrice = lockedCoords.price;
          snapIndicatorRef.current = null;
        } else if (shiftKey && drag.handle === "body" && drag.anchorStart) {
          const { plotWidth } = resolved.vp.dimensions;
          const sxStart = logicalToScreenX(
            timeToLogical(drag.anchorStart.t, resolved.layout.times),
            resolved.vp.logicalRange,
            plotWidth,
          );
          const syStart = priceToScreenY(
            drag.anchorStart.p,
            resolved.vp.priceRange,
            resolved.plotH,
          );
          if (Math.abs(relX - sxStart) >= Math.abs(relY - syStart)) {
            nextPrice = drag.anchorStart.p;
          } else {
            nextTime = drag.anchorStart.t;
          }
          snapIndicatorRef.current = null;
        }

        drag.moved = true;
        activeDragDrawingRef.current = applyDrawingHandleDrag(
          baseDrawing,
          drag.handle,
          nextTime,
          nextPrice,
          drag.anchorStart,
        );
        return true;
      }

      return false;
    },
    [resolveSnappedChartPoint],
  );

  const syncActiveDrawingFromPointer = useCallback(() => {
    if (
      !draggingHandleRef.current &&
      !draftRef.current &&
      !isShiftMeasuringRef.current
    ) {
      return;
    }
    const lastClient = lastPointerClientRef.current;
    const container = containerRef.current;
    if (!lastClient || !container) return;
    const rect =
      containerRectRef.current ??
      (containerRectRef.current = container.getBoundingClientRect());
    const relX = lastClient.x - rect.left;
    const relY = lastClient.y - rect.top;
    applyDrawingPointerUpdate(relX, relY, lastClient.ctrlKey, lastClient.shiftKey);
  }, [applyDrawingPointerUpdate]);
  syncActiveDrawingFromPointerRef.current = syncActiveDrawingFromPointer;

  const finalizeDraft = useCallback(
    (draft: DrawingDraftState) => {
      const vp = viewportRef.current;
      if (!vp) return;
      kinematicsRef.current?.setEdgePanVelocity(0);
      releaseContainerPointerCapture();
      if (draft.tool === "measure") {
        measurePreviewRef.current = {
          t1: draft.t1,
          p1: draft.p1,
          t2: draft.t2,
          p2: draft.p2,
        };
        draftRef.current = null;
        setActiveTool("cursor");
        drawHudOnlyRef.current();
        return;
      }

      const id = `${draft.tool}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (draft.tool === "position_long" || draft.tool === "position_short") {
        const span = Math.abs(vp.priceRange.max - vp.priceRange.min);
        const { stopPrice, targetPrice } = createDefaultRiskRewardLevels(
          draft.tool,
          draft.p1,
          draft.p2,
          span,
        );
        pushDrawing(
          {
            id,
            type: draft.tool,
            t1: draft.t1,
            p1: draft.p1,
            t2: draft.t2 === draft.t1 ? draft.t1 + 3600 : draft.t2,
            p2: draft.p2,
            stopPrice,
            targetPrice,
          },
          draft.tool === "position_long" ? "Đã tạo kế hoạch Long" : "Đã tạo kế hoạch Short",
        );
      } else {
        pushDrawing(
          {
            id,
            type: draft.tool,
            t1: draft.t1,
            p1: draft.p1,
            t2: draft.t2,
            p2: draft.p2,
            extendRight: draft.tool === "ray",
            ...(draft.color ? { color: draft.color } : {}),
          },
          "Đã thêm hình vẽ",
        );
      }

      draftRef.current = null;
      snapIndicatorRef.current = null;
      if (!stayInDrawingModeRef.current) {
        setActiveTool("cursor");
      }
      drawHudOnlyRef.current();
    },
    [pushDrawing, releaseContainerPointerCapture, setActiveTool],
  );

  const handleContainerPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      setContextMenu(null);
      if (e.button !== 0 || !containerRef.current || !viewportRef.current) return;
      if (!isMatchingCapturedPointer(activePointerIdRef.current, e.pointerId)) return;
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      lastPointerClientRef.current = {
        x: e.clientX,
        y: e.clientY,
        ctrlKey: e.ctrlKey || e.metaKey,
        shiftKey: e.shiftKey,
      };

      const rect = containerRef.current.getBoundingClientRect();
      containerRectRef.current = rect;
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      const vp = viewportRef.current;
      const plotH = getMainPlotHeight(dimensionsRef.current.height);

      // Ignore clicks outside main plot (scales handle their own drag/double-click)
      if (relX < 0 || relX >= vp.dimensions.plotWidth || relY < 0 || relY > plotH) {
        return;
      }

      // Skip if clicking a timeline mark
      for (const h of timelineMarkHitsRef.current) {
        if (Math.hypot(relX - h.x, relY - h.y) <= h.radius + 6) {
          return;
        }
      }

      const resolved = resolveSnappedChartPoint(relX, relY, e.ctrlKey || e.metaKey);
      if (!resolved) return;

      // 1. Active drawing / measure tool placement
      if (activeToolRef.current !== "cursor") {
        const tool = activeToolRef.current;
        const preferredColor = defaultDrawingColorRef.current ?? undefined;
        if (tool === "horizontal" || tool === "horizontal_ray" || tool === "vertical") {
          const prefix =
            tool === "horizontal" ? "h" : tool === "horizontal_ray" ? "hr" : "v";
          const statusMsg =
            tool === "horizontal"
              ? `Đã đặt đường ngang ${resolved.price.toFixed(decimals)}`
              : tool === "horizontal_ray"
                ? `Đã đặt tia ngang ${resolved.price.toFixed(decimals)}`
                : "Đã đặt đường dọc";
          pushDrawing(
            {
              id: `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type: tool,
              t1: resolved.time,
              p1: resolved.price,
              ...(tool === "horizontal_ray" ? { extendRight: true } : {}),
              ...(preferredColor ? { color: preferredColor } : {}),
            },
            statusMsg,
          );
          snapIndicatorRef.current = null;
          if (!stayInDrawingModeRef.current) {
            setActiveTool("cursor");
          }
          return;
        }

        if (!draftRef.current) {
          measurePreviewRef.current = null;
          captureContainerPointer(e.pointerId);
          draftRef.current = {
            tool,
            t1: resolved.time,
            p1: resolved.price,
            t2: resolved.time,
            p2: resolved.price,
            color: preferredColor,
          };
          draftDownTimeRef.current = performance.now();
          drawHudOnlyRef.current();
        } else {
          applyDrawingPointerUpdate(relX, relY, e.ctrlKey || e.metaKey, e.shiftKey);
          finalizeDraft(draftRef.current);
        }
        return;
      }

      // 2. Cursor mode: hit-test existing drawings for selection / handle drag
      // Check drawing handles before Shift+Measure so Shift+dragging an endpoint constrains angle
      const hit = hitTestDrawings(
        relX,
        relY,
        visibleDrawingsRef.current,
        vp,
        resolved.layout.times,
        plotH,
      );
      if (hit && (!e.shiftKey || hit.handle !== "body")) {
        const targetDrawing = visibleDrawingsRef.current.find((d) => d.id === hit.drawingId);
        setSelectedDrawingId(hit.drawingId);
        if (targetDrawing) {
          if (targetDrawing.locked) {
            hoveredDrawingRef.current = null;
            setContainerCursor("default");
            drawHudOnlyRef.current();
            return;
          }
          hoveredDrawingRef.current = null;
          pendingDragCommitRef.current = null;
          draggingHandleRef.current = {
            drawingId: hit.drawingId,
            handle: hit.handle,
            anchorStart:
              hit.handle === "body"
                ? { t: resolved.time, p: resolved.price, original: { ...targetDrawing } }
                : undefined,
            snapshotBefore: drawingsRef.current,
            moved: false,
            pointerId: e.pointerId,
          };
          activeDragDrawingRef.current = { ...targetDrawing };
          captureContainerPointer(e.pointerId);
          kinematicsRef.current?.setPanPaused(true);
          setContainerCursor(
            hit.handle === "stop" ||
              hit.handle === "target" ||
              targetDrawing.type === "horizontal"
              ? "ns-resize"
              : targetDrawing.type === "vertical"
                ? "ew-resize"
                : "grabbing",
          );
          drawFrameRef.current();
        }
        return;
      }

      // 3. Shift+Drag instant measure while in cursor mode (when not grabbing a drawing handle)
      if (e.shiftKey) {
        isShiftMeasuringRef.current = true;
        hoveredDrawingRef.current = null;
        captureContainerPointer(e.pointerId);
        measurePreviewRef.current = {
          t1: resolved.time,
          p1: resolved.price,
          t2: resolved.time,
          p2: resolved.price,
        };
        drawHudOnlyRef.current();
        return;
      }

      if (measurePreviewRef.current) {
        measurePreviewRef.current = null;
        drawHudOnlyRef.current();
      }
      if (selectedDrawingIdRef.current) {
        setSelectedDrawingId(null);
      }
    },
    [
      applyDrawingPointerUpdate,
      captureContainerPointer,
      decimals,
      finalizeDraft,
      getMainPlotHeight,
      pushDrawing,
      resolveSnappedChartPoint,
      setActiveTool,
      setContainerCursor,
    ],
  );

  const handleContainerPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!containerRef.current || !viewportRef.current) return;
      if (!isMatchingCapturedPointer(activePointerIdRef.current, e.pointerId)) return;

      lastPointerClientRef.current = {
        x: e.clientX,
        y: e.clientY,
        ctrlKey: e.ctrlKey || e.metaKey,
        shiftKey: e.shiftKey,
      };

      // Fast short-circuit during normal chart pan/axis scale: zero layout reads or drawing hit-tests
      if (
        kinematicsRef.current?.isActivelyDragging() &&
        !draggingHandleRef.current &&
        !isShiftMeasuringRef.current &&
        !draftRef.current &&
        activeToolRef.current === "cursor"
      ) {
        if (hoveredDrawingRef.current) {
          hoveredDrawingRef.current = null;
          scheduleHudDraw();
        }
        setContainerCursor("grabbing");
        return;
      }

      const rect =
        containerRectRef.current ??
        (containerRectRef.current = containerRef.current.getBoundingClientRect());
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      const vp = viewportRef.current;
      const plotH = getMainPlotHeight(dimensionsRef.current.height);

      // 1. Imperative 120fps handle/body drag (ZERO React re-renders, ZERO localStorage writes)
      if (draggingHandleRef.current) {
        const drag = draggingHandleRef.current;
        const isVerticalOnly =
          drag.handle === "stop" ||
          drag.handle === "target" ||
          activeDragDrawingRef.current?.type === "horizontal";
        const isHorizontalOnly = activeDragDrawingRef.current?.type === "vertical";
        setContainerCursor(
          isVerticalOnly
            ? "ns-resize"
            : isHorizontalOnly
              ? "ew-resize"
              : "grabbing",
        );
        kinematicsRef.current?.setEdgePanVelocity(
          computeEdgeAutoPanVelocity(relX, vp.dimensions.plotWidth),
        );
        applyDrawingPointerUpdate(relX, relY, e.ctrlKey || e.metaKey, e.shiftKey);
        scheduleHudDraw();
        return;
      }

      // 2. Active draft preview or Shift+Measure drag
      if (draftRef.current || isShiftMeasuringRef.current) {
        setContainerCursor("crosshair");
        kinematicsRef.current?.setEdgePanVelocity(
          computeEdgeAutoPanVelocity(relX, vp.dimensions.plotWidth),
        );
        applyDrawingPointerUpdate(relX, relY, e.ctrlKey || e.metaKey, e.shiftKey);
        scheduleHudDraw();
        return;
      }

      const zone = kinematicsRef.current?.getInteractionZone(relX, relY) ?? "plot";

      // 3. Active drawing tool waiting for first click (preview magnet snap inside plot)
      if (activeToolRef.current !== "cursor") {
        if (zone === "price-scale") {
          setContainerCursor("ns-resize");
          if (snapIndicatorRef.current) {
            snapIndicatorRef.current = null;
            scheduleHudDraw();
          }
        } else if (zone === "time-scale") {
          setContainerCursor("ew-resize");
          if (snapIndicatorRef.current) {
            snapIndicatorRef.current = null;
            scheduleHudDraw();
          }
        } else {
          setContainerCursor("crosshair");
          resolveSnappedChartPoint(relX, relY, e.ctrlKey || e.metaKey);
          scheduleHudDraw();
        }
        return;
      }

      // 4. Idle cursor mode: clear snap indicator, update adaptive hover pre-highlight & cursor
      let needsHudDraw = false;
      if (snapIndicatorRef.current) {
        snapIndicatorRef.current = null;
        needsHudDraw = true;
      }

      if (zone === "price-scale") {
        setContainerCursor("ns-resize");
        if (hoveredDrawingRef.current) {
          hoveredDrawingRef.current = null;
          needsHudDraw = true;
        }
      } else if (zone === "time-scale") {
        setContainerCursor("ew-resize");
        if (hoveredDrawingRef.current) {
          hoveredDrawingRef.current = null;
          needsHudDraw = true;
        }
      } else if (
        visibleDrawingsRef.current.length > 0 &&
        !kinematicsRef.current?.isInteracting() &&
        relX >= 0 &&
        relX < vp.dimensions.plotWidth &&
        relY >= 0 &&
        relY <= plotH
      ) {
        const layout = bufferRef.current.getLayout();
        const hit = hitTestDrawings(
          relX,
          relY,
          visibleDrawingsRef.current,
          vp,
          layout.times,
          plotH,
        );
        const prevHover = hoveredDrawingRef.current;
        if (prevHover?.drawingId !== hit?.drawingId || prevHover?.handle !== hit?.handle) {
          hoveredDrawingRef.current = hit;
          needsHudDraw = true;
        }
        setContainerCursor(getDrawingHoverCursor(hit, visibleDrawingsRef.current));
      } else {
        if (hoveredDrawingRef.current) {
          hoveredDrawingRef.current = null;
          needsHudDraw = true;
        }
        setContainerCursor("crosshair");
      }

      if (needsHudDraw) {
        scheduleHudDraw();
      }
    },
    [
      applyDrawingPointerUpdate,
      getMainPlotHeight,
      resolveSnappedChartPoint,
      scheduleHudDraw,
      setContainerCursor,
    ],
  );

  const handleContainerPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isIgnoredMouseRelease(e.button, e.pointerType)) return;
      if (!isMatchingCapturedPointer(activePointerIdRef.current, e.pointerId)) return;
      kinematicsRef.current?.setEdgePanVelocity(0);
      releaseContainerPointerCapture(e.pointerId);

      if (!draggingHandleRef.current && !isShiftMeasuringRef.current && activeToolRef.current === "cursor") {
        setContainerCursor("crosshair");
      }
      if (isShiftMeasuringRef.current) {
        isShiftMeasuringRef.current = false;
        snapIndicatorRef.current = null;
        drawHudOnlyRef.current();
        return;
      }

      if (draggingHandleRef.current) {
        const drag = draggingHandleRef.current;
        const finalDrawing = activeDragDrawingRef.current;
        draggingHandleRef.current = null;
        snapIndicatorRef.current = null;
        kinematicsRef.current?.setPanPaused(activeToolRef.current !== "cursor");

        const didCommitDrag = Boolean(drag.moved && finalDrawing);
        if (didCommitDrag && finalDrawing) {
          if (drawingHudRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
            cancelAnimationFrame(drawingHudRafRef.current);
            drawingHudRafRef.current = null;
          }
          if (hudRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
            cancelAnimationFrame(hudRafRef.current);
            hudRafRef.current = null;
          }
          if (pendingCrosshairRef.current) {
            const pending = pendingCrosshairRef.current;
            pendingCrosshairRef.current = null;
            applyCrosshairPosition(pending.x, pending.y);
          }
          const nextDrawings = drag.snapshotBefore.map((d) =>
            d.id === drag.drawingId ? finalDrawing : d,
          );
          const originalDrawing =
            drag.snapshotBefore.find((d) => d.id === drag.drawingId) ?? null;
          pendingDragCommitRef.current = {
            expectedDrawings: nextDrawings,
            originalDrawing,
          };
          activeDragDrawingRef.current = finalDrawing;
          drawingsRef.current = nextDrawings;
          setDrawings(nextDrawings);
          setDrawingHistory((h) => [...h.slice(-29), drag.snapshotBefore]);
          setDrawingRedoHistory([]);
        } else {
          pendingDragCommitRef.current = null;
          activeDragDrawingRef.current = null;
        }

        if (containerRef.current && viewportRef.current && activeToolRef.current === "cursor") {
          const rect =
            containerRectRef.current ??
            (containerRectRef.current = containerRef.current.getBoundingClientRect());
          const relX = e.clientX - rect.left;
          const relY = e.clientY - rect.top;
          const vp = viewportRef.current;
          const plotH = getMainPlotHeight(dimensionsRef.current.height);
          const inPlot =
            relX >= 0 && relX < vp.dimensions.plotWidth && relY >= 0 && relY <= plotH;
          if (inPlot) {
            const layout = bufferRef.current.getLayout();
            const hit = hitTestDrawings(
              relX,
              relY,
              visibleDrawingsRef.current,
              vp,
              layout.times,
              plotH,
            );
            hoveredDrawingRef.current = hit;
            setContainerCursor(getDrawingHoverCursor(hit, visibleDrawingsRef.current));
          } else {
            hoveredDrawingRef.current = null;
          }
        }

        if (didCommitDrag) {
          drawHudOnlyRef.current();
        } else {
          drawFrameRef.current();
        }
        return;
      }

      if (draftRef.current && pointerDownPosRef.current) {
        const dist = Math.hypot(
          e.clientX - pointerDownPosRef.current.x,
          e.clientY - pointerDownPosRef.current.y,
        );
        // Support both click-click and drag-release workflows
        if (dist >= 10) {
          if (containerRef.current) {
            const rect =
              containerRectRef.current ??
              (containerRectRef.current = containerRef.current.getBoundingClientRect());
            applyDrawingPointerUpdate(
              e.clientX - rect.left,
              e.clientY - rect.top,
              e.ctrlKey || e.metaKey,
              e.shiftKey,
            );
          }
          finalizeDraft(draftRef.current);
        }
      }
    },
    [
      applyCrosshairPosition,
      applyDrawingPointerUpdate,
      finalizeDraft,
      getMainPlotHeight,
      releaseContainerPointerCapture,
      setContainerCursor,
    ],
  );

  const handleContainerPointerLeave = useCallback(() => {
    if (
      !draggingHandleRef.current &&
      !draftRef.current &&
      !isShiftMeasuringRef.current &&
      hoveredDrawingRef.current
    ) {
      hoveredDrawingRef.current = null;
      scheduleHudDraw();
    }
  }, [scheduleHudDraw]);

  const handleContainerContextMenu = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !viewportRef.current) return;
    e.preventDefault();
    const rect = containerRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const vp = viewportRef.current;
    const plotH = getMainPlotHeight(dimensionsRef.current.height);
    const layout = bufferRef.current.getLayout();
    const cursorPrice =
      relY >= 0 && relY <= plotH
        ? screenYToPrice(relY, vp.priceRange, plotH)
        : null;
    let timeSec: number | null = null;
    let barIndex = -1;
    if (relX >= 0 && relX <= vp.dimensions.plotWidth && layout.count > 0) {
      const logical = screenXToLogical(relX, vp.logicalRange, vp.dimensions.plotWidth);
      const idx = Math.max(0, Math.min(layout.count - 1, Math.round(logical)));
      barIndex = idx;
      timeSec = layout.times[idx] ?? null;
    }
    const drawingHit =
      relX >= 0 &&
      relX < vp.dimensions.plotWidth &&
      relY >= 0 &&
      relY <= plotH &&
      visibleDrawingsRef.current.length > 0
        ? hitTestDrawings(relX, relY, visibleDrawingsRef.current, vp, layout.times, plotH)
        : null;
    if (drawingHit) {
      setSelectedDrawingId(drawingHit.drawingId);
    }
    setContextMenu({
      x: Math.min(Math.max(8, relX), Math.max(8, vp.dimensions.width - 224)),
      y: Math.min(Math.max(8, relY), Math.max(8, vp.dimensions.height - 360)),
      price: cursorPrice,
      timeSec,
      barIndex,
      drawingId: drawingHit?.drawingId ?? null,
    });
  }, [getMainPlotHeight]);

  const handleContainerDoubleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !viewportRef.current || !kinematicsRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const zone = kinematicsRef.current.getInteractionZone(clickX, clickY);
    if (zone === "price-scale") {
      kinematicsRef.current.resetPriceScale();
      setLocalPriceScale((prev) => ({ ...prev, autoScale: true }));
    } else if (zone === "time-scale") {
      handleResetScale();
    }
  }, [handleResetScale]);
  // Handle click on chart elements (Timeline Marks, Pointer clicks with drag guard)
  const handleContainerClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !viewportRef.current) return;

    // Ignore clicks that were actually pan/scale drags (> 4px travel)
    if (pointerDownPosRef.current) {
      const dragDist = Math.hypot(
        e.clientX - pointerDownPosRef.current.x,
        e.clientY - pointerDownPosRef.current.y,
      );
      if (dragDist > 4) return;
    }

    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Check timeline mark hits
    const hits = timelineMarkHitsRef.current;
    for (const h of hits) {
      if (Math.hypot(clickX - h.x, clickY - h.y) <= h.radius + 6) {
        const order: Record<string, number> = { news: 0, trade: 1, prop_reset: 2, killzone: 3, custom: 4 };
        const sorted = [...h.marks].sort(
          (a, b) => (order[a.group ?? "custom"] ?? 4) - (order[b.group ?? "custom"] ?? 4),
        );
        setSelectedMarkCluster(sorted);
        if (sorted[0]) {
          onMarkClickRef.current?.(sorted[0]);
        }
        return;
      }
    }
  }, []);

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
      {/* Interactive Drawing & Measurement Toolbar (Desktop structural left dock + floating quickbar/triggers) */}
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
          onCycleMagnet={handleCycleMagnet}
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
          onToggleHideAllDrawings={handleToggleHideAllDrawings}
          canUndo={drawingHistory.length > 0}
          onUndo={handleUndoDrawing}
          canRedo={drawingRedoHistory.length > 0}
          onRedo={handleRedoDrawing}
          hasDrawings={drawings.length > 0}
          onClearDrawings={handleClearDrawings}
          isDark={theme.isDark}
          defaultColor={defaultDrawingColor}
          onDefaultColorChange={handleDefaultDrawingColorChange}
          selectedDrawingId={selectedDrawingId}
          selectedDrawing={selectedDrawing}
          onUpdateSelectedDrawing={handleUpdateSelectedDrawing}
          onCloneSelected={() => handleCloneDrawing()}
          onDeleteSelected={handleDeleteSelectedDrawing}
          drawingCount={drawings.length}
          statusMessage={statusMessage}
          hideFloatingTriggers={hideFloatingDrawingTriggers}
        />
      )}

      {/* Plot Stage Wrapper — stays right of the 44px left drawing dock on desktop */}
      <div className="relative flex flex-1 min-w-0 min-h-0 flex-col">
      {/* Floating Non-Obstructing OHLC Telemetry Overlay (reclaims 24px of chart plot height) */}
      <div
        className="pointer-events-none absolute left-2 top-1 right-16 z-[6] flex h-5 items-center justify-between gap-2 font-mono text-[11px] leading-none"
        style={{ color: theme.text }}
      >
        <div
          ref={ohlcPillRef}
          className={cn(
            "inline-flex min-w-0 items-center gap-2 overflow-hidden rounded px-1.5 py-0.5",
            theme.isDark && "backdrop-blur-[2px]",
          )}
          style={{
            backgroundColor: colorToRgba(theme.background, theme.isDark ? 0.78 : 0.94),
            color: theme.text,
          }}
        >
          <span
            ref={legendTitleRef}
            className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider"
            style={{ color: theme.textMuted }}
          >
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: theme.livePriceBull ?? theme.bull }}
              aria-hidden="true"
            />
            <span>OHLC</span>
          </span>
          <div
            ref={legendOhlcContainerRef}
            className="hidden min-w-0 items-center gap-x-2 overflow-hidden sm:gap-x-3"
          >
            <span
              ref={legendModeDotRef}
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: theme.livePriceBull ?? theme.bull }}
              aria-hidden="true"
            />
            <span
              ref={legendTimeRef}
              className="hidden @[400px]/aurora:inline min-w-0 truncate leading-none tabular-nums"
              style={{ color: theme.textMuted }}
            />
            <span className="hidden @[540px]/aurora:inline-flex shrink-0 items-center leading-none">
              <span className="mr-1" style={{ color: theme.textMuted }}>O</span>
              <span
                ref={legendOpenRef}
                className="inline-flex items-center font-medium leading-none tabular-nums"
                style={{ color: theme.text }}
              />
            </span>
            <span className="hidden @[540px]/aurora:inline-flex shrink-0 items-center leading-none">
              <span className="mr-1" style={{ color: theme.textMuted }}>H</span>
              <span
                ref={legendHighRef}
                className="inline-flex items-center font-medium leading-none tabular-nums"
                style={{ color: theme.text }}
              />
            </span>
            <span className="hidden @[540px]/aurora:inline-flex shrink-0 items-center leading-none">
              <span className="mr-1" style={{ color: theme.textMuted }}>L</span>
              <span
                ref={legendLowRef}
                className="inline-flex items-center font-medium leading-none tabular-nums"
                style={{ color: theme.text }}
              />
            </span>
            <span className="inline-flex shrink-0 items-center leading-none">
              <span className="mr-1" style={{ color: theme.textMuted }}>C</span>
              <span
                ref={legendCloseRef}
                className="inline-flex items-center font-medium leading-none tabular-nums"
              />
            </span>
            <span
              ref={legendChangeRef}
              className="inline-flex shrink-0 items-center font-medium leading-none tabular-nums"
            />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isLoadingOlder ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-warn">
              <Spinner size="sm" variant="ring" className="size-2.5" />
              <span>Loading…</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Canvas Stage — containerRef stays strictly here so ResizeObserver & kinematics match 1:1 */}
      <div
        ref={containerRef}
        tabIndex={0}
        onPointerDown={handleContainerPointerDown}
        onPointerMove={handleContainerPointerMove}
        onPointerUp={handleContainerPointerUp}
        onPointerCancel={(e) => {
          if (!isMatchingCapturedPointer(activePointerIdRef.current, e.pointerId)) return;
          cancelActiveDrawingInteraction(e.pointerId);
        }}
        onPointerLeave={handleContainerPointerLeave}
        onClick={handleContainerClick}
        onDoubleClick={handleContainerDoubleClick}
        onContextMenu={handleContainerContextMenu}
        onKeyDown={handleContainerKeyDown}
        onKeyUp={handleContainerKeyUp}
        className="relative min-h-0 w-full flex-1 overflow-hidden [contain:layout_style_paint] outline-none focus-visible:ring-1 focus-visible:ring-primary/50"
        style={{
          backgroundColor: theme.background,
          touchAction: "none",
        }}
      >
        <div
          ref={chartStageRef}
          className="pointer-events-none absolute inset-0 origin-top-left transform-gpu"
        >
          <div
            ref={plotLayersRef}
            className="pointer-events-none absolute inset-0 z-[1] origin-top-left"
          >
            {/* Layer 0: Background Canvas 2D (Grid, Bands, Box Fills) (z-0) */}
            <canvas
              ref={backgroundCanvasRef}
              id="aurora-background-canvas"
              className="pointer-events-none absolute left-0 top-0 z-[0]"
            />

            {/* Layer 1: GPU Base WebGL2 Canvas (z-1) */}
            <canvas
              key={glCanvasKey}
              ref={glCanvasRef}
              id="aurora-gl-canvas"
              className={cn(
                "pointer-events-none absolute left-0 top-0 z-[1]",
                !isWebGLSupported && "hidden"
              )}
            />

            {/* Layer 2: Grid & Primitives Canvas 2D (z-2) */}
            <canvas
              ref={primitivesCanvasRef}
              id="aurora-primitives-canvas"
              className="pointer-events-none absolute left-0 top-0 z-[2]"
            />
          </div>

          {/* Layer 3: Scales Canvas 2D (z-3) */}
          <canvas
            ref={scalesCanvasRef}
            id="aurora-scales-canvas"
            className="pointer-events-none absolute left-0 top-0 z-[3]"
          />

          {/* Layer 4: HUD & Crosshairs Canvas 2D (z-4) */}
          <canvas
            ref={hudCanvasRef}
            id="aurora-hud-canvas"
            className="pointer-events-none absolute left-0 top-0 z-[4]"
          />

          {/* Layer 4.5: Right Price Scale Rolling Badges (Zero React re-renders) (z-5) */}
          <div
            ref={scaleOverlayRef}
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 z-[5] overflow-hidden"
          >
            <div
              ref={livePriceBadgeRef}
              style={{
                display: "none",
                fontSize: `${Math.round(10.5 * chartTextScale * 2) / 2}px`,
                height: `${Math.round(18 * Math.max(1, chartTextScale))}px`,
              }}
              className="absolute left-[2px] right-[2px] top-0 items-center justify-center rounded-[3px] px-[2px] font-mono font-bold leading-none text-white select-none"
            >
              <span ref={livePriceTextRef} className="overflow-hidden whitespace-nowrap" />
            </div>
            <div
              ref={countdownBadgeRef}
              style={{
                display: "none",
                fontSize: `${Math.round(10.5 * chartTextScale * 2) / 2}px`,
                height: `${Math.round(16 * Math.max(1, chartTextScale))}px`,
              }}
              className="absolute left-[3px] right-[3px] top-0 items-center justify-center rounded-[2px] border font-mono font-bold leading-none select-none"
            >
              <span ref={countdownTextRef} />
            </div>
            <div
              ref={crosshairBadgeRef}
              style={{
                display: "none",
                fontSize: `${Math.round(10.5 * chartTextScale * 2) / 2}px`,
                height: `${Math.round(18 * Math.max(1, chartTextScale))}px`,
              }}
              className="absolute left-[2px] right-[2px] top-0 items-center justify-center rounded-[2px] border px-[2px] font-mono font-medium leading-none select-none"
            >
              <span ref={crosshairTextRef} className="overflow-hidden whitespace-nowrap" />
            </div>
          </div>
        </div>

        {/* Floating Timeline Mark Hover Tooltip (z-15) */}
        {hoveredMarkInfo && (() => {
          const order: Record<string, number> = { news: 0, trade: 1, prop_reset: 2, killzone: 3, custom: 4 };
          const sortedMarks = [...hoveredMarkInfo.marks].sort(
            (a, b) => (order[a.group ?? "custom"] ?? 4) - (order[b.group ?? "custom"] ?? 4),
          );
          const newsItems = sortedMarks.filter((m) => m.group === "news");
          const tradeItems = sortedMarks.filter((m) => m.group === "trade");
          const otherItems = sortedMarks.filter((m) => m.group !== "news" && m.group !== "trade");

          return (
            <div
              className="pointer-events-none absolute z-[15] -translate-x-1/2 -translate-y-full pb-2.5 animate-in fade-in zoom-in-95 duration-150"
              style={{
                left: Math.max(140, Math.min((dimensionsRef.current.width || 400) - 140, hoveredMarkInfo.x)),
                top: Math.max(82, hoveredMarkInfo.y - 12),
              }}
            >
              <div className={cn("flex flex-col gap-2 min-w-[230px] max-w-[290px] rounded-xl px-3 py-2.5 text-xs", FROSTED_TOOLTIP_SURFACE)}>
                {newsItems.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <span>Tin tức ({newsItems.length})</span>
                      <span className="text-bear">News</span>
                    </div>
                    {groupByDateAndTime(newsItems.slice(0, 3), (m) => toUnixSeconds(m.time)).map((g) =>
                      g.slots.map((s) => (
                        <div key={`${g.date}-${s.time}`} className="flex flex-col gap-1">
                          {g.date !== "—" && (
                            <div className="flex items-center gap-1.5 font-mono tabular-nums text-[9.5px] text-muted-foreground/85 px-0.5">
                              <span>{g.date}</span>
                              <span className="opacity-45">·</span>
                              <span className="text-foreground/90 font-semibold">{s.time}</span>
                            </div>
                          )}
                          <div className="flex flex-col gap-1">
                            {s.items.map((m) => {
                              const imp = String(m.data?.impact ?? "").toUpperCase();
                              const impVariant = imp === "HIGH" ? "destructive" : imp === "MEDIUM" ? "warning" : "info";
                              const accent = m.glyph?.color || (isDark ? "#ff4660" : "#dc2626");
                              return (
                                <div key={m.id} className="flex flex-col gap-0.5 rounded-lg bg-muted/45 px-2 py-1.5 border border-border-subtle">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="inline-block size-2 rounded-full shrink-0"
                                      style={{ background: accent }}
                                    />
                                    <span className="font-semibold text-[11px] text-foreground truncate flex-1">{m.title}</span>
                                    {imp && (
                                      <Badge variant={impVariant} size="sm" className="h-4 px-1 text-[9.5px] uppercase font-bold">
                                        {imp}
                                      </Badge>
                                    )}
                                  </div>
                                  {m.tooltip && (
                                    <p className="text-[10px] text-muted-foreground truncate">{m.tooltip}</p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )),
                    )}
                    {newsItems.length > 3 && (
                      <span className="text-[10px] text-muted-foreground">+{newsItems.length - 3} tin khác…</span>
                    )}
                  </div>
                )}

                {tradeItems.length > 0 && (
                  <div className={cn("flex flex-col gap-1", newsItems.length > 0 && "pt-1.5 border-t border-border-subtle")}>
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <span>Lịch sử lệnh ({tradeItems.length})</span>
                      <span className="text-bull">MT5</span>
                    </div>
                    {tradeItems.slice(0, 3).map((m) => {
                      const pnlStr = m.data?.profit ? String(m.data.profit) : "";
                      const isLoss = pnlStr.startsWith("-");
                      return (
                        <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/45 px-2 py-1 border border-border-subtle text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="inline-block size-1.5 rounded-full shrink-0"
                              style={{ background: m.glyph?.color || (isDark ? "#00d67d" : "#16a34a") }}
                            />
                            <span className="truncate text-foreground">{m.title}</span>
                          </div>
                          {pnlStr && (
                            <span className={cn("font-mono font-bold tabular-nums shrink-0", isLoss ? "text-bear" : "text-bull")}>
                              {pnlStr}
                            </span>
                          )}
                        </div>
                      );
                    })}
                    {tradeItems.length > 3 && (
                      <span className="text-[10px] text-muted-foreground">+{tradeItems.length - 3} lệnh khác…</span>
                    )}
                  </div>
                )}

                {otherItems.map((m) => (
                  <div key={m.id} className="flex items-center gap-1.5 text-[11px] text-muted-foreground pt-1 border-t border-border-subtle">
                    <span className="inline-block size-1.5 rounded-full shrink-0 bg-info" />
                    <span className="truncate text-foreground/90">{m.title}</span>
                  </div>
                ))}

                <div className="flex items-center justify-between text-[9px] text-primary/85 pt-0.5">
                  <span>Nhấn để mở chi tiết</span>
                  <span className="opacity-70">{sortedMarks.length} mục</span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Timeline Mark Cluster / Event Detail Dialog (Zero-Duplication 2-Column Obsidian Bento) */}
        <Dialog
          open={Boolean(selectedMarkCluster && selectedMarkCluster.length > 0)}
          onOpenChange={(next) => {
            if (!next) setSelectedMarkCluster(null);
          }}
        >
          {selectedMarkCluster && selectedMarkCluster.length > 0 ? (() => {
            const newsList = selectedMarkCluster.filter((m) => m.group === "news");
            const tradeList = selectedMarkCluster.filter((m) => m.group === "trade");
            const otherList = selectedMarkCluster.filter((m) => m.group !== "news" && m.group !== "trade");
            const hasBothColumns = newsList.length > 0 && tradeList.length > 0;
            const leadMark = selectedMarkCluster[0]!;
            const leadColor = leadMark.glyph?.color || "#38bdf8";
            const anchorSec = toUnixSeconds(leadMark.time);
            const anchorTimeParts = anchorSec > 0 ? formatFullDateTimeParts(anchorSec) : null;

            const headerTag =
              hasBothColumns
                ? `Sự kiện & Lệnh · ${selectedMarkCluster.length} mục`
                : newsList.length > 0
                  ? newsList.length === 1
                    ? "Tin Tức Kinh Tế"
                    : `Tin Tức Kinh Tế (${newsList.length})`
                  : tradeList.length > 0
                    ? tradeList.length === 1
                      ? "Chi Tiết Lệnh MT5"
                      : `Lịch Sử Lệnh (${tradeList.length})`
                    : "Mốc Hệ Thống";

            return (
              <Dialog.Content
                variant="plain"
                className={cn(
                  hasBothColumns ? "sm:max-w-3xl" : "sm:max-w-lg",
                )}
              >
                <div
                  aria-hidden
                  className="h-0.5 w-full shrink-0"
                  style={{
                    background: `linear-gradient(90deg, transparent 0%, ${leadColor} 50%, transparent 100%)`,
                  }}
                />
                <Dialog.Header className="border-b border-border-subtle bg-muted/35 px-5 py-3.5">
                  <div className="flex items-center justify-between gap-3 pr-8">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="size-2.5 rounded-full shrink-0"
                        style={{ background: leadColor }}
                      />
                      <Dialog.Title className="text-sm font-bold tracking-tight truncate">
                        {headerTag}
                      </Dialog.Title>
                    </div>
                    {anchorTimeParts && (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums shrink-0">
                        <span className="text-muted-foreground">{anchorTimeParts.date}</span>
                        <span className="text-muted-foreground/45">·</span>
                        <span className="text-foreground font-semibold">{anchorTimeParts.time}</span>
                      </span>
                    )}
                  </div>
                </Dialog.Header>

                <Dialog.Body className="p-4 sm:p-5 gap-3">
                  <div
                    className={cn(
                      "grid gap-3.5",
                      hasBothColumns ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1",
                    )}
                  >
                    {/* Column 1: Economic News */}
                    {newsList.length > 0 && (
                      <div className="space-y-2 min-w-0">
                        {hasBothColumns && (
                          <div className="flex items-center justify-between px-0.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Tin Tức ({newsList.length})
                            </span>
                            <span className="text-[10px] text-bear">Calendar</span>
                          </div>
                        )}
                        <div className="space-y-2">
                          {newsList.map((m) => {
                            const imp = String(m.data?.impact ?? "high").toUpperCase();
                            const ccy = String(m.data?.currency ?? "");
                            const forecast = String(m.data?.forecast ?? "-");
                            const actual = String(m.data?.actual ?? "-");
                            const previous = String(m.data?.previous ?? "-");
                            const cleanTitle = ccy ? m.title.replace(`[${ccy}] `, "") : m.title;
                            const impVariant = imp === "HIGH" ? "destructive" : imp === "MEDIUM" ? "warning" : "info";

                            return (
                              <div
                                key={m.id}
                                className={cn("rounded-xl p-3 space-y-2.5", FROSTED_PANEL_CARD)}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {ccy && (
                                      <Badge variant={impVariant} size="sm" className="font-mono font-bold uppercase shrink-0">
                                        {ccy}
                                      </Badge>
                                    )}
                                    <span className="text-xs font-semibold text-foreground leading-snug">
                                      {cleanTitle}
                                    </span>
                                  </div>
                                  <Badge variant={impVariant} size="sm" className="uppercase shrink-0">
                                    {imp}
                                  </Badge>
                                </div>

                                <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/45 border border-border-subtle p-2 text-[11px]">
                                  <div className="flex flex-col">
                                    <span className="text-[9px] uppercase text-muted-foreground">Thực tế</span>
                                    <span
                                      className={cn(
                                        "font-mono font-bold tabular-nums mt-0.5",
                                        actual !== "-" ? "text-bull" : "text-muted-foreground",
                                      )}
                                    >
                                      {actual}
                                    </span>
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-[9px] uppercase text-muted-foreground">Dự báo</span>
                                    <span className="font-mono font-semibold text-foreground/90 tabular-nums mt-0.5">{forecast}</span>
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-[9px] uppercase text-muted-foreground">Trước đó</span>
                                    <span className="font-mono text-muted-foreground tabular-nums mt-0.5">{previous}</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Column 2: Closed Trades */}
                    {tradeList.length > 0 && (
                      <div className="space-y-2 min-w-0">
                        {hasBothColumns && (
                          <div className="flex items-center justify-between px-0.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Lịch Sử Lệnh ({tradeList.length})
                            </span>
                            <span className="text-[10px] text-bull">MT5 Execution</span>
                          </div>
                        )}
                        <div className="space-y-2">
                          {tradeList.map((m) => {
                            const side = String(m.data?.type ?? "BUY");
                            const isBuy = side === "BUY";
                            const profit = String(m.data?.profit ?? "");
                            const isLoss = profit.startsWith("-");
                            const ticket = m.data?.ticket ? `#${m.data.ticket}` : "";
                            const vol =
                              m.data?.volume != null
                                ? m.data?.unitLabel
                                  ? `${m.data.volume} ${m.data.unitLabel}`
                                  : `${m.data.volume}L`
                                : "";
                            const openNum = typeof m.data?.openPrice === "number" ? m.data.openPrice : null;
                            const closeNum = typeof m.data?.closePrice === "number" ? m.data.closePrice : null;
                            const ptsDiff =
                              openNum != null && closeNum != null
                                ? isBuy
                                  ? closeNum - openNum
                                  : openNum - closeNum
                                : null;

                            return (
                              <div
                                key={m.id}
                                className={cn("rounded-xl p-3 space-y-2.5", FROSTED_PANEL_CARD)}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 font-mono min-w-0">
                                    <Badge variant={isBuy ? "success" : "destructive"} size="sm" className="font-mono font-bold uppercase shrink-0">
                                      {side} {vol}
                                    </Badge>
                                    <span className="text-xs font-semibold text-foreground truncate">{ticket}</span>
                                  </div>
                                  {profit && (
                                    <Badge
                                      variant={isLoss ? "destructive" : "success"}
                                      size="sm"
                                      className="font-mono font-bold tabular-nums shrink-0"
                                    >
                                      {profit}
                                    </Badge>
                                  )}
                                </div>

                                {openNum != null ? (
                                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg bg-muted/45 border border-border-subtle px-2.5 py-2">
                                    <div className="flex flex-col">
                                      <span className="text-[9px] uppercase text-muted-foreground">Giá vào</span>
                                      <span className="text-xs font-mono font-bold text-foreground tabular-nums">
                                        {openNum.toFixed(decimals)}
                                      </span>
                                    </div>
                                    <div className="flex flex-col items-center px-1">
                                      <span
                                        className={cn(
                                          "text-[10px] font-mono font-bold tabular-nums",
                                          ptsDiff != null && ptsDiff >= 0 ? "text-bull" : "text-bear",
                                        )}
                                      >
                                        {ptsDiff != null
                                          ? `${ptsDiff >= 0 ? "+" : ""}${ptsDiff.toFixed(decimals)} pts`
                                          : "→"}
                                      </span>
                                      <div className="mt-0.5 h-px w-12 bg-border" />
                                    </div>
                                    <div className="flex flex-col items-end">
                                      <span className="text-[9px] uppercase text-muted-foreground">Giá đóng</span>
                                      <span className="text-xs font-mono font-bold text-foreground tabular-nums">
                                        {closeNum != null ? closeNum.toFixed(decimals) : "—"}
                                      </span>
                                    </div>
                                  </div>
                                ) : m.detail ? (
                                  <div className="rounded-lg bg-muted/45 border border-border-subtle px-2.5 py-2 text-[11px] text-muted-foreground whitespace-pre-wrap">
                                    {m.detail}
                                  </div>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* System / Prop Reset Marks */}
                  {otherList.length > 0 && (
                    <div className="space-y-1.5">
                      {otherList.map((m) => (
                        <div
                          key={m.id}
                          className={cn("rounded-xl px-3 py-2.5 flex items-start gap-2.5", FROSTED_PANEL_CARD)}
                        >
                          <span className="mt-1 size-2 rounded-full shrink-0 bg-info" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground">{m.title}</div>
                            {m.detail && (
                              <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                                {m.detail}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Dialog.Body>

                <Dialog.Footer className="border-t border-border-subtle bg-muted/35 px-4 py-2.5 justify-end">
                  <Dialog.Close
                    render={
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-lg border-border bg-card text-xs"
                      />
                    }
                  >
                    {isVi ? "Đóng" : "Close"}
                  </Dialog.Close>
                </Dialog.Footer>
              </Dialog.Content>
            );
          })() : null}
        </Dialog>

        {/* Right-Click Context Menu (z-30) */}
        {contextMenu && (
          <div
            role="menu"
            aria-label={isVi ? "Menu tùy chọn biểu đồ" : "Chart context menu"}
            className={cn("absolute z-[30] flex w-56 flex-col rounded-xl p-1 text-xs", FROSTED_POPOVER_SURFACE)}
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const ctxDrawing = contextMenu.drawingId
                ? drawings.find((d) => d.id === contextMenu.drawingId) ?? null
                : null;
              if (!ctxDrawing) return null;
              return (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleCloneDrawing(ctxDrawing.id);
                      setContextMenu(null);
                    }}
                    className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CopyIcon className="size-3.5 text-muted-foreground" />
                      <span>{isVi ? "Nhân bản hình vẽ" : "Clone drawing"}</span>
                    </span>
                    <kbd className="rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">⌘D</kbd>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleUpdateDrawing(
                        ctxDrawing.id,
                        { locked: !ctxDrawing.locked },
                        !ctxDrawing.locked
                          ? (isVi ? "Đã khóa hình vẽ" : "Drawing locked")
                          : (isVi ? "Đã mở khóa hình vẽ" : "Drawing unlocked"),
                      );
                      setContextMenu(null);
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    {ctxDrawing.locked ? (
                      <UnlockIcon className="size-3.5 text-warn" />
                    ) : (
                      <LockIcon className="size-3.5 text-muted-foreground" />
                    )}
                    <span>
                      {ctxDrawing.locked
                        ? (isVi ? "Mở khóa hình vẽ" : "Unlock drawing")
                        : (isVi ? "Khóa hình vẽ" : "Lock drawing")}
                    </span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleReorderDrawing(ctxDrawing.id, "front");
                      setContextMenu(null);
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    <ArrowUpToLineIcon className="size-3.5 text-muted-foreground" />
                    <span>{isVi ? "Đưa lên trên cùng" : "Bring to front"}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleReorderDrawing(ctxDrawing.id, "back");
                      setContextMenu(null);
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    <ArrowDownToLineIcon className="size-3.5 text-muted-foreground" />
                    <span>{isVi ? "Đưa xuống dưới cùng" : "Send to back"}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleUpdateDrawing(ctxDrawing.id, { visible: false });
                      setContextMenu(null);
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    <EyeOffIcon className="size-3.5 text-muted-foreground" />
                    <span>{isVi ? "Ẩn hình vẽ này" : "Hide drawing"}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      hoveredDrawingRef.current = null;
                      commitDrawings(
                        drawingsRef.current.filter((d) => d.id !== ctxDrawing.id),
                        isVi ? "Đã xóa hình vẽ" : "Drawing deleted",
                        null,
                      );
                      setContextMenu(null);
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2Icon className="size-3.5" />
                    <span>{isVi ? "Xóa hình vẽ" : "Delete drawing"}</span>
                  </Button>
                  <div className="mx-1 my-1 h-px bg-border" role="separator" />
                </>
              );
            })()}
            {contextMenu.price !== null && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    void navigator.clipboard.writeText(contextMenu.price!.toFixed(decimals));
                    announceStatus(
                      isVi
                        ? `Đã sao chép giá ${contextMenu.price!.toFixed(decimals)}`
                        : `Copied price ${contextMenu.price!.toFixed(decimals)}`,
                    );
                  }
                  setContextMenu(null);
                }}
                className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
              >
                <CopyIcon className="size-3.5 text-muted-foreground" />
                <span>{isVi ? "Sao chép" : "Copy"} {contextMenu.price.toFixed(decimals)}</span>
              </Button>
            )}
            {onReplayFromTime && contextMenu.timeSec != null && contextMenu.barIndex >= 1 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onReplayFromTime(contextMenu.timeSec!, contextMenu.barIndex);
                  setContextMenu(null);
                  announceStatus(
                    isVi
                      ? "Đã kích hoạt tua nến từ vị trí chọn"
                      : "Bar replay started from selected candle",
                  );
                }}
                className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-warn"
              >
                <HistoryIcon className="size-3.5" />
                <span>{isVi ? "Tua nến từ đây (Replay)" : "Replay from here"}</span>
              </Button>
            )}
            <div className="mx-1 my-1 h-px bg-border" role="separator" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                handleResetAutoYOnly();
                setContextMenu(null);
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <RotateCcwIcon className="size-3.5 text-muted-foreground" />
                <span>{isVi ? "Tự động trục giá" : "Auto Price Scale"}</span>
              </span>
              {!isManualYScale && <CheckIcon className="size-3.5 text-primary" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const nextMode = effectivePriceScale.mode === "logarithmic" ? "normal" : "logarithmic";
                updatePriceScale({ mode: nextMode });
                setContextMenu(null);
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span>{isVi ? "Thang đo Logarit (Log)" : "Logarithmic (Log)"}</span>
              {effectivePriceScale.mode === "logarithmic" && <CheckIcon className="size-3.5 text-primary" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const nextMode = effectivePriceScale.mode === "percentage" ? "normal" : "percentage";
                updatePriceScale({ mode: nextMode });
                setContextMenu(null);
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span>{isVi ? "Phần trăm (%)" : "Percentage (%)"}</span>
              {effectivePriceScale.mode === "percentage" && <CheckIcon className="size-3.5 text-primary" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                updatePriceScale({ invertScale: !effectivePriceScale.invertScale });
                setContextMenu(null);
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span>{isVi ? "Đảo ngược trục giá" : "Invert Price Scale"}</span>
              {effectivePriceScale.invertScale && <CheckIcon className="size-3.5 text-primary" />}
            </Button>
            <div className="mx-1 my-1 h-px bg-border" role="separator" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                handleJumpToLive();
                setContextMenu(null);
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <ChevronsRightIcon className="size-3.5 text-muted-foreground" />
                <span>{isVi ? "Về nến mới nhất" : "Jump to Latest"}</span>
              </span>
              <kbd className="rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">G</kbd>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                handleResetScale();
                setContextMenu(null);
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <RotateCcwIcon className="size-3.5 text-muted-foreground" />
                <span>{isVi ? "Đặt lại góc nhìn" : "Reset View"}</span>
              </span>
              <kbd className="rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">R</kbd>
            </Button>
            <div className="mx-1 my-1 h-px bg-border" role="separator" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setContextMenu(null);
                void handleCopySnapshot();
              }}
              className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <CopyIcon className="size-3.5 text-muted-foreground" />
              <span>{isVi ? "Sao chép ảnh (PNG)" : "Copy Snapshot (PNG)"}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setContextMenu(null);
                handleDownloadSnapshot();
              }}
              className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <CameraIcon className="size-3.5 text-muted-foreground" />
              <span>{isVi ? "Lưu ảnh (PNG)" : "Save Snapshot (PNG)"}</span>
            </Button>
            {drawings.length > 0 && (
              <>
                <div className="mx-1 my-1 h-px bg-border" role="separator" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    handleClearDrawings();
                    setContextMenu(null);
                  }}
                  className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2Icon className="size-3.5" />
                  <span>{isVi ? `Xóa hình vẽ (${drawings.length})` : `Clear drawings (${drawings.length})`}</span>
                </Button>
              </>
            )}
          </div>
        )}
      </div>
      {(() => {
        const legendLines = lines.filter((l) => !l.key.startsWith("pp-") && !l.key.startsWith("bb-"));
        const pivotSegs =
          lines.filter((l) => l.key.startsWith("pp-")).length +
          segments.filter((s) => s.id.startsWith("pp-")).length;
        const bbOn = lines.some((l) => l.key.startsWith("bb-"));
        const paneLabels = Array.from(
          new Set(panes.map((p) => p.label ?? p.id.toUpperCase())),
        );
        const hasLegend =
          legendLines.length > 0 ||
          pivotSegs > 0 ||
          bbOn ||
          paneLabels.length > 0;
        if (!showScaleReset && !hasLegend) return null;

        const isPct = effectivePriceScale.mode === "percentage";
        const isLog = effectivePriceScale.mode === "logarithmic";
        const hasMarksRail = marks.length > 0;
        const floatBottomCls = hasMarksRail ? "bottom-[50px]" : "bottom-[26px]";
        const hasDynamicChip =
          Boolean(effectivePriceScale.invertScale) || isManualYScale || isAwayFromLive;

        return (
          <>
            {hasLegend ? (
              <div
                className={cn(
                  "pointer-events-none absolute left-2 z-[6] hidden max-w-[calc(100%-10rem)] items-center gap-x-2 overflow-hidden whitespace-nowrap rounded-md px-1.5 py-0.5 font-mono text-[10px] leading-none sm:inline-flex",
                  theme.isDark && "backdrop-blur-[2px]",
                  floatBottomCls,
                )}
                style={{
                  backgroundColor: colorToRgba(theme.background, theme.isDark ? 0.78 : 0.94),
                  color: theme.textMuted,
                }}
              >
                {legendLines.map((l) => (
                  <span key={l.key} className="inline-flex shrink-0 items-center gap-1">
                    <span
                      className="inline-block size-1.5 rounded-full"
                      style={{ background: l.color }}
                    />
                    {l.key.toUpperCase()}
                  </span>
                ))}
                {bbOn ? (
                  <span className="inline-flex shrink-0 items-center gap-1">
                    <span className="inline-block size-1.5 rounded-full bg-muted-foreground" />
                    BB
                  </span>
                ) : null}
                {pivotSegs > 0 ? (
                  <span className="inline-flex shrink-0 items-center gap-1">
                    <span className="inline-block size-1.5 rounded-full bg-warn" />
                    Fib pivots
                  </span>
                ) : null}
                {paneLabels.map((label) => (
                  <Badge key={label} variant="secondary" size="sm" className="h-3.5 px-1 text-[9.5px] uppercase">
                    {label}
                  </Badge>
                ))}
                <span className="shrink-0 tabular-nums opacity-80 font-medium">
                  {candles.length} bars
                </span>
              </div>
            ) : null}

            {showScaleReset ? (
              <>
                {hasDynamicChip ? (
                  <div
                    className={cn(
                      "absolute right-[66px] sm:right-[72px] z-[7] inline-flex items-center gap-0.5 rounded-md border px-1 py-0.5 font-mono text-[10px] leading-none shadow-xs",
                      theme.isDark && "backdrop-blur-md",
                      floatBottomCls,
                    )}
                    style={{
                      backgroundColor: colorToRgba(theme.background, theme.isDark ? 0.85 : 0.95),
                      borderColor: theme.border,
                      color: theme.textMuted,
                    }}
                  >
                    {effectivePriceScale.invertScale && (
                      <Button
                        variant="ghost"
                        size="xs"
                        aria-pressed={true}
                        onClick={() => updatePriceScale({ invertScale: false })}
                        title={isVi ? "Đảo ngược trục giá đang bật (Nhấn để tắt)" : "Inverted price scale active (Click to disable)"}
                        aria-label={isVi ? "Tắt đảo ngược trục giá" : "Disable inverted price scale"}
                        className="h-4 px-1 font-mono text-[10px] font-bold text-warn touch-manipulation"
                      >
                        Inv
                      </Button>
                    )}
                    {isManualYScale && (
                      <Button
                        variant="ghost"
                        size="xs"
                        aria-pressed={true}
                        onClick={handleResetAutoYOnly}
                        title={isVi ? "Khôi phục Auto-Scale trục giá" : "Restore Auto price scale"}
                        aria-label={isVi ? "Khôi phục Auto-Scale trục giá" : "Restore Auto price scale"}
                        className="h-4 px-1 font-mono text-[10px] font-semibold text-primary touch-manipulation"
                      >
                        Auto
                      </Button>
                    )}
                    {isAwayFromLive && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={handleJumpToLive}
                        title={isVi ? "Về nến mới nhất (G)" : "Jump to latest candle (G)"}
                        aria-label={isVi ? "Về nến mới nhất" : "Jump to latest candle"}
                        style={propTheme ? { color: theme.textMuted } : undefined}
                        className="size-4 p-0 touch-manipulation"
                      >
                        <ChevronsRightIcon className="size-3" />
                      </Button>
                    )}
                  </div>
                ) : null}

                {/* Corner Scale Controls seated inside the 60/66×22px bottom-right axis intersection */}
                <div
                  ref={cornerScaleRef}
                  role="group"
                  aria-label={isVi ? "Điều khiển góc nhìn biểu đồ" : "Chart viewport controls"}
                  className="absolute right-0 bottom-0 z-[7] flex h-[22px] w-[60px] sm:w-[66px] items-center justify-center gap-0.5 border-t border-l font-mono text-[10px] leading-none"
                  style={{
                    backgroundColor: theme.scaleBackground,
                    borderColor: theme.border,
                    color: theme.scaleText,
                  }}
                >
                  <Button
                    variant="ghost"
                    size="xs"
                    aria-pressed={isPct}
                    onClick={() =>
                      updatePriceScale({
                        mode: isPct ? "normal" : "percentage",
                      })
                    }
                    title={isVi ? "Chuyển trục giá Phần trăm (%)" : "Toggle Percentage scale (%)"}
                    aria-label={isVi ? "Chuyển trục giá Phần trăm" : "Toggle Percentage scale"}
                    style={{ color: isPct ? theme.text : theme.scaleText }}
                    className={cn(
                      "hidden h-4 min-w-0 px-1 font-mono text-[9.5px] leading-none touch-manipulation sm:inline-flex",
                      isPct && "font-bold text-primary",
                    )}
                  >
                    %
                  </Button>
                  <Button
                    variant="ghost"
                    size="xs"
                    aria-pressed={isLog}
                    onClick={() =>
                      updatePriceScale({
                        mode: isLog ? "normal" : "logarithmic",
                      })
                    }
                    title={isVi ? "Chuyển trục giá Logarit (Log)" : "Toggle Logarithmic scale (Log)"}
                    aria-label={isVi ? "Chuyển trục giá Logarit" : "Toggle Logarithmic scale"}
                    style={{ color: isLog ? theme.text : theme.scaleText }}
                    className={cn(
                      "hidden h-4 min-w-0 px-1 font-mono text-[9.5px] leading-none touch-manipulation sm:inline-flex",
                      isLog && "font-bold text-primary",
                    )}
                  >
                    Log
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={handleResetScale}
                    title={isVi ? "Đặt lại góc nhìn biểu đồ (R)" : "Reset chart view (R)"}
                    aria-label={isVi ? "Đặt lại góc nhìn biểu đồ" : "Reset chart view"}
                    style={{ color: theme.scaleText }}
                    className="size-4 min-w-0 p-0 touch-manipulation"
                  >
                    <RotateCcwIcon className="size-3" />
                  </Button>
                </div>
              </>
            ) : null}
          </>
        );
      })()}
      </div>
    </div>
  );
});
