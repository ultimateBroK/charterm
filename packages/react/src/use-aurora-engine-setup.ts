"use client";

import { useEffect, useRef } from "react";
import {
  AuroraGLPipeline,
  HUDController,
  GestureKinematicsController,
  auroraViewportBus,
  computeSyncedLogicalRange,
  logicalToTime,
  type HoverData,
} from "@auroragl/core";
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
    syncTime,
    syncDateRange,
    viewportSync,
    decimals,
    priceScale,
  } = props;
  const syncTimeRef = useRef(syncTime);
  syncTimeRef.current = syncTime;
  const syncDateRangeRef = useRef(syncDateRange);
  syncDateRangeRef.current = syncDateRange;
  const viewportSyncRef = useRef(viewportSync ?? auroraViewportBus);
  viewportSyncRef.current = viewportSync ?? auroraViewportBus;
  const paneIdRef = useRef(paneId);
  paneIdRef.current = paneId;
  const isApplyingExternalViewportRef = useRef(false);
  const lastEmittedViewportKeyRef = useRef("");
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
    candleSyncRef,
    viewportRef,
    effectiveDprRef,
    backingDprRef,
    backingSizeRef,
    glCanvasKey,
    dimensionsRef,
    visibleBarsRef,
    resolvedExtraRightBars,
    extraRightBarsRef,
    onLoadOlderCandlesRef,
    isLoadingOlderRef,
    lastLoadOlderRequestTimeRef,
    renderStateRef,
    containerRectRef,
    pendingCrosshairRef,
    hudRafRef,
    drawFrameRef,
    drawHudOnlyRef,
    setIsAwayFromLive,
    setIsManualYScale,
  } = rt;

  // Handle data updates via framework-agnostic CandleSyncController
  useEffect(() => {
    const res = candleSyncRef.current.sync(rawCandles, chartStyle, {
      kinematics: kinematicsRef.current,
      glPipeline: glPipelineRef.current,
      hud: hudControllerRef.current,
      effectiveDpr: effectiveDprRef.current,
      visibleBars: visibleBarsRef.current,
      extraRightBars: extraRightBarsRef.current ?? 12,
    });
    if (res.viewport) {
      viewportRef.current = res.viewport;
    }
    if (res.needsDraw) {
      drawFrame();
    }
  }, [rawCandles, chartStyle, drawFrame]);

  useEffect(() => {
    drawFrameRef.current();
  }, [chartStyle]);

  // Update view range when visibleBars or extraRightBars prop change without recreating engine
  useEffect(() => {
    if (!kinematicsRef.current) return;
    const layout = bufferRef.current.getLayout();
    if (layout.count > 0 && candleSyncRef.current.hasInitializedRange) {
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
      props.crosshairSync,
      props.symbol,
    );
    hudControllerRef.current = hud;
    drawHudOnlyRef.current();

    return () => {
      hud.destroy();
      hudControllerRef.current = null;
    };
  }, [paneId, syncCrosshair, decimals, updateDomLegend, props.crosshairSync, props.symbol]);

  // Subscribe to sibling pane viewport sync (Time / Date range) without React re-renders
  useEffect(() => {
    if (!syncTime && !syncDateRange) return;
    const bus = viewportSync ?? auroraViewportBus;
    const unsubscribe = bus.subscribe((evt) => {
      if (evt.sourcePaneId === paneIdRef.current) return;
      const controller = kinematicsRef.current;
      const layout = bufferRef.current.getLayout();
      if (!controller || layout.count === 0) return;

      const effectiveMode: "time" | "range" = syncDateRangeRef.current ? "range" : "time";
      const nextRange = computeSyncedLogicalRange({
        event: { ...evt, mode: evt.mode === "range" && effectiveMode === "range" ? "range" : "time" },
        times: layout.times,
        currentRange: controller.getLogicalRange(),
      });
      if (!nextRange) return;

      const fromKey = nextRange.from.toFixed(2);
      const toKey = nextRange.to.toFixed(2);
      lastEmittedViewportKeyRef.current = `${effectiveMode}|${fromKey}|${toKey}`;

      isApplyingExternalViewportRef.current = true;
      try {
        controller.setRange(nextRange, true);
        viewportRef.current = controller.getViewportState(effectiveDprRef.current);
        drawFrameRef.current();
      } finally {
        isApplyingExternalViewportRef.current = false;
      }
    });
    return unsubscribe;
  }, [syncTime, syncDateRange, viewportSync]);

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
  }, [rawCandles, rt.theme, updateDomLegend]);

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

            if (
              (syncTimeRef.current || syncDateRangeRef.current) &&
              !isApplyingExternalViewportRef.current
            ) {
              const mode: "time" | "range" = syncDateRangeRef.current ? "range" : "time";
              const key = `${mode}|${vp.logicalRange.from.toFixed(2)}|${vp.logicalRange.to.toFixed(2)}`;
              if (key !== lastEmittedViewportKeyRef.current) {
                lastEmittedViewportKeyRef.current = key;
                const fromTimeSec = logicalToTime(vp.logicalRange.from, layout.times);
                const toTimeSec = logicalToTime(vp.logicalRange.to, layout.times);
                const centerTimeSec = logicalToTime(
                  (vp.logicalRange.from + vp.logicalRange.to) / 2,
                  layout.times,
                );
                viewportSyncRef.current.emit({
                  sourcePaneId: paneIdRef.current,
                  mode,
                  centerTimeSec,
                  fromTimeSec,
                  toTimeSec,
                });
              }
            }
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
      if (!candleSyncRef.current.hasInitializedRange) {
        const to = initialLayout.count + (extraRightBarsRef.current ?? 12);
        const from = to - visibleBarsRef.current;
        controller.setRange({ from, to }, true);
        candleSyncRef.current.hasInitializedRange = true;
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
      candleSyncRef.current.hasInitializedRange = false;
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
