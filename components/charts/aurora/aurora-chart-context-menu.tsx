"use client";

import { Button } from "@/components/panelui/button";
import { FROSTED_POPOVER_SURFACE } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import type { TradingPriceScaleConfig } from "@/lib/charts/types";
import type { ChartDrawing, DrawingHit } from "./drawings";
import {
  ArrowDownToLineIcon,
  ArrowUpToLineIcon,
  CameraIcon,
  CheckIcon,
  ChevronsRightIcon,
  CopyIcon,
  EyeOffIcon,
  HistoryIcon,
  LockIcon,
  RotateCcwIcon,
  RotateCwIcon,
  Trash2Icon,
  UnlockIcon,
} from "lucide-react";

export type AuroraChartContextMenuProps = {
  contextMenu: {
    x: number;
    y: number;
    price: number | null;
    timeSec: number | null;
    barIndex: number;
    drawingId?: string | null;
  } | null;
  onClose: () => void;
  drawings: ChartDrawing[];
  decimals: number;
  isVi: boolean;
  onReplayFromTime?: (timeSec: number, barIndex: number) => void;
  handleUpdateDrawing: (id: string, patch: Partial<ChartDrawing>, statusMsg?: string) => void;
  handleCloneDrawing: (id: string) => void;
  handleReorderDrawing: (id: string, direction: "front" | "back") => void;
  handleToggleHideAllDrawings: () => void;
  setSelectedDrawingId: (id: string | null) => void;
  commitDrawings: (next: ChartDrawing[], msg: string, nextSelectedId?: string | null) => void;
  setActiveTool: (tool: "horizontal" | "cursor") => void;
  handleUndoDrawing: () => void;
  handleRedoDrawing: () => void;
  canUndo: boolean;
  canRedo: boolean;
  handleJumpToLive: () => void;
  handleResetScale: () => void;
  handleResetAutoYOnly: () => void;
  isManualYScale: boolean;
  effectivePriceScale: TradingPriceScaleConfig;
  updatePriceScale: (patch: Partial<TradingPriceScaleConfig>) => void;
  hoveredDrawingRef: { current: DrawingHit | null };
  handleCopySnapshot: () => Promise<void>;
  handleDownloadSnapshot: () => void;
  handleClearDrawings: () => void;
  announceStatus: (msg: string) => void;
  scheduleHudDraw: () => void;
  dimensions: { width: number; height: number };
};

