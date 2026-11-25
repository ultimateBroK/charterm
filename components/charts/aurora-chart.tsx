"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
import {
  Loader2Icon,
  RotateCcwIcon,
  CalendarIcon,
  ArrowUpRightIcon,
  ArrowDownRightIcon,
  ChevronsRightIcon,
  CameraIcon,
  CopyIcon,
  CheckIcon,
  HistoryIcon,
  Trash2Icon,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { sanitizeOhlcValues, toUnixSeconds } from "@/lib/forex/candle";
import type {
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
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
import { beginLabelFrame, flushLabels, reserveLabelRect } from "./aurora/label-layer";
import { RollingTextController } from "./aurora/rolling-dom";
import {
  applyAngleLock,
  applyDrawingHandleDrag,
  createDefaultRiskRewardLevels,
  drawingsToPrimitives,
  getDrawingStorageKey,
  hitTestDrawings,
  loadChartDrawings,
  renderDrawingHud,
  saveChartDrawings,
  screenPointToChartCoords,
  snapToCandleBuffer,
  type ChartDrawing,
  type ChartDrawingTool,
  type DrawingDraftState,
  type DrawingHandleKind,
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
  ScaleRenderer,
} from "./aurora/scale-renderer";
import { getAuroraTheme } from "./aurora/theme";
import type { PaneLayout, ViewportState } from "./aurora/types";
import { computeCountdownState } from "@/lib/forex/use-candle-countdown";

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

export function AuroraChart({
  candles = [],
  lines = [],
  levels = [],
  markers = [],
  boxes = [],
  segments = [],
  polylines = [],
  bands = [],
  panes = [],
  marks = [],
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
  const [magnetMode, setMagnetMode] = useState<MagnetMode>("off");
  const [drawings, setDrawings] = useState<ChartDrawing[]>(() => loadChartDrawings(resolvedDrawingKey));
  const [drawingHistory, setDrawingHistory] = useState<ChartDrawing[][]>([]);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announceStatus = useCallback((msg: string) => {
    setStatusMessage("");
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    requestAnimationFrame(() => setStatusMessage(msg));
    statusTimerRef.current = setTimeout(() => setStatusMessage(""), 2400);
  }, []);

  useEffect(() => {
    setDrawings(loadChartDrawings(resolvedDrawingKey));
    setDrawingHistory([]);
    setSelectedDrawingId(null);
  }, [resolvedDrawingKey]);

  useEffect(() => {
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
  const draggingHandleRef = useRef<{
    drawingId: string;
    handle: DrawingHandleKind;
    anchorStart?: { t: number; p: number; original: ChartDrawing };
    snapshotBefore: ChartDrawing[];
    moved: boolean;
  } | null>(null);

  const userPrimitives = useMemo(
    () => drawingsToPrimitives(drawings, decimals),
    [drawings, decimals],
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
      bgCtxRef.current = backgroundCanvasRef.current.getContext("2d", { desynchronized: true });
    }
    return bgCtxRef.current;
  };
  const getPrimitivesCtx = () => {
    if (!primitivesCtxRef.current && primitivesCanvasRef.current) {
      primitivesCtxRef.current = primitivesCanvasRef.current.getContext("2d", { desynchronized: true });
    }
    return primitivesCtxRef.current;
  };
  const getScalesCtx = () => {
    if (!scalesCtxRef.current && scalesCanvasRef.current) {
      scalesCtxRef.current = scalesCanvasRef.current.getContext("2d", { desynchronized: true });
    }
    return scalesCtxRef.current;
  };
  const getHudCtx = () => {
    if (!hudCtxRef.current && hudCanvasRef.current) {
      hudCtxRef.current = hudCanvasRef.current.getContext("2d", { desynchronized: true });
    }
    return hudCtxRef.current;
  };
  const [isWebGLSupported, setIsWebGLSupported] = useState<boolean>(true);
  const [glCanvasKey, setGlCanvasKey] = useState<number>(0);
  const lostContextRetryRef = useRef<number>(0);

  // Direct DOM refs for 120 FPS HUD updates without React re-renders
  const legendTitleRef = useRef<HTMLSpanElement>(null);
  const legendOhlcContainerRef = useRef<HTMLDivElement>(null);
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
  const candleAnimatorRef = useRef<CandleAnimator>(new CandleAnimator());
  // Viewport dimensions & state
  const viewportRef = useRef<ViewportState | null>(null);
  const effectiveDprRef = useRef<number>(1);
  const backingDprRef = useRef<number>(1);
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
  const getPriceScaleWidth = useCallback((w: number) => (w < 640 ? 60 : 66), []);
  const priceScaleWidth = 65;
  const timeScaleHeight = 26;
  const paneCount = panes.length;
  const calculatedHeight = fitContainerHeight ? (dimensionsRef.current?.height || height) : height + paneCount * 96;

  const getMainPlotHeight = useCallback(
    (h: number) => {
      const totalPlotH = Math.max(10, h - timeScaleHeight);
      if (paneCount === 0) return totalPlotH;
      const totalStretch = 3.2 + panes.reduce((acc, p) => acc + (p.stretch ?? 1), 0);
      return Math.round((totalPlotH * 3.2) / totalStretch);
    },
    [paneCount, panes, timeScaleHeight],
  );

  const getPaneLayouts = useCallback(
    (h: number) => {
      if (paneCount === 0) return [];
      const totalPlotH = Math.max(10, h - timeScaleHeight);
      const totalStretch = 3.2 + panes.reduce((acc, p) => acc + (p.stretch ?? 1), 0);
      const mainPlotH = Math.round((totalPlotH * 3.2) / totalStretch);
      const remPlotH = totalPlotH - mainPlotH;
      const subStretch = totalStretch - 3.2;

      const layouts: PaneLayout[] = [];
      let currentY = mainPlotH;

      for (let i = 0; i < paneCount; i++) {
        const p = panes[i]!;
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
    [paneCount, panes, timeScaleHeight],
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
    decimals,
    isWebGLSupported,
    countdown: countdown ?? countdownRef.current,
  };
  const lastBgKeyRef = useRef<string>("");
  const lastBgRefsRef = useRef<{ bands: typeof bands; boxes: typeof boxes; theme: typeof theme } | null>(null);

  const syncScaleOverlay = useCallback(
    (vp: ViewportState, totalPlotH: number) => {
      const overlay = scaleOverlayRef.current;
      if (!overlay) return;

      const { priceScaleWidth } = vp.dimensions;
      overlay.style.width = `${priceScaleWidth}px`;
      overlay.style.height = `${totalPlotH}px`;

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
            const badgeColor = isLastBull ? currentTheme.bull : currentTheme.bear;
            const pulse = candleAnimatorRef.current.getPulse();

            liveBadge.style.display = "flex";
            liveBadge.style.transform = `translateY(${Math.round(y - 9)}px)`;
            liveBadge.style.backgroundColor = badgeColor;
            if (pulse && pulse.intensity > 0) {
              const haloColor =
                pulse.direction === "up"
                  ? currentTheme.bull
                  : pulse.direction === "down"
                    ? currentTheme.bear
                    : badgeColor;
              liveBadge.style.boxShadow = `0 0 ${Math.round(8 * pulse.intensity)}px ${haloColor}`;
            } else {
              liveBadge.style.boxShadow = "none";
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
                cdBadge.style.display = "flex";
                cdBadge.style.transform = `translateY(${Math.round(y + 10)}px)`;
                cdBadge.style.backgroundColor = isDarkTheme
                  ? "rgba(15, 23, 42, 0.92)"
                  : currentTheme.badgeBg;
                cdBadge.style.borderColor = badgeColor;
                cdBadge.style.color = isDarkTheme ? "#e2e8f0" : currentTheme.badgeText;

                if (!countdownCtrlRef.current) {
                  countdownCtrlRef.current = new RollingTextController(cdTextEl, 180);
                }
                countdownCtrlRef.current.setValue(currentCountdown, "time");
              } else {
                cdBadge.style.display = "none";
              }
            }
          } else {
            liveBadge.style.display = "none";
            if (cdBadge) cdBadge.style.display = "none";
          }
        } else {
          liveBadge.style.display = "none";
          if (cdBadge) cdBadge.style.display = "none";
        }
      }

      const crosshairPrice = hudControllerRef.current?.getHoverPrice() ?? null;
      const crossBadge = crosshairBadgeRef.current;
      const crossTextEl = crosshairTextRef.current;
      if (crossBadge && crossTextEl) {
        if (crosshairPrice != null && Number.isFinite(crosshairPrice)) {
          const crossY = priceToScreenY(crosshairPrice, vp.priceRange, totalPlotH);
          if (crossY >= 0 && crossY <= totalPlotH) {
            crossBadge.style.display = "flex";
            crossBadge.style.transform = `translateY(${Math.round(crossY - 9)}px)`;
            crossBadge.style.backgroundColor = currentTheme.badgeBg;
            crossBadge.style.borderColor = currentTheme.border;
            crossBadge.style.color = currentTheme.badgeText;

            if (!crosshairCtrlRef.current) {
              crosshairCtrlRef.current = new RollingTextController(crossTextEl, 90);
            }
            const crossText = formatScaledPrice(
              crosshairPrice,
              currentDecimals,
              scaleMode,
              basePrice,
            );
            crosshairCtrlRef.current.setValue(crossText, "number");
          } else {
            crossBadge.style.display = "none";
          }
        } else {
          crossBadge.style.display = "none";
        }
      }
    },
    [],
  );

  // Redraw full frame
  const drawFrame = useCallback((includeCanvasBadges = false) => {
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
      decimals,
      isWebGLSupported,
      countdown,
    } = renderStateRef.current;

    const dpr = backingDprRef.current;
    const canvasDpr = backingDprRef.current;
    const { plotWidth } = vp.dimensions;
    const currentH = dimensionsRef.current.height;
    const totalPlotH = getMainPlotHeight(currentH);
    const paneLayouts = getPaneLayouts(currentH);
    const buffer = bufferRef.current;
    const layout = buffer.getLayout();

    if (containerRef.current) {
      containerRef.current.style.backgroundColor = theme.background;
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
          cornerRadius: 1.5,
          theme,
        });
      }
    }

    // 0. Render Background Canvas (Grid, Bands/Clouds, Box Background Fills) on z-[0]
    // Skip expensive full-canvas clear + grid/band/box redraw on live ticks when viewport/bg inputs are unchanged
    const bgCanvas = backgroundCanvasRef.current;
    if (bgCanvas) {
      const clearW = Math.max(vp.dimensions.width, dimensionsRef.current.width);
      const clearH = Math.max(vp.dimensions.height, dimensionsRef.current.height);
      const bgKey = `${vp.logicalRange.from.toFixed(4)}|${vp.logicalRange.to.toFixed(4)}|${vp.priceRange.min}|${vp.priceRange.max}|${clearW}|${clearH}|${canvasDpr}|${totalPlotH}|${decimals}|${layout.count}`;
      const prevBgRefs = lastBgRefsRef.current;
      const bgRefsSame =
        prevBgRefs !== null &&
        prevBgRefs.bands === bands &&
        prevBgRefs.boxes === boxes &&
        prevBgRefs.theme === theme;
      if (bgKey !== lastBgKeyRef.current || !bgRefsSame) {
        const bgCtx = getBgCtx();
        if (bgCtx) {
          bgCtx.save();
          bgCtx.scale(canvasDpr, canvasDpr);
          bgCtx.clearRect(0, 0, clearW, clearH);

          const priceTicks = generatePriceTicks(vp.priceRange, totalPlotH, decimals).map((t) => t.price);
          const timeTicks = generateTimeTicks(vp.logicalRange, layout.times, plotWidth);

          // Grid
          renderGrid(bgCtx, vp, theme, priceTicks, timeTicks, totalPlotH);

          // Bands / Clouds (Linefill)
          renderBands(bgCtx, bands, vp, layout.times, totalPlotH);

          // SMC Boxes (Fill pass behind candles)
          renderBoxes(bgCtx, boxes, vp, layout.times, totalPlotH, "fill");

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
        const clearW = Math.max(vp.dimensions.width, dimensionsRef.current.width);
        const clearH = Math.max(vp.dimensions.height, dimensionsRef.current.height);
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
        // Protect top-left DOM HUD (engine pill / OHLC strip), bottom timeline rail, and bottom-right viewport controls (% Log Reset) from canvas label collisions
        reserveLabelRect({ x: 4, y: 4, w: 220, h: 42 });
        if (marks && marks.length > 0) {
          reserveLabelRect({ x: 0, y: Math.max(0, totalPlotH - 24), w: plotWidth, h: 24 });
        }
        reserveLabelRect({
          x: Math.max(0, plotWidth - 116),
          y: Math.max(0, totalPlotH - (marks && marks.length > 0 ? 52 : 34)),
          w: 116,
          h: 34,
        });

        // SMC Boxes (Overlay pass: borders, midlines, labels)
        const reservePositionLane = segments.some(
          (s) => s.labelLane === "position" || Boolean(s.id?.startsWith("pos-")),
        );
        renderBoxes(ctx, boxes, vp, layout.times, totalPlotH, "overlay", {
          reservePositionLane,
        });

        // Indicator Lines
        renderLines(ctx, lines, vp, layout.times, totalPlotH);

        // Polylines (Zigzag swings)
        renderPolylines(ctx, polylines, vp, layout.times, totalPlotH);

        // Segments (BOS, CHoCH, MSS displacement arrows, Liquidity rays)
        renderSegments(ctx, segments, vp, layout.times, totalPlotH, theme);
        // Live Price Line (dashed line connecting current candle to right price scale)
        const lastCandle = layout.count > 0 ? buffer.getCandle(layout.count - 1) : null;
        const lastPrice = lastCandle ? lastCandle.close : null;
        const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;
        renderLivePriceLine(
          ctx,
          vp,
          theme,
          lastPrice,
          isLastBull,
          layout.count - 1,
          totalPlotH,
          candleAnimatorRef.current.getPulse(),
        );
        renderLevels(ctx, levels, vp, theme, totalPlotH);

        // Markers
        renderMarkers(ctx, markers, vp, layout.times, totalPlotH, buffer, theme);

        flushLabels(ctx, plotWidth, totalPlotH);

        // Timeline Marks Lane (Vela-style Economic News, MT5 executions, Prop resets)
        timelineMarkHitsRef.current = renderTimelineMarks(
          ctx,
          marks,
          vp,
          layout.times,
          totalPlotH,
          theme,
        );

        // Sub-panes (RSI, ATR, Histograms)
        renderSubPanes(ctx, panes, paneLayouts, vp, layout.times, theme);

        ctx.restore();
      }
    }

    // 3. Render Scales (Right Price & Bottom Time axes)
    const scalesCanvas = scalesCanvasRef.current;
    if (scalesCanvas) {
      const ctx = getScalesCtx();
      if (ctx) {
        ctx.save();
        ctx.scale(canvasDpr, canvasDpr);
        const clearW = Math.max(vp.dimensions.width, dimensionsRef.current.width);
        const clearH = Math.max(vp.dimensions.height, dimensionsRef.current.height);
        ctx.clearRect(0, 0, clearW, clearH);

        const lastCandle = layout.count > 0 ? buffer.getCandle(layout.count - 1) : null;
        const lastPrice = lastCandle ? lastCandle.close : null;
        const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;
        const crosshairPrice = hudControllerRef.current?.getHoverPrice() ?? null;
        const crosshairLogical = hudControllerRef.current?.getHoverLogical() ?? null;
        const crosshairX = hudControllerRef.current?.getCrosshairX() ?? null;
        const useDomOverlay = !includeCanvasBadges && Boolean(scaleOverlayRef.current);
        scaleRendererRef.current.renderPriceScale(
          ctx,
          vp,
          theme,
          decimals,
          lastPrice,
          isLastBull,
          crosshairPrice,
          levels,
          countdown,
          candleAnimatorRef.current.getPulse(),
          useDomOverlay ? { skipLivePriceBadge: true, skipCrosshairBadge: true } : undefined,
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
        );

        ctx.restore();
      }
    }

    // 4. Render HUD & Crosshair lines
    const hudCanvas = hudCanvasRef.current;
    if (hudCanvas && hudControllerRef.current) {
      const ctx = getHudCtx();
      if (ctx) {
        ctx.save();
        ctx.scale(canvasDpr, canvasDpr);
        const clearW = Math.max(vp.dimensions.width, dimensionsRef.current.width);
        const clearH = Math.max(vp.dimensions.height, dimensionsRef.current.height);
        ctx.clearRect(0, 0, clearW, clearH);
        hudControllerRef.current.render(
          ctx,
          vp,
          theme,
          layout.times,
          layout.buffer,
          layout.count,
          boxes,
          totalPlotH,
          segments,
        );
        renderDrawingHud(ctx, {
          viewport: vp,
          times: layout.times,
          plotHeight: totalPlotH,
          decimals,
          theme,
          drawings: drawingsRef.current,
          selectedDrawingId: selectedDrawingIdRef.current,
          draft: draftRef.current,
          measurePreview: measurePreviewRef.current,
          snapIndicator: snapIndicatorRef.current,
        });
        ctx.restore();
      }
    }
  }, [getMainPlotHeight, getPaneLayouts, syncScaleOverlay]);

  const drawFrameRef = useRef(drawFrame);
  drawFrameRef.current = drawFrame;

  // Redraw chart synchronously on theme change so View Transitions capture the new canvas frame immediately
  useIsomorphicLayoutEffect(() => {
    drawFrameRef.current();
  }, [theme]);

  // Redraw primitives whenever visual/overlay props update without re-attaching kinematics
  // (`candles` updates are handled separately with O(1) same-bar fast path below)
  useEffect(() => {
    drawFrame();
  }, [effectiveBoxes, lines, effectiveLevels, markers, effectiveSegments, polylines, bands, panes, marks, decimals, effectivePriceScale, selectedDrawingId, drawFrame]);

  // Fast HUD-only redraw on mousemove (does NOT redraw WebGL or primitives)
  const drawHudOnly = useCallback(() => {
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

    // 1. Draw HUD crosshairs (recomputes synced X/legend if driven by remote crosshairBus)
    const ctx = getHudCtx();
    if (ctx) {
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
        currentBoxes,
        totalPlotH,
        currentSegments,
      );
      renderDrawingHud(ctx, {
        viewport: vp,
        times: layout.times,
        plotHeight: totalPlotH,
        decimals: currentDecimals,
        theme: currentTheme,
        drawings: drawingsRef.current,
        selectedDrawingId: selectedDrawingIdRef.current,
        draft: draftRef.current,
        measurePreview: measurePreviewRef.current,
        snapIndicator: snapIndicatorRef.current,
      });
      ctx.restore();
    }

    // 2. Draw Scales crosshair badges immediately (Zero delay)
    const scalesCanvas = scalesCanvasRef.current;
    if (scalesCanvas) {
      const sCtx = getScalesCtx();
      if (sCtx) {
        sCtx.save();
        sCtx.scale(dpr, dpr);
        sCtx.clearRect(0, 0, vp.dimensions.width, vp.dimensions.height);

        const lastCandle = layout.count > 0 ? bufferRef.current.getCandle(layout.count - 1) : null;
        const lastPrice = lastCandle ? lastCandle.close : null;
        const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;
        const crosshairPrice = hudControllerRef.current.getHoverPrice();
        const crosshairLogical = hudControllerRef.current.getHoverLogical();
        const crosshairX = hudControllerRef.current.getCrosshairX();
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
          syncScaleOverlay(vp, totalPlotH);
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
        );

        sCtx.restore();
      }
    }
  }, [getMainPlotHeight, getPaneLayouts, syncScaleOverlay]);

  const drawHudOnlyRef = useRef(drawHudOnly);
  drawHudOnlyRef.current = drawHudOnly;

  // Dedicated countdown-only redraw: updates only scales canvas without touching WebGL or primitives
  const drawCountdownOnly = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const scalesCanvas = scalesCanvasRef.current;
    if (!scalesCanvas) return;
    const sCtx = getScalesCtx();
    if (!sCtx) return;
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
      syncScaleOverlay(vp, totalPlotH);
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
    );

    sCtx.restore();
  }, [getMainPlotHeight, getPaneLayouts, syncScaleOverlay]);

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
      const next = computeCountdownState(countdownTf, countdownSym);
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
  }, [countdown, countdownTf, countdownSym, countdownDisabled, drawCountdownOnly]);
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
        const prefix = symbol ? `${symbol}${timeframe ? ` · ${timeframe.toUpperCase()}` : ""} · ` : "";
        resolvedHover = {
          timeStr: `${prefix}${timeStr}`,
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
      if (legendTitleRef.current) legendTitleRef.current.style.display = pointerHover ? "none" : "none";
      if (legendOhlcContainerRef.current) legendOhlcContainerRef.current.style.display = "flex";
      if (legendTimeRef.current) legendTimeRef.current.textContent = hover.timeStr;
      if (legendOpenRef.current) {
        if (!legendOpenCtrlRef.current) {
          legendOpenCtrlRef.current = new RollingTextController(legendOpenRef.current, 160);
        }
        legendOpenCtrlRef.current.setValue(hover.open, "number");
      }
      if (legendHighRef.current) {
        if (!legendHighCtrlRef.current) {
          legendHighCtrlRef.current = new RollingTextController(legendHighRef.current, 160);
        }
        legendHighCtrlRef.current.setValue(hover.high, "number");
      }
      if (legendLowRef.current) {
        if (!legendLowCtrlRef.current) {
          legendLowCtrlRef.current = new RollingTextController(legendLowRef.current, 160);
        }
        legendLowCtrlRef.current.setValue(hover.low, "number");
      }
      if (legendCloseRef.current) {
        if (!legendCloseCtrlRef.current) {
          legendCloseCtrlRef.current = new RollingTextController(legendCloseRef.current, 160);
        }
        legendCloseCtrlRef.current.setValue(hover.close, "number");
        legendCloseRef.current.className = hover.isUp
          ? "inline-flex items-center font-mono leading-none font-semibold text-emerald-500 tabular-nums"
          : "inline-flex items-center font-mono leading-none font-semibold text-rose-500 tabular-nums";
      }
      if (legendChangeRef.current) {
        if (!legendChangeCtrlRef.current) {
          legendChangeCtrlRef.current = new RollingTextController(legendChangeRef.current, 160);
        }
        legendChangeCtrlRef.current.setValue(hover.changeStr, "number");
        legendChangeRef.current.className = hover.isUp
          ? "inline-flex items-center font-mono leading-none font-semibold shrink-0 text-emerald-500 tabular-nums"
          : "inline-flex items-center font-mono leading-none font-semibold shrink-0 text-rose-500 tabular-nums";
      }
    } else {
      if (legendOhlcContainerRef.current) legendOhlcContainerRef.current.style.display = "none";
      if (legendTitleRef.current) legendTitleRef.current.style.display = "";
    }
  }, [decimals, showLatestOhlcLegend, symbol, timeframe]);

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
        // Shift camera range by +delta to seamlessly retain visual viewport position
        const currentRange = kinematicsRef.current.getLogicalRange();
        const delta = layout.count - prevCount;
        kinematicsRef.current.setRange(
          {
            from: currentRange.from + delta,
            to: currentRange.to + delta,
          },
          true,
        );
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
    draftRef.current = null;
    measurePreviewRef.current = null;
    snapIndicatorRef.current = null;
    kinematicsRef.current?.setPanPaused(activeTool !== "cursor");
    drawHudOnlyRef.current();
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
      const dpr = backingDprRef.current;
      const plotW = vp.dimensions.plotWidth;
      const plotH = vp.dimensions.plotHeight;
      glCanvas.width = Math.max(1, Math.round(plotW * dpr));
      glCanvas.height = Math.max(1, Math.round(plotH * dpr));
      glCanvas.style.width = `${plotW}px`;
      glCanvas.style.height = `${plotH}px`;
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
              setHoveredMarkInfo({
                marks: foundHit.marks,
                x: foundHit.x,
                y: foundHit.y,
              });
            } else if (hoveredMarkInfoRef.current) {
              setHoveredMarkInfo(null);
            }
          } else if (hoveredMarkInfoRef.current) {
            setHoveredMarkInfo(null);
          }
          drawHudOnlyRef.current();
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
        panFriction: 12.0,
        panMinFlingVelocity: 140.0,
        panMaxFlingVelocity: 3000.0,
        zoomEasing: true,
        autoScaleEasing: true,
        autoScaleEaseDeadband: 0.0005,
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
    controller.attach(container);

    return () => {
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

  // ResizeObserver for responsive canvas sizing without React state churn (throttled via RAF)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let resizeRafId: number | null = null;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;

      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId);
      }

      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = null;
        const rect = entry.contentRect;
        const w = Math.max(100, Math.floor(rect.width));
        const fallbackH = height + panes.length * 96;
        const measuredH = rect.height > 0 ? Math.floor(rect.height) : fallbackH;
        const h = Math.max(100, fitContainerHeight ? measuredH : fallbackH);
        const dpr = typeof window !== "undefined" ? Math.min(Math.max(1, window.devicePixelRatio || 1), 2.0) : 1;
        backingDprRef.current = dpr;

        dimensionsRef.current = { width: w, height: h };

        const currentMainPlotH = getMainPlotHeight(h);
        const activePriceScaleW = getPriceScaleWidth(w);

        // Synchronously update viewport dimensions so immediate drawFrame renders with correct coordinates
        if (viewportRef.current) {
          viewportRef.current = {
            ...viewportRef.current,
            dimensions: {
              ...viewportRef.current.dimensions,
              width: w,
              height: h,
              dpr,
              priceScaleWidth: activePriceScaleW,
              plotWidth: Math.max(10, w - activePriceScaleW),
              plotHeight: Math.max(10, currentMainPlotH),
            },
          };
        }

        if (kinematicsRef.current) {
          const panesTotalH = Math.max(0, h - timeScaleHeight - currentMainPlotH);
          kinematicsRef.current.setDimensions(
            w,
            h,
            dpr,
            activePriceScaleW,
            timeScaleHeight,
            panesTotalH,
          );
        }

        // Update 2D Canvas resolutions
        const setupCanvas = (c: HTMLCanvasElement | null) => {
          if (!c) return;
          const physW = Math.round(w * dpr);
          const physH = Math.round(h * dpr);
          if (c.width !== physW || c.height !== physH) {
            c.width = physW;
            c.height = physH;
            c.style.width = `${w}px`;
            c.style.height = `${h}px`;
          }
        };
        if (glCanvasRef.current) {
          const plotW = Math.max(10, w - activePriceScaleW);
          const physPlotW = Math.round(plotW * dpr);
          const physPlotH = Math.round(currentMainPlotH * dpr);
          if (glCanvasRef.current.width !== physPlotW || glCanvasRef.current.height !== physPlotH) {
            glCanvasRef.current.width = physPlotW;
            glCanvasRef.current.height = physPlotH;
            glCanvasRef.current.style.width = `${plotW}px`;
            glCanvasRef.current.style.height = `${currentMainPlotH}px`;
          }
        }

        setupCanvas(backgroundCanvasRef.current);
        setupCanvas(primitivesCanvasRef.current);
        setupCanvas(scalesCanvasRef.current);
        setupCanvas(hudCanvasRef.current);

        drawFrame();
      });
    });

    resizeObserver.observe(container);
    return () => {
      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId);
      }
      resizeObserver.disconnect();
    };
  }, [drawFrame, fitContainerHeight, getMainPlotHeight, getPriceScaleWidth, height, panes.length, timeScaleHeight]);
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

  const pushDrawing = useCallback(
    (nextDrawing: ChartDrawing, msg: string) => {
      setDrawingHistory((h) => [...h.slice(-29), drawingsRef.current]);
      setDrawings((prev) => [...prev, nextDrawing]);
      setSelectedDrawingId(nextDrawing.id);
      announceStatus(msg);
    },
    [announceStatus],
  );

  const handleUndoDrawing = useCallback(() => {
    if (drawingHistory.length === 0) return;
    const prev = drawingHistory[drawingHistory.length - 1]!;
    setDrawingHistory((h) => h.slice(0, -1));
    setDrawings(prev);
    setSelectedDrawingId(null);
    announceStatus("Đã hoàn tác hình vẽ");
  }, [announceStatus, drawingHistory]);

  const handleDeleteSelectedDrawing = useCallback(() => {
    if (!selectedDrawingId) return;
    setDrawingHistory((h) => [...h.slice(-29), drawingsRef.current]);
    setDrawings((prev) => prev.filter((d) => d.id !== selectedDrawingId));
    setSelectedDrawingId(null);
    announceStatus("Đã xóa hình vẽ");
  }, [announceStatus, selectedDrawingId]);

  const handleClearDrawings = useCallback(() => {
    if (drawingsRef.current.length === 0) return;
    setDrawingHistory((h) => [...h.slice(-29), drawingsRef.current]);
    setDrawings([]);
    setSelectedDrawingId(null);
    draftRef.current = null;
    measurePreviewRef.current = null;
    announceStatus("Đã xóa toàn bộ hình vẽ");
  }, [announceStatus]);

  const handleCycleMagnet = useCallback(() => {
    setMagnetMode((prev) => {
      const next: MagnetMode = prev === "off" ? "weak" : prev === "weak" ? "strong" : "off";
      announceStatus(`Hút nến OHLC: ${next}`);
      return next;
    });
  }, [announceStatus]);

  const handleContainerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        setSelectedMarkCluster(null);
        if (draftRef.current || measurePreviewRef.current) {
          draftRef.current = null;
          measurePreviewRef.current = null;
          isShiftMeasuringRef.current = false;
          drawHudOnlyRef.current();
          return;
        }
        if (activeTool !== "cursor") {
          setActiveTool("cursor");
          return;
        }
        if (selectedDrawingId) {
          setSelectedDrawingId(null);
          return;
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
        handleUndoDrawing();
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
      enableDrawingTools,
      handleCycleMagnet,
      handleDeleteSelectedDrawing,
      handleJumpToLive,
      handleResetScale,
      handleUndoDrawing,
      selectedDrawingId,
    ],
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

  const finalizeDraft = useCallback(
    (draft: DrawingDraftState) => {
      const vp = viewportRef.current;
      if (!vp) return;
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
          },
          "Đã thêm hình vẽ",
        );
      }

      draftRef.current = null;
      snapIndicatorRef.current = null;
      setActiveTool("cursor");
      drawHudOnlyRef.current();
    },
    [pushDrawing],
  );

  const handleContainerPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      setContextMenu(null);
      if (e.button !== 0 || !containerRef.current || !viewportRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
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

      // 1. Shift+Drag instant measure while in cursor mode
      if (activeToolRef.current === "cursor" && e.shiftKey) {
        isShiftMeasuringRef.current = true;
        measurePreviewRef.current = {
          t1: resolved.time,
          p1: resolved.price,
          t2: resolved.time,
          p2: resolved.price,
        };
        drawHudOnlyRef.current();
        return;
      }

      // 2. Active drawing / measure tool placement
      if (activeToolRef.current !== "cursor") {
        const tool = activeToolRef.current;
        if (tool === "horizontal") {
          pushDrawing(
            {
              id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type: "horizontal",
              t1: resolved.time,
              p1: resolved.price,
            },
            `Đã đặt đường ngang ${resolved.price.toFixed(decimals)}`,
          );
          snapIndicatorRef.current = null;
          setActiveTool("cursor");
          return;
        }

        if (!draftRef.current) {
          measurePreviewRef.current = null;
          draftRef.current = {
            tool,
            t1: resolved.time,
            p1: resolved.price,
            t2: resolved.time,
            p2: resolved.price,
          };
          draftDownTimeRef.current = performance.now();
          drawHudOnlyRef.current();
        } else {
          draftRef.current.t2 = resolved.time;
          draftRef.current.p2 = resolved.price;
          finalizeDraft(draftRef.current);
        }
        return;
      }

      // 3. Cursor mode: hit-test existing drawings for selection / handle drag
      const hit = hitTestDrawings(
        relX,
        relY,
        drawingsRef.current,
        vp,
        resolved.layout.times,
        plotH,
      );
      if (hit) {
        const targetDrawing = drawingsRef.current.find((d) => d.id === hit.drawingId);
        setSelectedDrawingId(hit.drawingId);
        if (targetDrawing) {
          draggingHandleRef.current = {
            drawingId: hit.drawingId,
            handle: hit.handle,
            anchorStart:
              hit.handle === "body"
                ? { t: resolved.time, p: resolved.price, original: { ...targetDrawing } }
                : undefined,
            snapshotBefore: drawingsRef.current,
            moved: false,
          };
          kinematicsRef.current?.setPanPaused(true);
        }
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
    [decimals, finalizeDraft, getMainPlotHeight, pushDrawing, resolveSnappedChartPoint],
  );

  const handleContainerPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!containerRef.current || !viewportRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;

      // Update adaptive pointer cursor for axes & plot
      const zone = kinematicsRef.current?.getInteractionZone(relX, relY) ?? "plot";
      if (zone === "price-scale") {
        containerRef.current.style.cursor = "ns-resize";
      } else if (zone === "time-scale") {
        containerRef.current.style.cursor = "ew-resize";
      } else if (draggingHandleRef.current) {
        containerRef.current.style.cursor = "grabbing";
      } else {
        containerRef.current.style.cursor = "crosshair";
      }

      const shouldSnap =
        activeToolRef.current !== "cursor" || Boolean(draggingHandleRef.current) || isShiftMeasuringRef.current;

      if (!shouldSnap) {
        if (snapIndicatorRef.current) {
          snapIndicatorRef.current = null;
          drawHudOnlyRef.current();
        }
        return;
      }

      const resolved = resolveSnappedChartPoint(relX, relY, e.ctrlKey || e.metaKey);
      if (!resolved) return;

      if (isShiftMeasuringRef.current && measurePreviewRef.current) {
        measurePreviewRef.current = {
          ...measurePreviewRef.current,
          t2: resolved.time,
          p2: resolved.price,
        };
        drawHudOnlyRef.current();
        return;
      }

      if (draftRef.current) {
        let nextTime = resolved.time;
        let nextPrice = resolved.price;
        if (
          e.shiftKey &&
          (draftRef.current.tool === "trendline" || draftRef.current.tool === "ray")
        ) {
          const t1Logical = timeToLogical(draftRef.current.t1, resolved.layout.times);
          const sx1 = logicalToScreenX(
            t1Logical,
            resolved.vp.logicalRange,
            resolved.vp.dimensions.plotWidth,
          );
          const sy1 = priceToScreenY(draftRef.current.p1, resolved.vp.priceRange, resolved.plotH);
          const locked = applyAngleLock(sx1, sy1, relX, relY);
          const lockedCoords = screenPointToChartCoords(
            locked.x,
            locked.y,
            resolved.vp,
            resolved.layout.times,
            resolved.plotH,
          );
          nextTime = lockedCoords.time;
          nextPrice = lockedCoords.price;
        }
        draftRef.current.t2 = nextTime;
        draftRef.current.p2 = nextPrice;
        drawHudOnlyRef.current();
        return;
      }

      if (draggingHandleRef.current) {
        const drag = draggingHandleRef.current;
        drag.moved = true;
        setDrawings((prev) =>
          prev.map((d) =>
            d.id === drag.drawingId
              ? applyDrawingHandleDrag(d, drag.handle, resolved.time, resolved.price, drag.anchorStart)
              : d,
          ),
        );
        return;
      }

      drawHudOnlyRef.current();
    },
    [resolveSnappedChartPoint],
  );

  const handleContainerPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isShiftMeasuringRef.current) {
        isShiftMeasuringRef.current = false;
        snapIndicatorRef.current = null;
        drawHudOnlyRef.current();
        return;
      }

      if (draggingHandleRef.current) {
        const drag = draggingHandleRef.current;
        draggingHandleRef.current = null;
        snapIndicatorRef.current = null;
        kinematicsRef.current?.setPanPaused(activeToolRef.current !== "cursor");
        if (drag.moved) {
          setDrawingHistory((h) => [...h.slice(-29), drag.snapshotBefore]);
        }
        drawHudOnlyRef.current();
        return;
      }

      if (draftRef.current && pointerDownPosRef.current) {
        const dist = Math.hypot(
          e.clientX - pointerDownPosRef.current.x,
          e.clientY - pointerDownPosRef.current.y,
        );
        // Support both click-click and drag-release workflows
        if (dist >= 10) {
          finalizeDraft(draftRef.current);
        }
      }
    },
    [finalizeDraft],
  );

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
    setContextMenu({
      x: Math.min(Math.max(8, relX), Math.max(8, vp.dimensions.width - 224)),
      y: Math.min(Math.max(8, relY), Math.max(8, vp.dimensions.height - 320)),
      price: cursorPrice,
      timeSec,
      barIndex,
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
      ref={containerRef}
      tabIndex={0}
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerUp}
      onClick={handleContainerClick}
      onDoubleClick={handleContainerDoubleClick}
      onContextMenu={handleContainerContextMenu}
      onKeyDown={handleContainerKeyDown}
      className={cn(
        "relative w-full select-none overflow-hidden rounded-lg font-sans outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
        fitContainerHeight && "h-full flex flex-col min-h-0",
        className,
      )}
      style={{
        height: fitContainerHeight ? "100%" : calculatedHeight,
        backgroundColor: theme.background,
        touchAction: "none",
      }}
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
          style={{ display: "none" }}
          className="absolute left-[2px] right-[2px] top-0 h-[18px] items-center justify-center rounded-[3px] px-[3px] font-mono text-[10px] font-bold leading-none text-white select-none"
        >
          <span ref={livePriceTextRef} className="truncate" />
        </div>
        <div
          ref={countdownBadgeRef}
          style={{ display: "none" }}
          className="absolute left-[3px] right-[3px] top-0 h-[16px] items-center justify-center rounded-[2px] border font-mono text-[10px] font-bold leading-none select-none"
        >
          <span ref={countdownTextRef} />
        </div>
        <div
          ref={crosshairBadgeRef}
          style={{ display: "none" }}
          className="absolute left-[2px] right-[2px] top-0 h-[18px] items-center rounded-[2px] border px-[4px] font-mono text-[10px] leading-none select-none"
        >
          <span ref={crosshairTextRef} className="truncate" />
        </div>
      </div>

      {/* Layer 5: DOM HUD Legend (z-5) */}
      <div className="pointer-events-none absolute left-1.5 top-1.5 z-[5] flex max-w-[calc(100%-4.25rem)] flex-col items-start gap-1 sm:left-3 sm:top-2 sm:max-w-[calc(100%-5.5rem)]">
        <span
          ref={legendTitleRef}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-border bg-background/80 px-2 py-0.5 text-[11px] tracking-wider uppercase text-muted-foreground backdrop-blur-md shadow-xs dark:bg-black/70"
        >
          <span
            className={cn(
              "inline-block size-1.5 rounded-full",
              isWebGLSupported ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]" : "bg-amber-400",
            )}
          />
          <span>Aurora · {isWebGLSupported ? "WebGL2 SDF" : "2D Canvas"}</span>
        </span>
        {isLoadingOlder ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background/85 px-2 py-0.5 text-xs text-amber-500 font-medium animate-pulse backdrop-blur-md shadow-xs dark:bg-black/75">
            <Loader2Icon className="size-3 animate-spin" />
            <span>Đang tải nến lịch sử…</span>
          </span>
        ) : null}
        <div
          ref={legendOhlcContainerRef}
          className="hidden flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md border border-border bg-background/90 px-2.5 py-1 font-mono leading-none text-xs backdrop-blur-md shadow-xs sm:flex-nowrap sm:gap-2.5 dark:bg-black/75"
        >
          <span ref={legendTimeRef} className="text-muted-foreground mr-0.5 shrink-0 leading-none" />
          <span className="inline-flex items-center shrink-0 leading-none">
            <span className="text-muted-foreground mr-0.5">O:</span>
            <span ref={legendOpenRef} className="inline-flex items-center font-semibold text-foreground leading-none tabular-nums" />
          </span>
          <span className="inline-flex items-center shrink-0 leading-none">
            <span className="text-muted-foreground mr-0.5">H:</span>
            <span ref={legendHighRef} className="inline-flex items-center font-semibold text-foreground leading-none tabular-nums" />
          </span>
          <span className="inline-flex items-center shrink-0 leading-none">
            <span className="text-muted-foreground mr-0.5">L:</span>
            <span ref={legendLowRef} className="inline-flex items-center font-semibold text-foreground leading-none tabular-nums" />
          </span>
          <span className="inline-flex items-center shrink-0 leading-none">
            <span className="text-muted-foreground mr-0.5">C:</span>
            <span ref={legendCloseRef} className="inline-flex items-center font-semibold leading-none tabular-nums" />
          </span>
          <span ref={legendChangeRef} className="inline-flex items-center font-semibold shrink-0 leading-none tabular-nums" />
        </div>
      </div>

      {/* Bottom Indicator & Pane Pills (z-5) — hidden on narrow phones so MtfHud & candles stay unobstructed */}
      {(() => {
        const legendLines = lines.filter((l) => !l.key.startsWith("pp-") && !l.key.startsWith("bb-"));
        const pivotSegs =
          lines.filter((l) => l.key.startsWith("pp-")).length +
          segments.filter((s) => s.id.startsWith("pp-")).length;
        const bbOn = lines.some((l) => l.key.startsWith("bb-"));
        const paneLabels = Array.from(
          new Set(panes.map((p) => p.label ?? p.id.toUpperCase())),
        );
        if (
          legendLines.length === 0 &&
          pivotSegs === 0 &&
          !bbOn &&
          paneLabels.length === 0
        ) {
          return null;
        }
        return (
          <div
            className={cn(
              "pointer-events-none absolute left-3 z-[6] hidden sm:flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground px-2.5 py-1 rounded-md bg-background/85 dark:bg-black/75 backdrop-blur-md border border-border shadow-xs",
              marks.length > 0 ? "bottom-[56px]" : "bottom-8",
            )}
          >
            {legendLines.map((l) => (
              <span key={l.key} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block size-1.5 rounded-full"
                  style={{ background: l.color, boxShadow: `0 0 6px ${l.color}` }}
                />
                {l.key.toUpperCase()}
              </span>
            ))}
            {bbOn ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block size-1.5 rounded-full"
                  style={{ background: "rgba(148, 163, 184, 0.85)" }}
                />
                BB
              </span>
            ) : null}
            {pivotSegs > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block size-1.5 rounded-full"
                  style={{ background: "rgba(251, 140, 0, 0.95)", boxShadow: "0 0 6px rgba(251, 140, 0, 0.7)" }}
                />
                Fib pivots
              </span>
            ) : null}
            {paneLabels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center gap-1 rounded bg-muted/40 px-1.5 py-0.5 text-[11px] font-medium tracking-wide uppercase"
              >
                {label}
              </span>
            ))}
            <span className="font-mono tabular-nums opacity-85 font-medium">
              {candles.length} bars
            </span>
          </div>
        );
      })()}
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
            <div className="flex flex-col gap-2 min-w-[230px] max-w-[290px] rounded-xl border border-border-strong bg-background/95 dark:bg-black/95 backdrop-blur-xl px-3 py-2.5 text-xs shadow-lg dark:shadow-[0_16px_48px_rgba(0,0,0,0.85)]">
              {newsItems.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    <span>Tin tức ({newsItems.length})</span>
                    <span className="text-rose-600 dark:text-rose-400">News</span>
                  </div>
                  {newsItems.slice(0, 3).map((m) => {
                    const imp = String(m.data?.impact ?? "").toUpperCase();
                    const accent = m.glyph?.color || (isDark ? "#ff4660" : "#dc2626");
                    return (
                      <div key={m.id} className="flex flex-col gap-0.5 rounded-lg bg-muted/40 dark:bg-white/[0.04] px-2 py-1.5 border border-border-subtle">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="inline-block size-2 rounded-full shrink-0"
                            style={{ background: accent, boxShadow: `0 0 8px ${accent}` }}
                          />
                          <span className="font-semibold text-[11px] text-foreground truncate flex-1">{m.title}</span>
                          {imp && (
                            <span
                              className="px-1 py-0.2 rounded text-[10px] font-bold uppercase shrink-0 border"
                              style={{
                                color: accent,
                                borderColor: colorToRgba(accent, 0.35),
                                backgroundColor: colorToRgba(accent, 0.12),
                              }}
                            >
                              {imp}
                            </span>
                          )}
                        </div>
                        {m.tooltip && (
                          <p className="text-[10px] text-muted-foreground truncate">{m.tooltip}</p>
                        )}
                      </div>
                    );
                  })}
                  {newsItems.length > 3 && (
                    <span className="text-[10px] text-muted-foreground">+{newsItems.length - 3} tin khác…</span>
                  )}
                </div>
              )}

              {tradeItems.length > 0 && (
                <div className={cn("flex flex-col gap-1", newsItems.length > 0 && "pt-1.5 border-t border-border-subtle")}>
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    <span>Lịch sử lệnh ({tradeItems.length})</span>
                    <span className="text-emerald-600 dark:text-emerald-400">MT5</span>
                  </div>
                  {tradeItems.slice(0, 3).map((m) => {
                    const pnlStr = m.data?.profit ? String(m.data.profit) : "";
                    const isLoss = pnlStr.startsWith("-");
                    return (
                      <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 dark:bg-white/[0.04] px-2 py-1 border border-border-subtle text-[11px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="inline-block size-1.5 rounded-full shrink-0"
                            style={{ background: m.glyph?.color || (isDark ? "#00d67d" : "#16a34a") }}
                          />
                          <span className="truncate text-foreground">{m.title}</span>
                        </div>
                        {pnlStr && (
                          <span className={cn("font-mono font-bold tabular-nums shrink-0", isLoss ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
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
                  <span className="inline-block size-1.5 rounded-full shrink-0" style={{ background: m.glyph?.color || "#a855f7" }} />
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
          const anchorTimeStr =
            anchorSec > 0
              ? new Date(anchorSec * 1000).toLocaleString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  day: "2-digit",
                  month: "2-digit",
                })
              : "";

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
                "dark:bg-black border-border-strong shadow-2xl dark:shadow-[0_24px_80px_rgba(0,0,0,0.95)]",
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
              <Dialog.Header className="border-b border-border-subtle bg-muted/20 dark:bg-[#030405] px-5 py-3.5">
                <div className="flex items-center justify-between gap-3 pr-8">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="size-2.5 rounded-full shrink-0"
                      style={{ background: leadColor, boxShadow: `0 0 10px ${leadColor}` }}
                    />
                    <Dialog.Title className="text-sm font-bold tracking-tight truncate">
                      {headerTag}
                    </Dialog.Title>
                  </div>
                  {anchorTimeStr && (
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                      {anchorTimeStr}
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
                          <span className="text-[10px] text-rose-600 dark:text-rose-400/90">Calendar</span>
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
                          const accent = m.glyph?.color || "#ef4444";

                          return (
                            <div
                              key={m.id}
                              className="rounded-xl border border-border-subtle bg-muted/25 dark:bg-white/[0.03] p-3 space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {ccy && (
                                    <span
                                      className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase border shrink-0"
                                      style={{
                                        color: accent,
                                        borderColor: `${accent}55`,
                                        backgroundColor: `${accent}16`,
                                      }}
                                    >
                                      {ccy}
                                    </span>
                                  )}
                                  <span className="text-xs font-semibold text-foreground leading-snug">
                                    {cleanTitle}
                                  </span>
                                </div>
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 border"
                                  style={{
                                    color: accent,
                                    borderColor: `${accent}40`,
                                    backgroundColor: `${accent}12`,
                                  }}
                                >
                                  {imp}
                                </span>
                              </div>

                              <div className="grid grid-cols-3 gap-2 rounded-lg bg-background/50 dark:bg-black/50 border border-border-subtle p-2 text-[11px]">
                                <div className="flex flex-col">
                                  <span className="text-[9px] uppercase text-muted-foreground">Thực tế</span>
                                  <span
                                    className={cn(
                                      "font-mono font-bold tabular-nums mt-0.5",
                                      actual !== "-" ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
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
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400/90">MT5 Execution</span>
                        </div>
                      )}
                      <div className="space-y-2">
                        {tradeList.map((m) => {
                          const side = String(m.data?.type ?? "BUY");
                          const isBuy = side === "BUY";
                          const profit = String(m.data?.profit ?? "");
                          const isLoss = profit.startsWith("-");
                          const ticket = m.data?.ticket ? `#${m.data.ticket}` : "";
                          const vol = m.data?.volume ? `${m.data.volume}L` : "";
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
                              className="rounded-xl border border-border-subtle bg-muted/25 dark:bg-white/[0.03] p-3 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 font-mono min-w-0">
                                  <span
                                    className={cn(
                                      "px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase border shrink-0",
                                      isBuy
                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35"
                                        : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/35",
                                    )}
                                  >
                                    {side} {vol}
                                  </span>
                                  <span className="text-xs font-semibold text-foreground truncate">{ticket}</span>
                                </div>
                                {profit && (
                                  <span
                                    className={cn(
                                      "px-2 py-0.5 rounded-md font-mono text-xs font-bold tabular-nums border shrink-0",
                                      isLoss
                                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/35"
                                        : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35",
                                    )}
                                  >
                                    {profit}
                                  </span>
                                )}
                              </div>

                              {openNum != null ? (
                                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg bg-background/50 dark:bg-black/50 border border-border-subtle px-2.5 py-2">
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
                                        ptsDiff != null && ptsDiff >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
                                      )}
                                    >
                                      {ptsDiff != null
                                        ? `${ptsDiff >= 0 ? "+" : ""}${ptsDiff.toFixed(decimals)} pts`
                                        : "→"}
                                    </span>
                                    <div className="mt-0.5 h-px w-12 bg-border/70 dark:bg-white/[0.14]" />
                                  </div>
                                  <div className="flex flex-col items-end">
                                    <span className="text-[9px] uppercase text-muted-foreground">Giá đóng</span>
                                    <span className="text-xs font-mono font-bold text-foreground tabular-nums">
                                      {closeNum != null ? closeNum.toFixed(decimals) : "—"}
                                    </span>
                                  </div>
                                </div>
                              ) : m.detail ? (
                                <div className="rounded-lg bg-background/50 dark:bg-black/50 border border-border-subtle px-2.5 py-2 text-[11px] text-muted-foreground whitespace-pre-wrap">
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
                        className="rounded-xl border border-border-subtle bg-muted/25 dark:bg-white/[0.03] px-3 py-2.5 flex items-start gap-2.5"
                      >
                        <span
                          className="mt-1 size-2 rounded-full shrink-0"
                          style={{ background: m.glyph?.color || "#a855f7" }}
                        />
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

              <Dialog.Footer className="border-t border-border-subtle bg-muted/20 dark:bg-[#030405] px-4 py-2.5 justify-end">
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

      {/* Interactive Drawing & Measurement Toolbar (z-12..15) */}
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
          canUndo={drawingHistory.length > 0}
          onUndo={handleUndoDrawing}
          hasDrawings={drawings.length > 0}
          onClearDrawings={handleClearDrawings}
          selectedDrawingId={selectedDrawingId}
          onDeleteSelected={handleDeleteSelectedDrawing}
          drawingCount={drawings.length}
          statusMessage={statusMessage}
          hideFloatingTriggers={hideFloatingDrawingTriggers}
        />
      )}

      {/* Right-Click Context Menu (z-30) */}
      {contextMenu && (
        <div
          role="menu"
          aria-label={isVi ? "Menu tùy chọn biểu đồ" : "Chart context menu"}
          className="absolute z-[30] flex w-56 flex-col rounded-xl border border-border bg-popover/95 backdrop-blur-xl p-1 text-xs shadow-lg"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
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
              className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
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
              className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-warn"
            >
              <HistoryIcon className="size-3.5" />
              <span>{isVi ? "Tua nến từ đây (Replay)" : "Replay from here"}</span>
            </Button>
          )}
          <hr className="my-1 border-border" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              handleResetAutoYOnly();
              setContextMenu(null);
            }}
            className="h-auto w-full justify-between gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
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
            className="h-auto w-full justify-between gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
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
            className="h-auto w-full justify-between gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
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
            className="h-auto w-full justify-between gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
          >
            <span>{isVi ? "Đảo ngược trục giá" : "Invert Price Scale"}</span>
            {effectivePriceScale.invertScale && <CheckIcon className="size-3.5 text-primary" />}
          </Button>
          <hr className="my-1 border-border" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              handleJumpToLive();
              setContextMenu(null);
            }}
            className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
          >
            <ChevronsRightIcon className="size-3.5 text-muted-foreground" />
            <span>{isVi ? "Về nến mới nhất (G)" : "Jump to Latest (G)"}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              handleResetScale();
              setContextMenu(null);
            }}
            className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
          >
            <RotateCcwIcon className="size-3.5 text-muted-foreground" />
            <span>{isVi ? "Đặt lại góc nhìn (R)" : "Reset View (R)"}</span>
          </Button>
          <hr className="my-1 border-border" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setContextMenu(null);
              void handleCopySnapshot();
            }}
            className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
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
            className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
          >
            <CameraIcon className="size-3.5 text-muted-foreground" />
            <span>{isVi ? "Lưu ảnh (PNG)" : "Save Snapshot (PNG)"}</span>
          </Button>
          {drawings.length > 0 && (
            <>
              <hr className="my-1 border-border" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  handleClearDrawings();
                  setContextMenu(null);
                }}
                className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-bear"
              >
                <Trash2Icon className="size-3.5" />
                <span>{isVi ? `Xóa hình vẽ (${drawings.length})` : `Clear drawings (${drawings.length})`}</span>
              </Button>
            </>
          )}
        </div>
      )}

      {/* Smart Viewport Controls: % / Log / Auto Y-Scale / Jump to Live / Reset View (z-10) */}
      {showScaleReset && (
        <div
          className={cn(
            "absolute right-[64px] sm:right-[72px] z-[10] flex items-center gap-1",
            marks.length > 0 ? "bottom-[56px] sm:bottom-[58px]" : "bottom-8 sm:bottom-9",
          )}
        >
          <Button
            variant="outline"
            size="xs"
            aria-pressed={effectivePriceScale.mode === "percentage"}
            onClick={() =>
              updatePriceScale({
                mode: effectivePriceScale.mode === "percentage" ? "normal" : "percentage",
              })
            }
            title={isVi ? "Chuyển trục giá Phần trăm (%)" : "Toggle Percentage scale (%)"}
            aria-label={isVi ? "Chuyển trục giá Phần trăm" : "Toggle Percentage scale"}
            className={cn(
              "hidden sm:inline-flex px-1.5 text-[10px] shadow-sm touch-manipulation",
              effectivePriceScale.mode === "percentage"
                ? "border-primary/50 bg-primary/15 text-primary font-bold"
                : "bg-background/95 text-muted-foreground",
            )}
          >
            %
          </Button>
          <Button
            variant="outline"
            size="xs"
            aria-pressed={effectivePriceScale.mode === "logarithmic"}
            onClick={() =>
              updatePriceScale({
                mode: effectivePriceScale.mode === "logarithmic" ? "normal" : "logarithmic",
              })
            }
            title={isVi ? "Chuyển trục giá Logarit (Log)" : "Toggle Logarithmic scale (Log)"}
            aria-label={isVi ? "Chuyển trục giá Logarit" : "Toggle Logarithmic scale"}
            className={cn(
              "hidden sm:inline-flex px-1.5 text-[10px] shadow-sm touch-manipulation",
              effectivePriceScale.mode === "logarithmic"
                ? "border-primary/50 bg-primary/15 text-primary font-bold"
                : "bg-background/95 text-muted-foreground",
            )}
          >
            Log
          </Button>
          {effectivePriceScale.invertScale && (
            <Button
              variant="outline"
              size="xs"
              aria-pressed={true}
              onClick={() => updatePriceScale({ invertScale: false })}
              title={isVi ? "Đảo ngược trục giá đang bật (Nhấn để tắt)" : "Inverted price scale active (Click to disable)"}
              aria-label={isVi ? "Tắt đảo ngược trục giá" : "Disable inverted price scale"}
              className="px-1.5 text-[10px] font-bold border-warn/50 bg-warn/15 text-warn shadow-sm touch-manipulation"
            >
              Inv
            </Button>
          )}
          {isManualYScale && (
            <Button
              variant="outline"
              size="xs"
              onClick={handleResetAutoYOnly}
              title={isVi ? "Khôi phục Auto-Scale trục giá" : "Restore Auto price scale"}
              aria-label={isVi ? "Khôi phục Auto-Scale trục giá" : "Restore Auto price scale"}
              className="px-2 text-[10px] font-semibold border-primary/40 bg-background/95 text-primary shadow-sm touch-manipulation"
            >
              Auto
            </Button>
          )}
          {isAwayFromLive && (
            <Button
              variant="outline"
              size="icon-xs"
              onClick={handleJumpToLive}
              title={isVi ? "Về nến mới nhất (G)" : "Jump to latest candle (G)"}
              aria-label={isVi ? "Về nến mới nhất" : "Jump to latest candle"}
              className="size-11 pointer-fine:size-7 bg-background/95 shadow-sm touch-manipulation"
            >
              <ChevronsRightIcon className="size-4 pointer-fine:size-3.5" />
            </Button>
          )}
          <Button
            variant="outline"
            size="icon-xs"
            onClick={handleResetScale}
            title={isVi ? "Đặt lại góc nhìn biểu đồ (R)" : "Reset chart view (R)"}
            aria-label={isVi ? "Đặt lại góc nhìn biểu đồ" : "Reset chart view"}
            className="size-11 pointer-fine:size-7 bg-background/95 text-muted-foreground shadow-sm touch-manipulation"
          >
            <RotateCcwIcon className="size-4 pointer-fine:size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
