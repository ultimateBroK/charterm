"use client";

import { useCallback, useRef } from "react";
import {
  logicalToScreenX,
  priceToScreenY,
  screenXToLogical,
  screenYToPrice,
  timeToLogical,
} from "@auroragl/core";
import {
  applyDrawingHandleDrag,
  computeEdgeAutoPanVelocity,
  createDefaultRiskRewardLevels,
  getDrawingHoverCursor,
  hitTestDrawings,
  hitTestDrawingsInRect,
  isIgnoredMouseRelease,
  isMatchingCapturedPointer,
  resolveAngleLockedCoords,
  screenPointToChartCoords,
  snapToCandleBuffer,
  type ChartDrawingTool,
  type DrawingDraftState,
} from "@auroragl/core";
import type { AuroraChartRuntime, ResolvedAuroraChartProps } from "./aurora-chart-state";
import type { AuroraDrawingActions } from "./use-aurora-drawing-actions";

export function useAuroraPointerEvents(
  props: ResolvedAuroraChartProps,
  rt: AuroraChartRuntime,
  actions: AuroraDrawingActions,
  deps: {
    setContainerCursor: (cursor: string) => void;
    scheduleHudDraw: () => void;
    applyCrosshairPosition: (screenX: number | null, screenY: number | null) => void;
  },
) {
  const { setContainerCursor, scheduleHudDraw, applyCrosshairPosition } = deps;
  const {
    enableDrawingTools,
    decimals,
    onReplayFromTime,
  } = props;
  const {
    handleResetScale,
    handleJumpToLive,
    commitDrawings,
    pushDrawing,
    handleUndoDrawing,
    handleRedoDrawing,
    handleUpdateDrawing,
    handleCloneDrawing,
    handleToggleHideAllDrawings,
    handleDeleteSelectedDrawing,
    handleCycleMagnet,
  } = actions;
  const {
    theme,
    isVi,
    containerRef,
    containerRectRef,
    renderStateRef,
    bufferRef,
    viewportRef,
    kinematicsRef,
    hudControllerRef,
    dimensionsRef,
    resolvedExtraRightBars,
    getMainPlotHeight,
    contextMenu,
    setContextMenu,
    setDrawingToolbarOpen,
    activeTool,
    setActiveTool,
    activeToolRef,
    magnetModeRef,
    stayInDrawingModeRef,
    setStayInDrawingMode,
    defaultDrawingColorRef,
    visibleDrawingsRef,
    drawingsRef,
    setDrawings,
    setDrawingHistory,
    setDrawingRedoHistory,
    selectedDrawingId,
    selectedDrawingIdRef,
    setSelectedDrawingId,
    selectedDrawingIds,
    selectedDrawingIdsRef,
    setSelectedDrawingIds,
    setAutoEditLabelId,
    effectivePriceScale,
    updatePriceScale,
    setLocalPriceScale,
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
    hudRafRef,
    pendingCrosshairRef,
    activePointerIdRef,
    cancelActiveDrawingInteractionRef,
    lastPointerClientRef,
    syncActiveDrawingFromPointerRef,
    draggingHandleRef,
    timelineMarkHitsRef,
    onMarkClickRef,
    selectedMarkCluster,
    setSelectedMarkCluster,
    pointerDownPosRef,
    drawFrameRef,
    drawHudOnlyRef,
    announceStatus,
  } = rt;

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
        activeDragDrawingsRef.current?.length ||
        marqueeSelectionRef.current ||
        pendingDragCommitRef.current ||
        draggingHandleRef.current ||
        draftRef.current ||
        isShiftMeasuringRef.current,
      );
      kinematicsRef.current?.setEdgePanVelocity(0);
      releaseContainerPointerCapture(pointerId);
      activeDragDrawingRef.current = null;
      activeDragDrawingsRef.current = null;
      marqueeSelectionRef.current = null;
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
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === "INPUT" ||
          targetEl.tagName === "TEXTAREA" ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      if (e.key === "Shift" && (draftRef.current || draggingHandleRef.current)) {
        if (lastPointerClientRef.current) {
          lastPointerClientRef.current.shiftKey = true;
          syncActiveDrawingFromPointerRef.current();
          scheduleHudDraw();
        }
      }
      if (e.key === "Enter" && draftRef.current?.tool === "path") {
        if ((draftRef.current.points?.length ?? 0) >= 2) {
          e.preventDefault();
          finalizeDraftRef.current(draftRef.current);
        }
        return;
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
        if (selectedDrawingIdsRef.current.length > 0) {
          setSelectedDrawingIds([]);
          e.stopPropagation();
          return;
        }
        if (consumed) {
          e.stopPropagation();
        }
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedDrawingIdsRef.current.length > 0) {
        e.preventDefault();
        handleDeleteSelectedDrawing();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a" && enableDrawingTools && activeTool === "cursor") {
        if (visibleDrawingsRef.current.length > 0) {
          e.preventDefault();
          const allIds = visibleDrawingsRef.current.map((d) => d.id);
          setSelectedDrawingIds(allIds);
          announceStatus(
            isVi ? `Đã chọn ${allIds.length} hình vẽ` : `Selected ${allIds.length} drawings`,
          );
        }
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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d" && selectedDrawingIdsRef.current.length > 0) {
        e.preventDefault();
        handleCloneDrawing();
        return;
      }
      if (e.altKey && e.key.toLowerCase() === "d" && enableDrawingTools) {
        e.preventDefault();
        setDrawingToolbarOpen((v) => !v);
        return;
      }
      if (e.altKey && e.key.toLowerCase() === "i") {
        e.preventDefault();
        const nextInverted = !effectivePriceScale.invertScale;
        updatePriceScale({ invertScale: nextInverted });
        announceStatus(
          isVi
            ? (nextInverted ? "Đã đảo ngược trục giá" : "Đã tắt đảo ngược trục giá")
            : (nextInverted ? "Inverted price scale" : "Restored normal price scale"),
        );
        return;
      }
      if (e.altKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        const nextMode = effectivePriceScale.mode === "percentage" ? "normal" : "percentage";
        updatePriceScale({ mode: nextMode });
        announceStatus(
          isVi
            ? (nextMode === "percentage" ? "Đã chuyển trục giá Phần trăm (%)" : "Đã chuyển trục giá Thông thường")
            : (nextMode === "percentage" ? "Switched to Percentage (%) scale" : "Switched to Regular price scale"),
        );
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
      if (e.altKey && enableDrawingTools) {
        const k = e.key.toLowerCase();
        const shortcutMap: Record<string, ChartDrawingTool> = {
          t: "trendline",
          l: "horizontal",
          b: "fvg_box",
          f: "fib_retracement",
          c: "channel",
          n: "text",
        };
        if (k === "s") {
          e.preventDefault();
          setStayInDrawingMode((v) => !v);
          return;
        }
        const matchedTool = shortcutMap[k];
        if (matchedTool) {
          e.preventDefault();
          draftRef.current = null;
          setActiveTool(matchedTool);
          drawHudOnlyRef.current();
          return;
        }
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
      announceStatus,
      cancelActiveDrawingInteraction,
      effectivePriceScale.invertScale,
      effectivePriceScale.mode,
      enableDrawingTools,
      handleCloneDrawing,
      handleCycleMagnet,
      handleDeleteSelectedDrawing,
      handleJumpToLive,
      handleRedoDrawing,
      handleResetScale,
      handleToggleHideAllDrawings,
      handleUndoDrawing,
      isVi,
      scheduleHudDraw,
      selectedDrawingId,
      selectedDrawingIds,
      setActiveTool,
      setDrawingToolbarOpen,
      setSelectedDrawingIds,
      setStayInDrawingMode,
      updatePriceScale,
    ],
  );
  const finalizeDraftRef = useRef<(draft: DrawingDraftState) => void>(() => {});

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
      const { chartStyle, rawCandles } = renderStateRef.current;
      const snapRes = snapToCandleBuffer(
        raw.time,
        raw.price,
        relY,
        bufferRef.current,
        vp,
        plotH,
        magnetModeRef.current,
        forceStrongMagnet,
        chartStyle === "heikin_ashi" ? rawCandles : undefined,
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
        const draft = draftRef.current;
        if (draft.tool === "channel" && draft.step === 2) {
          const spanT = draft.t2 - draft.t1;
          const ratio = Math.abs(spanT) > 1e-6 ? (resolved.time - draft.t1) / spanT : 0;
          const baseAtTime = draft.p1 + (draft.p2 - draft.p1) * ratio;
          const dp = resolved.price - baseAtTime;
          draft.t3 = resolved.time;
          draft.p3 = draft.p1 + dp;
          return true;
        }
        if (draft.tool === "brush") {
          const pts = draft.points ?? [{ time: draft.t1, price: draft.p1 }];
          const last = pts[pts.length - 1]!;
          const lastX = logicalToScreenX(
            timeToLogical(last.time, resolved.layout.times),
            resolved.vp.logicalRange,
            resolved.vp.dimensions.plotWidth,
          );
          const lastY = priceToScreenY(last.price, resolved.vp.priceRange, resolved.plotH);
          if (Math.hypot(relX - lastX, relY - lastY) >= 4) {
            pts.push({ time: resolved.time, price: resolved.price });
            draft.points = pts;
          }
          draft.t2 = resolved.time;
          draft.p2 = resolved.price;
          snapIndicatorRef.current = null;
          return true;
        }
        let nextTime = resolved.time;
        let nextPrice = resolved.price;
        if (draft.tool === "path") {
          const pts = draft.points ?? [{ time: draft.t1, price: draft.p1 }];
          const anchor = pts[pts.length - 1]!;
          if (shiftKey) {
            const lockedCoords = resolveAngleLockedCoords(
              anchor.time,
              anchor.price,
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
          draft.t2 = nextTime;
          draft.p2 = nextPrice;
          return true;
        }
        if (
          shiftKey &&
          (draft.tool === "trendline" ||
            draft.tool === "ray" ||
            draft.tool === "extended_line" ||
            draft.tool === "arrow" ||
            draft.tool === "channel")
        ) {
          const lockedCoords = resolveAngleLockedCoords(
            draft.t1,
            draft.p1,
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
        draft.t2 = nextTime;
        draft.p2 = nextPrice;
        return true;
      }

      if (draggingHandleRef.current && (activeDragDrawingRef.current || activeDragDrawingsRef.current)) {
        const drag = draggingHandleRef.current;
        if (drag.multiOriginals && drag.multiOriginals.length > 0 && drag.anchorStart) {
          let nextTime = resolved.time;
          let nextPrice = resolved.price;
          if (shiftKey) {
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
          activeDragDrawingsRef.current = drag.multiOriginals.map((orig) =>
            applyDrawingHandleDrag(orig, "body", nextTime, nextPrice, {
              t: drag.anchorStart!.t,
              p: drag.anchorStart!.p,
              original: orig,
            }),
          );
          return true;
        }
        if (!activeDragDrawingRef.current) return false;
        const baseDrawing = drag.anchorStart ? drag.anchorStart.original : activeDragDrawingRef.current;
        let nextTime = resolved.time;
        let nextPrice = resolved.price;

        if (
          shiftKey &&
          (baseDrawing.type === "trendline" ||
            baseDrawing.type === "ray" ||
            baseDrawing.type === "extended_line" ||
            baseDrawing.type === "arrow" ||
            baseDrawing.type === "channel") &&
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
        } else if (
          shiftKey &&
          baseDrawing.type === "path" &&
          baseDrawing.points &&
          drag.handle.startsWith("pt:")
        ) {
          const idx = Number(drag.handle.slice(3));
          const anchorPt = idx > 0 ? baseDrawing.points[idx - 1] : baseDrawing.points[1];
          if (anchorPt) {
            const lockedCoords = resolveAngleLockedCoords(
              anchorPt.time,
              anchorPt.price,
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
      if (draft.tool === "channel") {
        const span = Math.abs(vp.priceRange.max - vp.priceRange.min);
        const defaultP3 = draft.p1 + Math.max(Math.abs(draft.p1) * 0.001, span * 0.08);
        const p3 = draft.p3 != null && Math.abs(draft.p3 - draft.p1) > 1e-9 ? draft.p3 : defaultP3;
        pushDrawing(
          {
            id,
            type: "channel",
            t1: draft.t1,
            p1: draft.p1,
            t2: draft.t2,
            p2: draft.p2,
            t3: draft.t3 ?? (draft.t1 + draft.t2) / 2,
            p3,
            showMidline: true,
            ...(draft.color ? { color: draft.color } : {}),
          },
          isVi ? "Đã tạo kênh giá song song" : "Parallel channel added",
        );
      } else if (draft.tool === "path" || draft.tool === "brush") {
        const pts = draft.points ?? [];
        if (pts.length >= 2) {
          const first = pts[0]!;
          const last = pts[pts.length - 1]!;
          pushDrawing(
            {
              id,
              type: draft.tool,
              t1: first.time,
              p1: first.price,
              t2: last.time,
              p2: last.price,
              points: pts,
              ...(draft.tool === "path" ? { arrowEnd: true } : {}),
              ...(draft.color ? { color: draft.color } : {}),
            },
            draft.tool === "path"
              ? isVi ? "Đã tạo đường đa điểm" : "Path added"
              : isVi ? "Đã tạo nét vẽ tay" : "Brush stroke added",
          );
        }
      } else if (draft.tool === "position_long" || draft.tool === "position_short") {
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
            extendLeft: draft.tool === "extended_line",
            extendRight: draft.tool === "ray" || draft.tool === "extended_line",
            ...(draft.tool === "rect" ? { showMidline: false } : {}),
            ...(draft.color ? { color: draft.color } : {}),
          },
          isVi ? "Đã thêm hình vẽ" : "Drawing added",
        );
      }

      draftRef.current = null;
      snapIndicatorRef.current = null;
      if (!stayInDrawingModeRef.current) {
        setActiveTool("cursor");
      }
      drawHudOnlyRef.current();
    },
    [isVi, pushDrawing, releaseContainerPointerCapture, setActiveTool],
  );
  finalizeDraftRef.current = finalizeDraft;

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
        if (
          tool === "horizontal" ||
          tool === "horizontal_ray" ||
          tool === "vertical" ||
          tool === "crossline" ||
          tool === "text"
        ) {
          const prefix =
            tool === "horizontal"
              ? "h"
              : tool === "horizontal_ray"
                ? "hr"
                : tool === "vertical"
                  ? "v"
                  : tool === "crossline"
                    ? "cr"
                    : "txt";
          const id = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const statusMsg =
            tool === "horizontal"
              ? isVi
                ? `Đã đặt đường ngang ${resolved.price.toFixed(decimals)}`
                : `Horizontal line at ${resolved.price.toFixed(decimals)}`
              : tool === "horizontal_ray"
                ? isVi
                  ? `Đã đặt tia ngang ${resolved.price.toFixed(decimals)}`
                  : `Horizontal ray at ${resolved.price.toFixed(decimals)}`
                : tool === "vertical"
                  ? isVi
                    ? "Đã đặt đường dọc"
                    : "Vertical line placed"
                  : tool === "crossline"
                    ? isVi
                      ? `Đã đặt đường chữ thập ${resolved.price.toFixed(decimals)}`
                      : `Crossline at ${resolved.price.toFixed(decimals)}`
                    : isVi
                      ? "Đã đặt ghi chú"
                      : "Note placed";
          pushDrawing(
            {
              id,
              type: tool,
              t1: resolved.time,
              p1: resolved.price,
              ...(tool === "horizontal_ray" ? { extendRight: true } : {}),
              ...(tool === "text" ? { label: isVi ? "Ghi chú" : "Note", fontSize: "md" as const, showBg: true } : {}),
              ...(preferredColor ? { color: preferredColor } : {}),
            },
            statusMsg,
          );
          if (tool === "text") {
            setAutoEditLabelId(id);
          }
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
            ...(tool === "channel" ? { step: 1 } : {}),
            ...(tool === "path" || tool === "brush"
              ? { points: [{ time: resolved.time, price: resolved.price }] }
              : {}),
            color: preferredColor,
          };
          draftDownTimeRef.current = performance.now();
          drawHudOnlyRef.current();
        } else if (draftRef.current.tool === "channel" && draftRef.current.step === 1) {
          applyDrawingPointerUpdate(relX, relY, e.ctrlKey || e.metaKey, e.shiftKey);
          draftRef.current.step = 2;
          draftRef.current.p3 = draftRef.current.p1;
          drawHudOnlyRef.current();
        } else if (draftRef.current.tool === "path") {
          applyDrawingPointerUpdate(relX, relY, e.ctrlKey || e.metaKey, e.shiftKey);
          const pts = draftRef.current.points ?? [];
          const last = pts[pts.length - 1];
          if (last) {
            const lastX = logicalToScreenX(
              timeToLogical(last.time, resolved.layout.times),
              resolved.vp.logicalRange,
              resolved.vp.dimensions.plotWidth,
            );
            const lastY = priceToScreenY(last.price, resolved.vp.priceRange, resolved.plotH);
            if (Math.hypot(relX - lastX, relY - lastY) <= 6 && pts.length >= 2) {
              finalizeDraft(draftRef.current);
              return;
            }
          }
          pts.push({ time: draftRef.current.t2, price: draftRef.current.p2 });
          draftRef.current.points = pts;
          drawHudOnlyRef.current();
        } else {
          applyDrawingPointerUpdate(relX, relY, e.ctrlKey || e.metaKey, e.shiftKey);
          finalizeDraft(draftRef.current);
        }
        return;
      }

      // 2. Cursor mode: Ctrl/Meta+Drag marquee box selection (or Ctrl+Click toggle)
      if (enableDrawingTools && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        hoveredDrawingRef.current = null;
        measurePreviewRef.current = null;
        marqueeSelectionRef.current = {
          startX: relX,
          startY: relY,
          curX: relX,
          curY: relY,
          pointerId: e.pointerId,
          moved: false,
          matchedIds: [],
        };
        captureContainerPointer(e.pointerId);
        kinematicsRef.current?.setPanPaused(true);
        setContainerCursor("crosshair");
        drawHudOnlyRef.current();
        return;
      }

      // 3. Cursor mode: hit-test existing drawings for selection / handle drag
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
        const isInMultiSelection =
          hit.handle === "body" &&
          selectedDrawingIdsRef.current.length > 1 &&
          selectedDrawingIdsRef.current.includes(hit.drawingId);
        if (isInMultiSelection && targetDrawing) {
          const selectedSet = new Set(selectedDrawingIdsRef.current);
          const unlockedSelected = visibleDrawingsRef.current.filter(
            (d) => selectedSet.has(d.id) && !d.locked && d.visible !== false,
          );
          if (unlockedSelected.length === 0) {
            hoveredDrawingRef.current = null;
            setContainerCursor("default");
            drawHudOnlyRef.current();
            return;
          }
          hoveredDrawingRef.current = null;
          pendingDragCommitRef.current = null;
          draggingHandleRef.current = {
            drawingId: hit.drawingId,
            handle: "body",
            anchorStart: { t: resolved.time, p: resolved.price, original: { ...targetDrawing } },
            multiOriginals: unlockedSelected.map((d) => ({ ...d })),
            snapshotBefore: drawingsRef.current,
            moved: false,
            pointerId: e.pointerId,
          };
          activeDragDrawingRef.current = null;
          activeDragDrawingsRef.current = unlockedSelected.map((d) => ({ ...d }));
          captureContainerPointer(e.pointerId);
          kinematicsRef.current?.setPanPaused(true);
          setContainerCursor("move");
          drawFrameRef.current();
          return;
        }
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
          activeDragDrawingsRef.current = null;
          activeDragDrawingRef.current = { ...targetDrawing };
          captureContainerPointer(e.pointerId);
          kinematicsRef.current?.setPanPaused(true);
          setContainerCursor(
            hit.handle === "body"
              ? "move"
              : getDrawingHoverCursor(hit, [targetDrawing]),
          );
          drawFrameRef.current();
        }
        return;
      }

      // 4. Shift+Drag instant measure while in cursor mode (when not grabbing a drawing handle)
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
      if (selectedDrawingIdsRef.current.length > 0) {
        setSelectedDrawingIds([]);
      }
    },
    [
      applyDrawingPointerUpdate,
      captureContainerPointer,
      decimals,
      enableDrawingTools,
      finalizeDraft,
      getMainPlotHeight,
      pushDrawing,
      resolveSnappedChartPoint,
      setActiveTool,
      setContainerCursor,
      setSelectedDrawingId,
      setSelectedDrawingIds,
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
        !marqueeSelectionRef.current &&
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

      // 0. Ctrl+Drag marquee box selection
      if (marqueeSelectionRef.current) {
        const m = marqueeSelectionRef.current;
        const clampedX = Math.max(0, Math.min(vp.dimensions.plotWidth, relX));
        const clampedY = Math.max(0, Math.min(plotH, relY));
        m.curX = clampedX;
        m.curY = clampedY;
        if (!m.moved && Math.hypot(clampedX - m.startX, clampedY - m.startY) >= 4) {
          m.moved = true;
        }
        if (m.moved) {
          const layout = bufferRef.current.getLayout();
          m.matchedIds = hitTestDrawingsInRect(
            m.startX,
            m.startY,
            clampedX,
            clampedY,
            visibleDrawingsRef.current,
            vp,
            layout.times,
            plotH,
          );
        } else {
          m.matchedIds = [];
        }
        setContainerCursor("crosshair");
        scheduleHudDraw();
        return;
      }

      // 1. Imperative 120fps handle/body drag (ZERO React re-renders, ZERO localStorage writes)
      if (draggingHandleRef.current) {
        const drag = draggingHandleRef.current;
        const dragTarget = activeDragDrawingRef.current;
        setContainerCursor(
          drag.handle === "body"
            ? "move"
            : dragTarget
              ? getDrawingHoverCursor({ drawingId: drag.drawingId, handle: drag.handle }, [dragTarget])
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

      if (!draggingHandleRef.current && !marqueeSelectionRef.current && !isShiftMeasuringRef.current && activeToolRef.current === "cursor") {
        setContainerCursor("crosshair");
      }
      if (marqueeSelectionRef.current) {
        const marquee = marqueeSelectionRef.current;
        marqueeSelectionRef.current = null;
        snapIndicatorRef.current = null;
        kinematicsRef.current?.setPanPaused(activeToolRef.current !== "cursor");

        if (containerRef.current && viewportRef.current) {
          const rect =
            containerRectRef.current ??
            (containerRectRef.current = containerRef.current.getBoundingClientRect());
          const vp = viewportRef.current;
          const plotH = getMainPlotHeight(dimensionsRef.current.height);
          const relX = Math.max(0, Math.min(vp.dimensions.plotWidth, e.clientX - rect.left));
          const relY = Math.max(0, Math.min(plotH, e.clientY - rect.top));
          const layout = bufferRef.current.getLayout();

          if (marquee.moved) {
            const matched = hitTestDrawingsInRect(
              marquee.startX,
              marquee.startY,
              relX,
              relY,
              visibleDrawingsRef.current,
              vp,
              layout.times,
              plotH,
            );
            setSelectedDrawingIds(matched);
            if (matched.length > 0) {
              announceStatus(
                isVi ? `Đã chọn ${matched.length} hình vẽ` : `Selected ${matched.length} drawings`,
              );
            }
          } else {
            const hit = hitTestDrawings(
              relX,
              relY,
              visibleDrawingsRef.current,
              vp,
              layout.times,
              plotH,
            );
            if (hit) {
              setSelectedDrawingIds((prev) =>
                prev.includes(hit.drawingId)
                  ? prev.filter((id) => id !== hit.drawingId)
                  : [...prev, hit.drawingId],
              );
            } else if (selectedDrawingIdsRef.current.length > 0) {
              setSelectedDrawingIds([]);
            }
          }
        }
        drawFrameRef.current();
        return;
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
        const finalDrawings = activeDragDrawingsRef.current;
        draggingHandleRef.current = null;
        snapIndicatorRef.current = null;
        kinematicsRef.current?.setPanPaused(activeToolRef.current !== "cursor");

        let didCommitDrag = false;
        if (drag.moved && drag.multiOriginals && finalDrawings && finalDrawings.length > 0) {
          didCommitDrag = true;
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
          const updatedMap = new Map(finalDrawings.map((d) => [d.id, d]));
          const nextDrawings = drag.snapshotBefore.map((d) => updatedMap.get(d.id) ?? d);
          pendingDragCommitRef.current = {
            expectedDrawings: nextDrawings,
            originalDrawing: null,
            originalDrawings: drag.multiOriginals,
          };
          activeDragDrawingRef.current = null;
          activeDragDrawingsRef.current = finalDrawings;
          drawingsRef.current = nextDrawings;
          setDrawings(nextDrawings);
          setDrawingHistory((h) => [...h.slice(-29), drag.snapshotBefore]);
          setDrawingRedoHistory([]);
        } else if (drag.moved && finalDrawing) {
          didCommitDrag = true;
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
          activeDragDrawingsRef.current = null;
          activeDragDrawingRef.current = finalDrawing;
          drawingsRef.current = nextDrawings;
          setDrawings(nextDrawings);
          setDrawingHistory((h) => [...h.slice(-29), drag.snapshotBefore]);
          setDrawingRedoHistory([]);
        } else {
          if (!drag.moved && drag.multiOriginals) {
            setSelectedDrawingId(drag.drawingId);
          }
          pendingDragCommitRef.current = null;
          activeDragDrawingRef.current = null;
          activeDragDrawingsRef.current = null;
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
        if (draftRef.current.tool === "path") {
          releaseContainerPointerCapture(e.pointerId);
          return;
        }
        if (draftRef.current.tool === "brush") {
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
          if ((draftRef.current.points?.length ?? 0) >= 2) {
            finalizeDraft(draftRef.current);
          } else {
            draftRef.current = null;
            releaseContainerPointerCapture(e.pointerId);
            drawHudOnlyRef.current();
          }
          return;
        }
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
          if (draftRef.current.tool === "channel" && draftRef.current.step === 1) {
            draftRef.current.step = 2;
            draftRef.current.p3 = draftRef.current.p1;
            drawHudOnlyRef.current();
            return;
          }
          finalizeDraft(draftRef.current);
        }
      }
    },
    [
      announceStatus,
      applyCrosshairPosition,
      applyDrawingPointerUpdate,
      finalizeDraft,
      getMainPlotHeight,
      isVi,
      releaseContainerPointerCapture,
      setContainerCursor,
      setSelectedDrawingId,
      setSelectedDrawingIds,
    ],
  );

  const handleContainerPointerLeave = useCallback(() => {
    if (
      !draggingHandleRef.current &&
      !marqueeSelectionRef.current &&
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
    if (drawingHit && !selectedDrawingIdsRef.current.includes(drawingHit.drawingId)) {
      setSelectedDrawingId(drawingHit.drawingId);
    }
    setContextMenu({
      x: Math.min(Math.max(8, relX), Math.max(8, rect.width - 240)),
      y: Math.min(Math.max(8, relY), Math.max(8, rect.height - 200)),
      clientX: e.clientX,
      clientY: e.clientY,
      chartRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      price: cursorPrice,
      timeSec,
      barIndex,
      drawingId: drawingHit?.drawingId ?? null,
    });
  }, [getMainPlotHeight]);

  const handleContainerDoubleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !viewportRef.current || !kinematicsRef.current) return;
    if (draftRef.current?.tool === "path" && (draftRef.current.points?.length ?? 0) >= 2) {
      finalizeDraft(draftRef.current);
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const zone = kinematicsRef.current.getInteractionZone(clickX, clickY);
    if (zone === "price-scale") {
      kinematicsRef.current.resetPriceScale();
      setLocalPriceScale((prev) => ({ ...prev, autoScale: true }));
    } else if (zone === "time-scale") {
      handleResetScale();
    } else if (activeToolRef.current === "cursor" && visibleDrawingsRef.current.length > 0) {
      const vp = viewportRef.current;
      const plotH = getMainPlotHeight(dimensionsRef.current.height);
      const layout = bufferRef.current.getLayout();
      const hit = hitTestDrawings(clickX, clickY, visibleDrawingsRef.current, vp, layout.times, plotH);
      if (hit) {
        setSelectedDrawingId(hit.drawingId);
        setAutoEditLabelId(hit.drawingId);
      }
    }
  }, [finalizeDraft, getMainPlotHeight, handleResetScale]);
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


  return {
    cancelActiveDrawingInteraction,
    handleContainerKeyDown,
    handleContainerKeyUp,
    handleContainerPointerDown,
    handleContainerPointerMove,
    handleContainerPointerUp,
    handleContainerPointerLeave,
    handleContainerContextMenu,
    handleContainerDoubleClick,
    handleContainerClick,
  };
}
