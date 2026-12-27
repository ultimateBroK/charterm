"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

import {
  beginLabelFrame,
  computeTopHudReservedRects,
  flushLabels,
  getLastPlacedLabelRects,
  reserveLabelRect,
} from "@auroragl/core";
import { filterActiveDragPrimitives, renderDrawingHud, renderTextNotes } from "@auroragl/core";
import {
  colorToRgba,
  renderBands,
  renderBoxes,
  renderFallbackCandles,
  renderSeriesByStyle,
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
  shouldRenderZoomedOutLineChart,
} from "@auroragl/core";
import { generatePriceTicks, type PriceTick, type TimeTick } from "@auroragl/core";
import type { ViewportState } from "@auroragl/core";
import type { AuroraChartRuntime, ResolvedAuroraChartProps } from "./aurora-chart-state";

export type ScaleAndLegendApi = {
  getCachedTimeTicks: (vp: ViewportState, times: Float64Array) => TimeTick[];
  syncScaleOverlay: (vp: ViewportState, totalPlotH: number) => void;
  applyCrosshairPosition: (screenX: number | null, screenY: number | null) => void;
};

export function useAuroraRenderLoop(
  props: ResolvedAuroraChartProps,
  rt: AuroraChartRuntime,
  scaleApi: ScaleAndLegendApi,
) {
  const { getCachedTimeTicks, syncScaleOverlay, applyCrosshairPosition } = scaleApi;
  const lastRenderedScalesDimsRef = useRef<{ w: number; pw: number }>({ w: 0, pw: 0 });
  const { lines, markers, bands, panes, marks, decimals, enableDrawingTools, layers } = props;
  const {
    theme,
    effectiveShowGrid,
    effectivePriceScale,
    effectiveBoxes,
    effectiveSegments,
    effectiveLevels,
    effectivePolylines,
    userNotes,
    selectedDrawingId,
    selectedDrawingIds,
    drawingToolbarOpen,
    drawingsRef,
    visibleDrawingsRef,
    selectedDrawingIdRef,
    selectedDrawingIdsRef,
    activeDragDrawingRef,
    activeDragDrawingsRef,
    marqueeSelectionRef,
    pendingDragCommitRef,
    draftRef,
    measurePreviewRef,
    snapIndicatorRef,
    hoveredDrawingRef,
    drawingHudRafRef,
    backgroundCanvasRef,
    primitivesCanvasRef,
    scalesCanvasRef,
    hudCanvasRef,
    containerRef,
    lastContainerBgRef,
    ohlcPillRef,
    cornerScaleRef,
    scaleOverlayRef,
    kinematicsRef,
    getBgCtx,
    getPrimitivesCtx,
    getScalesCtx,
    getHudCtx,
    bufferRef,
    glPipelineRef,
    scaleRendererRef,
    hudControllerRef,
    candleAnimatorRef,
    viewportRef,
    backingDprRef,
    backingSizeRef,
    needsFullBackingClearRef,
    hudWasEmptyRef,
    placedLabelRectsRef,
    isResizingRef,
    activeGlideRef,
    pendingDrawAfterGlideRef,
    dimensionsRef,
    getMainPlotHeight,
    getPaneLayouts,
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
    pendingCrosshairRef,
    hudRafRef,
    timelineMarkHitsRef,
    drawFrameRef,
    drawHudOnlyRef,
  } = rt;

  const resolveTargetLeftInset = useCallback(() => {
    if (!enableDrawingTools || !drawingToolbarOpen) return 0;
    if (typeof window !== "undefined" && window.matchMedia && !window.matchMedia("(min-width: 640px)").matches) {
      return 0;
    }
    return 48;
  }, [enableDrawingTools, drawingToolbarOpen]);

  const leftLabelInsetRef = useRef<number>(resolveTargetLeftInset());
  const leftInsetRafRef = useRef<number | null>(null);
  const hasMountedLeftInsetRef = useRef(false);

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
      chartStyle,
      rawCandles,
      boxes,
      segments,
      polylines,
      notes,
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

    const activeDragList = activeDragDrawingsRef.current;
    const activeDrag =
      activeDragList && activeDragList.length > 0
        ? activeDragList
        : activeDragDrawingRef.current;
    const activeDragSig = Array.isArray(activeDrag)
      ? activeDrag.map((d) => d.id).join(",")
      : (activeDrag?.id ?? "");
    const filterDrawings = pendingDragCommitRef.current?.originalDrawings
      ? pendingDragCommitRef.current.originalDrawings
      : pendingDragCommitRef.current?.originalDrawing
        ? [pendingDragCommitRef.current.originalDrawing]
        : visibleDrawingsRef.current;
    const {
      boxes: frameBoxes,
      segments: frameSegments,
      levels: frameLevels,
      polylines: framePolylines,
      notes: frameNotes,
    } = filterActiveDragPrimitives(
      boxes,
      segments,
      levels,
      activeDrag,
      filterDrawings,
      decimals,
      theme.isDark,
      polylines,
      notes,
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
        theme.isDark ? 0.56 : 0.74,
      );
      ohlcPillRef.current.style.color = theme.text;
    }
    if (cornerScaleRef.current) {
      cornerScaleRef.current.style.backgroundColor = theme.scaleBackground;
      cornerScaleRef.current.style.color = theme.scaleText;
    }

    const candleSpacing = Math.max(0.5, plotWidth / Math.max(1, vp.logicalRange.to - vp.logicalRange.from));
    const candleWidth = candleSpacing >= 3 ? Math.max(2, candleSpacing * 0.72) : Math.max(1, candleSpacing * 0.78);
    const useWebGLCandles = chartStyle === "candles" || chartStyle === "heikin_ashi";
    const isZoomedOut = shouldRenderZoomedOutLineChart(candleSpacing);
    const activeLayers = layers ?? [];
    const hasSessionPlugin = activeLayers.some((l) => l.handlesSessionBoxes);

    // 1. Render Candlesticks via WebGL2 (or clear WebGL canvas for 2D series styles)
    const glPipeline = glPipelineRef.current;
    if (isWebGLSupported && glPipeline) {
      if (useWebGLCandles) {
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
      } else {
        glPipeline.clear(plotWidth, totalPlotH, dpr);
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
      const bgKey = `${vp.logicalRange.from.toFixed(4)}|${vp.logicalRange.to.toFixed(4)}|${vp.priceRange.min}|${vp.priceRange.max}|${vp.dimensions.width}|${vp.dimensions.height}|${canvasDpr}|${totalPlotH}|${decimals}|${layout.count}|${isFastPass ? 1 : 0}|${currentShowGrid ? 1 : 0}|${activeDragSig}|${quantizedOverlayAlpha}`;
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
              { fastPass: isFastPass },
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
            skipSessionBoxes: hasSessionPlugin,
          });
          for (const plugin of activeLayers) {
            plugin.renderBackground?.({
              ctx: bgCtx,
              viewport: vp,
              times: layout.times,
              plotHeight: totalPlotH,
              plotWidth,
              theme,
              fastPass: isFastPass,
              isDark: theme.isDark !== false,
              isZoomedOut,
              boxes: frameBoxes,
            });
          }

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

        // Non-WebGL2 series styles or Fallback Candles if WebGL2 is unavailable
        if (!useWebGLCandles) {
          renderSeriesByStyle(
            ctx,
            chartStyle,
            layout.buffer,
            layout.count,
            vp,
            theme,
            candleWidth,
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
        const leftInset = Math.max(0, Math.round(leftLabelInsetRef.current));
        const topInset = Math.max(0, Math.round(vp.priceScale?.topInsetPx ?? 0));
        beginLabelFrame(isFastPass);
        for (const rect of computeTopHudReservedRects(plotWidth, leftInset, topInset)) {
          reserveLabelRect(rect);
        }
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
          leftInset,
          skipSessionBoxes: hasSessionPlugin,
        });
        for (const plugin of activeLayers) {
          plugin.renderOverlay?.({
            ctx,
            viewport: vp,
            times: layout.times,
            plotHeight: totalPlotH,
            plotWidth,
            theme,
            fastPass: isFastPass,
            isDark: theme.isDark !== false,
            isZoomedOut,
            boxes: frameBoxes,
          });
        }

        // Indicator Lines
        renderLines(ctx, lines, vp, layout.times, totalPlotH, {
          fastPass: isFastPass,
          isDark: theme.isDark !== false,
        });

        // Polylines (Zigzag swings, user Paths & Brush strokes)
        renderPolylines(ctx, framePolylines, vp, layout.times, totalPlotH);

        // User Text Notes
        renderTextNotes(ctx, frameNotes, vp, layout.times, totalPlotH, theme);

        // Segments (BOS, CHoCH, MSS displacement arrows, Liquidity rays)
        renderSegments(ctx, frameSegments, vp, layout.times, totalPlotH, theme, {
          fastPass: isFastPass,
          leftInset,
        });

        if (overlayAlpha < 0.999) {
          ctx.restore();
        }

        // Live Price Line (dashed line connecting current candle to right price scale)
        const lastCandle = resolveLiveMarketCandle(buffer, layout.count, rawCandles);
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

        renderLevels(ctx, frameLevels, vp, theme, totalPlotH, leftInset);

        // Markers
        renderMarkers(ctx, markers, vp, layout.times, totalPlotH, buffer, theme);

        flushLabels(ctx, plotWidth, totalPlotH);
        placedLabelRectsRef.current = getLastPlacedLabelRects();

        if (overlayAlpha < 0.999) {
          ctx.restore();
        }

        // Timeline Marks Lane (hidden while mobile bottom drawing toolbar occupies the rail)
        const hasBottomDockInset = (vp.priceScale?.bottomInsetPx ?? 0) > 0;
        timelineMarkHitsRef.current = hasBottomDockInset
          ? []
          : renderTimelineMarks(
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
      const scalesKey = `${vp.logicalRange.from.toFixed(4)}|${vp.logicalRange.to.toFixed(4)}|${vp.priceRange.min}|${vp.priceRange.max}|${vp.priceScale?.mode ?? ""}|${vp.priceScale?.invertScale ? 1 : 0}|${vp.priceScale?.topInsetPx ?? 0}|${vp.priceScale?.bottomInsetPx ?? 0}|${vp.basePrice ?? ""}|${vp.dimensions.width}|${vp.dimensions.height}|${vp.dimensions.priceScaleWidth}|${canvasDpr}|${totalPlotH}|${decimals}|${layout.count}|${firstTime}|${lastTime}|${crosshairLogical ?? ""}|${crosshairX ?? ""}|${activeDragSig}`;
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
          const scalesDimsChanged =
            lastRenderedScalesDimsRef.current.w !== vp.dimensions.width ||
            lastRenderedScalesDimsRef.current.pw !== vp.dimensions.plotWidth;
          if (fullClear || scalesDimsChanged) {
            ctx.clearRect(
              0,
              0,
              Math.max(clearW, backingSizeRef.current.w),
              Math.max(clearH, backingSizeRef.current.h),
            );
          } else {
            const pw = Math.floor(vp.dimensions.plotWidth);
            const clearTop = Math.floor(
              Math.max(vp.dimensions.plotHeight, vp.dimensions.height - vp.dimensions.timeScaleHeight),
            );
            ctx.clearRect(pw, 0, clearW - pw, clearH);
            ctx.clearRect(0, clearTop, pw, clearH - clearTop);
          }
          lastRenderedScalesDimsRef.current = {
            w: vp.dimensions.width,
            pw: vp.dimensions.plotWidth,
          };

          const lastCandle = resolveLiveMarketCandle(buffer, layout.count, rawCandles);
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
      const currentSelectedIds = selectedDrawingIdsRef.current;
      const currentDraft = draftRef.current;
      const currentMeasure = measurePreviewRef.current;
      const currentSnap = snapIndicatorRef.current;
      const currentHovered = hoveredDrawingRef.current;
      const currentMarquee = marqueeSelectionRef.current;
      const marqueeBox = currentMarquee?.moved
        ? {
            x1: currentMarquee.startX,
            y1: currentMarquee.startY,
            x2: currentMarquee.curX,
            y2: currentMarquee.curY,
          }
        : null;
      const marqueeMatchedIds = currentMarquee?.moved ? currentMarquee.matchedIds : null;
      const singleActiveDrag = Array.isArray(activeDrag) ? null : activeDrag;
      const multiActiveDrags = Array.isArray(activeDrag) ? activeDrag : null;

      const hasHudContent = Boolean(
        crosshairX != null ||
        hoverPrice != null ||
        syncedTime != null ||
        currentDrawings.length > 0 ||
        singleActiveDrag ||
        (multiActiveDrags && multiActiveDrags.length > 0) ||
        currentDraft ||
        currentMeasure ||
        currentSnap ||
        marqueeBox,
      );
      const hudKey = hasHudContent
        ? `${vp.logicalRange.from.toFixed(4)}|${vp.logicalRange.to.toFixed(4)}|${vp.priceRange.min}|${vp.priceRange.max}|${vp.dimensions.width}|${vp.dimensions.height}|${canvasDpr}|${totalPlotH}|${decimals}|${crosshairX ?? ""}|${hoverPrice ?? ""}|${syncedTime ?? ""}|${currentSelectedIds.join(",")}|${marqueeBox ? `${marqueeBox.x1}:${marqueeBox.y1}:${marqueeBox.x2}:${marqueeBox.y2}:${marqueeMatchedIds?.length ?? 0}` : ""}`
        : "";
      const prevHudRefs = lastHudRefsRef.current;
      const hudRefsSame =
        prevHudRefs !== null &&
        prevHudRefs.drawings === currentDrawings &&
        prevHudRefs.theme === theme &&
        prevHudRefs.boxes === frameBoxes &&
        prevHudRefs.segments === frameSegments &&
        prevHudRefs.activeDrag === singleActiveDrag &&
        prevHudRefs.activeDrags === multiActiveDrags &&
        prevHudRefs.draft === currentDraft &&
        prevHudRefs.measurePreview === currentMeasure &&
        prevHudRefs.snapIndicator === currentSnap &&
        prevHudRefs.hoveredDrawing === currentHovered &&
        prevHudRefs.marqueeBox === marqueeBox &&
        prevHudRefs.marqueeMatchedIds === marqueeMatchedIds;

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
              isFastPass,
            );
            if (
              currentDrawings.length > 0 ||
              singleActiveDrag ||
              (multiActiveDrags && multiActiveDrags.length > 0) ||
              currentHovered ||
              currentDraft ||
              currentMeasure ||
              currentSnap ||
              marqueeBox
            ) {
              renderDrawingHud(ctx, {
                viewport: vp,
                times: layout.times,
                plotHeight: totalPlotH,
                decimals,
                theme,
                drawings: currentDrawings,
                selectedDrawingId: currentSelectedId,
                selectedDrawingIds: currentSelectedIds,
                liveDragDrawing: singleActiveDrag,
                liveDragDrawings: multiActiveDrags,
                hoveredDrawing: currentHovered,
                draft: currentDraft,
                measurePreview: currentMeasure,
                snapIndicator: currentSnap,
                marqueeBox,
                marqueeMatchedIds: marqueeMatchedIds ?? undefined,
              });
            }
            lastHudKeyRef.current = hudKey;
            lastHudRefsRef.current = {
              drawings: currentDrawings,
              theme,
              boxes: frameBoxes,
              segments: frameSegments,
              activeDrag: singleActiveDrag,
              activeDrags: multiActiveDrags,
              draft: currentDraft,
              measurePreview: currentMeasure,
              snapIndicator: currentSnap,
              hoveredDrawing: currentHovered,
              marqueeBox,
              marqueeMatchedIds,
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

  drawFrameRef.current = drawFrame;

  const overlayRevealSig = useMemo(
    () =>
      `${effectiveBoxes.length}|${lines.map((l) => l.key).join(",")}|${effectiveSegments.length}|${effectivePolylines.length}|${userNotes.length}|${bands.length}|${effectiveLevels.length}|${markers.length}|${effectiveBoxes[0]?.id ?? ""}|${effectiveSegments[0]?.id ?? ""}|${effectiveLevels[0]?.title ?? ""}:${effectiveLevels[effectiveLevels.length - 1]?.title ?? ""}|${markers[0]?.time ?? ""}:${markers[markers.length - 1]?.time ?? ""}`,
    [effectiveBoxes, lines, effectiveSegments, effectivePolylines, userNotes, bands, effectiveLevels, markers],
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
    const durationMs = 240;
    indicatorFadeAlphaRef.current = 0.04;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - (1 - t) * (1 - t) * (1 - t);
      indicatorFadeAlphaRef.current = 0.04 + 0.96 * eased;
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

  // Smoothly glide canvas left-edge labels in sync with the floating drawing rail (zero canvas resize)
  useEffect(() => {
    const animateToInset = (targetInset: number) => {
      const startInset = leftLabelInsetRef.current;
      if (Math.abs(targetInset - startInset) < 0.5) {
        leftLabelInsetRef.current = targetInset;
        return;
      }
      const reducedMotion =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      if (
        reducedMotion ||
        typeof requestAnimationFrame === "undefined" ||
        typeof performance === "undefined"
      ) {
        leftLabelInsetRef.current = targetInset;
        drawFrameRef.current();
        return;
      }
      if (leftInsetRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(leftInsetRafRef.current);
      }
      const startTime = performance.now();
      const durationMs = 220;
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - (1 - t) * (1 - t) * (1 - t);
        leftLabelInsetRef.current = startInset + (targetInset - startInset) * eased;
        drawFrameRef.current();
        if (t < 1) {
          leftInsetRafRef.current = requestAnimationFrame(step);
        } else {
          leftLabelInsetRef.current = targetInset;
          leftInsetRafRef.current = null;
        }
      };
      leftInsetRafRef.current = requestAnimationFrame(step);
    };

    const target = resolveTargetLeftInset();
    if (!hasMountedLeftInsetRef.current) {
      hasMountedLeftInsetRef.current = true;
      leftLabelInsetRef.current = target;
    } else {
      animateToInset(target);
    }

    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return () => {
        if (leftInsetRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
          cancelAnimationFrame(leftInsetRafRef.current);
          leftInsetRafRef.current = null;
        }
      };
    }

    const mql = window.matchMedia("(min-width: 640px)");
    const onBreakpointChange = () => {
      const nextTarget = resolveTargetLeftInset();
      leftLabelInsetRef.current = nextTarget;
      drawFrameRef.current();
    };
    mql.addEventListener("change", onBreakpointChange);

    return () => {
      mql.removeEventListener("change", onBreakpointChange);
      if (leftInsetRafRef.current != null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(leftInsetRafRef.current);
        leftInsetRafRef.current = null;
      }
    };
  }, [resolveTargetLeftInset]);

  // Redraw primitives whenever visual/overlay props update without re-attaching kinematics
  // (`candles` updates are handled separately with O(1) same-bar fast path below)
  useEffect(() => {
    if (
      pendingDragCommitRef.current &&
      drawingsRef.current === pendingDragCommitRef.current.expectedDrawings
    ) {
      pendingDragCommitRef.current = null;
      activeDragDrawingRef.current = null;
      activeDragDrawingsRef.current = null;
    }
    drawFrame();
  }, [effectiveBoxes, lines, effectiveLevels, markers, effectiveSegments, effectivePolylines, userNotes, bands, panes, marks, decimals, effectivePriceScale, selectedDrawingId, selectedDrawingIds, drawFrame]);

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

    const activeDragList = activeDragDrawingsRef.current;
    const activeDrag =
      activeDragList && activeDragList.length > 0
        ? activeDragList
        : activeDragDrawingRef.current;
    const filterDrawings = pendingDragCommitRef.current?.originalDrawings
      ? pendingDragCommitRef.current.originalDrawings
      : pendingDragCommitRef.current?.originalDrawing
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

    const currentMarquee = marqueeSelectionRef.current;
    const marqueeBox = currentMarquee?.moved
      ? {
          x1: currentMarquee.startX,
          y1: currentMarquee.startY,
          x2: currentMarquee.curX,
          y2: currentMarquee.curY,
        }
      : null;
    const marqueeMatchedIds = currentMarquee?.moved ? currentMarquee.matchedIds : undefined;
    const singleActiveDrag = Array.isArray(activeDrag) ? null : activeDrag;
    const multiActiveDrags = Array.isArray(activeDrag) ? activeDrag : null;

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
      if (
        visibleDrawingsRef.current.length > 0 ||
        singleActiveDrag ||
        (multiActiveDrags && multiActiveDrags.length > 0) ||
        hoveredDrawingRef.current ||
        draftRef.current ||
        measurePreviewRef.current ||
        snapIndicatorRef.current ||
        marqueeBox
      ) {
        renderDrawingHud(ctx, {
          viewport: vp,
          times: layout.times,
          plotHeight: totalPlotH,
          decimals: currentDecimals,
          theme: currentTheme,
          drawings: visibleDrawingsRef.current,
          selectedDrawingId: selectedDrawingIdRef.current,
          selectedDrawingIds: selectedDrawingIdsRef.current,
          liveDragDrawing: singleActiveDrag,
          liveDragDrawings: multiActiveDrags,
          hoveredDrawing: hoveredDrawingRef.current,
          draft: draftRef.current,
          measurePreview: measurePreviewRef.current,
          snapIndicator: snapIndicatorRef.current,
          marqueeBox,
          marqueeMatchedIds,
        });
      }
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

  return {
    drawFrame,
    drawHudOnly,
    scheduleHudDraw,
  };
}
