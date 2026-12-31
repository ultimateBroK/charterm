"use client";

import { DrawingFlyout } from "./drawing-flyout";
import { DrawingPalette } from "./drawing-palette";
import { DrawingQuickActions } from "./drawing-quick-actions";

import React, { memo, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  LayersIcon,
  MagnetIcon,
  PenToolIcon,
  PinIcon,
  RotateCcwIcon,
  RotateCwIcon,
  RulerIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { AlertDialog } from "@/components/panelui/alert-dialog";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Toolbar } from "@/components/panelui/toolbar";
import { cn } from "@/lib/utils";
import { FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
import type { AuroraLocale } from "@auroragl/core";
import {
  getDrawingColorPresets,
  resolveDrawingDisplayColor,
  type ChartDrawing,
  type ChartDrawingTool,
  type DrawingLineStyle,
  type MagnetMode,
} from "@auroragl/core";
import { DrawingPropertiesPopover } from "./drawing-inspector-popovers";

import {
  TOOL_GROUPS,
  findGroupByTool,
  getGroupTools,
  type DrawingToolDef,
  type DrawingToolGroup,
  type DrawingToolGroupId,
} from "./drawing-tool-groups";
export type { DrawingToolGroupId } from "./drawing-tool-groups";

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
  selectedDrawingIds?: string[];
  selectedDrawings?: ChartDrawing[];
  allDrawings?: ChartDrawing[];
  autoEditLabelId?: string | null;
  onClearAutoEditLabelId?: () => void;
  onSelectDrawingFromManager?: (id: string, toggle?: boolean) => void;
  onUpdateDrawingById?: (id: string, patch: Partial<ChartDrawing>) => void;
  onReorderDrawing?: (id: string, dir: "front" | "back") => void;
  onReorderSelectedDrawings?: (dir: "front" | "back") => void;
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
  /** Optional initial expanded tool group ID (useful for testing or deep links). */
  defaultOpenGroup?: DrawingToolGroupId | null;
  /** Callback reporting when a left-rail side drawer (tool group flyout, object tree, default palette) is open. */
  onSideDrawerOpenChange?: (open: boolean) => void;
  /** UI locale ("en" default) */
  locale?: AuroraLocale;
}

const STROKE_WIDTH_OPTIONS = [1, 2, 3] as const;
const LINE_STYLE_OPTIONS: DrawingLineStyle[] = ["solid", "dashed", "dotted"];

