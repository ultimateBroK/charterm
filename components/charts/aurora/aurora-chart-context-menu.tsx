"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/panelui/button";
import { FROSTED_POPOVER_SURFACE } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import type { PriceScaleConfig } from "@auroragl/core";
import type { ChartDrawing, DrawingHit } from "@auroragl/core";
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
  Trash2Icon,
  UnlockIcon,
} from "lucide-react";

export type ChartContextMenuState = {
  x: number;
  y: number;
  clientX?: number;
  clientY?: number;
  chartRect?: { left: number; top: number; width: number; height: number };
  price: number | null;
  timeSec: number | null;
  barIndex: number;
  drawingId?: string | null;
};

export function clampContextMenuPosition(params: {
  anchorX: number;
  anchorY: number;
  menuWidth: number;
  menuHeight: number;
  bounds: { left: number; top: number; width: number; height: number };
  viewport?: { width: number; height: number };
  margin?: number;
}): { left: number; top: number; maxWidth: number; maxHeight: number } {
  const m = params.margin ?? 8;
  const safeLeft = Math.max(m, params.bounds.left + m);
  const safeTop = Math.max(m, params.bounds.top + m);
  const rawRight = params.bounds.left + params.bounds.width - m;
  const rawBottom = params.bounds.top + params.bounds.height - m;
  const safeRight = params.viewport ? Math.min(rawRight, params.viewport.width - m) : rawRight;
  const safeBottom = params.viewport ? Math.min(rawBottom, params.viewport.height - m) : rawBottom;
  const maxWidth = Math.max(180, safeRight - safeLeft);
  const maxHeight = Math.max(160, safeBottom - safeTop);
  const w = Math.min(params.menuWidth, maxWidth);
  const h = Math.min(params.menuHeight, maxHeight);

  let left = params.anchorX;
  if (left + w > safeRight) {
    left = params.anchorX - w;
  }
  left = Math.max(safeLeft, Math.min(left, Math.max(safeLeft, safeRight - w)));

  let top = params.anchorY;
  if (top + h > safeBottom) {
    top = params.anchorY - h;
  }
  top = Math.max(safeTop, Math.min(top, Math.max(safeTop, safeBottom - h)));

  return { left, top, maxWidth, maxHeight };
}

