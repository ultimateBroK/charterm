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

import type { AuroraChartRuntime, ResolvedAuroraChartProps } from "./aurora-chart-state";

export function useAuroraResizeGlide(props: ResolvedAuroraChartProps, rt: AuroraChartRuntime) {
  const { height, fitContainerHeight, panes } = props;
  const {
    containerRef,
    backgroundCanvasRef,
    glCanvasRef,
    primitivesCanvasRef,
    scalesCanvasRef,
    hudCanvasRef,
    getBgCtx,
    getPrimitivesCtx,
    getScalesCtx,
    getHudCtx,
    scaleOverlayRef,
    ohlcPillRef,
    cornerScaleRef,
    placedLabelRectsRef,
    bufferRef,
    glPipelineRef,
    scaleRendererRef,
    hudControllerRef,
    kinematicsRef,
    viewportRef,
    effectiveDprRef,
    backingDprRef,
    backingSizeRef,
    needsFullBackingClearRef,
    hudWasEmptyRef,
    isResizingRef,
    resizeSettleTimerRef,
    chartStageRef,
    plotLayersRef,
    activeGlideRef,
    pendingDrawAfterGlideRef,
    pendingCountdownAfterGlideRef,
    glideSettleTimerRef,
    dimensionsRef,
    extraRightBarsRef,
    getPriceScaleWidth,
    timeScaleHeight,
    paneCount,
    panesRef,
    getMainPlotHeight,
    renderStateRef,
    lastBgKeyRef,
    lastScalesKeyRef,
    lastHudKeyRef,
    containerRectRef,
    lastContainerBgRef,
    scaleOverlayCacheRef,
    drawFrameRef,
    drawScalesOnlyRef,
    drawCountdownOnlyRef,
  } = rt;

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
}