function useDrawingToolbarModel({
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
  selectedDrawingIds,
  selectedDrawings,
  allDrawings,
  autoEditLabelId = null,
  onClearAutoEditLabelId,
  onSelectDrawingFromManager,
  onUpdateDrawingById,
  onReorderDrawing,
  onReorderSelectedDrawings,
  onDeleteDrawingById,
  onExportDrawings,
  onImportDrawings,
  onUpdateSelectedDrawing,
  onCloneSelected,
  onDeleteSelected,
  drawingCount,
  statusMessage,
  hideFloatingTriggers = false,
  defaultOpenGroup = null,
  onSideDrawerOpenChange,
  locale = "en",
}: AuroraDrawingToolbarProps) {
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
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [openFlyoutGroup, setOpenFlyoutGroup] = useState<DrawingToolGroupId | null>(defaultOpenGroup);
  const [flyoutTop, setFlyoutTop] = useState<number>(8);
  const [groupToolSelection, setGroupToolSelection] = useState<
    Partial<Record<DrawingToolGroupId, ChartDrawingTool>>
  >(() => {
    const matched = findGroupByTool(activeTool);
    return matched ? { [matched.id]: activeTool } : {};
  });

  const prevSelectedIdRef = useRef<string | null>(selectedDrawingId);
  const dockRef = useRef<HTMLElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const matched = findGroupByTool(activeTool);
    if (!matched || getGroupTools(matched).length <= 1) return;
    setGroupToolSelection((prev) =>
      prev[matched.id] === activeTool ? prev : { ...prev, [matched.id]: activeTool },
    );
  }, [activeTool]);

  const resolvedSelectedIds =
    selectedDrawingIds && selectedDrawingIds.length > 0
      ? selectedDrawingIds
      : selectedDrawingId
        ? [selectedDrawingId]
        : [];
  const resolvedSelectedDrawings =
    selectedDrawings && selectedDrawings.length > 0
      ? selectedDrawings
      : selectedDrawing
        ? [selectedDrawing]
        : [];
  const primarySelectedDrawing =
    selectedDrawing ??
    (resolvedSelectedDrawings.length > 0
      ? resolvedSelectedDrawings[resolvedSelectedDrawings.length - 1] ?? null
      : null);
  const isMultiSelect = resolvedSelectedDrawings.length > 1;
  const hasSelection = resolvedSelectedIds.length > 0;

  useEffect(() => {
    const prevId = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedDrawingId;
    if (!hasSelection) {
      setEditingLabel(false);
      setPropertiesOpen(false);
      setQuickColorOpen(false);
      setLabelDraft("");
      return;
    }
    if (isMultiSelect) {
      setEditingLabel(false);
    }
    if (prevId !== selectedDrawingId) {
      setQuickColorOpen(false);
      const shouldAutoEdit = !isMultiSelect && autoEditLabelId === selectedDrawingId;
      setEditingLabel(shouldAutoEdit);
      setLabelDraft(primarySelectedDrawing?.label ?? "");
      if (shouldAutoEdit) {
        onClearAutoEditLabelId?.();
      }
    }
  }, [hasSelection, isMultiSelect, selectedDrawingId, primarySelectedDrawing?.label, autoEditLabelId, onClearAutoEditLabelId]);

  useEffect(() => {
    if (!isMultiSelect && autoEditLabelId && selectedDrawingId && autoEditLabelId === selectedDrawingId) {
      setEditingLabel(true);
      setLabelDraft(primarySelectedDrawing?.label ?? "");
      onClearAutoEditLabelId?.();
    }
  }, [isMultiSelect, autoEditLabelId, selectedDrawingId, primarySelectedDrawing?.label, onClearAutoEditLabelId]);

  useEffect(() => {
    if (!editingLabel) {
      setLabelDraft(primarySelectedDrawing?.label ?? "");
    }
  }, [editingLabel, primarySelectedDrawing?.label]);

  useEffect(() => {
    if (!isOpen) {
      setDefaultPaletteOpen(false);
      setObjectManagerOpen(false);
      setOpenFlyoutGroup(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!openFlyoutGroup && !defaultPaletteOpen && !objectManagerOpen && !propertiesOpen && !quickColorOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!openFlyoutGroup) return;
      const target = e.target as Node | null;
      if (!target) return;
      if (flyoutRef.current?.contains(target)) return;
      if (dockRef.current?.contains(target)) return;
      setOpenFlyoutGroup(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenFlyoutGroup(null);
        setDefaultPaletteOpen(false);
        setObjectManagerOpen(false);
        setPropertiesOpen(false);
        setQuickColorOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openFlyoutGroup, defaultPaletteOpen, objectManagerOpen, propertiesOpen, quickColorOpen]);

  useEffect(() => {
    setPortalTarget(
      dockRef.current?.closest<HTMLElement>('[data-slot="terminal-chart-scene"]') ?? null,
    );
  }, []);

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
  const styleDrawings = resolvedSelectedDrawings.filter(
    (d) => d.type !== "position_long" && d.type !== "position_short",
  );
  const supportsStyle = styleDrawings.length > 0;
  const firstStyleDrawing = styleDrawings[0] ?? null;
  const currentColor = firstStyleDrawing
    ? resolveDrawingDisplayColor(firstStyleDrawing.color, firstStyleDrawing.type, isDark)
    : activeDefaultSwatch;
  const resolvedStyleColors = styleDrawings.map((d) =>
    resolveDrawingDisplayColor(d.color, d.type, isDark).toLowerCase(),
  );
  const hasUniformColor =
    resolvedStyleColors.length > 0 &&
    resolvedStyleColors.every((c) => c === resolvedStyleColors[0]);
  const getDefaultWidthFor = (d: ChartDrawing) =>
    d.type === "fvg_box" ? 1.25 : d.type === "fib_retracement" ? 1 : 1.75;
  const currentWidth = firstStyleDrawing
    ? (firstStyleDrawing.lineWidth ?? getDefaultWidthFor(firstStyleDrawing))
    : 1.75;
  const hasUniformWidth =
    styleDrawings.length > 0 &&
    styleDrawings.every(
      (d) => Math.round(d.lineWidth ?? getDefaultWidthFor(d)) === Math.round(currentWidth),
    );
  const currentLineStyle: DrawingLineStyle = firstStyleDrawing
    ? (firstStyleDrawing.lineStyle ??
        (firstStyleDrawing.type === "fib_retracement" ? "dashed" : "solid"))
    : "solid";
  const supportsExtendLeft =
    resolvedSelectedDrawings.length > 0 &&
    resolvedSelectedDrawings.every(
      (d) =>
        d.type === "trendline" ||
        d.type === "ray" ||
        d.type === "arrow" ||
        d.type === "channel" ||
        d.type === "fvg_box" ||
        d.type === "rect" ||
        d.type === "fib_retracement",
    );
  const supportsExtendRight =
    resolvedSelectedDrawings.length > 0 &&
    resolvedSelectedDrawings.every(
      (d) =>
        d.type === "trendline" ||
        d.type === "ray" ||
        d.type === "arrow" ||
        d.type === "channel" ||
        d.type === "fvg_box" ||
        d.type === "rect" ||
        d.type === "fib_retracement" ||
        d.type === "position_long" ||
        d.type === "position_short",
    );
  const supportsMidline =
    resolvedSelectedDrawings.length > 0 &&
    resolvedSelectedDrawings.every(
      (d) => d.type === "fvg_box" || d.type === "rect" || d.type === "channel",
    );
  const supportsArrowEnd =
    resolvedSelectedDrawings.length > 0 &&
    resolvedSelectedDrawings.every((d) => d.type === "path");
  const supportsFill =
    resolvedSelectedDrawings.length > 0 &&
    resolvedSelectedDrawings.every(
      (d) =>
        d.type === "fvg_box" ||
        d.type === "rect" ||
        d.type === "fib_retracement" ||
        d.type === "channel",
    );
  const isAllText =
    resolvedSelectedDrawings.length > 0 &&
    resolvedSelectedDrawings.every((d) => d.type === "text");
  const supportsPropertiesPopover =
    !isMultiSelect ||
    supportsFill ||
    isAllText ||
    Boolean(onReorderSelectedDrawings || onReorderDrawing);
  const allExtendLeft =
    supportsExtendLeft && resolvedSelectedDrawings.every((d) => Boolean(d.extendLeft));
  const allExtendRight =
    supportsExtendRight && resolvedSelectedDrawings.every((d) => Boolean(d.extendRight));
  const allMidline =
    supportsMidline && resolvedSelectedDrawings.every((d) => d.showMidline !== false);
  const allArrowEnd =
    supportsArrowEnd && resolvedSelectedDrawings.every((d) => d.arrowEnd !== false);
  const allLocked =
    resolvedSelectedDrawings.length > 0 &&
    resolvedSelectedDrawings.every((d) => Boolean(d.locked));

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

  const flyoutTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const };

  const chevronTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const };

  const resolveGroupActiveTool = (group: DrawingToolGroup): DrawingToolDef => {
    const tools = getGroupTools(group);
    const activeMatch = tools.find((t) => t.id === activeTool);
    if (activeMatch) return activeMatch;
    const rememberedId = groupToolSelection[group.id];
    const remembered = rememberedId ? tools.find((t) => t.id === rememberedId) : undefined;
    return remembered ?? tools.find((t) => t.id === group.defaultTool) ?? tools[0]!;
  };

  const toggleGroupFlyout = (group: DrawingToolGroup, anchorEl: HTMLElement | null) => {
    setDefaultPaletteOpen(false);
    setObjectManagerOpen(false);
    setOpenFlyoutGroup((prev) => {
      if (prev === group.id) return null;
      if (anchorEl && dockRef.current) {
        const dockRect = dockRef.current.getBoundingClientRect();
        const dockOffsetTop = dockRef.current.offsetTop;
        const btnRect = anchorEl.getBoundingClientRect();
        const itemCount = getGroupTools(group).length;
        const estimatedHeight = Math.min(384, itemCount * 32 + group.sections.length * 26 + 24);
        const relTop = btnRect.top - dockRect.top;
        const minTop = dockOffsetTop + 6;
        const maxTop = Math.max(minTop, dockOffsetTop + dockRect.height - estimatedHeight - 8);
        setFlyoutTop(Math.max(minTop, Math.min(maxTop, dockOffsetTop + relTop)));
      }
      return group.id;
    });
  };

  const activeFlyoutGroup = openFlyoutGroup
    ? TOOL_GROUPS.find((g) => g.id === openFlyoutGroup && getGroupTools(g).length > 1) ?? null
    : null;

  const sideDrawerOpen = Boolean(isOpen && (activeFlyoutGroup || objectManagerOpen || defaultPaletteOpen));
  useEffect(() => {
    onSideDrawerOpenChange?.(sideDrawerOpen);
  }, [sideDrawerOpen, onSideDrawerOpenChange]);

  useEffect(() => {
    return () => {
      onSideDrawerOpenChange?.(false);
    };
  }, [onSideDrawerOpenChange]);

  return {
    isOpen, activeFlyoutGroup, flyoutRef, isVi, prefersReducedMotion, isDesktop, flyoutTransition,
    flyoutTop, setOpenFlyoutGroup, activeTool, setGroupToolSelection, onSelectTool,
    defaultPaletteOpen, onDefaultColorChange, setDefaultPaletteOpen, defaultColor, colorPresets,
    isDark, objectManagerOpen, allDrawings, onSelectDrawingFromManager, onUpdateDrawingById,
    onDeleteDrawingById, selectedDrawingId, resolvedSelectedIds, decimals, setObjectManagerOpen,
    onReorderDrawing, onExportDrawings, onImportDrawings, hasSelection, primarySelectedDrawing,
    isMultiSelect, resolvedSelectedDrawings, onUpdateSelectedDrawing, supportsStyle,
    setQuickColorOpen, quickColorOpen, currentColor, hasUniformColor, cycleStrokeWidth,
    hasUniformWidth, currentWidth, cycleLineStyle, currentLineStyle, supportsExtendLeft,
    allExtendLeft, supportsExtendRight, allExtendRight, supportsMidline, allMidline,
    supportsArrowEnd, allArrowEnd, supportsPropertiesPopover, propertiesOpen, setPropertiesOpen,
    editingLabel, commitLabel, labelDraft, setLabelDraft, setEditingLabel, onCloneSelected,
    allLocked, onDeleteSelected, resolveGroupActiveTool, openFlyoutGroup, toggleGroupFlyout,
    chevronTransition, activeDefaultSwatch, magnetLabel, magnetMode, onCycleMagnet,
    onToggleStayInDrawingMode, stayInDrawingMode, onToggleHideAllDrawings, hideAllDrawings,
    canUndo, onUndo, onRedo, canRedo, hasDrawings, setConfirmClearOpen, onToggleOpen,
    onReorderSelectedDrawings, statusMessage, dockRef, slideTransition, hideFloatingTriggers,
    drawingCount, portalTarget, confirmClearOpen, onClearDrawings,
  } as const;
}

