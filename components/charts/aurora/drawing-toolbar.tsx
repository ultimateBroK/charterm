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
import { useI18n } from "@/lib/i18n";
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
  /** When true, host chart header renders Measure/Draw toggles so no floating triggers cover the canvas. */
  hideFloatingTriggers?: boolean;
}

const TOOLS: Array<{
  id: ChartDrawingTool;
  labelVi: string;
  labelEn: string;
  shortcut?: string;
  Icon: React.ComponentType<{ className?: string }>;
  iconClass?: string;
}> = [
  { id: "cursor", labelVi: "Con trỏ (Pan / Zoom)", labelEn: "Cursor (Pan / Zoom)", shortcut: "Esc", Icon: MousePointer2Icon },
  { id: "measure", labelVi: "Thước đo giá & nến (Shift+Kéo)", labelEn: "Measure price & bars (Shift+Drag)", shortcut: "Shift", Icon: RulerIcon, iconClass: "text-info" },
  { id: "trendline", labelVi: "Đường xu hướng (Shift khóa góc 45°)", labelEn: "Trendline (Shift 45° lock)", Icon: TrendingUpIcon },
  { id: "ray", labelVi: "Tia xu hướng (Ray kéo dài)", labelEn: "Trend Ray (extended)", Icon: SlashIcon },
  { id: "horizontal", labelVi: "Đường ngang (Key Level)", labelEn: "Horizontal Line (Key Level)", Icon: MinusIcon, iconClass: "text-warn" },
  { id: "fvg_box", labelVi: "Vùng FVG / OB (CE 50%)", labelEn: "FVG / OB Zone (50% CE)", Icon: SquareIcon, iconClass: "text-info" },
  { id: "position_long", labelVi: "Kế hoạch Long (R:R)", labelEn: "Long Position (R:R)", Icon: ArrowUpRightIcon, iconClass: "text-bull" },
  { id: "position_short", labelVi: "Kế hoạch Short (R:R)", labelEn: "Short Position (R:R)", Icon: ArrowDownRightIcon, iconClass: "text-bear" },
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
  hideFloatingTriggers = false,
}: AuroraDrawingToolbarProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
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

  const magnetLabel =
    magnetMode === "strong"
      ? isVi
        ? "Mạnh"
        : "Strong"
      : magnetMode === "weak"
        ? isVi
          ? "Nhẹ"
          : "Weak"
        : isVi
          ? "Tắt"
          : "Off";

  return (
    <>
      {/* Live region outside toolbar for screen reader status updates */}
      <p role="status" className="sr-only" aria-live="polite">
        {statusMessage}
      </p>

      {/* Standalone fallback trigger rail docked cleanly on middle-left edge (never over live right-side candles) */}
      {!hideFloatingTriggers && !isOpen && (
        <div
          data-slot="aurora-drawing-triggers"
          className="pointer-events-auto absolute left-2 top-1/2 -translate-y-1/2 z-[12] flex flex-col items-center gap-1 rounded-xl border border-border bg-popover/90 p-1 shadow-md backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => onSelectTool(activeTool === "measure" ? "cursor" : "measure")}
            aria-pressed={activeTool === "measure"}
            aria-label={isVi ? "Thước đo giá và nến (Shift+Kéo)" : "Measure price & bars (Shift+Drag)"}
            title={isVi ? "Thước đo giá & nến (hoặc giữ Shift + Kéo chuột)" : "Measure price & bars (or hold Shift + Drag)"}
            className={cn(
              "inline-flex size-7 pointer-coarse:size-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation",
              activeTool === "measure"
                ? "border-info/55 bg-info/15 text-info font-semibold"
                : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            <RulerIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only">{isVi ? "Đo" : "Measure"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleOpen}
            aria-pressed={isOpen}
            aria-label={isVi ? "Công cụ vẽ biểu đồ (Alt+D)" : "Chart drawing tools (Alt+D)"}
            title={isVi ? "Công cụ vẽ & đo đạc biểu đồ (Alt+D)" : "Drawing & measurement tools (Alt+D)"}
            className={cn(
              "relative inline-flex size-7 pointer-coarse:size-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation",
              activeTool !== "cursor"
                ? "border-primary/50 bg-primary/15 text-primary font-semibold"
                : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            <PenToolIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only">{isVi ? "Vẽ" : "Draw"}</span>
            {drawingCount > 0 && (
              <span className="absolute -right-1 -top-1 flex size-3.5 items-center justify-center rounded-full bg-primary text-[9px] font-mono font-bold tabular-nums text-primary-foreground">
                {drawingCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Selected Drawing Quick Action Pill */}
      {selectedDrawingId && (
        <div className="pointer-events-auto absolute left-1/2 top-10 z-[15] -translate-x-1/2 flex items-center gap-1.5 rounded-lg border border-border bg-popover/95 px-2.5 py-1 text-[11px] font-mono shadow-md backdrop-blur-md">
          <span className="text-muted-foreground">
            {isVi ? "Đã chọn hình vẽ" : "Drawing selected"}
          </span>
          <button
            type="button"
            onClick={onDeleteSelected}
            aria-label={isVi ? "Xóa hình vẽ đã chọn (Delete)" : "Delete selected drawing (Delete)"}
            title={isVi ? "Xóa hình vẽ đã chọn (Delete / Backspace)" : "Delete selected drawing (Delete / Backspace)"}
            className="inline-flex min-h-6 min-w-6 items-center gap-1 rounded border border-bear/40 bg-bear/15 px-1.5 py-0.5 text-[10px] font-semibold text-bear hover:bg-bear/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Trash2Icon className="size-3" aria-hidden="true" />
            <span>{isVi ? "Xóa" : "Delete"}</span>
          </button>
        </div>
      )}

      {/* Collapsible Vertical Left Rail (Desktop) / Compact Bottom-Center Rail (Mobile) */}
      {isOpen && (
        <div
          ref={toolbarRef}
          role="toolbar"
          aria-label={isVi ? "Thanh công cụ vẽ biểu đồ" : "Chart drawing toolbar"}
          aria-orientation="vertical"
          {...({ focusgroup: "toolbar wrap block" } as Record<string, string>)}
          className={cn(
            "pointer-events-auto absolute z-[14] flex items-center gap-1 rounded-xl border border-border bg-popover/95 p-1 shadow-lg backdrop-blur-md",
            "bottom-9 left-1/2 -translate-x-1/2 flex-row max-w-[calc(100%-1rem)] overflow-x-auto scrollbar-none",
            "sm:bottom-auto sm:left-2.5 sm:top-1/2 sm:-translate-x-0 sm:-translate-y-1/2 sm:flex-col sm:max-w-none",
          )}
        >
          <div
            role="group"
            aria-label={isVi ? "Công cụ vẽ" : "Drawing tools"}
            className="flex flex-row sm:flex-col items-center gap-0.5"
          >
            {TOOLS.map((tool) => {
              const Icon = tool.Icon;
              const isPressed = activeTool === tool.id;
              const label = isVi ? tool.labelVi : tool.labelEn;
              return (
                <button
                  key={tool.id}
                  type="button"
                  aria-pressed={isPressed}
                  aria-label={label}
                  title={tool.shortcut ? `${label} [${tool.shortcut}]` : label}
                  onClick={() => onSelectTool(tool.id)}
                  className={cn(
                    "inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation",
                    isPressed
                      ? "border-primary/55 bg-primary/18 text-primary shadow-xs"
                      : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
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
            className="h-4 w-px sm:h-px sm:w-5 bg-border shrink-0"
          />

          <div
            role="group"
            aria-label={isVi ? "Hút nến và lịch sử" : "Magnet and history"}
            className="flex flex-row sm:flex-col items-center gap-0.5"
          >
            <button
              type="button"
              aria-pressed={magnetMode !== "off"}
              aria-label={
                isVi
                  ? `Chế độ hút nến OHLC: ${magnetLabel}`
                  : `OHLC Magnet mode: ${magnetLabel}`
              }
              title={
                isVi
                  ? `Hút nến OHLC: ${magnetLabel} (Alt+M · giữ Ctrl để hút mạnh)`
                  : `OHLC Magnet: ${magnetLabel} (Alt+M · hold Ctrl for strong snap)`
              }
              onClick={onCycleMagnet}
              className={cn(
                "inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation",
                magnetMode === "strong"
                  ? "border-primary/55 bg-primary/18 text-primary"
                  : magnetMode === "weak"
                    ? "border-info/55 bg-info/15 text-info"
                    : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <MagnetIcon className="size-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-disabled={!canUndo}
              aria-label={isVi ? "Hoàn tác nét vẽ (Ctrl+Z)" : "Undo drawing (Ctrl+Z)"}
              title={isVi ? "Hoàn tác (Ctrl+Z)" : "Undo (Ctrl+Z)"}
              onClick={() => {
                if (canUndo) onUndo();
              }}
              className={cn(
                "inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation",
                canUndo
                  ? "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  : "text-muted-foreground/35 cursor-not-allowed",
              )}
            >
              <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-disabled={!hasDrawings}
              aria-label={isVi ? "Xóa tất cả hình vẽ" : "Clear all drawings"}
              title={isVi ? "Xóa tất cả hình vẽ" : "Clear all drawings"}
              onClick={() => {
                if (hasDrawings) onClearDrawings();
              }}
              className={cn(
                "inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation",
                hasDrawings
                  ? "text-bear/80 hover:bg-bear/15 hover:text-bear"
                  : "text-muted-foreground/35 cursor-not-allowed",
              )}
            >
              <Trash2Icon className="size-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label={isVi ? "Đóng thanh công cụ vẽ" : "Close drawing toolbar"}
              title={isVi ? "Đóng thanh công cụ vẽ" : "Close drawing toolbar"}
              onClick={onToggleOpen}
              className="inline-flex min-h-7 min-w-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-lg border border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
});
