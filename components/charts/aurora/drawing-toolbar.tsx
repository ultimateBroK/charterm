"use client";

import React, { memo, useEffect, useRef } from "react";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  MagnetIcon,
  MinusIcon,
  MousePointer2Icon,
  PenToolIcon,
  RotateCcwIcon,
  RulerIcon,
  SlashIcon,
  SquareIcon,
  Trash2Icon,
  TrendingUpIcon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChartDrawingTool, MagnetMode } from "./drawings";

export interface AuroraDrawingToolbarProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  activeTool: ChartDrawingTool;
  onSelectTool: (tool: ChartDrawingTool) => void;
  magnetMode: MagnetMode;
  onCycleMagnet: () => void;
  canUndo: boolean;
  onUndo: () => void;
  hasDrawings: boolean;
  onClearDrawings: () => void;
  selectedDrawingId: string | null;
  onDeleteSelected: () => void;
  drawingCount: number;
  statusMessage: string;
}

const TOOLS: Array<{
  id: ChartDrawingTool;
  label: string;
  shortcut?: string;
  Icon: React.ComponentType<{ className?: string }>;
  iconClass?: string;
}> = [
  { id: "cursor", label: "Con trỏ (Pan / Zoom)", shortcut: "Esc", Icon: MousePointer2Icon },
  { id: "measure", label: "Thước đo giá & nến (Shift+Drag)", shortcut: "Shift", Icon: RulerIcon, iconClass: "text-sky-400" },
  { id: "trendline", label: "Đường xu hướng (Shift khóa góc 45°)", Icon: TrendingUpIcon },
  { id: "ray", label: "Tia xu hướng (Ray kéo dài)", Icon: SlashIcon },
  { id: "horizontal", label: "Đường ngang (Key Level)", Icon: MinusIcon, iconClass: "text-amber-400" },
  { id: "fvg_box", label: "Vùng FVG / OB (CE 50%)", Icon: SquareIcon, iconClass: "text-cyan-400" },
  { id: "position_long", label: "Kế hoạch Long (R:R)", Icon: ArrowUpRightIcon, iconClass: "text-emerald-400" },
  { id: "position_short", label: "Kế hoạch Short (R:R)", Icon: ArrowDownRightIcon, iconClass: "text-rose-400" },
];