export function AuroraChartContextMenu(props: AuroraChartContextMenuProps) {
  const {
    contextMenu,
    onClose,
    drawings,
    decimals,
    isVi,
    onReplayFromTime,
    handleUpdateDrawing,
    handleCloneDrawing,
    handleReorderDrawing,
    handleToggleHideAllDrawings,
    setSelectedDrawingId,
    commitDrawings,
    setActiveTool,
    handleUndoDrawing,
    handleRedoDrawing,
    canUndo,
    canRedo,
    handleJumpToLive,
    handleResetScale,
    handleResetAutoYOnly,
    isManualYScale,
    effectivePriceScale,
    updatePriceScale,
    hoveredDrawingRef,
    handleCopySnapshot,
    handleDownloadSnapshot,
    handleClearDrawings,
    announceStatus,
    scheduleHudDraw,
    dimensions,
  } = props;

  return (
    <>
        {contextMenu && (
          <div
            role="menu"
            aria-label={isVi ? "Menu tùy chọn biểu đồ" : "Chart context menu"}
            className={cn("absolute z-[30] flex w-56 flex-col rounded-xl p-1 text-xs", FROSTED_POPOVER_SURFACE)}
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const ctxDrawing = contextMenu.drawingId
                ? drawings.find((d) => d.id === contextMenu.drawingId) ?? null
                : null;
              if (!ctxDrawing) return null;
              return (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleCloneDrawing(ctxDrawing.id);
                      onClose();
                    }}
                    className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CopyIcon className="size-3.5 text-muted-foreground" />
                      <span>{isVi ? "Nhân bản hình vẽ" : "Clone drawing"}</span>
                    </span>
                    <kbd className="rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">⌘D</kbd>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleUpdateDrawing(
                        ctxDrawing.id,
                        { locked: !ctxDrawing.locked },
                        !ctxDrawing.locked
                          ? (isVi ? "Đã khóa hình vẽ" : "Drawing locked")
                          : (isVi ? "Đã mở khóa hình vẽ" : "Drawing unlocked"),
                      );
                      onClose();
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    {ctxDrawing.locked ? (
                      <UnlockIcon className="size-3.5 text-warn" />
                    ) : (
                      <LockIcon className="size-3.5 text-muted-foreground" />
                    )}
                    <span>
                      {ctxDrawing.locked
                        ? (isVi ? "Mở khóa hình vẽ" : "Unlock drawing")
                        : (isVi ? "Khóa hình vẽ" : "Lock drawing")}
                    </span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleReorderDrawing(ctxDrawing.id, "front");
                      onClose();
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    <ArrowUpToLineIcon className="size-3.5 text-muted-foreground" />
                    <span>{isVi ? "Đưa lên trên cùng" : "Bring to front"}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleReorderDrawing(ctxDrawing.id, "back");
                      onClose();
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    <ArrowDownToLineIcon className="size-3.5 text-muted-foreground" />
                    <span>{isVi ? "Đưa xuống dưới cùng" : "Send to back"}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleUpdateDrawing(ctxDrawing.id, { visible: false });
                      onClose();
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                  >
                    <EyeOffIcon className="size-3.5 text-muted-foreground" />
                    <span>{isVi ? "Ẩn hình vẽ này" : "Hide drawing"}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      hoveredDrawingRef.current = null;
                      commitDrawings(
                        drawings.filter((d) => d.id !== ctxDrawing.id),
                        isVi ? "Đã xóa hình vẽ" : "Drawing deleted",
                        null,
                      );
                      onClose();
                    }}
                    className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2Icon className="size-3.5" />
                    <span>{isVi ? "Xóa hình vẽ" : "Delete drawing"}</span>
                  </Button>
                  <div className="mx-1 my-1 h-px bg-border" role="separator" />
                </>
              );
            })()}
            {contextMenu.price !== null && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    void navigator.clipboard.writeText(contextMenu.price!.toFixed(decimals));
                    announceStatus(
                      isVi
                        ? `Đã sao chép giá ${contextMenu.price!.toFixed(decimals)}`
                        : `Copied price ${contextMenu.price!.toFixed(decimals)}`,
                    );
                  }
                  onClose();
                }}
                className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
              >
                <CopyIcon className="size-3.5 text-muted-foreground" />
                <span>{isVi ? "Sao chép" : "Copy"} {contextMenu.price.toFixed(decimals)}</span>
              </Button>
            )}
            {onReplayFromTime && contextMenu.timeSec != null && contextMenu.barIndex >= 1 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onReplayFromTime(contextMenu.timeSec!, contextMenu.barIndex);
                  onClose();
                  announceStatus(
                    isVi
                      ? "Đã kích hoạt tua nến từ vị trí chọn"
                      : "Bar replay started from selected candle",
                  );
                }}
                className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-warn"
              >
                <HistoryIcon className="size-3.5" />
                <span>{isVi ? "Tua nến từ đây (Replay)" : "Replay from here"}</span>
              </Button>
            )}
            <div className="mx-1 my-1 h-px bg-border" role="separator" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                handleResetAutoYOnly();
                onClose();
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <RotateCcwIcon className="size-3.5 text-muted-foreground" />
                <span>{isVi ? "Tự động trục giá" : "Auto Price Scale"}</span>
              </span>
              {!isManualYScale && <CheckIcon className="size-3.5 text-primary" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const nextMode = effectivePriceScale.mode === "logarithmic" ? "normal" : "logarithmic";
                updatePriceScale({ mode: nextMode });
                onClose();
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span>{isVi ? "Thang đo Logarit (Log)" : "Logarithmic (Log)"}</span>
              {effectivePriceScale.mode === "logarithmic" && <CheckIcon className="size-3.5 text-primary" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const nextMode = effectivePriceScale.mode === "percentage" ? "normal" : "percentage";
                updatePriceScale({ mode: nextMode });
                onClose();
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span>{isVi ? "Phần trăm (%)" : "Percentage (%)"}</span>
              {effectivePriceScale.mode === "percentage" && <CheckIcon className="size-3.5 text-primary" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                updatePriceScale({ invertScale: !effectivePriceScale.invertScale });
                onClose();
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span>{isVi ? "Đảo ngược trục giá" : "Invert Price Scale"}</span>
              {effectivePriceScale.invertScale && <CheckIcon className="size-3.5 text-primary" />}
            </Button>
            <div className="mx-1 my-1 h-px bg-border" role="separator" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                handleJumpToLive();
                onClose();
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <ChevronsRightIcon className="size-3.5 text-muted-foreground" />
                <span>{isVi ? "Về nến mới nhất" : "Jump to Latest"}</span>
              </span>
              <kbd className="rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">G</kbd>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                handleResetScale();
                onClose();
              }}
              className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <RotateCcwIcon className="size-3.5 text-muted-foreground" />
                <span>{isVi ? "Đặt lại góc nhìn" : "Reset View"}</span>
              </span>
              <kbd className="rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">R</kbd>
            </Button>
            <div className="mx-1 my-1 h-px bg-border" role="separator" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onClose();
                void handleCopySnapshot();
              }}
              className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <CopyIcon className="size-3.5 text-muted-foreground" />
              <span>{isVi ? "Sao chép ảnh (PNG)" : "Copy Snapshot (PNG)"}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onClose();
                handleDownloadSnapshot();
              }}
              className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
            >
              <CameraIcon className="size-3.5 text-muted-foreground" />
              <span>{isVi ? "Lưu ảnh (PNG)" : "Save Snapshot (PNG)"}</span>
            </Button>
            {drawings.length > 0 && (
              <>
                <div className="mx-1 my-1 h-px bg-border" role="separator" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    handleClearDrawings();
                    onClose();
                  }}
                  className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2Icon className="size-3.5" />
                  <span>{isVi ? `Xóa hình vẽ (${drawings.length})` : `Clear drawings (${drawings.length})`}</span>
                </Button>
              </>
            )}
          </div>
        )}
    </>
  );
}
