"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2Icon, RotateCcwIcon, XIcon, CalendarIcon, ArrowUpRightIcon, ArrowDownRightIcon } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { toUnixSeconds } from "@/lib/forex/candle";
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
import { logicalToTime, screenXToLogical, screenYToPrice } from "./aurora/spatial-math";
import { CandleAnimator } from "./aurora/candle-animator";
import { beginLabelFrame, flushLabels } from "./aurora/label-layer";
import {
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
  type RenderedTimelineMarkHit,
} from "./aurora/primitives-renderer";
import {
  generatePriceTicks,
  generateTimeTicks,
  ScaleRenderer,
} from "./aurora/scale-renderer";
import { getAuroraTheme } from "./aurora/theme";
import type { PaneLayout, ViewportState } from "./aurora/types";

export function normalizeCandles(candles: TradingCandle[]): TradingCandle[] {
  if (!candles || candles.length === 0) return [];
  const n = candles.length;
  const valid: TradingCandle[] = [];
  let isSorted = true;
  let hasDuplicate = false;
  let prevTime = -Infinity;

  for (let i = 0; i < n; i++) {
    const c = candles[i];
    if (!c || !(c.time > 0) || !Number.isFinite(c.close)) continue;
    const time = toUnixSeconds(c.time);
    const item = time === c.time ? c : { ...c, time };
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
  onPointerClick,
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
  onLoadOlderCandles,
  isLoadingOlder = false,
  isDark: propIsDark,
  theme: propTheme,
}: AuroraChartProps) {
  const { resolvedTheme } = useTheme();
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
  const onPointerClickRef = useRef(onPointerClick);
  onPointerClickRef.current = onPointerClick;
  const [hoveredMarkInfo, setHoveredMarkInfo] = useState<{
    marks: TimelineMark[];
    x: number;
    y: number;
  } | null>(null);
  const hoveredMarkInfoRef = useRef(hoveredMarkInfo);
  hoveredMarkInfoRef.current = hoveredMarkInfo;
  const [selectedMarkModal, setSelectedMarkModal] = useState<TimelineMark | null>(null);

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

  // Direct DOM refs for 120 FPS HUD updates without React re-renders
  const legendTitleRef = useRef<HTMLSpanElement>(null);
  const legendOhlcContainerRef = useRef<HTMLDivElement>(null);
  const legendTimeRef = useRef<HTMLSpanElement>(null);
  const legendOpenRef = useRef<HTMLSpanElement>(null);
  const legendHighRef = useRef<HTMLSpanElement>(null);
  const legendLowRef = useRef<HTMLSpanElement>(null);
  const legendCloseRef = useRef<HTMLSpanElement>(null);
  const legendChangeRef = useRef<HTMLSpanElement>(null);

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
  const prevFirstBarTimeRef = useRef<number | null>(null);
  const onLoadOlderCandlesRef = useRef(onLoadOlderCandles);
  onLoadOlderCandlesRef.current = onLoadOlderCandles;
  const isLoadingOlderRef = useRef(isLoadingOlder);
  isLoadingOlderRef.current = isLoadingOlder;
  const lastLoadOlderRequestTimeRef = useRef<number>(0);

  // Layout calculations (narrow viewports reclaim 7px for candles while staying legible)
  const getPriceScaleWidth = useCallback((w: number) => (w < 640 ? 58 : 65), []);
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

  const renderStateRef = useRef({
    boxes,
    segments,
    polylines,
    bands,
    lines,
    levels,
    markers,
    marks,
    panes,
    theme,
    decimals,
    isWebGLSupported,
    countdown,
  });
  renderStateRef.current = {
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
  };

  // Redraw full frame
  const drawFrame = useCallback(() => {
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

    const dpr = effectiveDprRef.current;
    const { plotWidth } = vp.dimensions;
    const currentH = dimensionsRef.current.height;
    const totalPlotH = getMainPlotHeight(currentH);
    const paneLayouts = getPaneLayouts(currentH);
    const buffer = bufferRef.current;
    const layout = buffer.getLayout();

    if (containerRef.current) {
      containerRef.current.style.backgroundColor = theme.background;
    }

    const candleSpacing = Math.max(1, plotWidth / (vp.logicalRange.to - vp.logicalRange.from));
    const candleWidth = Math.max(2, candleSpacing * 0.72);

    // 1. Render Candlesticks (WebGL2 or Canvas 2D Fallback)
    const glPipeline = glPipelineRef.current;
    if (isWebGLSupported && glPipeline) {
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

    // 0. Render Background Canvas (Grid, Bands/Clouds, Box Background Fills) on z-[0]
    const bgCanvas = backgroundCanvasRef.current;
    if (bgCanvas) {
      const bgCtx = getBgCtx();
      if (bgCtx) {
        bgCtx.save();
        bgCtx.scale(dpr, dpr);
        const clearW = Math.max(vp.dimensions.width, dimensionsRef.current.width);
        const clearH = Math.max(vp.dimensions.height, dimensionsRef.current.height);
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
      }
    }

    // 2. Render Primitives Canvas (Overlays, Lines, Levels, Live Price Line) on z-[2]
    const primCanvas = primitivesCanvasRef.current;
    if (primCanvas) {
      const ctx = getPrimitivesCtx();
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        const clearW = Math.max(vp.dimensions.width, dimensionsRef.current.width);
        const clearH = Math.max(vp.dimensions.height, dimensionsRef.current.height);
        ctx.clearRect(0, 0, clearW, clearH);

        // Fallback candles if WebGL2 is unavailable
        if (!isWebGLSupported || !glPipeline) {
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

        // SMC Boxes (Overlay pass: borders, midlines, labels)
        renderBoxes(ctx, boxes, vp, layout.times, totalPlotH, "overlay");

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
        ctx.scale(dpr, dpr);
        const clearW = Math.max(vp.dimensions.width, dimensionsRef.current.width);
        const clearH = Math.max(vp.dimensions.height, dimensionsRef.current.height);
        ctx.clearRect(0, 0, clearW, clearH);

        const lastCandle = layout.count > 0 ? buffer.getCandle(layout.count - 1) : null;
        const lastPrice = lastCandle ? lastCandle.close : null;
        const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;
        const crosshairPrice = hudControllerRef.current?.getHoverPrice() ?? null;
        const crosshairLogical = hudControllerRef.current?.getHoverLogical() ?? null;
        const crosshairX = hudControllerRef.current?.getCrosshairX() ?? null;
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
        ctx.scale(dpr, dpr);
        const clearW = Math.max(vp.dimensions.width, dimensionsRef.current.width);
        const clearH = Math.max(vp.dimensions.height, dimensionsRef.current.height);
        ctx.clearRect(0, 0, clearW, clearH);
        hudControllerRef.current.render(ctx, vp, theme, layout.times);
        ctx.restore();
      }
    }
  }, [getMainPlotHeight, getPaneLayouts]);

  const drawFrameRef = useRef(drawFrame);
  drawFrameRef.current = drawFrame;

  // Redraw primitives whenever visual props update without re-attaching kinematics
  useEffect(() => {
    drawFrame();
  }, [boxes, lines, levels, markers, panes, marks, theme, decimals, drawFrame]);

  // Fast HUD-only redraw on mousemove (does NOT redraw WebGL or primitives)
  const drawHudOnly = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const hudCanvas = hudCanvasRef.current;
    if (!hudCanvas || !hudControllerRef.current) return;
    const dpr = effectiveDprRef.current;
    const layout = bufferRef.current.getLayout();
    const {
      theme: currentTheme,
      decimals: currentDecimals,
      levels: currentLevels,
      countdown: currentCountdown,
    } = renderStateRef.current;

    // 1. Draw HUD crosshairs
    const ctx = getHudCtx();
    if (ctx) {
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, vp.dimensions.width, vp.dimensions.height);
      hudControllerRef.current.render(ctx, vp, currentTheme, layout.times);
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
  }, []);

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
    const dpr = effectiveDprRef.current;
    const layout = bufferRef.current.getLayout();
    const {
      theme: currentTheme,
      decimals: currentDecimals,
      levels: currentLevels,
      countdown: currentCountdown,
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
  }, []);

  // Redraw countdown timer without recalculating primitives or WebGL
  useEffect(() => {
    drawCountdownOnly();
  }, [countdown, drawCountdownOnly]);
  // Direct DOM legend update (Zero React component re-renders)
  const updateDomLegend = useCallback((hover: HoverData | null) => {
    if (hover) {
      if (legendTitleRef.current) legendTitleRef.current.style.display = "none";
      if (legendOhlcContainerRef.current) legendOhlcContainerRef.current.style.display = "flex";
      if (legendTimeRef.current) legendTimeRef.current.textContent = hover.timeStr;
      if (legendOpenRef.current) legendOpenRef.current.textContent = hover.open;
      if (legendHighRef.current) legendHighRef.current.textContent = hover.high;
      if (legendLowRef.current) legendLowRef.current.textContent = hover.low;
      if (legendCloseRef.current) {
        legendCloseRef.current.textContent = hover.close;
        legendCloseRef.current.className = hover.isUp ? "font-semibold text-emerald-500" : "font-semibold text-rose-500";
      }
      if (legendChangeRef.current) {
        legendChangeRef.current.textContent = hover.changeStr;
        legendChangeRef.current.className = hover.isUp ? "font-semibold text-emerald-500" : "font-semibold text-rose-500";
      }
    } else {
      if (legendOhlcContainerRef.current) legendOhlcContainerRef.current.style.display = "none";
      if (legendTitleRef.current) legendTitleRef.current.style.display = "";
    }
  }, []);

  // Handle data updates
  useEffect(() => {
    const buffer = bufferRef.current;
    const prevCount = prevCountRef.current;
    const firstBar = candles.length > 0 ? candles[0] : null;
    const firstBarTime = firstBar ? Number(firstBar.time) : null;
    const lastBar = candles.length > 0 ? candles[candles.length - 1] : null;
    const lastBarTime = lastBar ? Number(lastBar.time) : null;

    // 1. Same-bar tick update: O(1) bufferSubData (32 bytes) without memory allocation
    const isSameBarUpdate =
      prevCount > 0 &&
      candles.length === prevCount &&
      buffer.count === prevCount &&
      firstBarTime !== null &&
      prevFirstBarTimeRef.current === firstBarTime &&
      lastBarTime !== null &&
      buffer.getTime(buffer.count - 1) === lastBarTime;

    if (isSameBarUpdate && lastBar) {
      if (!kinematicsRef.current) {
        buffer.updateLastCandle(lastBar);
        drawFrame();
        return;
      }
      candleAnimatorRef.current.updateTarget(lastBar);
      kinematicsRef.current.wakeUp();
      return;
    }

    // 2. Appended bar(s) update: append new candle(s) without full re-normalization
    const isAppendedBarsUpdate =
      prevCount > 0 &&
      candles.length > prevCount &&
      candles.length <= prevCount + 5 &&
      buffer.count === prevCount &&
      firstBarTime !== null &&
      prevFirstBarTimeRef.current === firstBarTime;

    if (isAppendedBarsUpdate) {
      for (let i = prevCount; i < candles.length; i++) {
        buffer.appendCandle(candles[i]!);
      }
      if (lastBar) {
        candleAnimatorRef.current.updateTarget(lastBar, true);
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
      prevCountRef.current = layout.count;
      drawFrame();
      return;
    }

    // 3. Dataset change / initial load / large history load / prepended bars
    const deduped = normalizeCandles(candles);
    const prevLastTime = buffer.count > 0 ? buffer.getLayout().times[buffer.count - 1] : null;
    const currentLastTime = deduped.length > 0 ? deduped[deduped.length - 1]!.time : null;

    // Detect if this is prepended older history:
    // candles got longer, firstBarTime moved to the past, but latest candle timestamp is essentially identical
    const isPrependedBarsUpdate =
      hasInitializedRangeRef.current &&
      prevCount > 20 &&
      deduped.length > prevCount &&
      firstBarTime !== null &&
      prevFirstBarTimeRef.current !== null &&
      firstBarTime < prevFirstBarTimeRef.current &&
      prevLastTime !== null &&
      currentLastTime !== null &&
      Math.abs(currentLastTime - prevLastTime) < 300;

    const isDatasetChange =
      !isPrependedBarsUpdate &&
      prevFirstBarTimeRef.current !== null &&
      firstBarTime !== null &&
      prevFirstBarTimeRef.current !== firstBarTime;

    if (isDatasetChange) {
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
    }
    prevCountRef.current = layout.count;
    prevFirstBarTimeRef.current = firstBarTime;
    drawFrame();
  }, [candles, drawFrame]);

  // Update view range when visibleBars or extraRightBars prop change without recreating engine
  useEffect(() => {
    if (!kinematicsRef.current) return;
    const layout = bufferRef.current.getLayout();
    if (layout.count > 0 && hasInitializedRangeRef.current) {
      const to = layout.count + (extraRightBars ?? 12);
      const from = to - visibleBars;
      kinematicsRef.current.setRange({ from, to }, false);
      drawFrameRef.current();
    }
  }, [visibleBars, extraRightBars]);

  // Setup HUD Controller
  useEffect(() => {
    const hud = new HUDController(paneId, syncCrosshair, decimals, updateDomLegend);
    hudControllerRef.current = hud;

    return () => {
      hud.destroy();
      hudControllerRef.current = null;
    };
  }, [paneId, syncCrosshair, decimals, updateDomLegend]);

  // Setup Kinematics & WebGL2 Pipeline (Runs ONCE on mount, NEVER tears down on prop updates)
  useEffect(() => {
    const container = containerRef.current;
    const glCanvas = glCanvasRef.current;
    if (!container) return;

    // WebGL2 Initialization
    if (glCanvas) {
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
        glPipelineRef.current = pipeline;
        setIsWebGLSupported(true);
        const layout = bufferRef.current.getLayout();
        if (layout.count > 0) {
          pipeline.uploadCandles(layout.buffer, layout.count);
        }
      } else {
        setIsWebGLSupported(false);
      }
    }

    // Kinematics Controller
    const controller = new GestureKinematicsController(
      {
        onViewportChange: (vp, effectiveDpr) => {
          viewportRef.current = vp;
          effectiveDprRef.current = effectiveDpr;
          drawFrameRef.current();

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

      if (glPipelineRef.current) {
        glPipelineRef.current.destroy();
        glPipelineRef.current = null;
      }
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
              priceScaleWidth: activePriceScaleW,
              plotWidth: Math.max(10, w - activePriceScaleW),
              plotHeight: Math.max(10, currentMainPlotH),
            },
          };
        }

        if (kinematicsRef.current) {
          kinematicsRef.current.setDimensions(w, h, dpr, activePriceScaleW, timeScaleHeight);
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
    const to = layout.count + (extraRightBars ?? 12);
    const from = to - visibleBars;
    kinematicsRef.current.setRange({ from, to }, false); // Smooth animation
  }, [visibleBars, extraRightBars]);

  const handleContainerDoubleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !viewportRef.current || !kinematicsRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX >= viewportRef.current.dimensions.plotWidth) {
      kinematicsRef.current.resetPriceScale();
    }
  }, []);
  // Handle click on chart elements (Timeline Marks, etc.)
  // Handle click on chart elements (Timeline Marks, Drawing tool points, etc.)
  const handleContainerClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !viewportRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // 1. Check timeline mark hits
    const hits = timelineMarkHitsRef.current;
    for (const h of hits) {
      if (Math.hypot(clickX - h.x, clickY - h.y) <= h.radius + 6) {
        const first = h.marks[0]!;
        setSelectedMarkModal(first);
        onMarkClickRef.current?.(first);
        return;
      }
    }

    // Ignore clicks on the price/time axes for drawing tools
    const vp = viewportRef.current;
    if (clickX >= vp.dimensions.plotWidth || clickY >= vp.dimensions.plotHeight) {
      return;
    }

    // 2. Interactive user drawing click
    if (onPointerClickRef.current) {
      const logical = screenXToLogical(clickX, vp.logicalRange, vp.dimensions.plotWidth);
      const price = screenYToPrice(clickY, vp.priceRange, vp.dimensions.plotHeight);
      const layout = bufferRef.current.getLayout();
      const time = logicalToTime(logical, layout.times);
      onPointerClickRef.current({
        time,
        price,
        logical,
        screenX: clickX,
        screenY: clickY,
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey || e.metaKey,
      });
    }
  }, []);

  return (
    <div
      ref={containerRef}
      onClick={handleContainerClick}
      onDoubleClick={handleContainerDoubleClick}
      className={cn(
        "relative w-full select-none overflow-hidden rounded-lg font-sans",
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

      {/* Layer 5: DOM HUD Legend (z-5) */}
      <div className="pointer-events-none absolute left-1.5 top-1 z-[5] flex max-w-[calc(100%-4.25rem)] flex-col items-start gap-1 sm:left-3 sm:top-2 sm:max-w-[calc(100%-5.5rem)]">
        <span
          ref={legendTitleRef}
          className="hidden sm:inline-flex items-center rounded-md border border-border/40 bg-background/85 px-2 py-0.5 font-mono text-[11px] text-muted-foreground shadow-xs dark:bg-black/60"
        >
          Aurora Institutional Engine (WebGL2 SDF)
        </span>
        {isLoadingOlder ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-border/40 bg-background/85 px-2 py-0.5 text-[11px] text-amber-500 font-medium font-mono animate-pulse shadow-xs dark:bg-black/60">
            <Loader2Icon className="size-3 animate-spin" />
            <span>Đang tải nến lịch sử…</span>
          </span>
        ) : null}
        <div
          ref={legendOhlcContainerRef}
          className="hidden flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md border border-border/40 bg-background/90 px-2 py-0.5 font-mono text-[11px] shadow-xs backdrop-blur-xs sm:flex-nowrap sm:gap-2 dark:bg-black/70"
        >
          <span ref={legendTimeRef} className="text-muted-foreground mr-0.5 shrink-0" />
          <span className="shrink-0">
            <span className="text-muted-foreground mr-0.5">O:</span>
            <span ref={legendOpenRef} className="font-semibold text-foreground tabular-nums" />
          </span>
          <span className="shrink-0">
            <span className="text-muted-foreground mr-0.5">H:</span>
            <span ref={legendHighRef} className="font-semibold text-foreground tabular-nums" />
          </span>
          <span className="shrink-0">
            <span className="text-muted-foreground mr-0.5">L:</span>
            <span ref={legendLowRef} className="font-semibold text-foreground tabular-nums" />
          </span>
          <span className="shrink-0">
            <span className="text-muted-foreground mr-0.5">C:</span>
            <span ref={legendCloseRef} className="font-semibold tabular-nums" />
          </span>
          <span ref={legendChangeRef} className="font-semibold shrink-0 tabular-nums" />
        </div>
      </div>

      {/* Bottom Indicator & Pane Pills (z-5) — hidden on narrow phones so AdhdMtfHud & candles stay unobstructed */}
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
          <div className="pointer-events-none absolute bottom-7 left-3 z-[6] hidden sm:flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-muted-foreground px-2 py-0.5 rounded-md bg-background/85 dark:bg-black/60 backdrop-blur-xs border border-border/40 shadow-xs">
            {legendLines.map((l) => (
              <span key={l.key} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={{ background: l.color }}
                />
                {l.key.toUpperCase()}
              </span>
            ))}
            {bbOn ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={{ background: "rgba(148, 163, 184, 0.85)" }}
                />
                BB
              </span>
            ) : null}
            {pivotSegs > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={{ background: "rgba(251, 140, 0, 0.95)" }}
                />
                Fib pivots
              </span>
            ) : null}
            {paneLabels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center gap-1 rounded bg-muted/40 px-1.5 py-0.5 text-[9px] font-medium tracking-wide uppercase"
              >
                {label}
              </span>
            ))}
            <span className="tabular-nums opacity-85 font-medium">
              {candles.length} bars
            </span>
          </div>
        );
      })()}
      {/* Floating Timeline Mark Hover Tooltip (z-15) */}
      {hoveredMarkInfo && (
        <div
          className="pointer-events-none absolute z-[15] -translate-x-1/2 -translate-y-full pb-2 animate-in fade-in zoom-in-95 duration-150"
          style={{
            left: Math.max(120, Math.min((dimensionsRef.current.width || 400) - 120, hoveredMarkInfo.x)),
            top: hoveredMarkInfo.y - 12,
          }}
        >
          <div className="flex flex-col gap-1 rounded-md border border-border/80 bg-background/95 px-3 py-2 text-xs shadow-xl backdrop-blur-md">
            {hoveredMarkInfo.marks.length === 1 ? (
              <>
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <span
                    className="inline-block size-2 rounded-full"
                    style={{ background: hoveredMarkInfo.marks[0]!.glyph?.color || "#38bdf8" }}
                  />
                  <span>{hoveredMarkInfo.marks[0]!.title}</span>
                </div>
                {hoveredMarkInfo.marks[0]!.tooltip && (
                  <p className="text-[11px] text-muted-foreground max-w-[220px]">
                    {hoveredMarkInfo.marks[0]!.tooltip}
                  </p>
                )}
                <span className="text-[9px] text-primary/80 font-mono">Nhấn để xem chi tiết</span>
              </>
            ) : (
              <>
                <div className="font-semibold text-foreground text-[11px] border-b border-border/40 pb-1">
                  {hoveredMarkInfo.marks.length} sự kiện tại mốc này
                </div>
                <div className="flex flex-col gap-1 max-h-[140px] overflow-y-auto pt-0.5">
                  {hoveredMarkInfo.marks.map((m) => (
                    <div key={m.id} className="flex items-center gap-1.5 text-[11px]">
                      <span
                        className="inline-block size-1.5 rounded-full shrink-0"
                        style={{ background: m.glyph?.color || "#38bdf8" }}
                      />
                      <span className="truncate max-w-[200px] text-foreground">{m.title}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Floating Timeline Mark Modal Detail (z-25) */}
      {selectedMarkModal && (
        <div className="absolute inset-0 z-[25] flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4">
          <div className="relative w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-xl border border-border/70 bg-background p-4 shadow-2xl animate-in zoom-in-95 duration-150">
            <button
              type="button"
              onClick={() => setSelectedMarkModal(null)}
              aria-label="Đóng chi tiết"
              className="absolute right-2 top-2 flex size-11 pointer-fine:size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground touch-manipulation cursor-pointer"
            >
              <XIcon className="size-4" />
            </button>
            <div className="flex items-center gap-2 mb-2">
              <div
                className="size-3 rounded-full"
                style={{ background: selectedMarkModal.glyph?.color || "#38bdf8" }}
              />
              <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                {selectedMarkModal.group || "Event"}
              </span>
            </div>
            <h3 className="text-sm font-bold text-foreground mb-1">{selectedMarkModal.title}</h3>
            {selectedMarkModal.tooltip && (
              <p className="text-xs text-muted-foreground mb-3">{selectedMarkModal.tooltip}</p>
            )}
            {selectedMarkModal.detail && (
              <div className="rounded-lg bg-muted/30 p-2.5 text-xs text-foreground/90 font-mono mb-3 whitespace-pre-wrap">
                {selectedMarkModal.detail}
              </div>
            )}
            {selectedMarkModal.data && (
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono bg-muted/20 rounded p-2 mb-3">
                {Object.entries(selectedMarkModal.data).map(([k, v]) => (
                  <div key={k} className="flex flex-col">
                    <span className="text-muted-foreground capitalize text-[10px]">{k}</span>
                    <span className="font-semibold">{String(v)}</span>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setSelectedMarkModal(null)}
              className="w-full rounded-lg bg-primary py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Reset Scale Button (z-10) */}
      {showScaleReset && (
        <button
          type="button"
          onClick={handleResetScale}
          title="Đặt lại góc nhìn biểu đồ (Reset chart view)"
          aria-label="Đặt lại góc nhìn biểu đồ"
          className="absolute bottom-8 right-[64px] sm:bottom-9 sm:right-[72px] z-[10] flex size-11 pointer-fine:size-7 items-center justify-center rounded-md border border-border/40 bg-background/85 text-muted-foreground shadow-sm backdrop-blur-xs transition hover:bg-accent hover:text-foreground cursor-pointer touch-manipulation active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <RotateCcwIcon className="size-4 pointer-fine:size-3.5" />
        </button>
      )}
    </div>
  );
}
