"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BracesIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  MoreHorizontalIcon,
  PlusIcon,
  RotateCcwIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  ACTIVE_INDICATOR_META_LIST,
  INDICATOR_META,
  PRESETS,
  type IndicatorKey,
  type IndicatorVisibility,
} from "@/lib/desk/indicator-profiles";
import {
  formatIndicatorParamSummary,
  isIndicatorParamModified,
  resetIndicatorParam,
  type IndicatorMutedMap,
  type IndicatorParams,
} from "@/lib/desk/indicator-params";
import {
  CLASSIC_CALM_MODE,
  DEFAULT_CALM_MODE,
  buildMutedMapForLens,
  type ChartCalmMode,
  type ChartFocusLens,
} from "@/lib/desk/chart-calm-mode";
import { isKillzoneVisibleTimeframe } from "@/lib/desk/chart-cleaner";
import type {
  TrendSignalEngine,
  TrendSlTrailMode,
} from "@/lib/forex/indicators/suite/signals/trend-signals-pro";
import { renderIndicatorIcon } from "@/components/desk/preset-icon";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import {
  AnimatedHeightSwitch,
  CollapsibleContent,
  ToggleChevron,
} from "@/components/panelui/collapsible-motion";
import {
  FROSTED_CHART_HUD_CARD,
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_SUBCARD,
  FROSTED_POPOVER_SURFACE,
} from "@/components/panelui/frosted-surface";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import { Tabs } from "@/components/panelui/tabs";
import {
  PIVOT_METHODS,
  getEffectiveAccentColor,
  getLegendRowLabel,
} from "./indicator-legend/constants";
import { IndicatorParamInputs } from "./indicator-legend/param-inputs";
import { IndicatorStyleTab } from "./indicator-legend/style-tab";

export type IndicatorConfigTab = "inputs" | "style" | "source";

export interface ChartIndicatorLegendProps {
  indicators: IndicatorVisibility;
  onIndicatorsChange: (next: IndicatorVisibility) => void;
  muted: IndicatorMutedMap;
  onMutedChange: (next: IndicatorMutedMap) => void;
  params: IndicatorParams;
  onParamsChange: (next: IndicatorParams) => void;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  /** True when a left-rail drawing flyout/object tree/palette occupies the top-left overlay zone on desktop. */
  obstructed?: boolean;
  /** Active chart timeframe (used to mark auto-hidden indicators such as ICT Killzones > M30). */
  timeframe?: string;
  /** Optional calm-display settings for live A/B comparison. */
  calmMode?: ChartCalmMode;
  onCalmModeChange?: (next: ChartCalmMode) => void;
  onOpenFullSettings?: () => void;
  extraBelowSlot?: React.ReactNode;
  className?: string;
}

