"use client";

import React, { memo, useEffect, useState } from "react";
import {
  ArrowDownRightIcon,
  ArrowRightToLineIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MagnetIcon,
  MinusIcon,
  MousePointer2Icon,
  PenToolIcon,
  PinIcon,
  RotateCcwIcon,
  RotateCwIcon,
  RulerIcon,
  SlashIcon,
  SquareIcon,
  TagIcon,
  Trash2Icon,
  TrendingUpIcon,
  UnlockIcon,
  XIcon,
} from "lucide-react";
import { AlertDialog } from "@/components/panelui/alert-dialog";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Toolbar } from "@/components/panelui/toolbar";
import { cn } from "@/lib/utils";
import { FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";
import { useI18n } from "@/lib/i18n";
import {
  DRAWING_COLOR_PRESETS,
  type ChartDrawing,
  type ChartDrawingTool,
  type DrawingLineStyle,
  type MagnetMode,
} from "./drawings";

export interface AuroraDrawingToolbarProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  activeTool: ChartDrawingTool;
  onSelectTool: (tool: ChartDrawingTool) => void;
  magnetMode: MagnetMode;
  onCycleMagnet: () => void;
  stayInDrawingMode?: boolean;
  onToggleStayInDrawingMode?: () => void;
  hideAllDrawings?: boolean;
  onToggleHideAllDrawings?: () => void;
  canUndo: boolean;
  onUndo: () => void;
  canRedo?: boolean;
  onRedo?: () => void;
  hasDrawings: boolean;
  onClearDrawings: () => void;
  selectedDrawingId: string | null;
  selectedDrawing?: ChartDrawing | null;
  onUpdateSelectedDrawing?: (patch: Partial<ChartDrawing>) => void;
  onCloneSelected?: () => void;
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

const STROKE_WIDTH_OPTIONS = [1, 2, 3] as const;
const LINE_STYLE_OPTIONS: DrawingLineStyle[] = ["solid", "dashed", "dotted"];

export const AuroraDrawingToolbar = memo(function AuroraDrawingToolbar({
  isOpen,
  onToggleOpen,
  activeTool,
  onSelectTool,
  magnetMode,
  onCycleMagnet,
  stayInDrawingMode = false,
  onToggleStayInDrawingMode,
  hideAllDrawings = false,
  onToggleHideAllDrawings,
  canUndo,
  onUndo,
  canRedo = false,
  onRedo,
  hasDrawings,
  onClearDrawings,
  selectedDrawingId,
  selectedDrawing = null,
  onUpdateSelectedDrawing,
  onCloneSelected,
  onDeleteSelected,
  drawingCount,
  statusMessage,
  hideFloatingTriggers = false,
}: AuroraDrawingToolbarProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const [editingLabel, setEditingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState("");

  useEffect(() => {
    setEditingLabel(false);
    setLabelDraft(selectedDrawing?.label ?? "");
  }, [selectedDrawingId, selectedDrawing?.label]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(min-width: 640px)");
    setIsDesktop(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const currentColor =
    selectedDrawing?.color ??
    (selectedDrawing?.type === "horizontal" ? "#fbbf24" : "#38bdf8");
  const currentWidth =
    selectedDrawing?.lineWidth ??
    (selectedDrawing?.type === "fvg_box" ? 1.25 : 1.75);
  const currentLineStyle: DrawingLineStyle = selectedDrawing?.lineStyle ?? "solid";
  const supportsStyle =
    selectedDrawing != null &&
    selectedDrawing.type !== "position_long" &&
    selectedDrawing.type !== "position_short";
  const supportsExtend =
    selectedDrawing != null &&
    (selectedDrawing.type === "trendline" ||
      selectedDrawing.type === "ray" ||
      selectedDrawing.type === "fvg_box");
  const isBoxDrawing = selectedDrawing?.type === "fvg_box";

  const cycleStrokeWidth = () => {
    if (!onUpdateSelectedDrawing) return;
    const rounded = Math.round(currentWidth);
    const idx = STROKE_WIDTH_OPTIONS.indexOf(rounded as (typeof STROKE_WIDTH_OPTIONS)[number]);
    const nextWidth = STROKE_WIDTH_OPTIONS[(idx + 1) % STROKE_WIDTH_OPTIONS.length]!;
    onUpdateSelectedDrawing({ lineWidth: nextWidth });
  };

  const cycleLineStyle = () => {
    if (!onUpdateSelectedDrawing) return;
    const idx = LINE_STYLE_OPTIONS.indexOf(currentLineStyle);
    const nextStyle = LINE_STYLE_OPTIONS[(idx + 1) % LINE_STYLE_OPTIONS.length]!;
    onUpdateSelectedDrawing({ lineStyle: nextStyle });
  };

  const commitLabel = () => {
    if (!onUpdateSelectedDrawing) return;
    const trimmed = labelDraft.trim();
    onUpdateSelectedDrawing({ label: trimmed || undefined });
    setEditingLabel(false);
  };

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

      {/* Selected Drawing Floating Quick-Action Bar */}
      {selectedDrawingId && (
        <div
          data-slot="aurora-drawing-quickbar"
          onPointerDown={(e) => e.stopPropagation()}
          className={cn(
            "pointer-events-auto absolute left-1/2 top-10 z-[15] -translate-x-1/2 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-mono",
            FROSTED_TOOLTIP_SURFACE,
          )}
        >
          <span className={selectedDrawing ? "sr-only" : "text-muted-foreground"}>
            {isVi ? "Đã chọn hình vẽ" : "Drawing selected"}
          </span>

          {selectedDrawing && onUpdateSelectedDrawing && (
            <>
              {supportsStyle && (
                <>
                  <div className="flex items-center gap-1 px-0.5" role="group" aria-label={isVi ? "Màu hình vẽ" : "Drawing color"}>
                    {DRAWING_COLOR_PRESETS.map((preset) => {
                      const active = currentColor.toLowerCase() === preset.toLowerCase();
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => onUpdateSelectedDrawing({ color: preset })}
                          aria-label={preset}
                          aria-pressed={active}
                          className={cn(
                            "size-3.5 rounded-full border transition-transform hover:scale-110",
                            active ? "border-foreground ring-1 ring-foreground/60 scale-110" : "border-foreground/20",
                          )}
                          style={{ backgroundColor: preset }}
                        />
                      );
                    })}
                  </div>

                  <div className="mx-0.5 h-3.5 w-px bg-border" />

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={cycleStrokeWidth}
                    title={isVi ? "Độ dày nét" : "Stroke width"}
                    aria-label={isVi ? "Đổi độ dày nét" : "Cycle stroke width"}
                    className="h-5 px-1.5 text-[10px] tabular-nums text-foreground"
                  >
                    {Math.round(currentWidth)}px
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={cycleLineStyle}
                    title={isVi ? `Kiểu nét: ${currentLineStyle}` : `Line style: ${currentLineStyle}`}
                    aria-label={isVi ? "Đổi kiểu nét" : "Cycle line style"}
                    className="h-5 px-1.5 text-[10px] text-foreground"
                  >
                    {currentLineStyle === "solid" ? "—" : currentLineStyle === "dashed" ? "- -" : "···"}
                  </Button>
                </>
              )}

              {supportsExtend && (
                <Button
                  type="button"
                  variant={selectedDrawing.extendRight ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() =>
                    onUpdateSelectedDrawing({ extendRight: !selectedDrawing.extendRight })
                  }
                  aria-pressed={Boolean(selectedDrawing.extendRight)}
                  title={isVi ? "Kéo dài sang phải" : "Extend right"}
                  className="h-5 gap-1 px-1.5 text-[10px]"
                >
                  <ArrowRightToLineIcon className="size-3" aria-hidden="true" />
                  <span className="hidden sm:inline">{isVi ? "Kéo dài" : "Extend"}</span>
                </Button>
              )}

              {isBoxDrawing && (
                <Button
                  type="button"
                  variant={selectedDrawing.showMidline !== false ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() =>
                    onUpdateSelectedDrawing({
                      showMidline: selectedDrawing.showMidline === false,
                    })
                  }
                  aria-pressed={selectedDrawing.showMidline !== false}
                  title={isVi ? "Bật/tắt đường trung bình CE 50%" : "Toggle CE 50% midline"}
                  className="h-5 px-1.5 text-[10px]"
                >
                  CE 50%
                </Button>
              )}

              {editingLabel ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitLabel();
                  }}
                  className="flex items-center gap-1"
                >
                  <Input
                    value={labelDraft}
                    onChange={(e) => setLabelDraft(e.target.value)}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === "Escape") {
                        setEditingLabel(false);
                        setLabelDraft(selectedDrawing.label ?? "");
                      }
                    }}
                    placeholder={isVi ? "Nhãn..." : "Label..."}
                    autoFocus
                    className="h-5 w-24 px-1.5 py-0 text-[10px] font-mono"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="xs"
                    aria-label={isVi ? "Lưu nhãn" : "Save label"}
                    className="h-5 w-5 p-0"
                  >
                    <CheckIcon className="size-3" aria-hidden="true" />
                  </Button>
                </form>
              ) : (
                <Button
                  type="button"
                  variant={selectedDrawing.label ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() => {
                    setLabelDraft(selectedDrawing.label ?? "");
                    setEditingLabel(true);
                  }}
                  title={isVi ? "Sửa nhãn chữ" : "Edit label"}
                  aria-label={isVi ? "Sửa nhãn chữ" : "Edit label"}
                  className="h-5 gap-1 px-1.5 text-[10px]"
                >
                  <TagIcon className="size-3" aria-hidden="true" />
                </Button>
              )}

              <div className="mx-0.5 h-3.5 w-px bg-border" />

              {onCloneSelected && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={onCloneSelected}
                  title={isVi ? "Nhân bản (Ctrl+D)" : "Clone (Ctrl+D)"}
                  aria-label={isVi ? "Nhân bản hình vẽ (Ctrl+D)" : "Clone drawing (Ctrl+D)"}
                  className="h-5 w-5 p-0"
                >
                  <CopyIcon className="size-3" aria-hidden="true" />
                </Button>
              )}

              <Button
                type="button"
                variant={selectedDrawing.locked ? "secondary" : "ghost"}
                size="xs"
                onClick={() =>
                  onUpdateSelectedDrawing({ locked: !selectedDrawing.locked })
                }
                aria-pressed={Boolean(selectedDrawing.locked)}
                title={selectedDrawing.locked ? (isVi ? "Mở khóa" : "Unlock") : (isVi ? "Khóa vị trí" : "Lock position")}
                aria-label={selectedDrawing.locked ? (isVi ? "Mở khóa hình vẽ" : "Unlock drawing") : (isVi ? "Khóa hình vẽ" : "Lock drawing")}
                className={cn("h-5 w-5 p-0", selectedDrawing.locked && "text-warn")}
              >
                {selectedDrawing.locked ? (
                  <LockIcon className="size-3" aria-hidden="true" />
                ) : (
                  <UnlockIcon className="size-3" aria-hidden="true" />
                )}
              </Button>
            </>
          )}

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
            "pointer-events-auto absolute z-[14] animate-[charterm-panel-enter_160ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
            "bottom-9 left-1/2 -translate-x-1/2 max-w-[calc(100%-1rem)]",
            "sm:bottom-auto sm:left-2.5 sm:top-1/2 sm:-translate-x-0 sm:-translate-y-1/2 sm:max-w-none",
          )}
        >
          <Toolbar
            variant="floating"
            size="sm"
            orientation={isDesktop ? "vertical" : "horizontal"}
            aria-label={isVi ? "Thanh công cụ vẽ biểu đồ" : "Chart drawing toolbar"}
            className="overflow-x-auto scrollbar-none"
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

          {onToggleStayInDrawingMode && (
            <Toolbar.Button
              label={
                isVi
                  ? "Giữ chế độ vẽ liên tục"
                  : "Stay in drawing mode"
              }
              aria-pressed={stayInDrawingMode}
              onClick={onToggleStayInDrawingMode}
              className={cn(stayInDrawingMode && "bg-primary/18 text-primary")}
            >
              <PinIcon aria-hidden="true" />
            </Toolbar.Button>
          )}

          {onToggleHideAllDrawings && (
            <Toolbar.Button
              label={
                isVi
                  ? hideAllDrawings
                    ? "Hiện tất cả hình vẽ (Alt+H)"
                    : "Ẩn tất cả hình vẽ (Alt+H)"
                  : hideAllDrawings
                    ? "Show all drawings (Alt+H)"
                    : "Hide all drawings (Alt+H)"
              }
              aria-pressed={hideAllDrawings}
              onClick={onToggleHideAllDrawings}
              className={cn(hideAllDrawings && "bg-warn/18 text-warn")}
            >
              {hideAllDrawings ? (
                <EyeOffIcon aria-hidden="true" />
              ) : (
                <EyeIcon aria-hidden="true" />
              )}
            </Toolbar.Button>
          )}

          <Toolbar.Button
            label={isVi ? "Hoàn tác (Ctrl+Z)" : "Undo (Ctrl+Z)"}
            disabled={!canUndo}
            onClick={() => {
              if (canUndo) onUndo();
            }}
          >
            <RotateCcwIcon aria-hidden="true" />
          </Toolbar.Button>

          {onRedo && (
            <Toolbar.Button
              label={isVi ? "Làm lại (Ctrl+Shift+Z)" : "Redo (Ctrl+Shift+Z)"}
              disabled={!canRedo}
              onClick={() => {
                if (canRedo) onRedo();
              }}
            >
              <RotateCwIcon aria-hidden="true" />
            </Toolbar.Button>
          )}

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