export type AuroraChartContextMenuProps = {
  contextMenu: ChartContextMenuState | null;
  onClose: () => void;
  drawings: ChartDrawing[];
  decimals: number;
  isVi: boolean;
  onReplayFromTime?: (timeSec: number, barIndex: number) => void;
  handleUpdateDrawing: (id: string, patch: Partial<ChartDrawing>, statusMsg?: string) => void;
  handleUpdateDrawings?: (ids: ReadonlyArray<string>, patch: Partial<ChartDrawing>, statusMsg?: string) => void;
  handleCloneDrawing: (id?: string) => void;
  handleReorderDrawing: (id: string, direction: "front" | "back") => void;
  handleReorderSelectedDrawings?: (direction: "front" | "back") => void;
  handleDeleteSelectedDrawing?: () => void;
  selectedDrawingIds?: string[];
  handleToggleHideAllDrawings: () => void;
  setSelectedDrawingId: (id: string | null) => void;
  commitDrawings: (next: ChartDrawing[], msg: string, nextSelectedId?: string | string[] | null) => void;
  setActiveTool: (tool: "horizontal" | "cursor") => void;
  handleUndoDrawing: () => void;
  handleRedoDrawing: () => void;
  canUndo: boolean;
  canRedo: boolean;
  handleJumpToLive: () => void;
  handleResetScale: () => void;
  handleResetAutoYOnly: () => void;
  isManualYScale: boolean;
  effectivePriceScale: PriceScaleConfig;
  updatePriceScale: (patch: Partial<PriceScaleConfig>) => void;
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
    handleUpdateDrawings,
    handleCloneDrawing,
    handleReorderDrawing,
    handleReorderSelectedDrawings,
    handleDeleteSelectedDrawing,
    selectedDrawingIds,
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

  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{
    left: number;
    top: number;
    maxWidth: number;
    maxHeight: number;
  } | null>(null);

  useLayoutEffect(() => {
    if (!contextMenu) {
      setMenuPos(null);
      return;
    }
    const el = menuRef.current;
    const menuWidth = el?.offsetWidth || 232;
    const menuHeight = el?.offsetHeight || 380;
    const bounds = contextMenu.chartRect ?? {
      left: 0,
      top: 0,
      width: dimensions.width || 640,
      height: dimensions.height || 480,
    };
    const anchorX = contextMenu.clientX ?? bounds.left + contextMenu.x;
    const anchorY = contextMenu.clientY ?? bounds.top + contextMenu.y;
    const viewport =
      typeof window !== "undefined"
        ? { width: window.innerWidth, height: window.innerHeight }
        : undefined;
    setMenuPos(
      clampContextMenuPosition({
        anchorX,
        anchorY,
        menuWidth,
        menuHeight,
        bounds,
        viewport,
      }),
    );
  }, [contextMenu, dimensions.width, dimensions.height, drawings.length, onReplayFromTime]);

  useEffect(() => {
    if (!contextMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [contextMenu, onClose]);

  const fallbackLeft = contextMenu?.clientX ?? contextMenu?.x ?? 8;
  const fallbackTop = contextMenu?.clientY ?? contextMenu?.y ?? 8;

  const menuNode = contextMenu ? (
          <div
            ref={menuRef}
            role="menu"
            aria-label={isVi ? "Menu tùy chọn biểu đồ" : "Chart context menu"}
            className={cn(
              "z-50 flex w-58 flex-col overflow-y-auto rounded-xl p-1 text-xs origin-top-left animate-[charterm-panel-enter_140ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
              contextMenu.chartRect ? "fixed" : "absolute",
              FROSTED_POPOVER_SURFACE,
              "bg-popover/78 dark:bg-popover/68 backdrop-blur-xl backdrop-saturate-150 shadow-xl",
            )}
            style={{
              left: menuPos?.left ?? fallbackLeft,
              top: menuPos?.top ?? fallbackTop,
              maxWidth: menuPos?.maxWidth,
              maxHeight: menuPos?.maxHeight,
            }}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            {(() => {
              const multiIds =
                selectedDrawingIds &&
                selectedDrawingIds.length > 1 &&
                (!contextMenu.drawingId || selectedDrawingIds.includes(contextMenu.drawingId))
                  ? selectedDrawingIds
                  : null;
              if (multiIds) {
                const multiSet = new Set(multiIds);
                const multiDrawings = drawings.filter((d) => multiSet.has(d.id));
                if (multiDrawings.length > 1) {
                  const allLocked = multiDrawings.every((d) => Boolean(d.locked));
                  const count = multiDrawings.length;
                  return (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          handleCloneDrawing();
                          onClose();
                        }}
                        className="h-auto w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                      >
                        <span className="inline-flex items-center gap-2">
                          <CopyIcon className="size-3.5 text-muted-foreground" />
                          <span>{isVi ? `Nhân bản ${count} hình vẽ` : `Clone ${count} drawings`}</span>
                        </span>
                        <kbd className="rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">⌘D</kbd>
                      </Button>
                      {handleUpdateDrawings && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            handleUpdateDrawings(
                              multiIds,
                              { locked: !allLocked },
                              !allLocked
                                ? (isVi ? `Đã khóa ${count} hình vẽ` : `Locked ${count} drawings`)
                                : (isVi ? `Đã mở khóa ${count} hình vẽ` : `Unlocked ${count} drawings`),
                            );
                            onClose();
                          }}
                          className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                        >
                          {allLocked ? (
                            <UnlockIcon className="size-3.5 text-warn" />
                          ) : (
                            <LockIcon className="size-3.5 text-muted-foreground" />
                          )}
                          <span>
                            {allLocked
                              ? (isVi ? `Mở khóa ${count} hình vẽ` : `Unlock ${count} drawings`)
                              : (isVi ? `Khóa ${count} hình vẽ` : `Lock ${count} drawings`)}
                          </span>
                        </Button>
                      )}
                      {handleReorderSelectedDrawings && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              handleReorderSelectedDrawings("front");
                              onClose();
                            }}
                            className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                          >
                            <ArrowUpToLineIcon className="size-3.5 text-muted-foreground" />
                            <span>{isVi ? `Đưa ${count} hình lên trên cùng` : `Bring ${count} to front`}</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              handleReorderSelectedDrawings("back");
                              onClose();
                            }}
                            className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                          >
                            <ArrowDownToLineIcon className="size-3.5 text-muted-foreground" />
                            <span>{isVi ? `Đưa ${count} hình xuống dưới cùng` : `Send ${count} to back`}</span>
                          </Button>
                        </>
                      )}
                      {handleUpdateDrawings && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            handleUpdateDrawings(multiIds, { visible: false });
                            onClose();
                          }}
                          className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-foreground"
                        >
                          <EyeOffIcon className="size-3.5 text-muted-foreground" />
                          <span>{isVi ? `Ẩn ${count} hình vẽ` : `Hide ${count} drawings`}</span>
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (handleDeleteSelectedDrawing) {
                            handleDeleteSelectedDrawing();
                          } else {
                            hoveredDrawingRef.current = null;
                            commitDrawings(
                              drawings.filter((d) => !multiSet.has(d.id)),
                              isVi ? `Đã xóa ${count} hình vẽ` : `Deleted ${count} drawings`,
                              [],
                            );
                          }
                          onClose();
                        }}
                        className="h-auto w-full justify-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2Icon className="size-3.5" />
                        <span>{isVi ? `Xóa ${count} hình vẽ` : `Delete ${count} drawings`}</span>
                      </Button>
                      <div className="mx-1 my-1 h-px bg-border" role="separator" />
                    </>
                  );
                }
              }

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
  ) : null;

  if (!menuNode) return null;
  if (typeof document !== "undefined") {
    return createPortal(menuNode, document.body);
  }
  return menuNode;
}
