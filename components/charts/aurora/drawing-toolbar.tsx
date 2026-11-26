"use client";

import React, { memo, useEffect, useState } from "react";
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
import { AlertDialog } from "@/components/panelui/alert-dialog";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Toolbar } from "@/components/panelui/toolbar";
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
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(min-width: 640px)");
    setIsDesktop(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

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

      {/* Standalone fallback trigger rail docked cleanly on middle-left edge */}
      {!hideFloatingTriggers && !isOpen && (
        <div
          data-slot="aurora-drawing-triggers"
          className="pointer-events-auto absolute left-2 top-1/2 -translate-y-1/2 z-[12]"
        >
          <Toolbar
            variant="floating"
            size="sm"
            orientation="vertical"
            aria-label={isVi ? "Mở công cụ vẽ" : "Drawing triggers"}
            className="backdrop-blur-md"
          >
            <Toolbar.Button
              label={isVi ? "Thước đo giá và nến (Shift+Kéo)" : "Measure price & bars (Shift+Drag)"}
              onClick={() => onSelectTool(activeTool === "measure" ? "cursor" : "measure")}
              aria-pressed={activeTool === "measure"}
              className={cn(
                activeTool === "measure" && "bg-info/15 text-info",
              )}
            >
              <RulerIcon aria-hidden="true" />
              <span className="sr-only">{isVi ? "Đo" : "Measure"}</span>
            </Toolbar.Button>

            <Toolbar.Button
              label={isVi ? "Công cụ vẽ biểu đồ (Alt+D)" : "Chart drawing tools (Alt+D)"}
              onClick={onToggleOpen}
              aria-pressed={isOpen}
              className={cn(
                "relative",
                activeTool !== "cursor" && "bg-primary/15 text-primary",
              )}
            >
              <PenToolIcon aria-hidden="true" />
              <span className="sr-only">{isVi ? "Vẽ" : "Draw"}</span>
              {drawingCount > 0 && (
                <Badge
                  variant="default"
                  size="sm"
                  className="absolute -right-1 -top-1 size-3.5 p-0 justify-center rounded-full text-[9px] font-mono"
                >
                  {drawingCount}
                </Badge>
              )}
            </Toolbar.Button>
          </Toolbar>
        </div>
      )}

      {/* Selected Drawing Quick Action Pill */}
      {selectedDrawingId && (
        <div className="pointer-events-auto absolute left-1/2 top-10 z-[15] -translate-x-1/2 flex items-center gap-1.5 rounded-lg border border-border bg-popover/95 px-2.5 py-1 text-[11px] font-mono shadow-md backdrop-blur-md">
          <span className="text-muted-foreground">
            {isVi ? "Đã chọn hình vẽ" : "Drawing selected"}
          </span>
          <Button
            type="button"
            variant="destructive"
            size="xs"
            onClick={onDeleteSelected}
            aria-label={isVi ? "Xóa hình vẽ đã chọn (Delete)" : "Delete selected drawing (Delete)"}
            title={isVi ? "Xóa hình vẽ đã chọn (Delete / Backspace)" : "Delete selected drawing (Delete / Backspace)"}
            className="h-5 gap-1 px-1.5 text-[10px]"
          >
            <Trash2Icon className="size-3" aria-hidden="true" />
            <span>{isVi ? "Xóa" : "Delete"}</span>
          </Button>
        </div>
      )}

      {/* Collapsible Vertical Left Rail (Desktop) / Compact Bottom-Center Rail (Mobile) */}
      {isOpen && (
        <div
          className={cn(
            "pointer-events-auto absolute z-[14] animate-[charterm-panel-enter_160ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none",
            "bottom-9 left-1/2 -translate-x-1/2 max-w-[calc(100%-1rem)]",
            "sm:bottom-auto sm:left-2.5 sm:top-1/2 sm:-translate-x-0 sm:-translate-y-1/2 sm:max-w-none",
          )}
        >
          <Toolbar
            variant="floating"
            size="sm"
            orientation={isDesktop ? "vertical" : "horizontal"}
            aria-label={isVi ? "Thanh công cụ vẽ biểu đồ" : "Chart drawing toolbar"}
            className="bg-popover/95 overflow-x-auto scrollbar-none"
          >
          <Toolbar.Group
            value={activeTool}
            onValueChange={(next) => onSelectTool(next as ChartDrawingTool)}
            aria-label={isVi ? "Công cụ vẽ" : "Drawing tools"}
          >
            {TOOLS.map((tool) => {
              const Icon = tool.Icon;
              const label = isVi ? tool.labelVi : tool.labelEn;
              const isSelected = activeTool === tool.id;
              return (
                <Toolbar.Tool
                  key={tool.id}
                  value={tool.id}
                  label={label}
                  shortcut={tool.shortcut}
                >
                  <Icon className={cn(!isSelected && tool.iconClass)} aria-hidden="true" />
                </Toolbar.Tool>
              );
            })}
          </Toolbar.Group>

          <Toolbar.Separator />

          <Toolbar.Button
            label={
              isVi
                ? `Hút nến OHLC: ${magnetLabel} (Alt+M · giữ Ctrl)`
                : `OHLC Magnet: ${magnetLabel} (Alt+M · hold Ctrl)`
            }
            aria-pressed={magnetMode !== "off"}
            onClick={onCycleMagnet}
            className={cn(
              magnetMode === "strong"
                ? "bg-primary/18 text-primary"
                : magnetMode === "weak"
                  ? "bg-info/15 text-info"
                  : undefined,
            )}
          >
            <MagnetIcon aria-hidden="true" />
          </Toolbar.Button>

          <Toolbar.Button
            label={isVi ? "Hoàn tác (Ctrl+Z)" : "Undo (Ctrl+Z)"}
            disabled={!canUndo}
            onClick={() => {
              if (canUndo) onUndo();
            }}
          >
            <RotateCcwIcon aria-hidden="true" />
          </Toolbar.Button>

          <Toolbar.Button
            label={isVi ? "Xóa tất cả hình vẽ" : "Clear all drawings"}
            disabled={!hasDrawings}
            onClick={() => {
              if (hasDrawings) setConfirmClearOpen(true);
            }}
            className={hasDrawings ? "text-bear/85 hover:bg-bear/15 hover:text-bear" : undefined}
          >
            <Trash2Icon aria-hidden="true" />
          </Toolbar.Button>

          <Toolbar.Button
            label={isVi ? "Đóng thanh công cụ vẽ" : "Close drawing toolbar"}
            onClick={onToggleOpen}
          >
            <XIcon aria-hidden="true" />
          </Toolbar.Button>
        </Toolbar>
        </div>
      )}

      {/* Confirmation AlertDialog before clearing all chart drawings */}
      <AlertDialog open={confirmClearOpen} onOpenChange={setConfirmClearOpen}>
        <AlertDialog.Content tone="destructive" size="sm">
          <AlertDialog.Media>
            <Trash2Icon />
          </AlertDialog.Media>
          <AlertDialog.Title>
            {isVi ? "Xóa tất cả hình vẽ?" : "Clear all drawings?"}
          </AlertDialog.Title>
          <AlertDialog.Description>
            {isVi
              ? `Thao tác này sẽ xóa ${drawingCount} hình vẽ phân tích trên biểu đồ hiện tại.`
              : `This will remove ${drawingCount} chart drawing${drawingCount === 1 ? "" : "s"} from the current chart.`}
          </AlertDialog.Description>
          <AlertDialog.Footer>
            <AlertDialog.Cancel>{isVi ? "Hủy" : "Cancel"}</AlertDialog.Cancel>
            <AlertDialog.Action
              color="destructive"
              onClick={() => {
                onClearDrawings();
                setConfirmClearOpen(false);
              }}
            >
              {isVi ? "Xóa tất cả" : "Clear all"}
            </AlertDialog.Action>
          </AlertDialog.Footer>
        </AlertDialog.Content>
      </AlertDialog>
    </>
  );
});