export type DrawingToolbarModel = ReturnType<typeof useDrawingToolbarModel>;

export const AuroraDrawingToolbar = memo(function AuroraDrawingToolbar(props: AuroraDrawingToolbarProps) {
  const model = useDrawingToolbarModel(props);
  const {
    activeTool, setOpenFlyoutGroup, onSelectTool, isVi, resolveGroupActiveTool, openFlyoutGroup,
    toggleGroupFlyout, prefersReducedMotion, chevronTransition, onDefaultColorChange, defaultColor,
    isDark, activeDefaultSwatch, defaultPaletteOpen, setDefaultPaletteOpen, magnetLabel,
    magnetMode, onCycleMagnet, onToggleStayInDrawingMode, stayInDrawingMode,
    onToggleHideAllDrawings, hideAllDrawings, canUndo, onUndo, onRedo, canRedo, hasDrawings,
    setConfirmClearOpen, allDrawings, objectManagerOpen, setObjectManagerOpen, onToggleOpen,
    hasSelection, primarySelectedDrawing, propertiesOpen, onUpdateSelectedDrawing,
    resolvedSelectedDrawings, decimals, isOpen, isMultiSelect, onReorderSelectedDrawings,
    onReorderDrawing, setPropertiesOpen, statusMessage, dockRef, slideTransition,
    hideFloatingTriggers, drawingCount, portalTarget, isDesktop, confirmClearOpen, onClearDrawings,
  } = model;

  const renderToolbarItems = (vertical: boolean) => (
    <>
      <Toolbar.Group
        value={activeTool}
        onValueChange={(next) => {
          setOpenFlyoutGroup(null);
          onSelectTool(next as ChartDrawingTool);
        }}
        aria-label={isVi ? "Công cụ vẽ" : "Drawing tools"}
      >
        {TOOL_GROUPS.map((group) => {
          const groupTools = getGroupTools(group);
          const hasFlyout = groupTools.length > 1;
          const displayTool = resolveGroupActiveTool(group);
          const Icon = displayTool.Icon;
          const rawLabel = isVi ? displayTool.labelVi : displayTool.labelEn;
          const label =
            displayTool.shortcut && !rawLabel.includes(displayTool.shortcut)
              ? `${rawLabel} (${displayTool.shortcut})`
              : rawLabel;
          const isSelected = activeTool === displayTool.id;
          const isFlyoutOpen = openFlyoutGroup === group.id;

          if (!hasFlyout) {
            return (
              <React.Fragment key={group.id}>
                {group.id === "measure" && <Toolbar.Separator />}
                <Toolbar.Tool
                  value={displayTool.id}
                  label={label}
                  shortcut={displayTool.shortcut}
                >
                  <Icon className={cn(!isSelected && displayTool.iconClass)} aria-hidden="true" />
                </Toolbar.Tool>
              </React.Fragment>
            );
          }

          return (
            <div
              key={group.id}
              data-testid={`drawing-group-${group.id}`}
              className={cn(
                "group/tool flex items-center justify-center",
                vertical ? "w-full" : "gap-0",
              )}
            >
              <Toolbar.Tool
                value={displayTool.id}
                label={label}
                shortcut={displayTool.shortcut}
                onClick={(e) => {
                  if (activeTool === displayTool.id) {
                    toggleGroupFlyout(group, e.currentTarget);
                  } else {
                    setOpenFlyoutGroup(null);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  toggleGroupFlyout(group, e.currentTarget);
                }}
              >
                <Icon className={cn(!isSelected && displayTool.iconClass)} aria-hidden="true" />
              </Toolbar.Tool>
              <span className="relative h-7 w-0 shrink-0">
                <motion.button
                  type="button"
                  data-testid={`drawing-group-expand-${group.id}`}
                  aria-expanded={isFlyoutOpen}
                  aria-label={
                    isVi
                      ? `${isFlyoutOpen ? "Đóng" : "Mở rộng"} nhóm ${group.groupLabelVi}`
                      : `${isFlyoutOpen ? "Collapse" : "Expand"} ${group.groupLabelEn}`
                  }
                  title={
                    isVi
                      ? `${isFlyoutOpen ? "Đóng" : "Mở rộng"}: ${group.groupLabelVi}`
                      : `${isFlyoutOpen ? "Close" : "More"}: ${group.groupLabelEn}`
                  }
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleGroupFlyout(group, e.currentTarget);
                  }}
                  className={cn(
                    "absolute z-20 flex items-center justify-center bg-transparent transition-[opacity,transform,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-none",
                    vertical
                      ? "-right-[4px] top-1/2 -translate-y-1/2 h-6 w-2.5"
                      : "right-0 top-0 size-3.5",
                    isFlyoutOpen
                      ? "opacity-100 scale-100 pointer-events-auto text-primary"
                      : vertical
                        ? "opacity-0 scale-90 pointer-events-none text-muted-foreground hover:text-foreground group-hover/tool:opacity-100 group-hover/tool:scale-100 group-hover/tool:pointer-events-auto group-focus-within/tool:opacity-100 group-focus-within/tool:scale-100 group-focus-within/tool:pointer-events-auto"
                        : "opacity-75 scale-100 pointer-events-auto text-muted-foreground hover:text-foreground",
                  )}
                >
                  <motion.span
                    aria-hidden="true"
                    animate={{ rotate: isFlyoutOpen ? (vertical ? 180 : -90) : 0 }}
                    transition={chevronTransition}
                    className="inline-flex items-center justify-center"
                  >
                    <ChevronRightIcon className="size-2.5" />
                  </motion.span>
                </motion.button>
              </span>
            </div>
          );
        })}
      </Toolbar.Group>

      {vertical ? (
        <Toolbar.Separator />
      ) : (
        <Toolbar.Separator className="mx-0.5 my-0 h-4 w-px" />
      )}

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
          onClick={() => {
            setOpenFlyoutGroup(null);
            setDefaultPaletteOpen((v) => !v);
          }}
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
            ? `Hút nến OHLC: ${magnetLabel} (Alt+M, giữ Ctrl)`
            : `OHLC Magnet: ${magnetLabel} (Alt+M, hold Ctrl)`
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
            setOpenFlyoutGroup(null);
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
        className={cn("group/collapse", vertical && "mt-auto")}
      >
        {vertical ? (
          <ChevronLeftIcon
            className="transition-transform duration-150 group-hover/collapse:-translate-x-0.5"
            aria-hidden="true"
          />
        ) : (
          <XIcon
            className="transition-transform duration-150 group-hover/collapse:rotate-90"
            aria-hidden="true"
          />
        )}
      </Toolbar.Button>
    </>
  );

  const floatingOverlays = (
    <>
      <DrawingFlyout model={model} />

      <DrawingPalette model={model} />

      <DrawingQuickActions model={model} />

      <AnimatePresence initial={false}>
        {hasSelection && primarySelectedDrawing && propertiesOpen && onUpdateSelectedDrawing && (
          <DrawingPropertiesPopover
            key="drawing-properties-popover"
            drawing={primarySelectedDrawing}
            selectedDrawings={resolvedSelectedDrawings}
            decimals={decimals}
            isVi={isVi}
            isOpenToolbar={isOpen}
            onUpdate={onUpdateSelectedDrawing}
            onReorder={
              isMultiSelect && onReorderSelectedDrawings
                ? onReorderSelectedDrawings
                : onReorderDrawing
                  ? (dir) => onReorderDrawing(primarySelectedDrawing.id, dir)
                  : undefined
            }
            onClose={() => setPropertiesOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  );

  return (
    <>
      {/* Live region outside toolbar for screen reader status updates */}
      <p role="status" className="sr-only" aria-live="polite">
        {statusMessage}
      </p>

      {/* Desktop Floating Left Drawing Rail (overlay so chart canvas never resizes or jitters) */}
      <aside
        ref={dockRef}
        data-slot="aurora-drawing-dock"
        aria-hidden={!isOpen || undefined}
        className="pointer-events-none hidden sm:flex sm:absolute sm:top-[var(--desk-chart-top-inset,0px)] sm:bottom-[var(--aurora-time-scale-height,26px)] sm:left-0 sm:z-[14] sm:w-[46px] sm:p-1 flex-col"
      >
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              key="aurora-drawing-rail-desktop"
              data-testid="drawing-left-rail"
              onPointerDown={(e) => e.stopPropagation()}
              initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
              transition={slideTransition}
              className={cn(
                "pointer-events-auto relative z-10 flex h-full w-[38px] flex-col items-center overflow-y-auto overflow-x-hidden scrollbar-none rounded-2xl py-1.5",
                FROSTED_COCKPIT_ISLAND,
              )}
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
                  className={cn(
                    "rounded-2xl [--toolbar-item:1.875rem] [--toolbar-icon:1rem] [--toolbar-radius:0.625rem] [--toolbar-pad:0.25rem]",
                    FROSTED_COCKPIT_ISLAND,
                  )}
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
                        className="absolute -right-1 -top-1 size-3.5 p-0 justify-center rounded-full text-micro font-mono"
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

      {/* Flush Left-Edge Pull-Tab Handle when hosted toolbar is hidden (desktop sm+; mobile uses header overflow menu) */}
      {hideFloatingTriggers && (
        <div
          data-slot="aurora-drawing-edge-toggle"
          className="pointer-events-none hidden sm:block [[data-hide-edge-toggle=true]_&]:hidden absolute left-0 top-1/2 -translate-y-1/2 z-[12]"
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
                    "relative overflow-hidden group/edge flex flex-col items-center justify-center gap-1 rounded-r-2xl border-l-0 text-muted-foreground hover:text-foreground hover:bg-card/85 dark:hover:bg-white/[0.08] w-7 hover:w-8 pl-0.5 py-2.5 transition-[width,background-color,color] duration-150 cursor-pointer focus-visible:outline-none",
                    FROSTED_COCKPIT_ISLAND,
                    activeTool !== "cursor" && "text-foreground border-foreground/[0.22] dark:border-white/[0.24]",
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
                      activeTool !== "cursor" && "text-foreground",
                    )}
                    aria-hidden="true"
                  />
                  <ChevronRightIcon
                    className="relative z-10 size-3.5 shrink-0 transition-transform duration-150 group-hover/edge:translate-x-0.5"
                    aria-hidden="true"
                  />
                  {drawingCount > 0 && (
                    <span className="relative z-10 font-mono text-micro font-semibold leading-none tabular-nums text-foreground/80">
                      {drawingCount}
                    </span>
                  )}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {portalTarget ? createPortal(floatingOverlays, portalTarget) : floatingOverlays}

      {/* Mobile Compact Full-Width Scrollable Bottom Rail (stretches across chart & price scale above timeline) */}
      {!isDesktop && (
        <div className="pointer-events-none absolute z-[14] left-2 right-2 bottom-7 flex justify-center sm:hidden">
          <AnimatePresence initial={false}>
            {isOpen && (
              <motion.div
                key="aurora-drawing-rail-mobile"
                data-testid="drawing-left-rail"
                onPointerDown={(e) => e.stopPropagation()}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
                transition={slideTransition}
                className="pointer-events-auto max-w-full"
              >
                <div
                  className={cn(
                    "relative max-w-full overflow-hidden rounded-xl",
                    FROSTED_COCKPIT_ISLAND,
                  )}
                >
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                    style={{ backgroundImage: "var(--hud-glass-sheen)" }}
                  />
                  <Toolbar
                    variant="inline"
                    size="sm"
                    orientation="horizontal"
                    aria-label={isVi ? "Thanh công cụ vẽ biểu đồ" : "Chart drawing toolbar"}
                    className="relative z-10 max-w-full flex-nowrap overflow-x-auto scrollbar-none p-1 [--toolbar-item:1.875rem] min-[400px]:[--toolbar-item:2rem] [--toolbar-icon:1rem] [--toolbar-radius:0.5rem] [--toolbar-pad:0.25rem]"
                  >
                    {renderToolbarItems(false)}
                  </Toolbar>
                </div>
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