export const ChartIndicatorLegend = memo(function ChartIndicatorLegend({
  indicators,
  onIndicatorsChange,
  muted,
  onMutedChange,
  params,
  onParamsChange,
  collapsed,
  onCollapsedChange,
  obstructed = false,
  timeframe,
  calmMode,
  onCalmModeChange,
  onOpenFullSettings,
  extraBelowSlot,
  className,
}: ChartIndicatorLegendProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const prefersReducedMotion = useReducedMotion();

  const [configOpen, setConfigOpen] = useState(false);
  const [configKey, setConfigKey] = useState<IndicatorKey>("htf");
  const [configTab, setConfigTab] = useState<IndicatorConfigTab>("inputs");
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [calmMenuOpen, setCalmMenuOpen] = useState(false);
  const [openRowMenuKey, setOpenRowMenuKey] = useState<IndicatorKey | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [isCompactMobile, setIsCompactMobile] = useState(false);
  const [mobileTrayOpen, setMobileTrayOpen] = useState(false);
  const [mobileAddExpanded, setMobileAddExpanded] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const prevMutedBeforeMuteAllRef = useRef<IndicatorMutedMap | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(max-width: 639px)");
    const sync = () => {
      setIsCompactMobile(mql.matches);
      if (!mql.matches) {
        setMobileTrayOpen(false);
        setMobileAddExpanded(false);
      }
    };
    sync();
    mql.addEventListener("change", sync);
    return () => mql.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!mobileTrayOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && rootRef.current?.contains(target)) return;
      setMobileTrayOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileTrayOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileTrayOpen]);

  const activeItems = useMemo(
    () => ACTIVE_INDICATOR_META_LIST.filter((item) => Boolean(indicators[item.key])),
    [indicators],
  );
  const inactiveItems = useMemo(
    () => ACTIVE_INDICATOR_META_LIST.filter((item) => !indicators[item.key]),
    [indicators],
  );

  const isKzAutoHidden = Boolean(
    timeframe && indicators.kz && !isKillzoneVisibleTimeframe(timeframe),
  );
  const isItemAutoHidden = useCallback(
    (key: IndicatorKey) => key === "kz" && isKzAutoHidden,
    [isKzAutoHidden],
  );

  const activeCount = activeItems.length;
  const autoHiddenCount = activeItems.filter((item) => isItemAutoHidden(item.key)).length;
  const visibleCount = activeItems.filter(
    (item) => !muted[item.key] && !isItemAutoHidden(item.key),
  ).length;
  const allMuted = activeCount > 0 && activeItems.every((item) => Boolean(muted[item.key]));

  const calmOptionCount = calmMode
    ? ([
        calmMode.compactLegend,
        calmMode.proximityFocus,
        calmMode.monochromeLevels,
        calmMode.alignLabelsRight,
        calmMode.quietBreaks,
        calmMode.showDecisionStrip,
        calmMode.hideBottomLegend,
      ].filter(Boolean).length)
    : 0;

  const handleApplyLens = useCallback(
    (lens: Exclude<ChartFocusLens, "custom">) => {
      const nextMuted = buildMutedMapForLens(lens, indicators, muted);
      onMutedChange(nextMuted);
      if (calmMode && onCalmModeChange) {
        onCalmModeChange({ ...calmMode, focusLens: lens });
      }
    },
    [calmMode, indicators, muted, onCalmModeChange, onMutedChange],
  );

  const handleToggleCalmKey = useCallback(
    (key: Exclude<keyof ChartCalmMode, "focusLens">) => {
      if (!calmMode || !onCalmModeChange) return;
      const nextVal = !calmMode[key];
      const nextMode: ChartCalmMode = { ...calmMode, [key]: nextVal };
      onCalmModeChange(nextMode);
      if (key === "compactLegend") {
        onCollapsedChange(nextVal);
      }
    },
    [calmMode, onCalmModeChange, onCollapsedChange],
  );

  const handleToggleMuteAll = useCallback(() => {
    if (activeItems.length === 0) return;
    if (visibleCount === 0) {
      const prev = prevMutedBeforeMuteAllRef.current;
      prevMutedBeforeMuteAllRef.current = null;
      if (prev && activeItems.some((item) => !prev[item.key])) {
        onMutedChange({ ...prev });
        return;
      }
      const nextMuted: IndicatorMutedMap = { ...muted };
      for (const item of activeItems) {
        delete nextMuted[item.key];
      }
      onMutedChange(nextMuted);
      return;
    }

    prevMutedBeforeMuteAllRef.current = { ...muted };
    const nextMuted: IndicatorMutedMap = { ...muted };
    for (const item of activeItems) {
      nextMuted[item.key] = true;
    }
    onMutedChange(nextMuted);
  }, [activeItems, muted, onMutedChange, visibleCount]);

  // Global Alt+V shortcut to quickly hide/restore all active indicators
  useEffect(() => {
    if (activeCount === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || !e.altKey) return;
      if (e.key.toLowerCase() !== "v") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      handleToggleMuteAll();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCount, handleToggleMuteAll]);

  // Close floating config window on Escape
  useEffect(() => {
    if (!configOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConfigOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [configOpen]);

  const openConfigFor = (key: IndicatorKey, tab: IndicatorConfigTab = "inputs") => {
    setConfigKey(key);
    setConfigTab(tab);
    setConfigOpen(true);
    setOpenRowMenuKey(null);
    setMobileTrayOpen(false);
  };

  const handleToggleMuted = (key: IndicatorKey) => {
    prevMutedBeforeMuteAllRef.current = null;
    const nextMuted: IndicatorMutedMap = { ...muted };
    if (nextMuted[key]) {
      delete nextMuted[key];
    } else {
      nextMuted[key] = true;
    }
    onMutedChange(nextMuted);
  };

  const handleRemoveIndicator = (key: IndicatorKey) => {
    onIndicatorsChange({
      ...indicators,
      [key]: false,
    });
    if (muted[key]) {
      const nextMuted = { ...muted };
      delete nextMuted[key];
      onMutedChange(nextMuted);
    }
    if (configOpen && configKey === key) {
      setConfigOpen(false);
    }
    setOpenRowMenuKey(null);
  };

  const handleEnableIndicator = (key: IndicatorKey) => {
    onIndicatorsChange({
      ...indicators,
      [key]: true,
    });
    if (muted[key]) {
      const nextMuted = { ...muted };
      delete nextMuted[key];
      onMutedChange(nextMuted);
    }
    setAddMenuOpen(false);
  };

  const handleResetKey = (key: IndicatorKey) => {
    onParamsChange(resetIndicatorParam(params, key));
    setOpenRowMenuKey(null);
  };

  const handleCopyJson = async () => {
    const payload = JSON.stringify(
      {
        indicator: configKey,
        visible: Boolean(indicators[configKey]) && !muted[configKey],
        params: params[configKey],
      },
      null,
      2,
    );
    try {
      await navigator.clipboard?.writeText(payload);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1600);
    } catch {
      /* ignore clipboard failures */
    }
  };

  const selectedMeta = INDICATOR_META[configKey];
  const selectedTitle = getLegendRowLabel(configKey, params, isVi);
  const selectedColor = getEffectiveAccentColor(configKey, params);
  const isSelectedModified = isIndicatorParamModified(params, configKey);

  const pivotMethodSelectItems = useMemo(
    () =>
      PIVOT_METHODS.map((m) => ({
        value: m.value,
        label: isVi ? m.labelVi : m.labelEn,
      })),
    [isVi],
  );

  const trendEngineSelectItems = useMemo<
    Array<{ value: TrendSignalEngine; label: string }>
  >(
    () => [
      {
        value: "twin_trend",
        label: isVi
          ? "Twin Trend Volatility (Mặc định)"
          : "Twin Trend Volatility (Default)",
      },
      { value: "chandelier", label: "Chandelier Volatility (1-Bar)" },
      { value: "chandelier_pro", label: "Chandelier Pro (Hysteresis)" },
      { value: "supertrend", label: "SuperTrend ATR Trailing" },
      { value: "range_filter", label: "Range Filter Pro" },
    ],
    [isVi],
  );

  const trendTrailModeSelectItems = useMemo<
    Array<{ value: TrendSlTrailMode; label: string }>
  >(
    () => [
      {
        value: "dynamic_trail",
        label: isVi
          ? "Bám dải động (Dynamic Trail)"
          : "Dynamic Trail (Post TP3)",
      },
      {
        value: "step_lock",
        label: isVi ? "Khóa từng bậc (Step Lock)" : "Step Lock (BE → TP1)",
      },
      {
        value: "be_tp1",
        label: isVi ? "Hòa vốn tại TP1 (BE at TP1)" : "Move to BE at TP1",
      },
      {
        value: "fixed",
        label: isVi ? "Giữ SL cố định (Fixed SL)" : "Fixed SL",
      },
    ],
    [isVi],
  );

  const rowTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const };

  const windowTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

  if (activeCount === 0 && !extraBelowSlot && !configOpen) {
    return null;
  }

  const hasElevatedOverlay = configOpen || addMenuOpen || calmMenuOpen || openRowMenuKey !== null || mobileTrayOpen;

  return (
    <div
      ref={rootRef}
      data-testid="chart-indicator-legend"
      className={cn(
        "pointer-events-none absolute left-1.5 top-[calc(var(--desk-chart-top-inset,0px)+1.875rem)] flex max-h-[calc(100%-var(--desk-chart-top-inset,0px)-2.25rem)] max-w-[calc(100%-5.25rem)] flex-col items-start gap-1",
        hasElevatedOverlay ? "z-30" : "z-[15]",
        className,
      )}
    >
      <div
        data-testid="indicator-legend-stack"
        className={cn(
          "flex flex-col items-start gap-1 max-w-full transition-[opacity,visibility] duration-150 motion-reduce:transition-none",
          obstructed && !hasElevatedOverlay && "sm:opacity-0 sm:invisible",
        )}
      >
      {isCompactMobile ? (
        <>
          {activeCount > 0 && (
            <div
              data-testid="indicator-legend-controls"
              data-compact="true"
              className={cn(
                "pointer-events-auto relative overflow-hidden inline-flex h-[28px] items-center rounded-[14px] select-none",
                FROSTED_COCKPIT_ISLAND,
              )}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                style={{ backgroundImage: "var(--hud-glass-sheen)" }}
              />
              <button
                type="button"
                data-testid="indicator-legend-collapse-btn"
                aria-expanded={mobileTrayOpen}
                onClick={() => {
                  setConfigOpen(false);
                  setMobileTrayOpen((v) => !v);
                }}
                title={
                  isVi
                    ? `Quản lý chỉ báo (${visibleCount}/${activeCount})`
                    : `Manage indicators (${visibleCount}/${activeCount})`
                }
                className="relative z-10 inline-flex h-full items-center gap-1 pl-1.5 pr-1 font-mono text-[10.5px] touch-manipulation cursor-pointer focus-visible:outline-none"
              >
                <span className="inline-flex items-center gap-[2px]" aria-hidden="true">
                  {activeItems.slice(0, 3).map((item, idx) => {
                    const isMuted = Boolean(muted[item.key]);
                    const dotColor = getEffectiveAccentColor(item.key, params);
                    return (
                      <span
                        key={item.key}
                        className={cn(
                          "size-1.5 rounded-full shrink-0 ring-1 ring-background/80 transition-opacity",
                          idx > 0 && "hidden min-[380px]:inline-block",
                          isMuted && "opacity-30",
                        )}
                        style={{ backgroundColor: dotColor }}
                      />
                    );
                  })}
                </span>
                <span
                  className={cn(
                    "font-semibold tabular-nums leading-none",
                    allMuted ? "text-warn" : "text-foreground",
                  )}
                >
                  {visibleCount}/{activeCount}
                </span>
                <ToggleChevron
                  open={mobileTrayOpen}
                  direction="down"
                  className="size-2.5 text-muted-foreground"
                />
              </button>

              <span className="relative z-10 h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />

              <button
                type="button"
                data-testid="indicator-legend-mute-all-btn"
                aria-pressed={allMuted}
                onClick={handleToggleMuteAll}
                title={
                  allMuted
                    ? isVi
                      ? "Hiện lại toàn bộ chỉ báo"
                      : "Show all indicators"
                    : isVi
                      ? "Ẩn nhanh toàn bộ chỉ báo"
                      : "Hide all indicators"
                }
                aria-label={
                  allMuted
                    ? isVi
                      ? "Hiện lại toàn bộ chỉ báo"
                      : "Show all indicators"
                    : isVi
                      ? "Ẩn nhanh toàn bộ chỉ báo"
                      : "Hide all indicators"
                }
                className={cn(
                  "relative z-10 inline-flex h-full w-6 items-center justify-center touch-manipulation cursor-pointer transition-colors focus-visible:outline-none",
                  allMuted
                    ? "text-warn bg-warn/12"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {allMuted ? <EyeOffIcon className="size-3" /> : <EyeIcon className="size-3" />}
              </button>
            </div>
          )}
          {extraBelowSlot}
        </>
      ) : (
        <>
      {/* Collapsible Top-Left Indicator Legend List */}
      <CollapsibleContent
        open={!collapsed}
        keepMountedAfterOpen={true}
        className="shrink-0 max-w-full"
        innerClassName={cn(
          "flex flex-col items-start gap-1 max-w-full p-px max-h-[min(9rem,28vh)] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:max-h-none sm:overflow-visible",
          configOpen && activeItems.length > 4 && "sm:max-h-[min(10.5rem,30vh)] sm:overflow-y-auto",
        )}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {activeItems.map((item) => {
            const isMuted = Boolean(muted[item.key]);
            const isModified = isIndicatorParamModified(params, item.key);
            const accentColor = getEffectiveAccentColor(item.key, params);
            const rowTitle = getLegendRowLabel(item.key, params, isVi);
            const summary = formatIndicatorParamSummary(item.key, params, isVi);
            const isBeingEdited = configOpen && configKey === item.key;

            return (
              <motion.div
                key={item.key}
                layout={!prefersReducedMotion}
                initial={prefersReducedMotion ? false : { opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
                transition={rowTransition}
                data-testid={`indicator-legend-row-${item.key}`}
                className={cn(
                  "pointer-events-auto relative overflow-hidden group/ind-row inline-flex max-w-full items-center gap-1 rounded-lg px-2 sm:px-1.5 h-[26px] sm:h-6 transition-colors select-none",
                  FROSTED_COCKPIT_ISLAND,
                  isBeingEdited && "border-primary/45 bg-primary/12 dark:bg-primary/15",
                  isMuted && "opacity-55",
                )}
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                  style={{ backgroundImage: "var(--hud-glass-sheen)" }}
                />
                {/* Indicator Identity (click opens parameter config) */}
                <button
                  type="button"
                  onClick={() => openConfigFor(item.key, "inputs")}
                  title={
                    isVi
                      ? `Cấu hình thông số ${rowTitle}`
                      : `Configure ${rowTitle} parameters`
                  }
                  className="relative z-10 inline-flex min-w-0 items-center gap-1.5 text-left rounded focus-visible:outline-none focus-visible:ring-0 cursor-pointer"
                >
                  <span
                    className="size-1.5 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/20"
                    style={{ backgroundColor: accentColor }}
                    aria-hidden="true"
                  />
                  <span
                    className={cn(
                      "truncate text-[11px] sm:text-[10.5px] font-medium text-foreground max-w-[10.5rem] sm:max-w-[13rem]",
                      isMuted && "line-through text-muted-foreground",
                    )}
                  >
                    {rowTitle}
                  </span>
                  <span className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded bg-muted/65 dark:bg-white/[0.06] px-1 py-0.5 font-mono text-[9px] leading-none text-muted-foreground tabular-nums">
                    {isItemAutoHidden(item.key)
                      ? isVi
                        ? `Tự ẩn (${timeframe?.toUpperCase()})`
                        : `Auto-hidden (${timeframe?.toUpperCase()})`
                      : summary}
                    {!isItemAutoHidden(item.key) && isModified && (
                      <span
                        className="size-1 rounded-full bg-foreground/70"
                        title={isVi ? "Đã tùy chỉnh thông số" : "Custom parameters"}
                      />
                    )}
                  </span>
                </button>

                {/* TradingView-style Action Icons: compact on phone (Eye | •••), full row on sm+ */}
                <div className="relative z-10 flex shrink-0 items-center gap-1 sm:gap-0.5 pl-1 sm:pl-0.5 border-l border-border/50 ml-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => handleToggleMuted(item.key)}
                    aria-label={
                      isMuted
                        ? isVi
                          ? `Hiện ${rowTitle}`
                          : `Show ${rowTitle}`
                        : isVi
                          ? `Ẩn ${rowTitle}`
                          : `Hide ${rowTitle}`
                    }
                    title={
                      isMuted
                        ? isVi
                          ? "Hiện trên biểu đồ"
                          : "Show on chart"
                        : isVi
                          ? "Ẩn tạm thời trên biểu đồ"
                          : "Hide on chart"
                    }
                    className={cn(
                      "size-6 sm:size-4 rounded text-muted-foreground hover:text-foreground focus-visible:ring-0",
                      isMuted && "text-warn hover:text-warn",
                    )}
                  >
                    {isMuted ? (
                      <EyeOffIcon className="size-3 sm:size-2.5" />
                    ) : (
                      <EyeIcon className="size-3 sm:size-2.5" />
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    data-testid={`indicator-settings-btn-${item.key}`}
                    onClick={() => openConfigFor(item.key, "inputs")}
                    aria-label={
                      isVi
                        ? `Cài đặt thông số ${rowTitle}`
                        : `${rowTitle} settings`
                    }
                    title={
                      isVi ? "Cấu hình thông số chỉ báo" : "Configure indicator parameters"
                    }
                    className={cn(
                      "hidden sm:inline-flex size-4 rounded text-muted-foreground hover:text-foreground focus-visible:ring-0",
                      isBeingEdited && configTab === "inputs" && "text-foreground bg-muted",
                    )}
                  >
                    <SettingsIcon className="size-2.5" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    data-testid={`indicator-source-btn-${item.key}`}
                    onClick={() => openConfigFor(item.key, "source")}
                    aria-label={
                      isVi
                        ? `Xem cấu trúc thông số ${rowTitle}`
                        : `Inspect ${rowTitle} parameters`
                    }
                    title={isVi ? "Thông số JSON & Chi tiết" : "Parameters JSON & Details"}
                    className={cn(
                      "hidden sm:inline-flex size-4 rounded text-muted-foreground hover:text-foreground focus-visible:ring-0",
                      isBeingEdited && configTab === "source" && "text-foreground bg-muted",
                    )}
                  >
                    <BracesIcon className="size-2.5" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    data-testid={`indicator-remove-btn-${item.key}`}
                    onClick={() => handleRemoveIndicator(item.key)}
                    aria-label={
                      isVi ? `Gỡ ${rowTitle}` : `Remove ${rowTitle}`
                    }
                    title={isVi ? "Tắt / gỡ chỉ báo" : "Remove indicator"}
                    className="hidden sm:inline-flex size-4 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 focus-visible:ring-0"
                  >
                    <Trash2Icon className="size-2.5" />
                  </Button>

                  <Popover
                    open={openRowMenuKey === item.key}
                    onOpenChange={(nextOpen) =>
                      setOpenRowMenuKey(nextOpen ? item.key : null)
                    }
                  >
                    <PopoverTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={isVi ? "Thêm tùy chọn" : "More options"}
                          title={isVi ? "Thêm tùy chọn" : "More options"}
                          className="size-6 sm:size-4 rounded text-muted-foreground hover:text-foreground focus-visible:ring-0"
                        >
                          <MoreHorizontalIcon className="size-3 sm:size-2.5" />
                        </Button>
                      }
                    />
                    <PopoverContent
                      align="start"
                      sideOffset={4}
                      className="w-52 p-1.5 rounded-xl z-[110] flex flex-col gap-0.5 pointer-events-auto"
                    >
                      <Button
                        variant="ghost"
                        size="xs"
                        fullWidth
                        onClick={() => openConfigFor(item.key, "inputs")}
                        className="justify-start gap-2 h-7 px-2 text-xs font-normal focus-visible:ring-0"
                      >
                        <SettingsIcon className="size-3.5 text-foreground" />
                        <span>{isVi ? "Cấu hình thông số..." : "Settings..."}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        fullWidth
                        onClick={() => openConfigFor(item.key, "style")}
                        className="justify-start gap-2 h-7 px-2 text-xs font-normal focus-visible:ring-0"
                      >
                        <SlidersHorizontalIcon className="size-3.5 text-muted-foreground" />
                        <span>{isVi ? "Kiểu & Hiển thị" : "Style & Visibility"}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        fullWidth
                        disabled={!isModified}
                        onClick={() => handleResetKey(item.key)}
                        className="justify-start gap-2 h-7 px-2 text-xs font-normal focus-visible:ring-0"
                      >
                        <RotateCcwIcon className="size-3.5 text-muted-foreground" />
                        <span>{isVi ? "Khôi phục mặc định" : "Reset defaults"}</span>
                      </Button>
                      <div className="my-0.5 h-px bg-border/60" />
                      <Button
                        variant="ghost"
                        size="xs"
                        fullWidth
                        onClick={() => {
                          setOpenRowMenuKey(null);
                          onOpenFullSettings?.();
                        }}
                        className="justify-start gap-2 h-7 px-2 text-xs font-normal focus-visible:ring-0"
                      >
                        <SparklesIcon className="size-3.5 text-muted-foreground" />
                        <span>{isVi ? "Tất cả chỉ báo & Preset..." : "All indicators & presets..."}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        fullWidth
                        onClick={() => handleRemoveIndicator(item.key)}
                        className="justify-start gap-2 h-7 px-2 text-xs font-normal text-destructive hover:text-destructive hover:bg-destructive/10 focus-visible:ring-0"
                      >
                        <Trash2Icon className="size-3.5" />
                        <span>{isVi ? "Gỡ chỉ báo này" : "Remove indicator"}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        fullWidth
                        onClick={() => {
                          setOpenRowMenuKey(null);
                          onIndicatorsChange({ ...PRESETS.clean });
                        }}
                        className="justify-start gap-2 h-7 px-2 text-xs font-normal text-destructive hover:text-destructive hover:bg-destructive/10 focus-visible:ring-0"
                      >
                        <Trash2Icon className="size-3.5" />
                        <span>{isVi ? "Ẩn toàn bộ (Nến trơn)" : "Clear all indicators"}</span>
                      </Button>
                    </PopoverContent>
                  </Popover>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </CollapsibleContent>

      {/* Collapse / Expand Chevron Row + Quick Add (hidden when no indicators are active) */}
      {activeCount > 0 && (
        <div
          data-testid="indicator-legend-controls"
          className="pointer-events-auto shrink-0 flex items-center gap-1"
        >
          {/* Single unified Suite Chip when collapsed — opens Chart Settings -> Indicators */}
          {collapsed && onOpenFullSettings && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              data-testid="indicator-suite-chip"
              onClick={onOpenFullSettings}
              title={
                isVi
                  ? "Mở cài đặt biểu đồ để bật/tắt & cấu hình từng chỉ báo"
                  : "Open Chart Settings to configure each indicator"
              }
              className={cn(
                "relative overflow-hidden h-7 sm:h-5 px-2 rounded-md gap-1.5 text-micro font-medium transition-colors focus-visible:ring-0",
                FROSTED_COCKPIT_ISLAND,
                allMuted ? "text-warn border-warn/40" : "text-foreground hover:border-primary/45",
              )}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                style={{ backgroundImage: "var(--hud-glass-sheen)" }}
              />
              <span className="relative z-10 inline-flex items-center gap-0.5" aria-hidden="true">
                {activeItems.slice(0, 4).map((item) => {
                  const isMuted = Boolean(muted[item.key]) || isItemAutoHidden(item.key);
                  return (
                    <span
                      key={item.key}
                      className={cn("size-1.5 rounded-full shrink-0", isMuted && "opacity-30")}
                      style={{ backgroundColor: getEffectiveAccentColor(item.key, params) }}
                    />
                  );
                })}
              </span>
              <span className="relative z-10">
                {isVi ? "Bộ chỉ báo" : "Indicators"}
              </span>
              <span className="relative z-10 font-mono tabular-nums text-muted-foreground">
                {visibleCount}/{activeCount}
                {autoHiddenCount > 0 ? ` · ${autoHiddenCount} ${isVi ? "tự ẩn" : "auto"}` : ""}
              </span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="xs"
            data-testid="indicator-legend-collapse-btn"
            aria-expanded={!collapsed}
            onClick={() => onCollapsedChange(!collapsed)}
            title={
              collapsed
                ? isVi
                  ? `Mở danh sách chỉ báo (${visibleCount}/${activeCount})`
                  : `Expand indicator legend (${visibleCount}/${activeCount})`
                : isVi
                  ? "Thu gọn danh sách chỉ báo"
                  : "Collapse indicator legend"
            }
            className={cn(
              "relative overflow-hidden h-7 sm:h-5 px-1.5 sm:px-1 rounded-md gap-1 text-micro font-mono tabular-nums transition-all duration-200 focus-visible:ring-0",
              FROSTED_COCKPIT_ISLAND,
              collapsed && !onOpenFullSettings ? "px-2 sm:px-1.5" : "w-7 sm:w-5 justify-center",
            )}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
              style={{ backgroundImage: "var(--hud-glass-sheen)" }}
            />
            <ToggleChevron
              open={!collapsed}
              direction="down"
              className="relative z-10 size-3 text-muted-foreground"
            />
            {collapsed && !onOpenFullSettings && (
              <span
                className={cn(
                  "relative z-10 text-micro font-semibold",
                  allMuted ? "text-warn" : "text-foreground",
                )}
              >
                {visibleCount}/{activeCount}
                {autoHiddenCount > 0 ? (
                  <span className="ml-1 font-normal text-muted-foreground">
                    · {autoHiddenCount} {isVi ? "tự ẩn" : "auto"}
                  </span>
                ) : null}
              </span>
            )}
          </Button>

          {/* Calm Mode & Focus Lenses popover (live A/B comparison controls) */}
          {calmMode && onCalmModeChange && (
            <Popover open={calmMenuOpen} onOpenChange={setCalmMenuOpen}>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    data-testid="indicator-calm-btn"
                    title={
                      isVi
                        ? "Chế độ Dịu mắt & lọc chỉ báo nhanh"
                        : "Calm display & focus lenses"
                    }
                    className={cn(
                      "relative overflow-hidden h-7 sm:h-5 px-2 sm:px-1.5 rounded-md gap-1 text-micro font-mono transition-colors focus-visible:ring-0",
                      FROSTED_COCKPIT_ISLAND,
                      calmOptionCount > 0
                        ? "text-foreground border-primary/40"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                      style={{ backgroundImage: "var(--hud-glass-sheen)" }}
                    />
                    <SlidersHorizontalIcon className="relative z-10 size-2.5" />
                    <span className="relative z-10">
                      {isVi ? "Dịu mắt" : "Calm"}
                    </span>
                    <span className="relative z-10 tabular-nums text-muted-foreground">
                      {calmOptionCount}/7
                    </span>
                  </Button>
                }
              />
              <PopoverContent
                align="start"
                sideOffset={4}
                className={cn(
                  "w-[min(20rem,calc(100dvw-1rem))] p-2.5 rounded-xl z-[110] flex flex-col gap-2 pointer-events-auto",
                  FROSTED_POPOVER_SURFACE,
                )}
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-border/60">
                  <span className="text-[11px] font-semibold text-foreground">
                    {isVi ? "Chế độ nhìn & Dịu mắt" : "Focus Lenses & Calm Mode"}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                    {calmOptionCount}/7
                  </span>
                </div>

                {/* Focus Lenses */}
                <div className="space-y-1">
                  <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {isVi ? "Lọc nhanh 1 chạm" : "Quick Lens"}
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: "balanced", vi: "Cân bằng (Tất cả)", en: "Balanced (All)" },
                        { id: "trend", vi: "1 · Xu hướng", en: "1 · Trend" },
                        { id: "levels", vi: "2 · Vùng giá", en: "2 · Levels" },
                        { id: "naked", vi: "3 · Nến trơn", en: "3 · Naked" },
                      ] as const
                    ).map((lens) => {
                      const active = calmMode.focusLens === lens.id;
                      return (
                        <button
                          key={lens.id}
                          type="button"
                          data-testid={`calm-lens-${lens.id}`}
                          onClick={() => handleApplyLens(lens.id)}
                          className={cn(
                            "h-7 rounded-md border px-2 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-0",
                            active
                              ? "border-primary/50 bg-primary/12 text-foreground"
                              : "border-border/60 bg-background/40 text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {isVi ? lens.vi : lens.en}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Individual toggle switches for A/B evaluation */}
                <div className="space-y-1 pt-1 border-t border-border/60">
                  <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {isVi ? "Từng cải tiến (bật/tắt để đối chiếu)" : "Individual options"}
                  </span>
                  {(
                    [
                      { key: "compactLegend", vi: "Gom 6 chip thành 1 thanh", en: "Compact single-line legend" },
                      { key: "alignLabelsRight", vi: "Gom nhãn mép phải + ±pt", en: "Align right labels + delta" },
                      { key: "proximityFocus", vi: "Làm mờ mốc giá xa", en: "Fade distant price levels" },
                      { key: "monochromeLevels", vi: "Màu dịu 2 tầng nhấn", en: "Calm 2-tier monochrome" },
                      { key: "quietBreaks", vi: "Giảm rối vạch nghỉ phiên", en: "Quiet session break lines" },
                      { key: "showDecisionStrip", vi: "Tóm tắt 3 giây dưới chart", en: "3-second decision strip" },
                      { key: "hideBottomLegend", vi: "Ẩn thanh lặp đáy trái", en: "Hide duplicate bottom bar" },
                    ] as const
                  ).map((opt) => {
                    const checked = calmMode[opt.key];
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        data-testid={`calm-toggle-${opt.key}`}
                        onClick={() => handleToggleCalmKey(opt.key)}
                        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[11px] hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-0"
                      >
                        <span className={checked ? "text-foreground" : "text-muted-foreground"}>
                          {isVi ? opt.vi : opt.en}
                        </span>
                        <span
                          className={cn(
                            "inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors",
                            checked ? "bg-primary justify-end" : "bg-border justify-start",
                          )}
                        >
                          <span className="size-3 rounded-full bg-background" />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
                  <button
                    type="button"
                    data-testid="calm-preset-classic"
                    onClick={() => {
                      onCalmModeChange({ ...CLASSIC_CALM_MODE });
                      onCollapsedChange(false);
                    }}
                    className="text-[11px] text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-0"
                  >
                    {isVi ? "Về mặc định cũ" : "Classic baseline"}
                  </button>
                  <button
                    type="button"
                    data-testid="calm-preset-all"
                    onClick={() => {
                      onCalmModeChange({ ...DEFAULT_CALM_MODE });
                      onCollapsedChange(true);
                    }}
                    className="text-[11px] font-medium text-primary hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-0"
                  >
                    {isVi ? "Bật hết (Dịu mắt)" : "Enable all"}
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          )}

          {/* Quick Hide / Show All Indicators toggle (Alt+V) */}
          <Button
            type="button"
            variant="outline"
            size="xs"
            data-testid="indicator-legend-mute-all-btn"
            aria-pressed={allMuted}
            onClick={handleToggleMuteAll}
            title={
              allMuted
                ? isVi
                  ? "Hiện lại toàn bộ chỉ báo (Alt+V)"
                  : "Show all indicators (Alt+V)"
                : isVi
                  ? "Ẩn nhanh toàn bộ chỉ báo (Alt+V)"
                  : "Hide all indicators (Alt+V)"
            }
            aria-label={
              allMuted
                ? isVi
                  ? "Hiện lại toàn bộ chỉ báo"
                  : "Show all indicators"
                : isVi
                  ? "Ẩn nhanh toàn bộ chỉ báo"
                  : "Hide all indicators"
            }
            className={cn(
              "relative overflow-hidden h-7 w-7 sm:h-5 sm:w-5 p-0 rounded-md justify-center font-mono transition-colors duration-150 focus-visible:ring-0",
              FROSTED_COCKPIT_ISLAND,
              allMuted
                ? "text-warn border-warn/45 bg-warn/12 hover:text-warn"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
              style={{ backgroundImage: "var(--hud-glass-sheen)" }}
            />
            {allMuted ? (
              <EyeOffIcon className="relative z-10 size-3" />
            ) : (
              <EyeIcon className="relative z-10 size-3" />
            )}
          </Button>

          {/* Quick Add Indicator trigger (visible when expanded) */}
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.div
                key="indicator-quick-add"
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9, x: -4 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, x: -4 }}
                transition={rowTransition}
              >
                <Popover open={addMenuOpen} onOpenChange={setAddMenuOpen}>
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        data-testid="indicator-legend-add-btn"
                        title={isVi ? "Thêm chỉ báo lên biểu đồ" : "Add indicator to chart"}
                        className={cn(
                          "relative overflow-hidden h-7 sm:h-5 px-2 sm:px-1.5 rounded-md gap-1 text-micro font-mono text-muted-foreground hover:text-foreground focus-visible:ring-0",
                          FROSTED_COCKPIT_ISLAND,
                        )}
                      >
                        <span
                          aria-hidden
                          className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
                          style={{ backgroundImage: "var(--hud-glass-sheen)" }}
                        />
                        <PlusIcon className="relative z-10 size-2.5" />
                      </Button>
                    }
                  />
                  <PopoverContent
                    align="start"
                    sideOffset={4}
                    className="w-[min(18rem,calc(100dvw-1rem))] p-2 rounded-xl z-[110] flex flex-col gap-1.5 pointer-events-auto"
                  >
                    <div className="flex items-center justify-between px-1 pb-1 border-b border-border/60">
                      <span className="text-[11px] font-bold text-foreground">
                        {isVi ? "Bật nhanh chỉ báo" : "Quick Add Indicator"}
                      </span>
                      {onOpenFullSettings && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            setAddMenuOpen(false);
                            onOpenFullSettings();
                          }}
                          className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground focus-visible:ring-0"
                        >
                          {isVi ? "Quản lý" : "Manage"}
                        </Button>
                      )}
                    </div>
                    <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
                      {(inactiveItems.length > 0 ? inactiveItems : ACTIVE_INDICATOR_META_LIST).map((item) => {
                        const isActive = Boolean(indicators[item.key]);
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() =>
                              isActive
                                ? openConfigFor(item.key, "inputs")
                                : handleEnableIndicator(item.key)
                            }
                            className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-accent/70 transition-colors cursor-pointer focus-visible:outline-none"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: item.color }}
                              />
                              <span className="truncate font-medium text-foreground">
                                {getLegendRowLabel(item.key, params, isVi)}
                              </span>
                            </span>
                            <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                              {isActive
                                ? isVi
                                  ? "Cài đặt"
                                  : "Config"
                                : "+"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </PopoverContent>
                </Popover>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Optional stacked slot below the legend pill */}
      {extraBelowSlot}
        </>
      )}
      </div>

      {/* Mobile Compact Floating Indicator Manager Tray */}
      <AnimatePresence>
        {isCompactMobile && mobileTrayOpen && !configOpen && (
          <motion.section
            key="mobile-indicator-tray"
            data-testid="mobile-indicator-tray"
            role="dialog"
            aria-label={isVi ? "Quản lý chỉ báo trên biểu đồ" : "Chart indicators"}
            initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            transition={rowTransition}
            className={cn(
              "pointer-events-auto relative mt-0.5 w-[min(19.5rem,calc(100vw-1rem))] rounded-xl overflow-hidden flex flex-col",
              FROSTED_POPOVER_SURFACE,
              "backdrop-blur-xl dark:border-white/[0.07] shadow-[inset_0_1px_0_rgb(255_255_255/0.55),0_12px_32px_-12px_rgb(0_0_0/0.18)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.045),0_14px_36px_-10px_rgb(0_0_0/0.78)]",
            )}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
              style={{ backgroundImage: "var(--hud-glass-sheen)" }}
            />

            {/* Tray Header */}
            <div
              className={cn(
                "relative z-10 flex items-center justify-between gap-2 px-3 py-2 border-b border-border/60",
                FROSTED_PANEL_CHROME,
              )}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-bold text-foreground">
                  {isVi ? "Chỉ báo" : "Indicators"}
                </span>
                <span className="rounded bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-muted-foreground">
                  {visibleCount}/{activeCount}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {inactiveItems.length > 0 && (
                  <Button
                    type="button"
                    variant={mobileAddExpanded ? "secondary" : "outline"}
                    size="xs"
                    onClick={() => setMobileAddExpanded((v) => !v)}
                    className="h-6 px-2 gap-1 text-[10.5px] font-semibold rounded-md focus-visible:ring-0"
                  >
                    <PlusIcon className="size-3" />
                    <span>{isVi ? "Thêm" : "Add"}</span>
                  </Button>
                )}
                {onOpenFullSettings && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setMobileTrayOpen(false);
                      onOpenFullSettings();
                    }}
                    className="h-6 px-2 gap-1 text-[10.5px] text-muted-foreground hover:text-foreground focus-visible:ring-0"
                  >
                    <SparklesIcon className="size-3" />
                    <span>{isVi ? "Preset" : "Presets"}</span>
                  </Button>
                )}
              </div>
            </div>

            {/* Active Indicator Rows */}
            <div className="relative z-10 max-h-[min(14.5rem,38vh)] overflow-y-auto divide-y divide-border/45">
              {activeItems.map((item) => {
                const isMuted = Boolean(muted[item.key]);
                const accentColor = getEffectiveAccentColor(item.key, params);
                const rowTitle = getLegendRowLabel(item.key, params, isVi);
                const summary = formatIndicatorParamSummary(item.key, params, isVi);
                return (
                  <div
                    key={item.key}
                    data-testid={`indicator-legend-row-${item.key}`}
                    className={cn(
                      "flex items-center justify-between gap-2 px-3 py-1.5 min-h-[38px]",
                      isMuted && "opacity-60",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => openConfigFor(item.key, "inputs")}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer touch-manipulation focus-visible:outline-none"
                    >
                      <span
                        className="size-2 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/20"
                        style={{ backgroundColor: accentColor }}
                        aria-hidden="true"
                      />
                      <span
                        className={cn(
                          "truncate text-xs font-medium text-foreground",
                          isMuted && "line-through text-muted-foreground",
                        )}
                      >
                        {rowTitle}
                      </span>
                      <span className="shrink-0 rounded bg-muted/65 dark:bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] leading-none text-muted-foreground tabular-nums">
                        {summary}
                      </span>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handleToggleMuted(item.key)}
                        aria-label={isMuted ? (isVi ? `Hiện ${rowTitle}` : `Show ${rowTitle}`) : (isVi ? `Ẩn ${rowTitle}` : `Hide ${rowTitle}`)}
                        className={cn(
                          "size-7 rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-0",
                          isMuted && "text-warn hover:text-warn",
                        )}
                      >
                        {isMuted ? <EyeOffIcon className="size-3.5" /> : <EyeIcon className="size-3.5" />}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        data-testid={`indicator-settings-btn-${item.key}`}
                        onClick={() => openConfigFor(item.key, "inputs")}
                        aria-label={isVi ? `Cài đặt thông số ${rowTitle}` : `${rowTitle} settings`}
                        className="size-7 rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-0"
                      >
                        <SettingsIcon className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        data-testid={`indicator-remove-btn-${item.key}`}
                        onClick={() => handleRemoveIndicator(item.key)}
                        aria-label={isVi ? `Gỡ ${rowTitle}` : `Remove ${rowTitle}`}
                        className="size-7 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 focus-visible:ring-0"
                      >
                        <Trash2Icon className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inline Quick-Add Inactive Indicators */}
            {mobileAddExpanded && inactiveItems.length > 0 && (
              <div className="relative z-10 border-t border-border/60 bg-muted/25 px-3 py-2 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Bật thêm chỉ báo" : "Quick Add"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {inactiveItems.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleEnableIndicator(item.key)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-background/70 px-2 py-1 text-[11px] font-medium text-foreground hover:bg-accent/70 cursor-pointer touch-manipulation"
                    >
                      <span
                        className="size-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{getLegendRowLabel(item.key, params, isVi)}</span>
                      <PlusIcon className="size-2.5 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Tray Footer */}
            {activeCount > 0 && (
              <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-1.5 border-t border-border/55 bg-muted/20">
                <button
                  type="button"
                  onClick={handleToggleMuteAll}
                  className="text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer touch-manipulation"
                >
                  {allMuted
                    ? isVi
                      ? "Hiện tất cả"
                      : "Show all"
                    : isVi
                      ? "Ẩn tạm tất cả"
                      : "Hide all"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileTrayOpen(false);
                    onIndicatorsChange({ ...PRESETS.clean });
                  }}
                  className="text-[11px] font-medium text-destructive hover:underline cursor-pointer touch-manipulation"
                >
                  {isVi ? "Nến trơn" : "Clear all"}
                </button>
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating On-Chart Indicator Parameter Configuration Window (locked to selected indicator) */}
      <AnimatePresence>
        {configOpen && (
          <motion.section
            key="indicator-config-window"
            data-testid="indicator-config-window"
            role="dialog"
            aria-label={
              isVi
                ? `Cấu hình thông số ${selectedTitle}`
                : `Configure ${selectedTitle}`
            }
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, y: -8, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -8, scale: 0.96 }
            }
            transition={windowTransition}
            className={cn(
              "pointer-events-auto relative mt-1 min-h-0 max-h-full w-[min(22rem,calc(100dvw-1.5rem))] sm:w-[368px] max-w-full rounded-xl overflow-hidden flex flex-col",
              FROSTED_CHART_HUD_CARD,
            )}
          >
            {/* Optional surface token hook (neutralized via globals.css) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
              style={{ backgroundImage: "var(--hud-glass-sheen)" }}
            />

            {/* Static Header Locked to the Selected Indicator (no dropdown list) */}
            <div
              className={cn(
                "relative z-10 shrink-0 flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-border/60",
                FROSTED_PANEL_CHROME,
              )}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span
                  className="flex size-5 items-center justify-center rounded-md shrink-0 border"
                  style={{
                    backgroundColor: `${selectedColor}1a`,
                    borderColor: `${selectedColor}45`,
                    color: selectedColor,
                  }}
                >
                  {renderIndicatorIcon(configKey, "size-3")}
                </span>

                <div className="min-w-0 flex-1">
                  <div
                    data-testid="indicator-config-title"
                    className="truncate text-[11.5px] font-bold text-foreground leading-tight"
                  >
                    {selectedTitle}
                  </div>
                  <div className="truncate text-[9.5px] font-mono text-muted-foreground leading-tight mt-0.5">
                    {formatIndicatorParamSummary(configKey, params, isVi)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {isSelectedModified && (
                  <Badge variant="outline" size="sm" className="h-4.5 px-1 text-[9px] font-mono border-border-strong text-foreground/80">
                    {isVi ? "Tùy biến" : "Custom"}
                  </Badge>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  data-testid="indicator-config-close-btn"
                  onClick={() => setConfigOpen(false)}
                  aria-label={isVi ? "Đóng cửa sổ thông số" : "Close parameter window"}
                  className="size-5.5 rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-0"
                >
                  <XIcon className="size-3" />
                </Button>
              </div>
            </div>

            {/* Window Body */}
            <div className="relative z-10 min-h-0 flex-1 flex flex-col">
              <Tabs
                variant="underline"
                value={configTab}
                onValueChange={(val) => setConfigTab(val as IndicatorConfigTab)}
                className="flex min-h-0 flex-1 flex-col w-full gap-0 [--ring:transparent]"
              >
                <div className={cn("shrink-0 px-2.5 border-b border-border/60", FROSTED_PANEL_CHROME)}>
                  <Tabs.List className="h-7 gap-2.5 p-0 border-b-0">
                    <Tabs.Trigger
                      value="inputs"
                      className="h-7 px-1.5 text-[10.5px] font-semibold focus-visible:ring-0 focus-visible:ring-transparent focus-visible:outline-none outline-none"
                    >
                      {isVi ? "Thông số" : "Inputs"}
                    </Tabs.Trigger>
                    <Tabs.Trigger
                      value="style"
                      className="h-7 px-1.5 text-[10.5px] font-semibold focus-visible:ring-0 focus-visible:ring-transparent focus-visible:outline-none outline-none"
                    >
                      {isVi ? "Hiển thị & Kiểu" : "Style & Visibility"}
                    </Tabs.Trigger>
                    <Tabs.Trigger
                      value="source"
                      className="h-7 px-1.5 text-[10.5px] font-semibold gap-1 focus-visible:ring-0 focus-visible:ring-transparent focus-visible:outline-none outline-none"
                    >
                      <BracesIcon className="size-2.5" />
                      <span>JSON</span>
                    </Tabs.Trigger>
                  </Tabs.List>
                </div>

                <div className="min-h-0 flex-1 max-h-[min(26rem,58dvh)] overflow-y-auto p-3">
                  <AnimatedHeightSwitch switchKey={`${configKey}:${configTab}`}>
                    {configTab === "inputs" && (
                      <div className="space-y-3">
                        <p className="text-[11px] text-muted-foreground leading-relaxed px-0.5">
                          {isVi ? selectedMeta.descVi : selectedMeta.descEn}
                        </p>

                        <IndicatorParamInputs
                          indicatorKey={configKey}
                          params={params}
                          onParamsChange={onParamsChange}
                          isVi={isVi}
                          pivotMethodSelectItems={pivotMethodSelectItems}
                          trendEngineSelectItems={trendEngineSelectItems}
                          trendTrailModeSelectItems={trendTrailModeSelectItems}
                        />
                      </div>
                    )}

                    {configTab === "style" && (
                      <IndicatorStyleTab
                        indicatorKey={configKey}
                        indicators={indicators}
                        onIndicatorsChange={onIndicatorsChange}
                        muted={muted}
                        onToggleMuted={handleToggleMuted}
                        params={params}
                        onParamsChange={onParamsChange}
                        isVi={isVi}
                      />
                    )}

                    {configTab === "source" && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono text-muted-foreground">
                            {`config.${configKey}`}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={handleCopyJson}
                            className="h-6 px-2 gap-1 text-[10px] font-mono focus-visible:ring-0"
                          >
                            {copiedJson ? (
                              <>
                                <CheckIcon className="size-3 text-bull" />
                                <span>{isVi ? "Đã chép" : "Copied"}</span>
                              </>
                            ) : (
                              <>
                                <CopyIcon className="size-3" />
                                <span>{isVi ? "Sao chép" : "Copy"}</span>
                              </>
                            )}
                          </Button>
                        </div>
                        <pre
                          className={cn(
                            "rounded-xl p-2.5 font-mono text-[10.5px] leading-relaxed overflow-x-auto text-foreground",
                            FROSTED_PANEL_SUBCARD,
                          )}
                        >
                          {JSON.stringify(
                            {
                              indicator: configKey,
                              enabled: Boolean(indicators[configKey]),
                              muted: Boolean(muted[configKey]),
                              params: params[configKey],
                            },
                            null,
                            2,
                          )}
                        </pre>
                      </div>
                    )}
                  </AnimatedHeightSwitch>
                </div>
              </Tabs>

              {/* Footer */}
              <div
                className={cn(
                  "shrink-0 flex items-center justify-between gap-2 px-2.5 py-1.5 border-t border-border/60",
                  FROSTED_PANEL_CHROME,
                )}
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={!isSelectedModified}
                  onClick={() => handleResetKey(configKey)}
                  className="h-6 px-2 gap-1 text-[10.5px] text-muted-foreground hover:text-foreground focus-visible:ring-0"
                >
                  <RotateCcwIcon className="size-2.5" />
                  <span>{isVi ? "Mặc định" : "Defaults"}</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => setConfigOpen(false)}
                  className="h-6 px-2.5 text-[10.5px] font-semibold focus-visible:ring-0"
                >
                  {isVi ? "Xong" : "Done"}
                </Button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
});

