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
  resolveLiveMarketCandle,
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
import type { PaneLayout, PriceRange, ViewportState } from "./types";
import { computeCountdownState } from "@/lib/forex/use-candle-countdown";
import {
  CHART_LAYOUT_GLIDE_END_EVENT,
  CHART_LAYOUT_GLIDE_EVENT,
  CHART_LAYOUT_GLIDE_PLAY_EVENT,
  notifyChartLayoutGlide,
  projectPriceRangeForHeight,
  type ChartLayoutGlideDetail,
} from "@/lib/terminal/layout-glide";

import type { AuroraChartRuntime, ResolvedAuroraChartProps } from "./aurora-chart-state";

export function useAuroraScaleAndLegend(props: ResolvedAuroraChartProps, rt: AuroraChartRuntime) {
  const { decimals, countdown, countdownTarget, showLatestOhlcLegend } = props;
  const {
    containerRef,
    scalesCanvasRef,
    getScalesCtx,
    scaleOverlayRef,
    cornerScaleRef,
    livePriceBadgeRef,
    livePriceTextRef,
    countdownBadgeRef,
    countdownTextRef,
    crosshairBadgeRef,
    crosshairTextRef,
    livePriceCtrlRef,
    countdownCtrlRef,
    crosshairCtrlRef,
    legendTitleRef,
    legendModeDotRef,
    legendOhlcContainerRef,
    legendTimeRef,
    legendOpenRef,
    legendHighRef,
    legendLowRef,
    legendCloseRef,
    legendChangeRef,
    legendOpenCtrlRef,
    legendHighCtrlRef,
    legendLowCtrlRef,
    legendCloseCtrlRef,
    legendChangeCtrlRef,
    bufferRef,
    hudControllerRef,
    scaleRendererRef,
    candleAnimatorRef,
    viewportRef,
    backingDprRef,
    backingSizeRef,
    dimensionsRef,
    activeGlideRef,
    pendingDrawAfterGlideRef,
    pendingCountdownAfterGlideRef,
    timelineMarkHitsRef,
    setHoveredMarkInfo,
    hoveredMarkInfoRef,
    getMainPlotHeight,
    getPaneLayouts,
    countdownRef,
    renderStateRef,
    lastCursorRef,
    lastScalesKeyRef,
    scaleOverlayCacheRef,
    cachedTimeTicksRef,
    drawScalesOnlyRef,
    drawCountdownOnlyRef,
  } = rt;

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
      const { priceScaleWidth, plotWidth, plotHeight, width, height, timeScaleHeight } = vp.dimensions;
      if (cache.width !== priceScaleWidth) {
        cache.width = priceScaleWidth;
        overlay.style.width = `${priceScaleWidth}px`;
      }
      if (cache.height !== totalPlotH) {
        cache.height = totalPlotH;
        overlay.style.height = `${totalPlotH}px`;
      }

      const corner = cornerScaleRef.current;
      if (corner) {
        const cornerW = Math.max(0, width - Math.floor(plotWidth) - 1);
        const timeScaleTop = Math.max(plotHeight, height - timeScaleHeight);
        const cornerH = Math.max(0, height - Math.floor(timeScaleTop) - 1);
        corner.style.width = `${cornerW}px`;
        corner.style.height = `${cornerH}px`;
      }

      const {
        chartStyle: currentChartStyle,
        rawCandles: currentRawCandles,
        theme: currentTheme,
        decimals: currentDecimals,
        countdown: currentCountdown,
      } = renderStateRef.current;
      const isDarkTheme = currentTheme.isDark !== false;
      const scaleMode = vp.priceScale?.mode;
      const basePrice = vp.basePrice;

      const layout = bufferRef.current.getLayout();
      const lastCandle = resolveLiveMarketCandle(bufferRef.current, layout.count, currentRawCandles);
      const lastPrice = lastCandle ? lastCandle.close : null;
      const isLastBull = lastCandle ? lastCandle.close >= lastCandle.open : true;

      const targetState = candleAnimatorRef.current.getTarget();
      const rollingLastPrice =
        currentChartStyle !== "heikin_ashi" &&
        lastCandle &&
        targetState.time > 0 &&
        targetState.time === lastCandle.time
          ? targetState.close
          : lastPrice;

      const liveBadge = livePriceBadgeRef.current;
      const liveTextEl = livePriceTextRef.current;
      const cdBadge = countdownBadgeRef.current;
      const cdTextEl = countdownTextRef.current;

      const textScaleFactor =
        currentTheme.textScale && currentTheme.textScale > 1
          ? currentTheme.textScale
          : 1;
      const liveBadgeH = Math.round(18 * textScaleFactor);
      const cdBadgeH = Math.round(16 * textScaleFactor);

      if (liveBadge && liveTextEl) {
        if (lastPrice != null && Number.isFinite(lastPrice)) {
          const y = priceToScreenY(lastPrice, vp.priceRange, totalPlotH);
          if (y >= 0 && y <= totalPlotH) {
            const badgeColor = isLastBull
              ? (currentTheme.livePriceBull ?? currentTheme.bull)
              : (currentTheme.livePriceBear ?? currentTheme.bear);
            const badgeTextColor = getContrastTextColor(badgeColor);
            const liveY = Math.round(y - liveBadgeH / 2);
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
              const cdY = liveY + liveBadgeH + 1;
              if (currentCountdown && cdY + cdBadgeH <= totalPlotH) {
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
                  countdownCtrlRef.current = new RollingTextController(cdTextEl, 100);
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
            const crossY = Math.round(crossYRaw - liveBadgeH / 2);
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
        rawCandles: currentRawCandles,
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
      const pw = Math.floor(vp.dimensions.plotWidth);
      const clearTop = Math.floor(
        Math.max(vp.dimensions.plotHeight, vp.dimensions.height - vp.dimensions.timeScaleHeight),
      );
      sCtx.clearRect(pw, 0, clearW - pw, clearH);
      sCtx.clearRect(0, clearTop, pw, clearH - clearTop);

      const lastCandle = resolveLiveMarketCandle(bufferRef.current, layout.count, currentRawCandles);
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
      rawCandles: currentRawCandles,
      theme: currentTheme,
      decimals: currentDecimals,
      levels: currentLevels,
      countdown: currentCountdown,
      panes: currentPanes,
    } = renderStateRef.current;

    sCtx.save();
    sCtx.scale(dpr, dpr);
    sCtx.clearRect(0, 0, vp.dimensions.width, vp.dimensions.height);

    const lastCandle = resolveLiveMarketCandle(bufferRef.current, layout.count, currentRawCandles);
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
      const activeTheme = renderStateRef.current.theme;
      const bullTextColor = activeTheme.livePriceBull ?? activeTheme.bull;
      const bearTextColor = activeTheme.livePriceBear ?? activeTheme.bear;
      if (legendModeDotRef.current) {
        legendModeDotRef.current.className = pointerHover
          ? "size-1.5 shrink-0 rounded-full bg-primary"
          : hover.isUp
            ? "size-1.5 shrink-0 rounded-full bg-bull"
            : "size-1.5 shrink-0 rounded-full bg-bear";
        legendModeDotRef.current.style.backgroundColor = pointerHover
          ? ""
          : hover.isUp
            ? bullTextColor
            : bearTextColor;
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
        legendCloseRef.current.style.color = hover.isUp ? bullTextColor : bearTextColor;
      }
      if (legendChangeRef.current) {
        syncLegendRoll(legendChangeRef.current, legendChangeCtrlRef, hover.changeStr);
        legendChangeRef.current.className = hover.isUp
          ? "inline-flex items-center font-mono leading-none font-medium shrink-0 text-bull tabular-nums"
          : "inline-flex items-center font-mono leading-none font-medium shrink-0 text-bear tabular-nums";
        legendChangeRef.current.style.color = hover.isUp ? bullTextColor : bearTextColor;
      }
    } else {
      if (legendOhlcContainerRef.current) legendOhlcContainerRef.current.style.display = "none";
      if (legendTitleRef.current) legendTitleRef.current.style.display = "inline-flex";
    }
  }, [decimals, showLatestOhlcLegend]);


  return {
    getCachedTimeTicks,
    setContainerCursor,
    syncScaleOverlay,
    applyCrosshairPosition,
    drawScalesOnly,
    drawCountdownOnly,
    updateDomLegend,
  };
}