export const AuroraDrawingToolbar = memo(function AuroraDrawingToolbar({
  isOpen,
  onToggleOpen,
  activeTool,
  onSelectTool,
  magnetMode,
  onCycleMagnet,
  canUndo,
  onUndo,
  hasDrawings,
  onClearDrawings,
  selectedDrawingId,
  onDeleteSelected,
  drawingCount,
  statusMessage,
}: AuroraDrawingToolbarProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);

  // Roving tabindex fallback only when native focusgroup is unsupported
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar || !isOpen) return;
    if (typeof HTMLElement !== "undefined" && "focusGroup" in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>("button:not([data-skip-roving])"));

    const items = getItems();
    items.forEach((btn, idx) => {
      btn.tabIndex = idx === 0 ? 0 : -1;
    });

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.tagName !== "BUTTON") return;
      getItems().forEach((btn) => {
        btn.tabIndex = btn === target ? 0 : -1;
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const list = getItems();
      const current = list.indexOf(document.activeElement as HTMLButtonElement);
      if (current < 0) return;

      const isVertical = window.matchMedia("(min-width: 640px)").matches;
      let delta = 0;
      if (isVertical) {
        if (e.key === "ArrowDown") delta = 1;
        else if (e.key === "ArrowUp") delta = -1;
      } else {
        if (e.key === "ArrowRight") delta = 1;
        else if (e.key === "ArrowLeft") delta = -1;
      }

      if (e.key === "Home") {
        e.preventDefault();
        list[0]?.focus();
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        list[list.length - 1]?.focus();
        return;
      }
      if (delta !== 0) {
        e.preventDefault();
        const nextIdx = (current + delta + list.length) % list.length;
        list[nextIdx]?.focus();
      }
    };

    bar.addEventListener("focusin", onFocusIn);
    bar.addEventListener("keydown", onKeyDown);
    return () => {
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      {/* Live region outside toolbar for screen reader status updates */}
      <p role="status" className="sr-only" aria-live="polite">
        {statusMessage}
      </p>

      {/* Compact Top-Right Trigger Pill (sits cleanly left of Price Scale, above MtfHud) */}
      <div className="pointer-events-auto absolute right-[68px] top-1.5 z-[12] flex items-center gap-1 sm:right-[74px] sm:top-2">
        <button
          type="button"
          onClick={() => onSelectTool(activeTool === "measure" ? "cursor" : "measure")}
          aria-pressed={activeTool === "measure"}
          aria-label="Thước đo giá và nến (Shift+Drag)"
          title="Thước đo giá & nến (hoặc giữ Shift + Kéo chuột)"
          className={cn(
            "inline-flex min-h-6 min-w-6 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center gap-1 rounded-md border px-1.5 font-mono text-[10px] backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation",
            activeTool === "measure"
              ? "border-sky-500/60 bg-sky-500/20 text-sky-400 font-semibold shadow-xs"
              : "border-border/50 dark:border-white/[0.08] bg-background/80 dark:bg-black/75 text-muted-foreground hover:text-foreground",
          )}
        >
          <RulerIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">Đo</span>
        </button>

        <button
          type="button"
          onClick={onToggleOpen}
          aria-pressed={isOpen}
          aria-label="Công cụ vẽ biểu đồ (Alt+D)"
          title="Công cụ vẽ & đo đạc biểu đồ (Alt+D)"
          className={cn(
            "inline-flex min-h-6 min-w-6 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center gap-1.5 rounded-md border px-2 font-mono text-[10px] backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation",
            isOpen || activeTool !== "cursor"
              ? "border-primary/50 bg-primary/18 text-primary font-semibold shadow-xs"
              : "border-border/50 dark:border-white/[0.08] bg-background/80 dark:bg-black/75 text-muted-foreground hover:text-foreground",
          )}
        >
          <PenToolIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Vẽ</span>
          {drawingCount > 0 && (
            <span className="rounded bg-primary/20 px-1 text-[9px] tabular-nums text-primary">
              {drawingCount}
            </span>
          )}
        </button>
      </div>

      {/* Selected Drawing Quick Action Pill */}
      {selectedDrawingId && (
        <div className="pointer-events-auto absolute left-1/2 top-10 z-[15] -translate-x-1/2 flex items-center gap-1.5 rounded-lg border border-border/60 dark:border-white/[0.12] bg-background/95 dark:bg-black/90 px-2.5 py-1 text-[11px] font-mono shadow-lg backdrop-blur-md">
          <span className="text-muted-foreground">Đã chọn hình vẽ</span>
          <button
            type="button"
            onClick={onDeleteSelected}
            aria-label="Xóa hình vẽ đã chọn (Delete)"
            title="Xóa hình vẽ đã chọn (Delete / Backspace)"
            className="inline-flex min-h-6 min-w-6 items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-400 hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Trash2Icon className="size-3" aria-hidden="true" />
            <span>Xóa</span>
          </button>
        </div>
      )}

      {/* Collapsible Vertical Left Rail (Desktop) / Compact Bottom-Center Rail (Mobile) */}
      {isOpen && (
        <div
          ref={toolbarRef}
          role="toolbar"
          aria-label="Thanh công cụ vẽ biểu đồ"
          aria-orientation="vertical"
          {...({ focusgroup: "toolbar wrap block" } as Record<string, string>)}
          className={cn(
            "pointer-events-auto absolute z-[14] flex items-center gap-1 rounded-xl border border-border/60 dark:border-white/[0.1] bg-background/92 dark:bg-black/88 p-1 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-xl",
            "bottom-9 left-1/2 -translate-x-1/2 flex-row max-w-[calc(100%-1rem)] overflow-x-auto scrollbar-none",
            "sm:bottom-auto sm:left-2.5 sm:top-1/2 sm:-translate-x-0 sm:-translate-y-1/2 sm:flex-col sm:max-w-none",
          )}
        >
          <div role="group" aria-label="Công cụ vẽ" className="flex flex-row sm:flex-col items-center gap-0.5">
            {TOOLS.map((tool) => {
              const Icon = tool.Icon;
              const isPressed = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  aria-pressed={isPressed}
                  aria-label={tool.label}
                  title={tool.shortcut ? `${tool.label} [${tool.shortcut}]` : tool.label}
                  onClick={() => onSelectTool(tool.id)}
                  className={cn(
                    "inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation",
                    isPressed
                      ? "border-primary/60 bg-primary/20 text-primary shadow-xs"
                      : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                  )}
                >
                  <Icon className={cn("size-3.5", !isPressed && tool.iconClass)} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <span
            role="separator"
            aria-orientation="horizontal"
            className="h-4 w-px sm:h-px sm:w-5 bg-border/60 dark:bg-white/[0.1] shrink-0"
          />

          <div role="group" aria-label="Hút nến và lịch sử" className="flex flex-row sm:flex-col items-center gap-0.5">
            <button
              type="button"
              aria-pressed={magnetMode !== "off"}
              aria-label={`Chế độ hút nến OHLC: ${magnetMode}`}
              title={`Hút nến OHLC: ${magnetMode.toUpperCase()} (Alt+M · giữ Ctrl để hút mạnh)`}
              onClick={onCycleMagnet}
              className={cn(
                "inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation",
                magnetMode === "strong"
                  ? "border-purple-500/50 bg-purple-500/20 text-purple-400"
                  : magnetMode === "weak"
                    ? "border-sky-500/50 bg-sky-500/20 text-sky-400"
                    : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <MagnetIcon className="size-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-disabled={!canUndo}
              aria-label="Hoàn tác nét vẽ (Ctrl+Z)"
              title="Hoàn tác (Ctrl+Z)"
              onClick={() => {
                if (canUndo) onUndo();
              }}
              className={cn(
                "inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation",
                canUndo
                  ? "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  : "text-muted-foreground/35 cursor-not-allowed",
              )}
            >
              <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-disabled={!hasDrawings}
              aria-label="Xóa tất cả hình vẽ"
              title="Xóa tất cả hình vẽ"
              onClick={() => {
                if (hasDrawings) onClearDrawings();
              }}
              className={cn(
                "inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation",
                hasDrawings
                  ? "text-rose-400/80 hover:bg-rose-500/15 hover:text-rose-400"
                  : "text-muted-foreground/35 cursor-not-allowed",
              )}
            >
              <Trash2Icon className="size-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Đóng thanh công cụ vẽ"
              title="Đóng thanh công cụ vẽ"
              onClick={onToggleOpen}
              className="inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
});
