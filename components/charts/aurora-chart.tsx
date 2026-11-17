"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2Icon,
  RotateCcwIcon,
  CalendarIcon,
  ArrowUpRightIcon,
  ArrowDownRightIcon,
  ChevronsRightIcon,
  CameraIcon,
  CopyIcon,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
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
import { getEstimatedBarStep, priceToScreenY, screenYToPrice } from "./aurora/spatial-math";
import { CandleAnimator } from "./aurora/candle-animator";
import { beginLabelFrame, flushLabels } from "./aurora/label-layer";
import { RollingTextController } from "./aurora/rolling-dom";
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
  const [hoveredMarkInfo, setHoveredMarkInfo] = useState<{
    marks: TimelineMark[];
    x: number;
    y: number;
  } | null>(null);
  const hoveredMarkInfoRef = useRef(hoveredMarkInfo);
  hoveredMarkInfoRef.current = hoveredMarkInfo;
  const [selectedMarkModal, setSelectedMarkModal] = useState<TimelineMark | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const [isAwayFromLive, setIsAwayFromLive] = useState(false);
  const [isManualYScale, setIsManualYScale] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    price: number | null;
  } | null>(null);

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

  const countdownRef = useRef<string | undefined>(countdown);
  if (countdown !== undefined) {
    countdownRef.current = countdown;
  }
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
            liveBadge.style.transform = `translate3d(0, ${y - 9}px, 0)`;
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
              livePriceCtrlRef.current = new RollingTextController(liveTextEl, 260);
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
                cdBadge.style.transform = `translate3d(0, ${y + 10}px, 0)`;
                cdBadge.style.backgroundColor = isDarkTheme
                  ? "rgba(15, 23, 42, 0.92)"
                  : currentTheme.badgeBg;
                cdBadge.style.borderColor = badgeColor;
                cdBadge.style.color = isDarkTheme ? "#e2e8f0" : currentTheme.badgeText;

                if (!countdownCtrlRef.current) {
                  countdownCtrlRef.current = new RollingTextController(cdTextEl, 280);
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
            crossBadge.style.transform = `translate3d(0, ${crossY - 9}px, 0)`;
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
        hudControllerRef.current.render(ctx, vp, theme, layout.times, layout.buffer, layout.count);
        ctx.restore();
      }
    }
  }, [getMainPlotHeight, getPaneLayouts, syncScaleOverlay]);

  const drawFrameRef = useRef(drawFrame);
  drawFrameRef.current = drawFrame;

  // Redraw primitives whenever visual/overlay props update without re-attaching kinematics
  // (`candles` updates are handled separately with O(1) same-bar fast path below)
  useEffect(() => {
    drawFrame();
  }, [boxes, lines, levels, markers, segments, polylines, bands, panes, marks, theme, decimals, priceScale, drawFrame]);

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
    } = renderStateRef.current;

    // 1. Draw HUD crosshairs (recomputes synced X/legend if driven by remote crosshairBus)
    const ctx = getHudCtx();
    if (ctx) {
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, vp.dimensions.width, vp.dimensions.height);
      hudControllerRef.current.render(ctx, vp, currentTheme, layout.times, layout.buffer, layout.count);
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
  const updateDomLegend = useCallback((hover: HoverData | null) => {
    if (hover) {
      if (legendTitleRef.current) legendTitleRef.current.style.display = "none";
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
          ? "inline-flex items-baseline font-semibold text-emerald-500 tabular-nums"
          : "inline-flex items-baseline font-semibold text-rose-500 tabular-nums";
      }
      if (legendChangeRef.current) {
        if (!legendChangeCtrlRef.current) {
          legendChangeCtrlRef.current = new RollingTextController(legendChangeRef.current, 160);
        }
        legendChangeCtrlRef.current.setValue(hover.changeStr, "number");
        legendChangeRef.current.className = hover.isUp
          ? "inline-flex items-baseline font-semibold shrink-0 text-emerald-500 tabular-nums"
          : "inline-flex items-baseline font-semibold shrink-0 text-rose-500 tabular-nums";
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
      Math.abs(currentLastTime - prevLastTime) < 300;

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
      const to = layout.count + (extraRightBars ?? 12);
      const from = to - visibleBars;
      kinematicsRef.current.setRange({ from, to }, false);
      drawFrameRef.current();
    }
  }, [visibleBars, extraRightBars]);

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

  // Sync external priceScale configuration without tearing down kinematics
  useEffect(() => {
    kinematicsRef.current?.setPriceScaleConfig(priceScale);
  }, [priceScale]);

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
    const to = layout.count + (extraRightBars ?? 12);
    const from = to - visibleBars;
    kinematicsRef.current.setRange({ from, to }, false); // Smooth animation
  }, [visibleBars, extraRightBars]);

  const handleJumpToLive = useCallback(() => {
    const layout = bufferRef.current.getLayout();
    if (!kinematicsRef.current || layout.count === 0) return;
    const current = kinematicsRef.current.getLogicalRange();
    const span = Math.max(10, current.to - current.from);
    const to = layout.count + (extraRightBars ?? 12);
    kinematicsRef.current.setRange({ from: to - span, to }, false);
  }, [extraRightBars]);

  const handleResetAutoYOnly = useCallback(() => {
    kinematicsRef.current?.resetPriceScale();
  }, []);

  const handleDownloadSnapshot = useCallback(() => {
    const w = dimensionsRef.current.width;
    const h = dimensionsRef.current.height;
    const dpr = backingDprRef.current;
    if (w <= 0 || h <= 0) return;
    // Re-draw synchronously so WebGL2 canvas holds its freshly rendered backbuffer
    // and scalesCanvas includes the live price & countdown pills for PNG export
    drawFrameRef.current(true);

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = Math.round(w * dpr);
    exportCanvas.height = Math.round(h * dpr);
    const eCtx = exportCanvas.getContext("2d");
    if (!eCtx) {
      drawFrameRef.current(false);
      return;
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

    const link = document.createElement("a");
    link.download = `aurora-chart-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL("image/png");
    link.click();
  }, [isWebGLSupported, theme.background]);

  const handleContainerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        setSelectedMarkModal(null);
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
    [handleJumpToLive, handleResetScale],
  );

  const handleContainerPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    setContextMenu(null);
  }, []);

  const handleContainerContextMenu = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !viewportRef.current) return;
    e.preventDefault();
    const rect = containerRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const vp = viewportRef.current;
    const cursorPrice =
      relY >= 0 && relY <= vp.dimensions.plotHeight
        ? screenYToPrice(relY, vp.priceRange, vp.dimensions.plotHeight)
        : null;
    setContextMenu({
      x: Math.min(Math.max(8, relX), Math.max(8, vp.dimensions.width - 196)),
      y: Math.min(Math.max(8, relY), Math.max(8, vp.dimensions.height - 170)),
      price: cursorPrice,
    });
  }, []);

  const handleContainerDoubleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !viewportRef.current || !kinematicsRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX >= viewportRef.current.dimensions.plotWidth) {
      kinematicsRef.current.resetPriceScale();
    }
  }, []);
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
        const first = h.marks[0]!;
        setSelectedMarkModal(first);
        onMarkClickRef.current?.(first);
        return;
      }
    }
  }, []);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onPointerDown={handleContainerPointerDown}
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
          className="absolute left-[2px] right-[2px] top-0 h-[18px] items-center rounded-[3px] px-[4px] font-sans text-[10px] font-bold leading-[1.35] text-white select-none will-change-transform"
        >
          <span ref={livePriceTextRef} className="truncate" />
        </div>
        <div
          ref={countdownBadgeRef}
          style={{ display: "none" }}
          className="absolute left-[3px] right-[3px] top-0 h-[15px] items-center justify-center rounded-[2px] border font-mono text-[9px] font-bold leading-[1.3] select-none will-change-transform"
        >
          <span ref={countdownTextRef} />
        </div>
        <div
          ref={crosshairBadgeRef}
          style={{ display: "none" }}
          className="absolute left-[2px] right-[2px] top-0 h-[18px] items-center rounded-[2px] border px-[4px] font-sans text-[10px] leading-[1.35] select-none will-change-transform"
        >
          <span ref={crosshairTextRef} className="truncate" />
        </div>
      </div>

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
          className="hidden flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md border border-border/40 bg-background/95 px-2 py-0.5 font-mono text-[11px] shadow-xs sm:flex-nowrap sm:gap-2 dark:bg-black/85"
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
          <div className="pointer-events-none absolute bottom-7 left-3 z-[6] hidden sm:flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-muted-foreground px-2 py-0.5 rounded-md bg-background/95 dark:bg-black/85 border border-border/40 shadow-xs">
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
            top: Math.max(72, hoveredMarkInfo.y - 12),
          }}
        >
          <div className="flex flex-col gap-1 rounded-md border border-border/80 bg-background/95 px-3 py-2 text-xs shadow-xl">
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

      {/* Timeline Mark Detail Dialog */}
      <Dialog
        open={Boolean(selectedMarkModal)}
        onOpenChange={(next) => {
          if (!next) setSelectedMarkModal(null);
        }}
      >
        {selectedMarkModal ? (
          <Dialog.Content variant="inset" size="sm">
            <Dialog.Header
              title={
                <span className="flex flex-col gap-1">
                  <span className="flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full shrink-0"
                      style={{ background: selectedMarkModal.glyph?.color || "#38bdf8" }}
                    />
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
                      {selectedMarkModal.group || "Event"}
                    </span>
                  </span>
                  <span>{selectedMarkModal.title}</span>
                </span>
              }
              description={selectedMarkModal.tooltip || undefined}
            />
            {(selectedMarkModal.detail || selectedMarkModal.data) ? (
              <Dialog.Body className="gap-3">
                {selectedMarkModal.detail && (
                  <div className="rounded-xl bg-muted/40 p-2.5 text-xs text-foreground/90 font-mono whitespace-pre-wrap">
                    {selectedMarkModal.detail}
                  </div>
                )}
                {selectedMarkModal.data && (
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono bg-muted/30 rounded-xl p-2.5">
                    {Object.entries(selectedMarkModal.data).map(([k, v]) => (
                      <div key={k} className="flex flex-col">
                        <span className="text-muted-foreground capitalize text-[10px]">{k}</span>
                        <span className="font-semibold">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Dialog.Body>
            ) : null}
            <Dialog.Footer>
              <Dialog.Close render={<Button variant="secondary" />}>
                Đóng
              </Dialog.Close>
            </Dialog.Footer>
          </Dialog.Content>
        ) : null}
      </Dialog>

      {/* Right-Click Context Menu (z-30) */}
      {contextMenu && (
        <div
          className="absolute z-[30] flex w-48 flex-col rounded-lg border border-border/70 bg-background/95 p-1 text-xs shadow-xl"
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
                }
                setContextMenu(null);
              }}
              className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <CopyIcon className="size-3.5 text-muted-foreground" />
              <span>Copy {contextMenu.price.toFixed(decimals)}</span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              handleResetAutoYOnly();
              setContextMenu(null);
            }}
            className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs font-normal text-foreground"
          >
            <RotateCcwIcon className="size-3.5 text-muted-foreground" />
            <span>Auto Price Scale</span>
          </Button>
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
            <span>Jump to Latest (G)</span>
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
            <span>Reset View (R)</span>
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
            <span>Save Snapshot (PNG)</span>
          </Button>
        </div>
      )}

      {/* Smart Viewport Controls: Auto Y-Scale, Jump to Live, Reset View (z-10) */}
      {showScaleReset && (
        <div className="absolute bottom-8 right-[64px] sm:bottom-9 sm:right-[72px] z-[10] flex items-center gap-1.5">
          {isManualYScale && (
            <Button
              variant="outline"
              size="xs"
              onClick={handleResetAutoYOnly}
              title="Khôi phục Auto-Scale trục giá"
              aria-label="Khôi phục Auto-Scale trục giá"
              className="px-2 font-mono text-[10px] font-semibold border-primary/40 bg-background/95 text-primary shadow-sm touch-manipulation"
            >
              Auto
            </Button>
          )}
          {isAwayFromLive && (
            <Button
              variant="outline"
              size="icon-xs"
              onClick={handleJumpToLive}
              title="Về nến mới nhất (G)"
              aria-label="Về nến mới nhất"
              className="size-11 pointer-fine:size-7 bg-background/95 shadow-sm touch-manipulation"
            >
              <ChevronsRightIcon className="size-4 pointer-fine:size-3.5" />
            </Button>
          )}
          <Button
            variant="outline"
            size="icon-xs"
            onClick={handleResetScale}
            title="Đặt lại góc nhìn biểu đồ (R)"
            aria-label="Đặt lại góc nhìn biểu đồ"
            className="size-11 pointer-fine:size-7 bg-background/95 text-muted-foreground shadow-sm touch-manipulation"
          >
            <RotateCcwIcon className="size-4 pointer-fine:size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
