"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { auroraDrawingBus, defaultBrowserStorage } from "@auroragl/core";
import type {
  AuroraChartProps,
  Candle,
  PaneLayout,
  PriceRange,
  PriceScaleConfig,
  SeriesStyle,
  TimelineMark,
  ViewportState,
} from "@auroragl/core";
import { CandleDataBuffer } from "@auroragl/core";
import { CandleSyncController } from "@auroragl/core";
import { AuroraGLPipeline } from "@auroragl/core";
import { HUDController } from "@auroragl/core";
import { GestureKinematicsController } from "@auroragl/core";
import { CandleAnimator } from "@auroragl/core";
import type { LabelRect } from "@auroragl/core";
import { RollingTextController } from "@auroragl/core";
import {
  drawingsToPrimitives,
  getDrawingStorageKey,
  getHideAllDrawingsStorageKey,
  getMagnetModeStorageKey,
  getStayInDrawingModeStorageKey,
  loadChartDrawings,
  loadHideAllDrawings,
  loadMagnetMode,
  loadStayInDrawingMode,
  saveChartDrawings,
  saveHideAllDrawings,
  saveMagnetMode,
  saveStayInDrawingMode,
  type ChartDrawing,
  type ChartDrawingTool,
  type DrawingDraftState,
  type DrawingHandleKind,
  type DrawingHit,
  type MagnetMode,
} from "@auroragl/core";
import type { RenderedTimelineMarkHit } from "@auroragl/core";
import { ScaleRenderer, type TimeTick } from "@auroragl/core";
import { getAuroraTheme } from "@auroragl/core";


