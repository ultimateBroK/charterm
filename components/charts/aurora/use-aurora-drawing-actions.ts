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
  sanitizeDrawing,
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

export function useAuroraDrawingActions(props: ResolvedAuroraChartProps, rt: AuroraChartRuntime) {
  const {
    visibleBars,
    priceScale,
    onPriceScaleChange,
    symbol,
    timeframe,
  } = props;
  const {
    theme,
    isVi,
    isWebGLSupported,
    backgroundCanvasRef,
    glCanvasRef,
    primitivesCanvasRef,
    scalesCanvasRef,
    hudCanvasRef,
    bufferRef,
    viewportRef,
    kinematicsRef,
    dimensionsRef,
    backingDprRef,
    resolvedExtraRightBars,
    effectivePriceScale,
    setLocalPriceScale,
    announceStatus,
    drawFrameRef,
    drawingsRef,
    hideAllDrawingsRef,
    setHideAllDrawings,
    setDrawings,
    setDrawingHistory,
    setDrawingRedoHistory,
    selectedDrawingId,
    setSelectedDrawingId,
    selectedDrawingIdRef,
    hoveredDrawingRef,
    activeDragDrawingRef,
    pendingDragCommitRef,
    draggingHandleRef,
    draftRef,
    measurePreviewRef,
    drawingHistory,
    drawingRedoHistory,
    magnetModeRef,
    setMagnetMode,
    activeToolRef,
  } = rt;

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

  const commitDrawings = useCallback(
    (nextDrawings: ChartDrawing[], msg: string, nextSelectedId?: string | null) => {
      setDrawingHistory((h) => [...h.slice(-29), drawingsRef.current]);
      setDrawingRedoHistory([]);
      setDrawings(nextDrawings);
      if (nextSelectedId !== undefined) {
        setSelectedDrawingId(nextSelectedId);
      }
      announceStatus(msg);
    },
    [announceStatus],
  );

  const pushDrawing = useCallback(
    (nextDrawing: ChartDrawing, msg: string) => {
      if (hideAllDrawingsRef.current) {
        setHideAllDrawings(false);
      }
      commitDrawings([...drawingsRef.current, nextDrawing], msg, nextDrawing.id);
    },
    [commitDrawings],
  );

  const handleUndoDrawing = useCallback(() => {
    if (drawingHistory.length === 0) return;
    const prev = drawingHistory[drawingHistory.length - 1]!;
    hoveredDrawingRef.current = null;
    setDrawingRedoHistory((r) => [...r.slice(-29), drawingsRef.current]);
    setDrawingHistory((h) => h.slice(0, -1));
    setDrawings(prev);
    setSelectedDrawingId(null);
    announceStatus(isVi ? "Đã hoàn tác hình vẽ" : "Undid drawing change");
  }, [announceStatus, drawingHistory, isVi]);

  const handleRedoDrawing = useCallback(() => {
    if (drawingRedoHistory.length === 0) return;
    const next = drawingRedoHistory[drawingRedoHistory.length - 1]!;
    hoveredDrawingRef.current = null;
    setDrawingHistory((h) => [...h.slice(-29), drawingsRef.current]);
    setDrawingRedoHistory((r) => r.slice(0, -1));
    setDrawings(next);
    setSelectedDrawingId(null);
    announceStatus(isVi ? "Đã làm lại hình vẽ" : "Redid drawing change");
  }, [announceStatus, drawingRedoHistory, isVi]);

  const handleUpdateDrawing = useCallback(
    (targetId: string, patch: Partial<ChartDrawing>, msg?: string) => {
      const current = drawingsRef.current;
      if (!current.some((d) => d.id === targetId)) return;
      const next = current.map((d) => (d.id === targetId ? { ...d, ...patch } : d));
      if (patch.visible === false && selectedDrawingIdRef.current === targetId) {
        hoveredDrawingRef.current = null;
        commitDrawings(next, msg ?? (isVi ? "Đã ẩn hình vẽ" : "Drawing hidden"), null);
        return;
      }
      commitDrawings(next, msg ?? (isVi ? "Đã cập nhật hình vẽ" : "Drawing updated"));
    },
    [commitDrawings, isVi],
  );

  const handleUpdateSelectedDrawing = useCallback(
    (patch: Partial<ChartDrawing>) => {
      if (!selectedDrawingId) return;
      handleUpdateDrawing(selectedDrawingId, patch);
    },
    [handleUpdateDrawing, selectedDrawingId],
  );

  const handleCloneDrawing = useCallback(
    (targetId?: string) => {
      const id = targetId ?? selectedDrawingIdRef.current;
      if (!id) return;
      const target = drawingsRef.current.find((d) => d.id === id);
      if (!target) return;
      const vp = viewportRef.current;
      const layout = bufferRef.current.getLayout();
      const barStep = layout.times.length >= 2 ? getEstimatedBarStep(layout.times) : 60;
      const priceSpan = vp ? Math.abs(vp.priceRange.max - vp.priceRange.min) : Math.abs(target.p1) * 0.01;
      const cloned = cloneChartDrawing(target, barStep * 2, priceSpan * 0.02);
      pushDrawing(cloned, isVi ? "Đã nhân bản hình vẽ" : "Drawing cloned");
    },
    [isVi, pushDrawing],
  );

  const handleReorderDrawing = useCallback(
    (targetId: string, direction: "front" | "back") => {
      const current = drawingsRef.current;
      const idx = current.findIndex((d) => d.id === targetId);
      if (idx === -1) return;
      const item = current[idx]!;
      const rest = [...current.slice(0, idx), ...current.slice(idx + 1)];
      const next = direction === "front" ? [...rest, item] : [item, ...rest];
      commitDrawings(
        next,
        direction === "front"
          ? (isVi ? "Đã đưa hình lên trên" : "Brought drawing to front")
          : (isVi ? "Đã đưa hình xuống dưới" : "Sent drawing to back"),
      );
    },
    [commitDrawings, isVi],
  );

  const handleToggleHideAllDrawings = useCallback(() => {
    const next = !hideAllDrawingsRef.current;
    if (next) {
      hoveredDrawingRef.current = null;
      setSelectedDrawingId(null);
    }
    setHideAllDrawings(next);
    announceStatus(
      next
        ? (isVi ? "Đã ẩn tất cả hình vẽ" : "All drawings hidden")
        : (isVi ? "Đã hiện lại hình vẽ" : "Drawings visible"),
    );
  }, [announceStatus, isVi, setHideAllDrawings]);

  const handleDeleteSelectedDrawing = useCallback(() => {
    if (!selectedDrawingId) return;
    hoveredDrawingRef.current = null;
    commitDrawings(
      drawingsRef.current.filter((d) => d.id !== selectedDrawingId),
      isVi ? "Đã xóa hình vẽ" : "Drawing deleted",
      null,
    );
  }, [commitDrawings, isVi, selectedDrawingId]);

  const handleClearDrawings = useCallback(() => {
    if (drawingsRef.current.length === 0) return;
    hoveredDrawingRef.current = null;
    activeDragDrawingRef.current = null;
    pendingDragCommitRef.current = null;
    draggingHandleRef.current = null;
    kinematicsRef.current?.setEdgePanVelocity(0);
    draftRef.current = null;
    measurePreviewRef.current = null;
    commitDrawings([], isVi ? "Đã xóa toàn bộ hình vẽ" : "Cleared all drawings", null);
  }, [commitDrawings, isVi]);

  const handleCycleMagnet = useCallback(() => {
    const prev = magnetModeRef.current;
    const next: MagnetMode = prev === "off" ? "weak" : prev === "weak" ? "strong" : "off";
    setMagnetMode(next);
    announceStatus(`Hút nến OHLC: ${next}`);
  }, [announceStatus, setMagnetMode]);

  const handleSelectAndFocusDrawing = useCallback(
    (targetId: string) => {
      const target = drawingsRef.current.find((d) => d.id === targetId);
      if (!target) return;
      if (target.visible === false) {
        const next = drawingsRef.current.map((d) =>
          d.id === targetId ? { ...d, visible: true } : d,
        );
        commitDrawings(next, isVi ? "Đã hiện & chọn hình vẽ" : "Revealed & selected drawing", targetId);
      } else {
        setSelectedDrawingId(targetId);
      }
      if (hideAllDrawingsRef.current) {
        setHideAllDrawings(false);
      }
      const ctrl = kinematicsRef.current;
      const vp = viewportRef.current;
      const layout = bufferRef.current.getLayout();
      if (ctrl && vp && layout.count > 0) {
        const allTimes = [
          target.t1,
          ...(target.t2 != null ? [target.t2] : []),
          ...(target.points ? target.points.map((p) => p.time) : []),
        ];
        const minT = Math.min(...allTimes);
        const maxT = Math.max(...allTimes);
        const l1 = timeToLogical(minT, layout.times);
        const l2 = timeToLogical(maxT, layout.times);
        const curRange = ctrl.getLogicalRange();
        if (l2 < curRange.from || l1 > curRange.to) {
          const span = Math.max(20, curRange.to - curRange.from);
          const center = (l1 + l2) / 2;
          ctrl.setRange({ from: center - span / 2, to: center + span / 2 }, false);
        }
      }
    },
    [commitDrawings, isVi],
  );

  const handleImportDrawings = useCallback(
    (rawJson: string): { ok: boolean; count: number } => {
      try {
        const parsed = JSON.parse(rawJson);
        if (!Array.isArray(parsed)) return { ok: false, count: 0 };
        const imported: ChartDrawing[] = [];
        for (const item of parsed) {
          const sanitized = sanitizeDrawing(item);
          if (sanitized) {
            imported.push({
              ...sanitized,
              id: `${sanitized.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            });
          }
        }
        if (imported.length === 0) return { ok: false, count: 0 };
        if (hideAllDrawingsRef.current) {
          setHideAllDrawings(false);
        }
        commitDrawings(
          [...drawingsRef.current, ...imported],
          isVi ? `Đã nhập ${imported.length} hình vẽ` : `Imported ${imported.length} drawings`,
          imported[imported.length - 1]!.id,
        );
        return { ok: true, count: imported.length };
      } catch {
        return { ok: false, count: 0 };
      }
    },
    [commitDrawings, isVi],
  );

  const handleExportDrawings = useCallback(async (): Promise<boolean> => {
    const payload = JSON.stringify(drawingsRef.current, null, 2);
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(payload);
        announceStatus(
          isVi
            ? `Đã sao chép JSON (${drawingsRef.current.length} hình vẽ)`
            : `Copied ${drawingsRef.current.length} drawings JSON`,
        );
        return true;
      }
    } catch {
      /* fallback to download */
    }
    try {
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(symbol || "aurora").toLowerCase()}-drawings.json`;
      a.click();
      URL.revokeObjectURL(url);
      announceStatus(isVi ? "Đã tải xuống JSON hình vẽ" : "Downloaded drawings JSON");
      return true;
    } catch {
      return false;
    }
  }, [announceStatus, isVi, symbol]);

  return {
    handleResetScale,
    handleJumpToLive,
    handleResetAutoYOnly,
    captureSnapshotCanvas,
    handleDownloadSnapshot,
    handleCopySnapshot,
    commitDrawings,
    pushDrawing,
    handleUndoDrawing,
    handleRedoDrawing,
    handleUpdateDrawing,
    handleUpdateSelectedDrawing,
    handleCloneDrawing,
    handleReorderDrawing,
    handleToggleHideAllDrawings,
    handleDeleteSelectedDrawing,
    handleClearDrawings,
    handleCycleMagnet,
    handleSelectAndFocusDrawing,
    handleImportDrawings,
    handleExportDrawings,
  };
}

export type AuroraDrawingActions = ReturnType<typeof useAuroraDrawingActions>;
