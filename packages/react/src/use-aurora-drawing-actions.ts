"use client";

import { useCallback } from "react";
import { getEstimatedBarStep, timeToLogical } from "@auroragl/core";
import {
  cloneChartDrawing,
  sanitizeDrawing,
  type ChartDrawing,
  type MagnetMode,
} from "@auroragl/core";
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
    selectedDrawingIdsRef,
    setSelectedDrawingIds,
    hoveredDrawingRef,
    activeDragDrawingRef,
    activeDragDrawingsRef,
    marqueeSelectionRef,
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
    (nextDrawings: ChartDrawing[], msg: string, nextSelected?: string | string[] | null) => {
      setDrawingHistory((h) => [...h.slice(-29), drawingsRef.current]);
      setDrawingRedoHistory([]);
      setDrawings(nextDrawings);
      if (nextSelected !== undefined) {
        if (Array.isArray(nextSelected)) {
          setSelectedDrawingIds(nextSelected);
        } else {
          setSelectedDrawingId(nextSelected);
        }
      }
      announceStatus(msg);
    },
    [announceStatus, setSelectedDrawingId, setSelectedDrawingIds],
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
  }, [announceStatus, drawingHistory, isVi, setSelectedDrawingId]);

  const handleRedoDrawing = useCallback(() => {
    if (drawingRedoHistory.length === 0) return;
    const next = drawingRedoHistory[drawingRedoHistory.length - 1]!;
    hoveredDrawingRef.current = null;
    setDrawingHistory((h) => [...h.slice(-29), drawingsRef.current]);
    setDrawingRedoHistory((r) => r.slice(0, -1));
    setDrawings(next);
    setSelectedDrawingId(null);
    announceStatus(isVi ? "Đã làm lại hình vẽ" : "Redid drawing change");
  }, [announceStatus, drawingRedoHistory, isVi, setSelectedDrawingId]);

  const filterPatchForDrawing = useCallback(
    (drawing: ChartDrawing, patch: Partial<ChartDrawing>): Partial<ChartDrawing> => {
      const next: Partial<ChartDrawing> = {};
      const supportsStyle = drawing.type !== "position_long" && drawing.type !== "position_short";
      const supportsExtendLeft =
        drawing.type === "trendline" ||
        drawing.type === "ray" ||
        drawing.type === "arrow" ||
        drawing.type === "channel" ||
        drawing.type === "fvg_box" ||
        drawing.type === "rect" ||
        drawing.type === "fib_retracement";
      const supportsExtendRight =
        supportsExtendLeft || drawing.type === "position_long" || drawing.type === "position_short";
      const supportsMidline =
        drawing.type === "fvg_box" || drawing.type === "rect" || drawing.type === "channel";
      const supportsFill = supportsMidline || drawing.type === "fib_retracement";

      for (const [k, v] of Object.entries(patch) as Array<[keyof ChartDrawing, unknown]>) {
        if ((k === "color" || k === "lineWidth" || k === "lineStyle") && !supportsStyle) continue;
        if (k === "extendLeft" && !supportsExtendLeft) continue;
        if (k === "extendRight" && !supportsExtendRight) continue;
        if (k === "showMidline" && !supportsMidline) continue;
        if (k === "fillOpacity" && !supportsFill) continue;
        if (k === "arrowEnd" && drawing.type !== "path") continue;
        if ((k === "fontSize" || k === "showBg") && drawing.type !== "text") continue;
        (next as Record<string, unknown>)[k] = v;
      }
      return next;
    },
    [],
  );

  const handleUpdateDrawings = useCallback(
    (targetIds: ReadonlyArray<string>, patch: Partial<ChartDrawing>, msg?: string) => {
      if (targetIds.length === 0) return;
      const targetSet = new Set(targetIds);
      const current = drawingsRef.current;
      let changed = false;
      const next = current.map((d) => {
        if (!targetSet.has(d.id)) return d;
        const filtered = filterPatchForDrawing(d, patch);
        if (Object.keys(filtered).length === 0) return d;
        changed = true;
        return { ...d, ...filtered };
      });
      if (!changed) return;

      const count = targetIds.length;
      if (patch.visible === false) {
        hoveredDrawingRef.current = null;
        const remainingSelected = selectedDrawingIdsRef.current.filter((id) => !targetSet.has(id));
        const defaultHiddenMsg =
          count > 1
            ? isVi ? `Đã ẩn ${count} hình vẽ` : `Hidden ${count} drawings`
            : isVi ? "Đã ẩn hình vẽ" : "Drawing hidden";
        commitDrawings(next, msg ?? defaultHiddenMsg, remainingSelected);
        return;
      }
      const defaultMsg =
        count > 1
          ? isVi ? `Đã cập nhật ${count} hình vẽ` : `Updated ${count} drawings`
          : isVi ? "Đã cập nhật hình vẽ" : "Drawing updated";
      commitDrawings(next, msg ?? defaultMsg);
    },
    [commitDrawings, filterPatchForDrawing, isVi],
  );

  const handleUpdateDrawing = useCallback(
    (targetId: string, patch: Partial<ChartDrawing>, msg?: string) => {
      handleUpdateDrawings([targetId], patch, msg);
    },
    [handleUpdateDrawings],
  );

  const handleUpdateSelectedDrawing = useCallback(
    (patch: Partial<ChartDrawing>) => {
      const ids = selectedDrawingIdsRef.current;
      if (ids.length === 0) return;
      handleUpdateDrawings(ids, patch);
    },
    [handleUpdateDrawings],
  );

  const handleCloneDrawing = useCallback(
    (targetId?: string) => {
      const ids = targetId ? [targetId] : selectedDrawingIdsRef.current;
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const targets = drawingsRef.current.filter((d) => idSet.has(d.id));
      if (targets.length === 0) return;
      const vp = viewportRef.current;
      const layout = bufferRef.current.getLayout();
      const barStep = layout.times.length >= 2 ? getEstimatedBarStep(layout.times) : 60;
      const first = targets[0]!;
      const priceSpan = vp ? Math.abs(vp.priceRange.max - vp.priceRange.min) : Math.abs(first.p1) * 0.01;
      const clones = targets.map((t) => cloneChartDrawing(t, barStep * 2, priceSpan * 0.02));
      if (hideAllDrawingsRef.current) {
        setHideAllDrawings(false);
      }
      const msg =
        clones.length > 1
          ? isVi ? `Đã nhân bản ${clones.length} hình vẽ` : `Cloned ${clones.length} drawings`
          : isVi ? "Đã nhân bản hình vẽ" : "Drawing cloned";
      commitDrawings(
        [...drawingsRef.current, ...clones],
        msg,
        clones.map((c) => c.id),
      );
    },
    [commitDrawings, isVi, setHideAllDrawings],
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

  const handleReorderSelectedDrawings = useCallback(
    (direction: "front" | "back") => {
      const ids = selectedDrawingIdsRef.current;
      if (ids.length === 0) return;
      if (ids.length === 1) {
        handleReorderDrawing(ids[0]!, direction);
        return;
      }
      const idSet = new Set(ids);
      const current = drawingsRef.current;
      const selected = current.filter((d) => idSet.has(d.id));
      if (selected.length === 0) return;
      const rest = current.filter((d) => !idSet.has(d.id));
      const next = direction === "front" ? [...rest, ...selected] : [...selected, ...rest];
      commitDrawings(
        next,
        direction === "front"
          ? (isVi ? `Đã đưa ${selected.length} hình lên trên` : `Brought ${selected.length} drawings to front`)
          : (isVi ? `Đã đưa ${selected.length} hình xuống dưới` : `Sent ${selected.length} drawings to back`),
      );
    },
    [commitDrawings, handleReorderDrawing, isVi],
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
  }, [announceStatus, isVi, setHideAllDrawings, setSelectedDrawingId]);

  const handleDeleteSelectedDrawing = useCallback(() => {
    const ids = selectedDrawingIdsRef.current;
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    hoveredDrawingRef.current = null;
    commitDrawings(
      drawingsRef.current.filter((d) => !idSet.has(d.id)),
      ids.length > 1
        ? (isVi ? `Đã xóa ${ids.length} hình vẽ` : `Deleted ${ids.length} drawings`)
        : (isVi ? "Đã xóa hình vẽ" : "Drawing deleted"),
      [],
    );
  }, [commitDrawings, isVi]);

  const handleClearDrawings = useCallback(() => {
    if (drawingsRef.current.length === 0) return;
    hoveredDrawingRef.current = null;
    activeDragDrawingRef.current = null;
    activeDragDrawingsRef.current = null;
    marqueeSelectionRef.current = null;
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
    (targetId: string, toggle = false) => {
      const target = drawingsRef.current.find((d) => d.id === targetId);
      if (!target) return;
      if (toggle) {
        const cur = selectedDrawingIdsRef.current;
        const nextIds = cur.includes(targetId)
          ? cur.filter((id) => id !== targetId)
          : [...cur, targetId];
        if (target.visible === false && nextIds.includes(targetId)) {
          const next = drawingsRef.current.map((d) =>
            d.id === targetId ? { ...d, visible: true } : d,
          );
          commitDrawings(next, isVi ? "Đã hiện & chọn hình vẽ" : "Revealed & selected drawing", nextIds);
        } else {
          setSelectedDrawingIds(nextIds);
        }
        if (hideAllDrawingsRef.current) {
          setHideAllDrawings(false);
        }
        return;
      }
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
    [commitDrawings, isVi, setHideAllDrawings, setSelectedDrawingId, setSelectedDrawingIds],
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
    handleUpdateDrawings,
    handleUpdateSelectedDrawing,
    handleCloneDrawing,
    handleReorderDrawing,
    handleReorderSelectedDrawings,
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