export type ResolvedAuroraChartProps = {
  candles: Candle[];
  chartStyle: SeriesStyle;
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
  syncTime: boolean;
  syncDateRange: boolean;
  viewportSync: AuroraChartProps["viewportSync"];
  layoutGlideScale: AuroraChartProps["layoutGlideScale"];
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
  onDrawingSideDrawerOpenChange: AuroraChartProps["onDrawingSideDrawerOpenChange"];
  activeDrawingTool: AuroraChartProps["activeDrawingTool"];
  onActiveDrawingToolChange: AuroraChartProps["onActiveDrawingToolChange"];
  onDrawingCountChange: AuroraChartProps["onDrawingCountChange"];
  drawingStorageKey: AuroraChartProps["drawingStorageKey"];
  syncDrawings: boolean;
  drawingSync: AuroraChartProps["drawingSync"];
  onPriceScaleChange: AuroraChartProps["onPriceScaleChange"];
  onOpenChartSettings: AuroraChartProps["onOpenChartSettings"];
  onReplayFromTime: AuroraChartProps["onReplayFromTime"];
  showLatestOhlcLegend: boolean;
  locale: NonNullable<AuroraChartProps["locale"]>;
  timeZone: AuroraChartProps["timeZone"];
  storage: AuroraChartProps["storage"];
  crosshairSync: AuroraChartProps["crosshairSync"];
  countdownProvider: AuroraChartProps["countdownProvider"];
  layers: AuroraChartProps["layers"];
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
    syncDrawings,
    drawingSync,
    onPriceScaleChange,
    locale,
    storage = defaultBrowserStorage,
  } = props;
  const activeDrawingBus = drawingSync ?? auroraDrawingBus;
  const isApplyingExternalDrawingsRef = useRef(false);

  const isVi = locale === "vi";
  const isDark = propIsDark !== undefined ? propIsDark : true;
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
  const [localPriceScale, setLocalPriceScale] = useState<PriceScaleConfig>({});
  const effectivePriceScale = useMemo<PriceScaleConfig>(
    () => ({ ...priceScale, ...localPriceScale }),
    [priceScale, localPriceScale],
  );
  const updatePriceScale = useCallback(
    (patch: Partial<PriceScaleConfig>) => {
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
    const savedMagnet = loadMagnetMode(resolvedMagnetModeKey, storage);
    magnetModeRef.current = savedMagnet;
    setMagnetModeState(savedMagnet);
  }, [resolvedMagnetModeKey, storage]);

  useEffect(() => {
    const savedStay = loadStayInDrawingMode(resolvedStayInDrawingModeKey, storage);
    stayInDrawingModeRef.current = savedStay;
    setStayInDrawingModeState(savedStay);
  }, [resolvedStayInDrawingModeKey, storage]);

  useEffect(() => {
    const saved = loadHideAllDrawings(resolvedHideAllDrawingsKey, storage);
    hideAllDrawingsRef.current = saved;
    setHideAllDrawingsState(saved);
  }, [resolvedHideAllDrawingsKey, storage]);

  const setMagnetMode = useCallback(
    (next: MagnetMode | ((prev: MagnetMode) => MagnetMode)) => {
      const resolved =
        typeof next === "function" ? next(magnetModeRef.current) : next;
      magnetModeRef.current = resolved;
      setMagnetModeState(resolved);
      saveMagnetMode(resolvedMagnetModeKeyRef.current, resolved, storage);
    },
    [storage],
  );

  const setStayInDrawingMode = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved =
        typeof next === "function" ? next(stayInDrawingModeRef.current) : next;
      stayInDrawingModeRef.current = resolved;
      setStayInDrawingModeState(resolved);
      saveStayInDrawingMode(resolvedStayInDrawingModeKeyRef.current, resolved, storage);
    },
    [storage],
  );

  const setHideAllDrawings = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved =
        typeof next === "function" ? next(hideAllDrawingsRef.current) : next;
      hideAllDrawingsRef.current = resolved;
      setHideAllDrawingsState(resolved);
      saveHideAllDrawings(resolvedHideAllDrawingsKeyRef.current, resolved, storage);
    },
    [storage],
  );
  const [defaultDrawingColor, setDefaultDrawingColor] = useState<string | null>(null);
  const defaultDrawingColorRef = useRef<string | null>(null);
  defaultDrawingColorRef.current = defaultDrawingColor;
  useEffect(() => {
    const saved = storage.getItem("aurora:drawing-default-color");
    if (saved && saved.trim()) {
      setDefaultDrawingColor(saved.trim());
    }
  }, [storage]);
  const handleDefaultDrawingColorChange = useCallback((nextColor: string | null) => {
    setDefaultDrawingColor(nextColor);
    if (nextColor) {
      storage.setItem("aurora:drawing-default-color", nextColor);
    } else {
      storage.removeItem("aurora:drawing-default-color");
    }
  }, [storage]);
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [drawingHistory, setDrawingHistory] = useState<ChartDrawing[][]>([]);
  const [drawingRedoHistory, setDrawingRedoHistory] = useState<ChartDrawing[][]>([]);
  const [selectedDrawingIds, setSelectedDrawingIdsState] = useState<string[]>([]);
  const [autoEditLabelId, setAutoEditLabelId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drawingsHydratedRef = useRef<{ key: string; ready: boolean }>({ key: "", ready: false });

  const selectedDrawingIdsRef = useRef<string[]>(selectedDrawingIds);
  selectedDrawingIdsRef.current = selectedDrawingIds;

  const setSelectedDrawingIds = useCallback(
    (next: string[] | ((prev: string[]) => string[])) => {
      const resolved =
        typeof next === "function" ? next(selectedDrawingIdsRef.current) : next;
      const deduped = Array.from(new Set(resolved));
      selectedDrawingIdsRef.current = deduped;
      setSelectedDrawingIdsState(deduped);
    },
    [],
  );

  const selectedDrawingId = useMemo(
    () => (selectedDrawingIds.length > 0 ? selectedDrawingIds[selectedDrawingIds.length - 1] ?? null : null),
    [selectedDrawingIds],
  );

  const setSelectedDrawingId = useCallback(
    (id: string | null) => {
      setSelectedDrawingIds(id ? [id] : []);
    },
    [setSelectedDrawingIds],
  );

  const visibleDrawings = useMemo(
    () => (hideAllDrawings ? [] : drawings),
    [hideAllDrawings, drawings],
  );
  const selectedDrawings = useMemo(() => {
    if (selectedDrawingIds.length === 0) return [];
    const idSet = new Set(selectedDrawingIds);
    return visibleDrawings.filter((d) => idSet.has(d.id));
  }, [selectedDrawingIds, visibleDrawings]);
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
    const loaded = loadChartDrawings(resolvedDrawingKey, storage);
    drawingsHydratedRef.current = { key: resolvedDrawingKey, ready: false };
    setDrawings(loaded);
    setDrawingHistory([]);
    setDrawingRedoHistory([]);
    setSelectedDrawingId(null);
  }, [resolvedDrawingKey, storage]);

  useEffect(() => {
    if (drawingsHydratedRef.current.key !== resolvedDrawingKey) return;
    if (!drawingsHydratedRef.current.ready) {
      drawingsHydratedRef.current.ready = true;
      onDrawingCountChange?.(drawings.length);
      return;
    }
    if (isApplyingExternalDrawingsRef.current) {
      isApplyingExternalDrawingsRef.current = false;
      onDrawingCountChange?.(drawings.length);
      return;
    }
    saveChartDrawings(resolvedDrawingKey, drawings, storage);
    onDrawingCountChange?.(drawings.length);
    if (syncDrawings) {
      activeDrawingBus.emit({
        sourcePaneId: paneId,
        storageKey: resolvedDrawingKey,
        drawings,
      });
    }
  }, [resolvedDrawingKey, drawings, onDrawingCountChange, storage, syncDrawings, activeDrawingBus, paneId]);

  useEffect(() => {
    if (!syncDrawings) return;
    return activeDrawingBus.subscribe((evt) => {
      if (evt.sourcePaneId === paneId || evt.storageKey !== resolvedDrawingKey) return;
      isApplyingExternalDrawingsRef.current = true;
      hoveredDrawingRef.current = null;
      setSelectedDrawingIds([]);
      setDrawings(evt.drawings);
      drawHudOnlyRef.current?.();
    });
  }, [syncDrawings, activeDrawingBus, paneId, resolvedDrawingKey]);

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
  const activeDragDrawingsRef = useRef<ChartDrawing[] | null>(null);
  const marqueeSelectionRef = useRef<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    pointerId: number;
    moved: boolean;
    matchedIds: string[];
  } | null>(null);
  const pendingDragCommitRef = useRef<{
    expectedDrawings: ChartDrawing[];
    originalDrawing: ChartDrawing | null;
    originalDrawings?: ChartDrawing[];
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
    multiOriginals?: ChartDrawing[];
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
  const legendVolumeRef = useRef<HTMLSpanElement>(null);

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
  const candleAnimatorRef = useRef<CandleAnimator>(
    new CandleAnimator({ easeRate: 16.0, pulseDecayRate: 3.6 }),
  );
  const candleSyncRef = useRef<CandleSyncController>(
    new CandleSyncController(bufferRef.current, candleAnimatorRef.current),
  );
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
  const visibleBarsRef = useRef(visibleBars);
  visibleBarsRef.current = visibleBars;
  const resolvedExtraRightBars =
    extraRightBars !== undefined
      ? extraRightBars
      : Math.min(12, Math.max(6, Math.round(visibleBars * 0.08)));
  const extraRightBarsRef = useRef(resolvedExtraRightBars);
  extraRightBarsRef.current = resolvedExtraRightBars;
  const onLoadOlderCandlesRef = useRef(onLoadOlderCandles);
  onLoadOlderCandlesRef.current = onLoadOlderCandles;
  const isLoadingOlderRef = useRef(isLoadingOlder);
  isLoadingOlderRef.current = isLoadingOlder;
  const lastLoadOlderRequestTimeRef = useRef<number>(0);

  // Layout calculations (reclaim horizontal space on compact price columns while auto-widening for 8+ char quotes)
  const chartTextScale = theme.textScale && theme.textScale > 0 ? theme.textScale : 1;
  const lastCandleClose =
    props.candles.length > 0 ? props.candles[props.candles.length - 1]!.close : 0;
  const priceScaleCharEstimate = useMemo(() => {
    if (!Number.isFinite(lastCandleClose) || lastCandleClose <= 0) {
      return Math.max(7, 4 + (decimals > 0 ? 1 + decimals : 0));
    }
    const intDigits = Math.max(1, Math.floor(Math.log10(Math.abs(lastCandleClose))) + 1);
    return intDigits + (decimals > 0 ? 1 + decimals : 0);
  }, [lastCandleClose, decimals]);
  const getPriceScaleWidth = useCallback(
    (w: number) => {
      const extraPx = Math.max(0, priceScaleCharEstimate - 7) * 6;
      const baseW = (w < 640 ? 50 : 58) + extraPx;
      return Math.round(baseW * Math.max(1, chartTextScale));
    },
    [chartTextScale, priceScaleCharEstimate],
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
    activeDrags: ChartDrawing[] | null;
    draft: DrawingDraftState | null;
    measurePreview: { t1: number; p1: number; t2: number; p2: number } | null;
    snapIndicator: { x: number; y: number } | null;
    hoveredDrawing: DrawingHit | null;
    marqueeBox: { x1: number; y1: number; x2: number; y2: number } | null;
    marqueeMatchedIds: string[] | null;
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
    selectedDrawingIds,
    setSelectedDrawingIds,
    autoEditLabelId,
    setAutoEditLabelId,
    statusMessage,
    announceStatus,
    drawingsHydratedRef,
    visibleDrawings,
    selectedDrawing,
    selectedDrawings,
    drawingsRef,
    visibleDrawingsRef,
    stayInDrawingModeRef,
    hideAllDrawingsRef,
    selectedDrawingIdRef,
    selectedDrawingIdsRef,
    activeToolRef,
    magnetModeRef,
    draftRef,
    draftDownTimeRef,
    measurePreviewRef,
    isShiftMeasuringRef,
    snapIndicatorRef,
    activeDragDrawingRef,
    activeDragDrawingsRef,
    marqueeSelectionRef,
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
    legendVolumeRef,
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
    candleSyncRef,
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
    visibleBarsRef,
    resolvedExtraRightBars,
    extraRightBarsRef,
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
