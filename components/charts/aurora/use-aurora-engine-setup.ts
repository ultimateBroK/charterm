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

import { normalizeCandles } from "./normalize-candles";
import { toHeikinAshiCandles } from "./series-styles";
import type { ChartSeriesStyle } from "./types";
import type { AuroraChartRuntime, ResolvedAuroraChartProps } from "./aurora-chart-state";

export function useAuroraEngineSetup(
  props: ResolvedAuroraChartProps,
  rt: AuroraChartRuntime,
  deps: {
    drawFrame: (includeCanvasBadges?: boolean) => void;
    applyCrosshairPosition: (screenX: number | null, screenY: number | null) => void;
    updateDomLegend: (pointerHover: HoverData | null) => void;
  },
) {
  const { drawFrame, applyCrosshairPosition, updateDomLegend } = deps;
  const updateDomLegendRef = useRef(updateDomLegend);
  updateDomLegendRef.current = updateDomLegend;
  const {
    candles: rawCandles,
    chartStyle,
    visibleBars,
    paneId,
    syncCrosshair,
    decimals,
    priceScale,
  } = props;
  const candles = useMemo(
    () => (chartStyle === "heikin_ashi" ? toHeikinAshiCandles(rawCandles) : rawCandles),
    [rawCandles, chartStyle],
  );
  const prevChartStyleRef = useRef<ChartSeriesStyle>(chartStyle);
  const {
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
    effectivePriceScale,
    activeTool,
    measurePreviewRef,
    hoveredDrawingRef,
    cancelActiveDrawingInteractionRef,
    isShiftMeasuringRef,
    syncActiveDrawingFromPointerRef,
    drawingHudRafRef,
    setIsWebGLSupported,
    setGlCanvasKey,
    lostContextRetryRef,
    bufferRef,
    glPipelineRef,
    hudControllerRef,
    kinematicsRef,
    candleAnimatorRef,
    viewportRef,
    effectiveDprRef,
    backingDprRef,
    backingSizeRef,
    glCanvasKey,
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
    renderStateRef,
    containerRectRef,
    pendingCrosshairRef,
    hudRafRef,
    drawFrameRef,
    drawHudOnlyRef,
    drawScalesOnlyRef,
    drawCountdownOnlyRef,
    setIsAwayFromLive,
    setIsManualYScale,
    lastBgKeyRef,
    lastScalesKeyRef,
    lastHudKeyRef,
  } = rt;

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
      prevChartStyleRef.current === chartStyle &&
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
      prevChartStyleRef.current === chartStyle &&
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
        if (appendedCount === 1 && lastAppended) {
          candleAnimatorRef.current.spawnBar(lastAppended);
          buffer.updateLastCandle(candleAnimatorRef.current.getCurrent());
        } else if (lastAppended) {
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
          if (candleAnimatorRef.current.isCurrentlyAnimating()) {
            kinematicsRef.current.wakeUp();
          }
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
    prevChartStyleRef.current = chartStyle;
    drawFrame();
  }, [candles, chartStyle, drawFrame]);

  useEffect(() => {
    drawFrameRef.current();
  }, [chartStyle]);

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
  }, [candles, rt.theme, updateDomLegend]);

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
          // Defer during active zoom easing so network backfill & indicator recomputation never stall 120Hz+ zoom frames.
          if (
            vp.logicalRange.from < 25 &&
            !controller.isZoomingActive() &&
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
          if (hudControllerRef.current && viewportRef.current) {
            if (hudControllerRef.current.getHoverData() !== null) {
              const layout = buffer.getLayout();
              hudControllerRef.current.refreshHoverData(
                layout.buffer,
                layout.count,
                layout.times,
              );
            } else if (!animator.isCurrentlyAnimating()) {
              updateDomLegendRef.current(null);
            }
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
        idleAnimFrameIntervalMs: 0,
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

}
