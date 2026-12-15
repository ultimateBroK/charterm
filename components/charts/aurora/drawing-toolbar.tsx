"use client";

import React, { memo, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlignHorizontalSpaceAroundIcon,
  ArrowDownRightIcon,
  ArrowLeftToLineIcon,
  ArrowRightToLineIcon,
  ArrowUpRightIcon,
  BrushIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  GitCommitHorizontalIcon,
  LayersIcon,
  LockIcon,
  MagnetIcon,
  MinusIcon,
  MousePointer2Icon,
  MoveUpRightIcon,
  PenToolIcon,
  PercentIcon,
  PinIcon,
  RotateCcwIcon,
  RotateCwIcon,
  RulerIcon,
  SeparatorVerticalIcon,
  SlashIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  TagIcon,
  Trash2Icon,
  TrendingUpIcon,
  TypeIcon,
  UnlockIcon,
  WaypointsIcon,
  XIcon,
} from "lucide-react";
import { AlertDialog } from "@/components/panelui/alert-dialog";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Toolbar } from "@/components/panelui/toolbar";
import { cn } from "@/lib/utils";
import { FROSTED_POPOVER_SURFACE, FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";
import { useI18n } from "@/lib/i18n";
import {
  getDrawingColorPresets,
  resolveDrawingDisplayColor,
  type ChartDrawing,
  type ChartDrawingTool,
  type DrawingLineStyle,
  type MagnetMode,
} from "./drawings";
import {
  DrawingObjectManagerPopover,
  DrawingPropertiesPopover,
} from "./drawing-inspector-popovers";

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
  isDark?: boolean;
  decimals?: number;
  defaultColor?: string | null;
  onDefaultColorChange?: (color: string | null) => void;
  selectedDrawingId: string | null;
  selectedDrawing?: ChartDrawing | null;
  allDrawings?: ChartDrawing[];
  autoEditLabelId?: string | null;
  onClearAutoEditLabelId?: () => void;
  onSelectDrawingFromManager?: (id: string) => void;
  onUpdateDrawingById?: (id: string, patch: Partial<ChartDrawing>) => void;
  onReorderDrawing?: (id: string, dir: "front" | "back") => void;
  onDeleteDrawingById?: (id: string) => void;
  onExportDrawings?: () => Promise<boolean>;
  onImportDrawings?: (rawJson: string) => { ok: boolean; count: number };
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
  { id: "trendline", labelVi: "Đường xu hướng (Alt+T · Shift 45°)", labelEn: "Trendline (Alt+T · Shift 45°)", Icon: TrendingUpIcon },
  { id: "ray", labelVi: "Tia xu hướng (Ray kéo dài)", labelEn: "Trend Ray (extended)", Icon: SlashIcon },
  { id: "arrow", labelVi: "Mũi tên chỉ hướng (Shift khóa góc 45°)", labelEn: "Arrow (Shift 45° lock)", Icon: MoveUpRightIcon },
  { id: "channel", labelVi: "Kênh giá song song (Alt+C)", labelEn: "Parallel Channel (Alt+C)", Icon: AlignHorizontalSpaceAroundIcon, iconClass: "text-info" },
  { id: "horizontal", labelVi: "Đường ngang (Alt+L)", labelEn: "Horizontal Line (Alt+L)", Icon: MinusIcon, iconClass: "text-warn" },
  { id: "horizontal_ray", labelVi: "Tia ngang (Horizontal Ray)", labelEn: "Horizontal Ray", Icon: GitCommitHorizontalIcon, iconClass: "text-warn" },
  { id: "vertical", labelVi: "Đường dọc (Mốc thời gian)", labelEn: "Vertical Line (Time Marker)", Icon: SeparatorVerticalIcon },
  { id: "fvg_box", labelVi: "Vùng FVG / OB (Alt+B · CE 50%)", labelEn: "FVG / OB Zone (Alt+B · 50% CE)", Icon: SquareIcon, iconClass: "text-info" },
  { id: "fib_retracement", labelVi: "Fibonacci Thoái lui (Alt+F · OTE)", labelEn: "Fib Retracement (Alt+F · OTE)", Icon: PercentIcon, iconClass: "text-warn" },
  { id: "path", labelVi: "Đường đa điểm / Sóng (DblClick / Enter)", labelEn: "Multi-point Path (DblClick / Enter)", Icon: WaypointsIcon },
  { id: "brush", labelVi: "Bút vẽ tự do (Brush)", labelEn: "Freehand Brush", Icon: BrushIcon, iconClass: "text-warn" },
  { id: "text", labelVi: "Ghi chú văn bản (Alt+N)", labelEn: "Text Note (Alt+N)", Icon: TypeIcon },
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
  isDark = true,
  decimals = 2,
  defaultColor = null,
  onDefaultColorChange,
  selectedDrawingId,
  selectedDrawing = null,
  allDrawings,
  autoEditLabelId = null,
  onClearAutoEditLabelId,
  onSelectDrawingFromManager,
  onUpdateDrawingById,
  onReorderDrawing,
  onDeleteDrawingById,
  onExportDrawings,
  onImportDrawings,
  onUpdateSelectedDrawing,
  onCloneSelected,
  onDeleteSelected,
  drawingCount,
  statusMessage,
  hideFloatingTriggers = false,
}: AuroraDrawingToolbarProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const prefersReducedMotion = useReducedMotion();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [defaultPaletteOpen, setDefaultPaletteOpen] = useState(false);
  const [quickColorOpen, setQuickColorOpen] = useState(false);
  const [objectManagerOpen, setObjectManagerOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const [editingLabel, setEditingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState("");

  const prevSelectedIdRef = useRef<string | null>(selectedDrawingId);

  useEffect(() => {
    const prevId = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedDrawingId;
    if (!selectedDrawingId) {
      setEditingLabel(false);
      setPropertiesOpen(false);
      setQuickColorOpen(false);
      setLabelDraft("");
      return;
    }
    if (prevId !== selectedDrawingId) {
      setQuickColorOpen(false);
      const shouldAutoEdit = autoEditLabelId === selectedDrawingId;
      setEditingLabel(shouldAutoEdit);
      setLabelDraft(selectedDrawing?.label ?? "");
      if (shouldAutoEdit) {
        onClearAutoEditLabelId?.();
      }
    }
  }, [selectedDrawingId, selectedDrawing?.label, autoEditLabelId, onClearAutoEditLabelId]);

  useEffect(() => {
    if (autoEditLabelId && selectedDrawingId && autoEditLabelId === selectedDrawingId) {
      setEditingLabel(true);
      setLabelDraft(selectedDrawing?.label ?? "");
      onClearAutoEditLabelId?.();
    }
  }, [autoEditLabelId, selectedDrawingId, selectedDrawing?.label, onClearAutoEditLabelId]);

  useEffect(() => {
    if (!editingLabel) {
      setLabelDraft(selectedDrawing?.label ?? "");
    }
  }, [editingLabel, selectedDrawing?.label]);

  useEffect(() => {
    if (!isOpen) {
      setDefaultPaletteOpen(false);
      setObjectManagerOpen(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(min-width: 640px)");
    setIsDesktop(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const colorPresets = getDrawingColorPresets(isDark);
  const activeDefaultSwatch = resolveDrawingDisplayColor(
    defaultColor ?? undefined,
    activeTool,
    isDark,
  );
  const currentColor = selectedDrawing
    ? resolveDrawingDisplayColor(selectedDrawing.color, selectedDrawing.type, isDark)
    : activeDefaultSwatch;
  const currentWidth =
    selectedDrawing?.lineWidth ??
    (selectedDrawing?.type === "fvg_box"
      ? 1.25
      : selectedDrawing?.type === "fib_retracement"
        ? 1
        : 1.75);
  const currentLineStyle: DrawingLineStyle =
    selectedDrawing?.lineStyle ??
    (selectedDrawing?.type === "fib_retracement" ? "dashed" : "solid");
  const supportsStyle =
    selectedDrawing != null &&
    selectedDrawing.type !== "position_long" &&
    selectedDrawing.type !== "position_short";
  const supportsExtendLeft =
    selectedDrawing != null &&
    (selectedDrawing.type === "trendline" ||
      selectedDrawing.type === "ray" ||
      selectedDrawing.type === "arrow" ||
      selectedDrawing.type === "channel" ||
      selectedDrawing.type === "fvg_box" ||
      selectedDrawing.type === "fib_retracement");
  const supportsExtendRight =
    supportsExtendLeft ||
    selectedDrawing?.type === "position_long" ||
    selectedDrawing?.type === "position_short";
  const supportsMidline =
    selectedDrawing?.type === "fvg_box" || selectedDrawing?.type === "channel";
  const supportsArrowEnd = selectedDrawing?.type === "path";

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

  const slideTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

  const renderToolbarItems = (vertical: boolean) => (
    <>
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

      {onDefaultColorChange && (
        <Toolbar.Button
          data-testid="drawing-default-color-btn"
          label={
            defaultColor == null
              ? isVi
                ? `Màu vẽ mặc định: Tự động (${isDark ? "Tối" : "Sáng"})`
                : `Default color: Auto (${isDark ? "Dark" : "Light"})`
              : isVi
                ? `Màu vẽ mặc định: ${activeDefaultSwatch}`
                : `Default color: ${activeDefaultSwatch}`
          }
          aria-expanded={defaultPaletteOpen}
          onClick={() => setDefaultPaletteOpen((v) => !v)}
          className={cn(defaultPaletteOpen && "bg-primary/15")}
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-3.5 rounded-full border",
              isDark ? "border-foreground/50" : "border-foreground/35",
              defaultColor == null && "ring-1 ring-primary/55 ring-offset-1 ring-offset-background",
            )}
            style={{ backgroundColor: activeDefaultSwatch }}
          />
        </Toolbar.Button>
      )}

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
          label={isVi ? "Giữ chế độ vẽ liên tục" : "Stay in drawing mode"}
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

      {allDrawings && (
        <Toolbar.Button
          data-testid="drawing-object-manager-btn"
          label={
            isVi
              ? `Quản lý hình vẽ (${allDrawings.length})`
              : `Object Tree (${allDrawings.length})`
          }
          aria-expanded={objectManagerOpen}
          onClick={() => {
            setDefaultPaletteOpen(false);
            setObjectManagerOpen((v) => !v);
          }}
          className={cn(objectManagerOpen && "bg-primary/18 text-primary")}
        >
          <LayersIcon aria-hidden="true" />
        </Toolbar.Button>
      )}

      <Toolbar.Button
        data-testid="drawing-rail-collapse-btn"
        label={
          isVi
            ? "Ẩn thanh công cụ vẽ về cạnh trái (Alt+D)"
            : "Hide drawing toolbar to left edge (Alt+D)"
        }
        onClick={onToggleOpen}
        className={vertical ? "mt-auto" : undefined}
      >
        {vertical ? (
          <ChevronLeftIcon aria-hidden="true" />
        ) : (
          <XIcon aria-hidden="true" />
        )}
      </Toolbar.Button>
    </>
  );

  return (
    <>
      {/* Live region outside toolbar for screen reader status updates */}
      <p role="status" className="sr-only" aria-live="polite">
        {statusMessage}
      </p>

      {/* Desktop Structural Left Drawing Rail (0px <-> 46px rounded pill dock with MTF frosted glass sheen) */}
      <aside
        data-slot="aurora-drawing-dock"
        aria-hidden={!isOpen || undefined}
        className={cn(
          "relative hidden sm:flex shrink-0 flex-col overflow-hidden transition-[width,padding] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          isOpen
            ? "w-[46px] p-1 bg-transparent"
            : "w-0 p-0",
        )}
      >
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              key="aurora-drawing-rail-desktop"
              data-testid="drawing-left-rail"
              initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
              transition={slideTransition}
              className="relative z-10 flex h-full w-[38px] flex-col items-center overflow-y-auto overflow-x-hidden scrollbar-none rounded-2xl border border-border-strong/75 bg-card/82 dark:bg-popover/76 backdrop-blur-md backdrop-saturate-150 shadow-sm py-1.5"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                style={{ backgroundImage: "var(--hud-glass-sheen)" }}
              />
              <Toolbar
                variant="inline"
                size="sm"
                orientation="vertical"
                aria-label={isVi ? "Thanh công cụ vẽ biểu đồ" : "Chart drawing toolbar"}
                className="relative z-10 min-h-full items-center gap-0.5 py-0.5 [--toolbar-item:1.75rem] [--toolbar-icon:0.9375rem] [--toolbar-radius:0.625rem] [--toolbar-pad:0.1875rem]"
              >
                {renderToolbarItems(true)}
              </Toolbar>
            </motion.div>
          )}
        </AnimatePresence>
      </aside>

      {/* Standalone fallback trigger rail docked cleanly on middle-left edge */}
      {!hideFloatingTriggers && (
        <div
          data-slot="aurora-drawing-triggers"
          className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 z-[12]"
        >
          <AnimatePresence initial={false}>
            {!isOpen && (
              <motion.div
                key="aurora-drawing-triggers-inner"
                initial={prefersReducedMotion ? false : { opacity: 0, x: -16, scale: 0.94 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -16, scale: 0.94 }}
                transition={slideTransition}
                className="pointer-events-auto"
              >
                <Toolbar
                  variant="floating"
                  size="sm"
                  orientation="vertical"
                  aria-label={isVi ? "Mở công cụ vẽ" : "Drawing triggers"}
                  className="rounded-2xl [--toolbar-item:1.875rem] [--toolbar-icon:1rem] [--toolbar-radius:0.625rem] [--toolbar-pad:0.25rem]"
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
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Flush Left-Edge Pull-Tab Handle when hosted toolbar is hidden */}
      {hideFloatingTriggers && (
        <div
          data-slot="aurora-drawing-edge-toggle"
          className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 z-[12]"
        >
          <AnimatePresence initial={false}>
            {!isOpen && (
              <motion.div
                key="aurora-drawing-edge-tab"
                initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
                transition={slideTransition}
                className="pointer-events-auto"
              >
                <button
                  type="button"
                  data-testid="drawing-edge-open-btn"
                  data-chart-theme={isDark ? "dark" : "light"}
                  onClick={onToggleOpen}
                  aria-expanded={isOpen}
                  aria-label={isVi ? "Hiện thanh công cụ vẽ ở cạnh trái (Alt+D)" : "Show left-edge drawing toolbar (Alt+D)"}
                  title={isVi ? "Hiện công cụ vẽ (Alt+D)" : "Show drawing tools (Alt+D)"}
                  className={cn(
                    "relative overflow-hidden group/edge flex flex-col items-center justify-center gap-1 rounded-r-2xl border-l-0 text-muted-foreground hover:text-foreground hover:bg-card/85 dark:hover:bg-popover/85 w-7 hover:w-8 pl-0.5 py-2.5 transition-[width,background-color,color] duration-150 cursor-pointer focus-visible:outline-none",
                    FROSTED_POPOVER_SURFACE,
                    "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
                    activeTool !== "cursor" && "text-primary border-primary/40",
                  )}
                >
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                    style={{ backgroundImage: "var(--hud-glass-sheen)" }}
                  />
                  <PenToolIcon
                    className={cn(
                      "relative z-10 size-3 shrink-0 transition-transform duration-150 group-hover/edge:scale-110",
                      activeTool !== "cursor" && "text-primary",
                    )}
                    aria-hidden="true"
                  />
                  <ChevronRightIcon
                    className="relative z-10 size-3.5 shrink-0 transition-transform duration-150 group-hover/edge:translate-x-0.5"
                    aria-hidden="true"
                  />
                  {drawingCount > 0 && (
                    <span className="relative z-10 font-mono text-[8.5px] font-semibold leading-none tabular-nums text-foreground/80">
                      {drawingCount}
                    </span>
                  )}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Selected Drawing Floating Quick-Action Bar */}
      {isOpen && defaultPaletteOpen && onDefaultColorChange && (
        <div
          data-testid="drawing-default-color-popover"
          onPointerDown={(e) => e.stopPropagation()}
          className={cn(
            "pointer-events-auto absolute z-[16] flex items-center gap-1.5 rounded-2xl px-2.5 py-1.5 text-[11px] font-mono",
            isDesktop
              ? "left-[52px] top-1/2 -translate-y-1/2"
              : "bottom-20 left-1/2 -translate-x-1/2",
            FROSTED_POPOVER_SURFACE,
            "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
          )}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
            style={{ backgroundImage: "var(--hud-glass-sheen)" }}
          />
          <button
            type="button"
            data-testid="drawing-default-color-auto"
            onClick={() => {
              onDefaultColorChange(null);
              setDefaultPaletteOpen(false);
            }}
            aria-pressed={defaultColor == null}
            className={cn(
              "relative z-10 rounded-md px-1.5 py-0.5 text-[10px] transition-colors cursor-pointer",
              defaultColor == null
                ? "bg-foreground text-background font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
            )}
          >
            {isVi ? "Tự động" : "Auto"}
          </button>
          <div className="relative z-10 h-3.5 w-px bg-border/70" />
          <div
            className="relative z-10 flex items-center gap-1"
            role="group"
            aria-label={isVi ? "Màu mặc định theo nền biểu đồ" : "Theme-aware default colors"}
          >
            {colorPresets.map((preset) => {
              const active =
                defaultColor != null &&
                resolveDrawingDisplayColor(defaultColor, activeTool, isDark).toLowerCase() ===
                  preset.toLowerCase();
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onDefaultColorChange(preset);
                    setDefaultPaletteOpen(false);
                  }}
                  aria-label={preset}
                  aria-pressed={active}
                  className={cn(
                    "size-3.5 rounded-full border transition-transform hover:scale-110 cursor-pointer",
                    active
                      ? "border-foreground ring-1 ring-foreground/60 scale-110"
                      : "border-foreground/25",
                  )}
                  style={{ backgroundColor: preset }}
                />
              );
            })}
          </div>
        </div>
      )}

      {isOpen && objectManagerOpen && allDrawings && onSelectDrawingFromManager && onUpdateDrawingById && onDeleteDrawingById && (
        <DrawingObjectManagerPopover
          drawings={allDrawings}
          selectedDrawingId={selectedDrawingId}
          decimals={decimals}
          isDark={isDark}
          isVi={isVi}
          isDesktop={isDesktop}
          onClose={() => setObjectManagerOpen(false)}
          onSelectDrawing={(id) => {
            onSelectDrawingFromManager(id);
            setObjectManagerOpen(false);
          }}
          onUpdateDrawing={onUpdateDrawingById}
          onReorderDrawing={onReorderDrawing}
          onDeleteDrawing={onDeleteDrawingById}
          onExportDrawings={onExportDrawings}
          onImportDrawings={onImportDrawings}
        />
      )}

      {selectedDrawingId && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={cn(
            "pointer-events-none absolute left-1/2 top-10 z-[15] -translate-x-1/2 flex max-w-[calc(100%-1rem)] flex-col items-center gap-1.5 transition-[left] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            isOpen && "sm:left-[calc(50%+26px)] sm:max-w-[calc(100%-4.5rem)]",
          )}
        >
        <div
          data-slot="aurora-drawing-quickbar"
          className={cn(
            "pointer-events-auto flex max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto scrollbar-none rounded-xl p-1 text-[11px] font-mono",
            FROSTED_TOOLTIP_SURFACE,
            "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
          )}
        >
          <span className={selectedDrawing ? "sr-only" : "px-1.5 text-muted-foreground whitespace-nowrap"}>
            {isVi ? "Đã chọn hình vẽ" : "Drawing selected"}
          </span>

          {selectedDrawing && onUpdateSelectedDrawing && (
            <>
              {supportsStyle && (
                <>
                  <button
                    type="button"
                    onClick={() => setQuickColorOpen((v) => !v)}
                    aria-expanded={quickColorOpen}
                    aria-label={isVi ? "Đổi màu hình vẽ" : "Change drawing color"}
                    title={isVi ? "Màu hình vẽ" : "Drawing color"}
                    className="md:hidden inline-flex size-6 shrink-0 items-center justify-center rounded-lg hover:bg-muted/50 cursor-pointer"
                  >
                    <span
                      className="size-3.5 rounded-full border border-foreground/30"
                      style={{ backgroundColor: currentColor }}
                    />
                  </button>

                  <div className="hidden md:flex shrink-0 items-center gap-1 px-1" role="group" aria-label={isVi ? "Màu hình vẽ" : "Drawing color"}>
                    {colorPresets.map((preset) => {
                      const active = currentColor.toLowerCase() === preset.toLowerCase();
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => onUpdateSelectedDrawing({ color: preset })}
                          aria-label={preset}
                          aria-pressed={active}
                          className={cn(
                            "size-3.5 shrink-0 rounded-full border transition-transform hover:scale-110 cursor-pointer",
                            active ? "border-foreground ring-1 ring-foreground/60 scale-110" : "border-foreground/20",
                          )}
                          style={{ backgroundColor: preset }}
                        />
                      );
                    })}
                  </div>

                  <div className="mx-0.5 h-3.5 w-px shrink-0 bg-border/80" />

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={cycleStrokeWidth}
                    title={isVi ? "Độ dày nét" : "Stroke width"}
                    aria-label={isVi ? "Đổi độ dày nét" : "Cycle stroke width"}
                    className="h-6 shrink-0 rounded-lg px-1.5 sm:px-2 text-[10.5px] tabular-nums text-foreground"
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
                    className="h-6 shrink-0 rounded-lg px-1.5 sm:px-2 text-[10.5px] text-foreground"
                  >
                    {currentLineStyle === "solid" ? "—" : currentLineStyle === "dashed" ? "- -" : "···"}
                  </Button>
                </>
              )}

              {supportsExtendLeft && (
                <Button
                  type="button"
                  variant={selectedDrawing.extendLeft ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() =>
                    onUpdateSelectedDrawing({ extendLeft: !selectedDrawing.extendLeft })
                  }
                  aria-pressed={Boolean(selectedDrawing.extendLeft)}
                  title={isVi ? "Kéo dài sang trái" : "Extend left"}
                  aria-label={isVi ? "Kéo dài sang trái" : "Extend left"}
                  className="h-6 w-6 shrink-0 rounded-lg p-0"
                >
                  <ArrowLeftToLineIcon className="size-3.5" aria-hidden="true" />
                </Button>
              )}

              {supportsExtendRight && (
                <Button
                  type="button"
                  variant={selectedDrawing.extendRight ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() =>
                    onUpdateSelectedDrawing({ extendRight: !selectedDrawing.extendRight })
                  }
                  aria-pressed={Boolean(selectedDrawing.extendRight)}
                  title={isVi ? "Kéo dài sang phải" : "Extend right"}
                  aria-label={isVi ? "Kéo dài sang phải" : "Extend right"}
                  className="h-6 shrink-0 gap-1 rounded-lg px-1.5 lg:px-2 text-[10.5px]"
                >
                  <ArrowRightToLineIcon className="size-3.5" aria-hidden="true" />
                  <span className="hidden lg:inline">{isVi ? "Kéo dài" : "Extend"}</span>
                </Button>
              )}

              {supportsMidline && (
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
                  title={isVi ? "Bật/tắt đường trung bình 50%" : "Toggle 50% midline"}
                  className="h-6 shrink-0 rounded-lg px-1.5 sm:px-2 text-[10.5px] whitespace-nowrap"
                >
                  {selectedDrawing.type === "fvg_box" ? "CE 50%" : "50%"}
                </Button>
              )}

              {supportsArrowEnd && (
                <Button
                  type="button"
                  variant={selectedDrawing.arrowEnd !== false ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() =>
                    onUpdateSelectedDrawing({
                      arrowEnd: selectedDrawing.arrowEnd === false,
                    })
                  }
                  aria-pressed={selectedDrawing.arrowEnd !== false}
                  title={isVi ? "Đầu mũi tên" : "Arrowhead"}
                  className="h-6 w-6 shrink-0 rounded-lg p-0 text-[10.5px]"
                >
                  →
                </Button>
              )}

              <Button
                type="button"
                variant={propertiesOpen ? "secondary" : "ghost"}
                size="xs"
                onClick={() => setPropertiesOpen((v) => !v)}
                aria-expanded={propertiesOpen}
                title={isVi ? "Thông số & Tọa độ" : "Coordinates & Style"}
                aria-label={isVi ? "Thông số & Tọa độ" : "Coordinates & Style"}
                className="h-6 w-6 shrink-0 rounded-lg p-0"
              >
                <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
              </Button>

              {editingLabel ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitLabel();
                  }}
                  className="flex shrink-0 items-center gap-1"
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
                    className="h-6 w-24 rounded-lg px-1.5 py-0 text-[10.5px] font-mono"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="xs"
                    aria-label={isVi ? "Lưu nhãn" : "Save label"}
                    className="h-6 w-6 shrink-0 rounded-lg p-0"
                  >
                    <CheckIcon className="size-3.5" aria-hidden="true" />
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
                  className="h-6 w-6 shrink-0 rounded-lg p-0"
                >
                  <TagIcon className="size-3.5" aria-hidden="true" />
                </Button>
              )}

              <div className="mx-0.5 h-3.5 w-px shrink-0 bg-border/80" />

              {onCloneSelected && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={onCloneSelected}
                  title={isVi ? "Nhân bản (Ctrl+D)" : "Clone (Ctrl+D)"}
                  aria-label={isVi ? "Nhân bản hình vẽ (Ctrl+D)" : "Clone drawing (Ctrl+D)"}
                  className="h-6 w-6 shrink-0 rounded-lg p-0"
                >
                  <CopyIcon className="size-3.5" aria-hidden="true" />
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
                className={cn("h-6 w-6 shrink-0 rounded-lg p-0", selectedDrawing.locked && "text-warn")}
              >
                {selectedDrawing.locked ? (
                  <LockIcon className="size-3.5" aria-hidden="true" />
                ) : (
                  <UnlockIcon className="size-3.5" aria-hidden="true" />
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
            className="h-6 shrink-0 gap-1 rounded-lg px-1.5 sm:px-2 text-[10.5px]"
          >
            <Trash2Icon className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{isVi ? "Xóa" : "Delete"}</span>
          </Button>
        </div>

        {quickColorOpen && selectedDrawing && supportsStyle && onUpdateSelectedDrawing && (
          <div
            className={cn(
              "pointer-events-auto md:hidden flex items-center gap-1.5 rounded-xl px-2.5 py-1.5",
              FROSTED_TOOLTIP_SURFACE,
              "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
            )}
            role="group"
            aria-label={isVi ? "Chọn màu hình vẽ" : "Pick drawing color"}
          >
            {colorPresets.map((preset) => {
              const active = currentColor.toLowerCase() === preset.toLowerCase();
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onUpdateSelectedDrawing({ color: preset });
                    setQuickColorOpen(false);
                  }}
                  aria-label={preset}
                  aria-pressed={active}
                  className={cn(
                    "size-4.5 rounded-full border transition-transform hover:scale-110 cursor-pointer",
                    active ? "border-foreground ring-1 ring-foreground/60 scale-110" : "border-foreground/20",
                  )}
                  style={{ backgroundColor: preset }}
                />
              );
            })}
          </div>
        )}
        </div>
      )}

      {selectedDrawingId && selectedDrawing && propertiesOpen && onUpdateSelectedDrawing && (
        <DrawingPropertiesPopover
          drawing={selectedDrawing}
          decimals={decimals}
          isVi={isVi}
          isOpenToolbar={isOpen}
          onUpdate={onUpdateSelectedDrawing}
          onReorder={
            onReorderDrawing
              ? (dir) => onReorderDrawing(selectedDrawing.id, dir)
              : undefined
          }
          onClose={() => setPropertiesOpen(false)}
        />
      )}

      {/* Mobile Compact Bottom-Center Rail (Desktop uses structural left dock above) */}
      {!isDesktop && (
        <div className="pointer-events-none absolute z-[14] bottom-9 left-1/2 -translate-x-1/2 max-w-[calc(100%-1rem)] sm:hidden">
          <AnimatePresence initial={false}>
            {isOpen && (
              <motion.div
                key="aurora-drawing-rail-mobile"
                data-testid="drawing-left-rail"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
                transition={slideTransition}
                className="pointer-events-auto"
              >
                <Toolbar
                  variant="floating"
                  size="sm"
                  orientation="horizontal"
                  aria-label={isVi ? "Thanh công cụ vẽ biểu đồ" : "Chart drawing toolbar"}
                  className="rounded-2xl overflow-x-auto scrollbar-none [--toolbar-item:1.875rem] [--toolbar-icon:1rem] [--toolbar-radius:0.625rem] [--toolbar-pad:0.25rem]"
                >
                  {renderToolbarItems(false)}
                </Toolbar>
              </motion.div>
            )}
          </AnimatePresence>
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
