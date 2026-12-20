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
  PIVOT_LEVEL_KEYS,
  formatIndicatorParamSummary,
  isIndicatorParamModified,
  resetIndicatorParam,
  type EmaSource,
  type IndicatorLineStyle,
  type IndicatorMutedMap,
  type IndicatorParams,
  type PivotLevelKey,
  type SrMethod,
  type VwapAnchor,
} from "@/lib/desk/indicator-params";
import type {
  TrendExecMode,
  TrendSignalEngine,
  TrendSignalSource,
  TrendSlCalcMode,
  TrendSlExitMode,
  TrendSlTrailMode,
  TrendTp3Action,
} from "@/lib/forex/indicators/suite/signals/trend-signals-pro";
import type { PivotAnchor, PivotMethod } from "@/lib/forex/indicators/pivot-points";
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
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_SUBCARD,
  FROSTED_POPOVER_SURFACE,
} from "@/components/panelui/frosted-surface";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import { Select } from "@/components/panelui/select";
import { Slider } from "@/components/panelui/slider";
import { Switch } from "@/components/panelui/switch";
import { Tabs } from "@/components/panelui/tabs";

export type IndicatorConfigTab = "inputs" | "style" | "source";

export interface ChartIndicatorLegendProps {
  xauWaveSummary?: string;
  asianSweepSummary?: string;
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
  onOpenFullSettings?: () => void;
  extraBelowSlot?: React.ReactNode;
  className?: string;
}

const formatMultiplier = (v: number) => `${v.toFixed(1)}×`;

const EMA_PERIOD_PRESETS = [21, 34, 50, 89, 200] as const;
const LINE_WIDTH_OPTIONS = [0, 1, 1.5, 2, 2.5] as const;
const PIVOT_WIDTH_OPTIONS = [1, 1.5, 2] as const;
const COLOR_SWATCHES = [
  "",
  "#EF4444",
  "#F59E0B",
  "#10B981",
  "#06B6D4",
  "#3B82F6",
  "#A855F7",
] as const;

const PIVOT_METHODS: Array<{ value: PivotMethod; labelVi: string; labelEn: string }> = [
  { value: "fibonacci", labelVi: "Fibonacci (Chuẩn TV)", labelEn: "Fibonacci (TV)" },
  { value: "traditional", labelVi: "Traditional", labelEn: "Traditional" },
  { value: "classic", labelVi: "Classic", labelEn: "Classic" },
  { value: "woodie", labelVi: "Woodie", labelEn: "Woodie" },
  { value: "camarilla", labelVi: "Camarilla", labelEn: "Camarilla" },
  { value: "dm", labelVi: "DeMark (DM)", labelEn: "DeMark (DM)" },
];

const PIVOT_ANCHORS: Array<{ value: PivotAnchor; labelVi: string; labelEn: string }> = [
  { value: "auto", labelVi: "Tự động", labelEn: "Auto" },
  { value: "daily", labelVi: "Ngày", labelEn: "Daily" },
  { value: "weekly", labelVi: "Tuần", labelEn: "Weekly" },
  { value: "monthly", labelVi: "Tháng", labelEn: "Monthly" },
];

const LINE_STYLE_OPTIONS: Array<{ value: IndicatorLineStyle; labelVi: string; labelEn: string }> = [
  { value: "solid", labelVi: "Liền", labelEn: "Solid" },
  { value: "dashed", labelVi: "Đứt", labelEn: "Dashed" },
  { value: "dotted", labelVi: "Chấm", labelEn: "Dotted" },
];

const EMA_SOURCE_OPTIONS: Array<{ value: EmaSource; label: string }> = [
  { value: "close", label: "Close" },
  { value: "hl2", label: "HL2" },
  { value: "hlc3", label: "HLC3" },
  { value: "ohlc4", label: "OHLC4" },
];

function getLegendRowLabel(
  key: IndicatorKey,
  params: IndicatorParams,
  isVi: boolean,
): string {
  if (key === "ema") {
    return isVi ? `Đường EMA ${params.ema.period}` : `EMA ${params.ema.period} Trend`;
  }
  if (key === "vwap") {
    return "Anchored VWAP";
  }
  if (key === "sr") {
    return isVi ? "Vùng Hỗ Trợ / Kháng Cự" : "Support & Resistance";
  }
  if (key === "pp") {
    return isVi ? "Điểm Xoay Pivot" : "Pivot Points";
  }
  if (key === "ob") {
    return isVi ? "Khối Lệnh SMC (OB/FVG)" : "SMC Order Blocks & FVG";
  }
  if (key === "liq") {
    return isVi ? "Thanh Khoản BSL/SSL" : "Liquidity & Sweeps";
  }
  if (key === "kz") {
    return "ICT Killzones";
  }
  if (key === "structure") {
    return isVi ? "Cấu Trúc BOS / CHoCH" : "Structure BOS / CHoCH";
  }
  if (key === "htf") {
    return "HTF Key Levels";
  }
  if (key === "orb_fvg") {
    return "NY ORB(30m) + FVG";
  }
  if (key === "mtf_dash") {
    return isVi ? "Bảng Đồng Thuận MTF" : "MTF Matrix";
  }
  if (key === "asian_sweep") return isVi ? "Quét biên Á XAUUSD" : "XAUUSD Asian Range Sweep";
  if (key === "xau_wave") return isVi ? "Sóng phiên XAUUSD" : "XAUUSD Session Wave";
  if (key === "trend_signals") {
    return "Trend Signals Pro";
  }
  return isVi ? "Vùng Nghỉ Thị Trường" : "Market Breaks";
}

function getEffectiveAccentColor(key: IndicatorKey, params: IndicatorParams): string {
  if (key === "ema" && params.ema.color) return params.ema.color;
  if (key === "vwap" && params.vwap.color) return params.vwap.color;
  return INDICATOR_META[key].color;
}

export const ChartIndicatorLegend = memo(function ChartIndicatorLegend({
  xauWaveSummary,
  asianSweepSummary,
  indicators,
  onIndicatorsChange,
  muted,
  onMutedChange,
  params,
  onParamsChange,
  collapsed,
  onCollapsedChange,
  obstructed = false,
  onOpenFullSettings,
  extraBelowSlot,
  className,
}: ChartIndicatorLegendProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const prefersReducedMotion = useReducedMotion();
  const summaryFor = (key: IndicatorKey) => {
    if (key === "xau_wave" && xauWaveSummary) return xauWaveSummary;
    if (key === "asian_sweep" && asianSweepSummary) return asianSweepSummary;
    return formatIndicatorParamSummary(key, params, isVi);
  };

  const [configOpen, setConfigOpen] = useState(false);
  const [configMinimized, setConfigMinimized] = useState(false);
  const [configKey, setConfigKey] = useState<IndicatorKey>("htf");
  const [configTab, setConfigTab] = useState<IndicatorConfigTab>("inputs");
  const [addMenuOpen, setAddMenuOpen] = useState(false);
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

  const activeCount = activeItems.length;
  const visibleCount = activeItems.filter((item) => !muted[item.key]).length;
  const allMuted = activeCount > 0 && visibleCount === 0;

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
    setConfigMinimized(false);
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

  const hasElevatedOverlay = configOpen || addMenuOpen || openRowMenuKey !== null || mobileTrayOpen;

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
            const summary = summaryFor(item.key);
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
                    {summary}
                    {isModified && (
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
              collapsed ? "px-2 sm:px-1.5" : "w-7 sm:w-5 justify-center",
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
            {collapsed && (
              <span
                className={cn(
                  "relative z-10 text-micro font-semibold",
                  allMuted ? "text-warn" : "text-foreground",
                )}
              >
                {visibleCount}/{activeCount}
              </span>
            )}
          </Button>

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
              "backdrop-blur-xl dark:border-white/[0.11] shadow-[inset_0_1px_0_rgb(255_255_255/0.55),0_12px_32px_-12px_rgb(0_0_0/0.18)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.09),0_14px_36px_-10px_rgb(0_0_0/0.78)]",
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
                const summary = summaryFor(item.key);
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
                  data-testid="indicator-config-minimize-btn"
                  aria-expanded={!configMinimized}
                  onClick={() => setConfigMinimized((v) => !v)}
                  title={
                    configMinimized
                      ? isVi
                        ? "Mở rộng cửa sổ cấu hình"
                        : "Expand configuration window"
                      : isVi
                        ? "Thu gọn cửa sổ cấu hình"
                        : "Collapse configuration window"
                  }
                  className="size-5.5 rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-0"
                >
                  <ToggleChevron open={!configMinimized} direction="down" className="size-3" />
                </Button>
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

            {/* Smoothly Collapsible Window Body */}
            <CollapsibleContent
              open={!configMinimized}
              keepMountedAfterOpen={true}
              className="relative z-10 min-h-0 flex-1 flex flex-col"
              innerClassName="flex min-h-0 flex-1 flex-col"
            >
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
            </CollapsibleContent>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
});

const FROSTED_PANEL_CARD =
  "border border-border/75 bg-card/55 dark:bg-white/[0.035] text-foreground backdrop-blur-none shadow-none";

const CHIP_ACTIVE_NEUTRAL =
  "border border-border-strong/80 bg-background dark:bg-white/[0.12] text-foreground font-semibold shadow-xs hover:not-disabled:bg-background dark:hover:not-disabled:bg-white/[0.14]";

const CHIP_IDLE_NEUTRAL = cn(
  FROSTED_PANEL_CHIP,
  "border-transparent bg-transparent dark:bg-transparent hover:not-disabled:bg-background/60 dark:hover:not-disabled:bg-white/[0.06] focus-visible:ring-0",
);

function ConfigSection({
  title,
  badge,
  children,
  divided = true,
}: {
  title: string;
  badge?: string;
  children: React.ReactNode;
  divided?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between px-0.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </span>
        {badge && (
          <span className="font-mono text-[9.5px] text-muted-foreground/80">
            {badge}
          </span>
        )}
      </div>
      <div
        className={cn(
          "rounded-xl overflow-hidden",
          FROSTED_PANEL_CARD,
          divided && "divide-y divide-border/55",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function ConfigFieldRow({
  label,
  hint,
  stacked = false,
  children,
}: {
  label: string;
  hint?: string;
  stacked?: boolean;
  children: React.ReactNode;
}) {
  if (stacked) {
    return (
      <div className="px-3 py-2.5 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11.5px] font-medium text-foreground leading-snug">
            {label}
          </span>
          {hint && (
            <span className="text-[10px] text-muted-foreground leading-snug shrink-0">
              {hint}
            </span>
          )}
        </div>
        {children}
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between gap-2.5 px-3 py-2">
      <div className="min-w-0">
        <div className="text-[11.5px] font-medium text-foreground leading-snug">
          {label}
        </div>
        {hint && (
          <div className="text-[10px] text-muted-foreground leading-snug">
            {hint}
          </div>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SegmentedTray<T extends string | number>({
  value,
  options,
  onChange,
  cols,
}: {
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onChange: (next: T) => void;
  cols?: 2 | 3 | 4;
}) {
  const gridCols =
    cols === 2
      ? "grid-cols-2"
      : cols === 4
        ? "grid-cols-4"
        : cols === 3
          ? "grid-cols-3"
          : options.length === 2
            ? "grid-cols-2"
            : options.length >= 4
              ? "grid-cols-4"
              : "grid-cols-3";

  return (
    <div
      className={cn(
        "grid gap-0.5 rounded-lg p-0.5 bg-muted/65 dark:bg-white/[0.045] border border-border/55",
        gridCols,
      )}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={String(opt.id)}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cn(
              "h-6 px-2 rounded-[6px] text-[10.5px] transition-all cursor-pointer truncate focus-visible:outline-none",
              active
                ? "bg-background dark:bg-white/[0.12] text-foreground font-semibold shadow-xs border border-border/70"
                : "text-muted-foreground hover:text-foreground border border-transparent",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function LineStyleSelector({
  label,
  value,
  onChange,
  isVi,
}: {
  label: string;
  value: IndicatorLineStyle;
  onChange: (next: IndicatorLineStyle) => void;
  isVi: boolean;
}) {
  return (
    <div className={cn("rounded-xl p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
      <div className="text-xs font-semibold text-foreground">{label}</div>
      <div className="grid grid-cols-3 gap-1.5">
        {LINE_STYLE_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onChange(opt.value)}
            className={cn(
              "h-7 rounded-lg text-[11px] focus-visible:ring-0",
              value === opt.value ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
            )}
          >
            {isVi ? opt.labelVi : opt.labelEn}
          </Button>
        ))}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2">
      <div className="min-w-0">
        <div className="text-xs font-medium text-foreground leading-snug">{label}</div>
        {description && (
          <div className="text-[10.5px] text-muted-foreground leading-snug">{description}</div>
        )}
      </div>
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        label={label}
      />
    </div>
  );
}

function AutoOrCustomSwingControl({
  label,
  value,
  min,
  max,
  defaultCustom,
  onChange,
  isVi,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultCustom: number;
  onChange: (nextVal: number) => void;
  isVi: boolean;
}) {
  const isAuto = value === 0;
  return (
    <div className={cn("rounded-xl p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onChange(0)}
            className={cn(
              "h-6 px-2 text-[10px] rounded-md",
              isAuto ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
            )}
          >
            {isVi ? "Tự động" : "Auto"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onChange(isAuto ? defaultCustom : value)}
            className={cn(
              "h-6 px-2 text-[10px] rounded-md",
              !isAuto ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
            )}
          >
            {isVi ? "Tùy chỉnh" : "Custom"}
          </Button>
        </div>
      </div>

      {!isAuto && (
        <Slider
          variant="fill"
          size="sm"
          color="neutral"
          label={label}
          min={min}
          max={max}
          step={1}
          value={value}
          onValueChange={(next) => onChange(Number(next))}
        />
      )}
    </div>
  );
}

interface IndicatorParamInputsProps {
  indicatorKey: IndicatorKey;
  params: IndicatorParams;
  onParamsChange: (next: IndicatorParams) => void;
  isVi: boolean;
  pivotMethodSelectItems: Array<{ value: PivotMethod; label: string }>;
  trendEngineSelectItems: Array<{ value: TrendSignalEngine; label: string }>;
  trendTrailModeSelectItems: Array<{ value: TrendSlTrailMode; label: string }>;
}

function IndicatorParamInputs({
  indicatorKey,
  params,
  onParamsChange,
  isVi,
  pivotMethodSelectItems,
  trendEngineSelectItems,
  trendTrailModeSelectItems,
}: IndicatorParamInputsProps) {
  switch (indicatorKey) {
    case "pp": {
      const setPivotLevel = (levelKey: PivotLevelKey, val: boolean) => {
        onParamsChange({
          ...params,
          pp: {
            ...params.pp,
            levels: {
              ...params.pp.levels,
              [levelKey]: val,
            },
          },
        });
      };

      const applyLevelPreset = (preset: "all" | "core" | "r1s1") => {
        const nextLevels = { ...params.pp.levels };
        for (const k of PIVOT_LEVEL_KEYS) {
          if (preset === "all") nextLevels[k] = true;
          else if (preset === "core") nextLevels[k] = k === "P" || k === "R1" || k === "S1" || k === "R2" || k === "S2" || k === "R3" || k === "S3";
          else nextLevels[k] = k === "P" || k === "R1" || k === "S1";
        }
        onParamsChange({
          ...params,
          pp: {
            ...params.pp,
            levels: nextLevels,
          },
        });
      };

      const levelColorClass = (k: PivotLevelKey, active: boolean) => {
        if (!active) return CHIP_IDLE_NEUTRAL;
        if (k === "P") return "border-warn/60 bg-warn/18 text-warn font-bold";
        if (k.startsWith("R")) return "border-info/60 bg-info/18 text-info font-bold";
        return "border-bear/60 bg-bear/18 text-bear font-bold";
      };

      return (
        <div className="space-y-2.5">
          {/* Method & Timeframe Anchor */}
          <div className={cn("rounded-xl p-2.5 space-y-2.5", FROSTED_PANEL_CARD)}>
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-foreground">
                {isVi ? "Phương pháp tính Pivot" : "Pivot Type"}
              </div>
              <Select
                items={pivotMethodSelectItems}
                value={params.pp.method}
                onValueChange={(val) => {
                  if (!val) return;
                  onParamsChange({
                    ...params,
                    pp: { ...params.pp, method: val as PivotMethod },
                  });
                }}
              >
                <Select.Trigger size="sm" className="w-full focus-visible:ring-0">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content className="z-[120]">
                  {PIVOT_METHODS.map((m) => (
                    <Select.Item key={m.value} value={m.value}>
                      {isVi ? m.labelVi : m.labelEn}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-foreground">
                {isVi ? "Khung thời gian neo" : "Pivots Timeframe"}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {PIVOT_ANCHORS.map((a) => (
                  <Button
                    key={a.value}
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      onParamsChange({
                        ...params,
                        pp: { ...params.pp, anchor: a.value },
                      })
                    }
                    className={cn(
                      "h-7 px-1.5 rounded-lg text-[10.5px]",
                      params.pp.anchor === a.value ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                    )}
                  >
                    {isVi ? a.labelVi : a.labelEn}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Specific Pivot Lines Show/Hide Controls */}
          <div className={cn("rounded-xl p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                {isVi ? "Ẩn / Hiện từng đường Pivot" : "Show / Hide Specific Levels"}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => applyLevelPreset("r1s1")}
                  className="h-5 px-1.5 text-[10px] font-mono text-muted-foreground hover:text-foreground focus-visible:ring-0"
                >
                  P·1
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => applyLevelPreset("core")}
                  className="h-5 px-1.5 text-[10px] font-mono text-muted-foreground hover:text-foreground focus-visible:ring-0"
                >
                  P·1-3
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => applyLevelPreset("all")}
                  className="h-5 px-1.5 text-[10px] font-mono text-muted-foreground hover:text-foreground focus-visible:ring-0"
                >
                  {isVi ? "Tất cả" : "All"}
                </Button>
              </div>
            </div>

            {/* P center line + R1..R5 / S1..S5 pairs */}
            <div className="space-y-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                fullWidth
                data-testid="pivot-level-toggle-P"
                onClick={() => setPivotLevel("P", !params.pp.levels.P)}
                className={cn(
                  "h-7 rounded-lg text-[11px] font-mono justify-between px-2.5 focus-visible:ring-0",
                  levelColorClass("P", params.pp.levels.P),
                )}
              >
                <span>{isVi ? "P (Trục Pivot trung tâm)" : "P (Central Pivot)"}</span>
                <span>{params.pp.levels.P ? (isVi ? "Hiện" : "ON") : (isVi ? "Ẩn" : "OFF")}</span>
              </Button>

              <div className="grid grid-cols-5 gap-1">
                {(["R1", "R2", "R3", "R4", "R5"] as const).map((k) => {
                  const active = params.pp.levels[k];
                  return (
                    <Button
                      key={k}
                      type="button"
                      variant="outline"
                      size="xs"
                      data-testid={`pivot-level-toggle-${k}`}
                      onClick={() => setPivotLevel(k, !active)}
                      className={cn(
                        "h-7 rounded-md text-[11px] font-mono justify-center focus-visible:ring-0",
                        levelColorClass(k, active),
                      )}
                    >
                      {k}
                    </Button>
                  );
                })}
              </div>

              <div className="grid grid-cols-5 gap-1">
                {(["S1", "S2", "S3", "S4", "S5"] as const).map((k) => {
                  const active = params.pp.levels[k];
                  return (
                    <Button
                      key={k}
                      type="button"
                      variant="outline"
                      size="xs"
                      data-testid={`pivot-level-toggle-${k}`}
                      onClick={() => setPivotLevel(k, !active)}
                      className={cn(
                        "h-7 rounded-md text-[11px] font-mono justify-center focus-visible:ring-0",
                        levelColorClass(k, active),
                      )}
                    >
                      {k}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1 border-t border-border/50">
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-muted-foreground">
                  {isVi ? "Chỉ hiện R4–R5/S4–S5 khi giá chạm R3/S3" : "Auto-reveal R4–R5/S4–S5 near R3/S3"}
                </span>
                <Switch
                  checked={params.pp.autoRevealExtended}
                  onCheckedChange={(autoRevealExtended) =>
                    onParamsChange({
                      ...params,
                      pp: { ...params.pp, autoRevealExtended },
                    })
                  }
                  label={isVi ? "Tự động mở rộng R4-R5/S4-S5" : "Auto-reveal R4-R5/S4-S5"}
                />
              </div>
            </div>
          </div>

          {/* History & Period Options */}
          <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Hiển thị các phiên quá khứ" : "Show Historical Pivots"}
              description={isVi ? "Tắt để chỉ giữ phiên hiện tại cho gọn biểu đồ" : "Disable to show current period only"}
              checked={params.pp.showHistory}
              onCheckedChange={(showHistory) =>
                onParamsChange({ ...params, pp: { ...params.pp, showHistory } })
              }
            />
            {params.pp.showHistory && (
              <div className="p-2.5">
                <Slider
                  variant="fill"
                  size="sm"
                  color="neutral"
                  label={isVi ? "Số phiên lịch sử" : "Number of Pivots Back"}
                  min={1}
                  max={60}
                  step={1}
                  value={params.pp.maxHistory}
                  onValueChange={(next) =>
                    onParamsChange({
                      ...params,
                      pp: { ...params.pp, maxHistory: Number(next) },
                    })
                  }
                />
              </div>
            )}
            <ToggleRow
              label={isVi ? "Đường phân cách phiên (dọc)" : "Period Vertical Dividers"}
              checked={params.pp.showDividers}
              onCheckedChange={(showDividers) =>
                onParamsChange({ ...params, pp: { ...params.pp, showDividers } })
              }
            />
          </div>
        </div>
      );
    }

    case "sr":
      return (
        <div className="space-y-2.5">
          <div className={cn("rounded-xl p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Thuật toán phát hiện vùng" : "Detection Method"}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "aio_pattern", labelVi: "AIO Pattern + Swing", labelEn: "AIO Pattern" },
                  { id: "swing_cluster", labelVi: "Swing Cluster", labelEn: "Swing Cluster" },
                ] as const satisfies ReadonlyArray<{
                  id: SrMethod;
                  labelVi: string;
                  labelEn: string;
                }>
              ).map((m) => (
                <Button
                  key={m.id}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, sr: { ...params.sr, method: m.id } })
                  }
                  className={cn(
                    "h-7 px-2 rounded-lg text-[11px] justify-center",
                    params.sr.method === m.id ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {isVi ? m.labelVi : m.labelEn}
                </Button>
              ))}
            </div>
          </div>

          <AutoOrCustomSwingControl
            label={isVi ? "Độ dài Swing (Nến)" : "Swing Length (Bars)"}
            value={params.sr.swingLength}
            min={2}
            max={20}
            defaultCustom={5}
            isVi={isVi}
            onChange={(swingLength) =>
              onParamsChange({ ...params, sr: { ...params.sr, swingLength } })
            }
          />

          <div className={cn("rounded-xl p-2.5", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số vùng tối đa" : "Max Levels"}
              min={3}
              max={30}
              step={1}
              value={params.sr.maxLevels}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  sr: { ...params.sr, maxLevels: Number(next) },
                })
              }
            />
          </div>

          <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Vùng Hỗ Trợ (Support)" : "Show Support Zones"}
              checked={params.sr.showSupport}
              onCheckedChange={(showSupport) =>
                onParamsChange({ ...params, sr: { ...params.sr, showSupport } })
              }
            />
            <ToggleRow
              label={isVi ? "Vùng Kháng Cự (Resistance)" : "Show Resistance Zones"}
              checked={params.sr.showResistance}
              onCheckedChange={(showResistance) =>
                onParamsChange({ ...params, sr: { ...params.sr, showResistance } })
              }
            />
            <ToggleRow
              label={isVi ? "Chỉ giữ vùng phản ứng cao (★)" : "High-Reaction Zones Only (★)"}
              description={isVi ? "Lọc bỏ vùng B-tier yếu để giảm nhiễu" : "Hide weaker B-tier bands"}
              checked={params.sr.highReactionOnly}
              onCheckedChange={(highReactionOnly) =>
                onParamsChange({ ...params, sr: { ...params.sr, highReactionOnly } })
              }
            />
          </div>
        </div>
      );

    case "ema":
      return (
        <div className="space-y-2.5">
          <div className={cn("rounded-xl p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Chu kỳ EMA" : "EMA Length"}
              min={5}
              max={300}
              step={1}
              value={params.ema.period}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  ema: { ...params.ema, period: Number(next) },
                })
              }
            />
            <div className="flex flex-wrap gap-1">
              {EMA_PERIOD_PRESETS.map((p) => (
                <Button
                  key={p}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, ema: { ...params.ema, period: p } })
                  }
                  className={cn(
                    "h-6 px-2 rounded-md text-[10.5px] font-mono",
                    params.ema.period === p ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  EMA {p}
                </Button>
              ))}
            </div>
          </div>

          <div className={cn("rounded-xl p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Nguồn giá tính toán (Source)" : "Price Source"}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {EMA_SOURCE_OPTIONS.map((src) => (
                <Button
                  key={src.value}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({
                      ...params,
                      ema: { ...params.ema, source: src.value },
                    })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[11px] font-mono",
                    params.ema.source === src.value ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {src.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      );

    case "vwap":
      return (
        <div className="space-y-2.5">
          <div className={cn("rounded-xl p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Chu kỳ neo (Anchor Period)" : "Anchor Period"}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "Daily", labelVi: "Theo Ngày (Daily)", labelEn: "Daily" },
                  { id: "Weekly", labelVi: "Theo Tuần (Weekly)", labelEn: "Weekly" },
                ] as const satisfies ReadonlyArray<{
                  id: VwapAnchor;
                  labelVi: string;
                  labelEn: string;
                }>
              ).map((a) => (
                <Button
                  key={a.id}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, vwap: { ...params.vwap, anchor: a.id } })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[11px]",
                    params.vwap.anchor === a.id ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {isVi ? a.labelVi : a.labelEn}
                </Button>
              ))}
            </div>
          </div>

          <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Đường VWAP trung tâm" : "Center VWAP Line"}
              checked={params.vwap.showVwapLine}
              onCheckedChange={(showVwapLine) =>
                onParamsChange({ ...params, vwap: { ...params.vwap, showVwapLine } })
              }
            />
            <div className="p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {isVi ? "Dải độ lệch chuẩn #1 (±σ)" : "StdDev Bands #1 (±σ)"}
                </span>
                <Switch
                  checked={params.vwap.showBands}
                  onCheckedChange={(showBands) =>
                    onParamsChange({ ...params, vwap: { ...params.vwap, showBands } })
                  }
                  label={isVi ? "Hiện dải độ lệch ±σ" : "Show ±σ Bands"}
                />
              </div>

              {params.vwap.showBands && (
                <Slider
                  variant="fill"
                  size="sm"
                  color="neutral"
                  label={isVi ? "Hệ số độ lệch #1" : "Multiplier #1"}
                  min={0.5}
                  max={3.0}
                  step={0.25}
                  value={params.vwap.stdevMult}
                  format={(v) => `±${v.toFixed(2)}σ`}
                  onValueChange={(next) =>
                    onParamsChange({
                      ...params,
                      vwap: { ...params.vwap, stdevMult: Number(next) },
                    })
                  }
                />
              )}
            </div>

            {params.vwap.showBands && (
              <div className="p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {isVi ? "Dải độ lệch chuẩn #2 (Mở rộng)" : "StdDev Bands #2 (Outer)"}
                  </span>
                  <Switch
                    checked={params.vwap.showBand2}
                    onCheckedChange={(showBand2) =>
                      onParamsChange({ ...params, vwap: { ...params.vwap, showBand2 } })
                    }
                    label={isVi ? "Dải độ lệch #2" : "StdDev Bands #2"}
                  />
                </div>

                {params.vwap.showBand2 && (
                  <Slider
                    variant="fill"
                    size="sm"
                    color="neutral"
                    label={isVi ? "Hệ số độ lệch #2" : "Multiplier #2"}
                    min={1.0}
                    max={4.0}
                    step={0.25}
                    value={params.vwap.stdevMult2}
                    format={(v) => `±${v.toFixed(2)}σ`}
                    onValueChange={(next) =>
                      onParamsChange({
                        ...params,
                        vwap: { ...params.vwap, stdevMult2: Number(next) },
                      })
                    }
                  />
                )}
              </div>
            )}
          </div>
        </div>
      );

    case "ob":
      return (
        <div className="space-y-2.5">
          <AutoOrCustomSwingControl
            label={isVi ? "Độ dài Swing SMC" : "SMC Swing Length"}
            value={params.ob.swingLen}
            min={3}
            max={20}
            defaultCustom={5}
            isVi={isVi}
            onChange={(swingLen) =>
              onParamsChange({ ...params, ob: { ...params.ob, swingLen } })
            }
          />
          <div className={cn("rounded-xl p-2.5", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số khối OB/BB tối đa" : "Max Order Blocks"}
              min={4}
              max={40}
              step={2}
              value={params.ob.maxCount}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  ob: { ...params.ob, maxCount: Number(next) },
                })
              }
            />
          </div>
          <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Order Blocks (+OB / -OB)" : "Order Blocks (+OB / -OB)"}
              checked={params.ob.showOb}
              onCheckedChange={(showOb) =>
                onParamsChange({ ...params, ob: { ...params.ob, showOb } })
              }
            />
            <ToggleRow
              label={isVi ? "Breaker Blocks (+BB / -BB)" : "Breaker Blocks (+BB / -BB)"}
              checked={params.ob.showBreaker}
              onCheckedChange={(showBreaker) =>
                onParamsChange({ ...params, ob: { ...params.ob, showBreaker } })
              }
            />
            <ToggleRow
              label={isVi ? "Fair Value Gaps (+FVG / -FVG)" : "Fair Value Gaps (+FVG / -FVG)"}
              checked={params.ob.showFvg}
              onCheckedChange={(showFvg) =>
                onParamsChange({ ...params, ob: { ...params.ob, showFvg } })
              }
            />
            <ToggleRow
              label={isVi ? "Đường giữa 50% MT / CE" : "50% Mean Threshold / CE Line"}
              checked={params.ob.showMidline}
              onCheckedChange={(showMidline) =>
                onParamsChange({ ...params, ob: { ...params.ob, showMidline } })
              }
            />
          </div>
        </div>
      );

    case "liq":
      return (
        <div className="space-y-2.5">
          <AutoOrCustomSwingControl
            label={isVi ? "Độ dài Swing thanh khoản" : "Liquidity Swing Length"}
            value={params.liq.swingLen}
            min={3}
            max={15}
            defaultCustom={5}
            isVi={isVi}
            onChange={(swingLen) =>
              onParamsChange({ ...params, liq: { ...params.liq, swingLen } })
            }
          />
          <div className={cn("rounded-xl p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số vùng BSL/SSL mỗi bên" : "Max Pools / Side"}
              min={2}
              max={12}
              step={1}
              value={params.liq.maxPoolsPerSide}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  liq: { ...params.liq, maxPoolsPerSide: Number(next) },
                })
              }
            />
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số Sweep lịch sử" : "Max Swept Events"}
              min={1}
              max={12}
              step={1}
              value={params.liq.maxSweptEvents}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  liq: { ...params.liq, maxSweptEvents: Number(next) },
                })
              }
            />
          </div>
          <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Buy-Side Liquidity (BSL · Đỉnh)" : "Buy-Side Liquidity (BSL)"}
              checked={params.liq.showBsl}
              onCheckedChange={(showBsl) =>
                onParamsChange({ ...params, liq: { ...params.liq, showBsl } })
              }
            />
            <ToggleRow
              label={isVi ? "Sell-Side Liquidity (SSL · Đáy)" : "Sell-Side Liquidity (SSL)"}
              checked={params.liq.showSsl}
              onCheckedChange={(showSsl) =>
                onParamsChange({ ...params, liq: { ...params.liq, showSsl } })
              }
            />
            <ToggleRow
              label={isVi ? "Cảnh báo đang quét thanh khoản" : "Live Sweeping Alerts"}
              checked={params.liq.showLiveSweeps}
              onCheckedChange={(showLiveSweeps) =>
                onParamsChange({ ...params, liq: { ...params.liq, showLiveSweeps } })
              }
            />
            <ToggleRow
              label={isVi ? "Vệt Sweep đã quét gần đây" : "Historical Swept Trails"}
              checked={params.liq.showSweptTrails}
              onCheckedChange={(showSweptTrails) =>
                onParamsChange({ ...params, liq: { ...params.liq, showSweptTrails } })
              }
            />
          </div>
        </div>
      );

    case "kz":
      return (
        <div className="space-y-2.5">
          <div className={cn("rounded-xl p-2.5", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số phiên lịch sử tối đa" : "Max Session Boxes"}
              min={20}
              max={300}
              step={10}
              value={params.kz.maxSessions}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  kz: { ...params.kz, maxSessions: Number(next) },
                })
              }
            />
          </div>
          <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Phiên Á (Asia 20:00–00:00 NY)" : "Asia Session"}
              checked={params.kz.showAsia}
              onCheckedChange={(showAsia) =>
                onParamsChange({ ...params, kz: { ...params.kz, showAsia } })
              }
            />
            <ToggleRow
              label={isVi ? "Phiên Âu (London 02:00–05:00 NY)" : "London Session"}
              checked={params.kz.showLondon}
              onCheckedChange={(showLondon) =>
                onParamsChange({ ...params, kz: { ...params.kz, showLondon } })
              }
            />
            <ToggleRow
              label={isVi ? "Phiên Mỹ (NY AM & NY PM)" : "New York (AM & PM)"}
              checked={params.kz.showNy}
              onCheckedChange={(showNy) =>
                onParamsChange({ ...params, kz: { ...params.kz, showNy } })
              }
            />
            <ToggleRow
              label={isVi ? "Đường giữa 50% hộp phiên" : "50% Session Midline"}
              checked={params.kz.showMidline}
              onCheckedChange={(showMidline) =>
                onParamsChange({ ...params, kz: { ...params.kz, showMidline } })
              }
            />
          </div>
        </div>
      );

    case "structure":
      return (
        <div className="space-y-2.5">
          <AutoOrCustomSwingControl
            label={isVi ? "Độ nhạy Swing cấu trúc" : "Structure Swing Length"}
            value={params.structure.swingLen}
            min={3}
            max={20}
            defaultCustom={5}
            isVi={isVi}
            onChange={(swingLen) =>
              onParamsChange({
                ...params,
                structure: { ...params.structure, swingLen },
              })
            }
          />
          <div className={cn("rounded-xl p-2.5", FROSTED_PANEL_CARD)}>
            <Slider
              variant="fill"
              size="sm"
              color="neutral"
              label={isVi ? "Số mốc cấu trúc tối đa" : "Max Structure Events"}
              min={4}
              max={20}
              step={1}
              value={params.structure.maxEvents}
              onValueChange={(next) =>
                onParamsChange({
                  ...params,
                  structure: { ...params.structure, maxEvents: Number(next) },
                })
              }
            />
          </div>
          <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label="BOS (Break of Structure)"
              checked={params.structure.showBos}
              onCheckedChange={(showBos) =>
                onParamsChange({ ...params, structure: { ...params.structure, showBos } })
              }
            />
            <ToggleRow
              label="CHoCH (Change of Character)"
              checked={params.structure.showChoch}
              onCheckedChange={(showChoch) =>
                onParamsChange({ ...params, structure: { ...params.structure, showChoch } })
              }
            />
            <ToggleRow
              label="MSS ⚡ (Market Structure Shift)"
              checked={params.structure.showMss}
              onCheckedChange={(showMss) =>
                onParamsChange({ ...params, structure: { ...params.structure, showMss } })
              }
            />
            <ToggleRow
              label={isVi ? "Đường cân bằng EQ 50%" : "Equilibrium 50% Ray"}
              checked={params.structure.showEq50}
              onCheckedChange={(showEq50) =>
                onParamsChange({ ...params, structure: { ...params.structure, showEq50 } })
              }
            />
          </div>
        </div>
      );

    case "htf":
      return (
        <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Đỉnh/Đáy ngày trước (PDH / PDL)" : "Previous Day (PDH / PDL)"}
            checked={params.htf.showPdhPdl}
            onCheckedChange={(showPdhPdl) =>
              onParamsChange({ ...params, htf: { ...params.htf, showPdhPdl } })
            }
          />
          <ToggleRow
            label={isVi ? "Đỉnh/Đáy 2 ngày (2D High / Low)" : "2-Day High / Low"}
            checked={params.htf.show2d}
            onCheckedChange={(show2d) =>
              onParamsChange({ ...params, htf: { ...params.htf, show2d } })
            }
          />
          <ToggleRow
            label={isVi ? "Đỉnh/Đáy tuần trước (PWH / PWL)" : "Previous Week (PWH / PWL)"}
            checked={params.htf.showPwhPwl}
            onCheckedChange={(showPwhPwl) =>
              onParamsChange({ ...params, htf: { ...params.htf, showPwhPwl } })
            }
          />
        </div>
      );

    case "orb_fvg":
      return (
        <div className={cn("rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Hiện bảng thống kê ORB HUD" : "Show ORB Stats HUD"}
            description={isVi ? "Hiển thị winrate, R:R và trạng thái phiên NY" : "Display live winrate, R:R & NY phase"}
            checked={params.orb_fvg.showStatsHud}
            onCheckedChange={(showStatsHud) =>
              onParamsChange({ ...params, orb_fvg: { showStatsHud } })
            }
          />
        </div>
      );

    case "mtf_dash":
      return (
        <div className={cn("rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Chế độ gọn" : "Compact Mode"}
            description={isVi ? "Thu gọn ma trận đa khung m1–h4" : "Compact multi-timeframe m1–h4 view"}
            checked={params.mtf_dash.compactMode}
            onCheckedChange={(compactMode) =>
              onParamsChange({ ...params, mtf_dash: { compactMode } })
            }
          />
        </div>
      );

    case "breaks":
      return (
        <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Hiển thị nhãn thời gian" : "Show Break Labels"}
            checked={params.breaks.showLabels}
            onCheckedChange={(showLabels) =>
              onParamsChange({ ...params, breaks: { ...params.breaks, showLabels } })
            }
          />
          <ToggleRow
            label={isVi ? "Đường kẻ hết phiên / sang ngày mới" : "Session & Day Break Lines"}
            checked={params.breaks.showSessionBreaks}
            onCheckedChange={(showSessionBreaks) =>
              onParamsChange({ ...params, breaks: { ...params.breaks, showSessionBreaks } })
            }
          />
          <ToggleRow
            label={isVi ? "Vùng nghỉ cuối tuần lịch sử" : "Historical Weekend Gaps"}
            checked={params.breaks.showHistoricalGaps}
            onCheckedChange={(showHistoricalGaps) =>
              onParamsChange({ ...params, breaks: { ...params.breaks, showHistoricalGaps } })
            }
          />
          <ToggleRow
            label={isVi ? "Vùng đóng cửa hiện tại (Live Halt)" : "Live Market Closure Shade"}
            checked={params.breaks.showLiveHalt}
            onCheckedChange={(showLiveHalt) =>
              onParamsChange({ ...params, breaks: { ...params.breaks, showLiveHalt } })
            }
          />
        </div>
      );

    case "asian_sweep": {
      const sweep = params.asian_sweep;
      const change = (patch: Partial<IndicatorParams["asian_sweep"]>) =>
        onParamsChange({ ...params, asian_sweep: { ...sweep, ...patch } });
      return (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isVi
              ? "Biên Á 07:00–14:00 giờ Việt Nam. Từ 14:30 đến 16:00, chờ giá quét biên rồi đóng trở lại trong 1–3 nến M5. RVOL so với 20 nến trước. Chấm xám đánh dấu lần đầu thiếu volume hoặc RVOL thấp trong ngày. Chỉ mũi tên BUY/SELL mới là tín hiệu."
              : "Asia 00:00–07:00 UTC. From 07:30 to 09:00 UTC, wait for a sweep and a close back inside within 1–3 M5 bars. RVOL uses the previous 20 bars. A gray dot marks the first missing or low volume rejection each day. Only BUY/SELL arrows are signals."}
          </p>
          <Slider variant="fill" size="sm" color="neutral" label={isVi ? "Ngưỡng RVOL" : "RVOL threshold"}
            min={1} max={3} step={0.1} value={sweep.minRvol}
            onValueChange={(v) => change({ minRvol: Number(v) })} />
          <ConfigFieldRow label={isVi ? "Giá trị 1 pip (USD)" : "Pip size (USD)"}>
            <SegmentedTray<0.01 | 0.1> value={sweep.pipSize} cols={2}
              onChange={(pipSize) => change({ pipSize })}
              options={[{ id: 0.01, label: "0.01" }, { id: 0.1, label: "0.10" }]} />
          </ConfigFieldRow>
          <Slider variant="fill" size="sm" color="neutral" label={isVi ? "Đệm SL ngoài râu nến (pip)" : "Stop buffer (pips)"}
            min={1.5} max={2.5} step={0.5} value={sweep.stopPips}
            onValueChange={(v) => change({ stopPips: Number(v) })} />
          <ToggleRow label={isVi ? "Chỉ lấy biên Á 8–18 USD" : "Require $8–18 range"}
            checked={sweep.strictRange} onCheckedChange={(strictRange) => change({ strictRange })} />
          <ToggleRow label={isVi ? "Chỉ lấy cú quét 5–25 pip" : "Require 5–25 pip sweep"}
            checked={sweep.strictDepth} onCheckedChange={(strictDepth) => change({ strictDepth })} />
          <ToggleRow label={isVi ? "Hiện hộp phiên Á và đường 50%" : "Show Asia box and midpoint"}
            checked={sweep.showRange} onCheckedChange={(showRange) => change({ showRange })} />
          <ToggleRow label={isVi ? "Đánh dấu cú quét bị lọc do volume" : "Mark sweeps blocked by volume"}
            checked={sweep.showBlocked} onCheckedChange={(showBlocked) => change({ showBlocked })} />
          <ToggleRow label={isVi ? "Hiện giá vào, SL, TP1 và TP2" : "Show entry, SL, TP1 and TP2"}
            checked={sweep.showPlan} onCheckedChange={(showPlan) => change({ showPlan })} />
          <ToggleRow label={isVi ? "Thông báo tín hiệu mới" : "Notify on new signals"}
            checked={sweep.alerts} onCheckedChange={(alerts) => change({ alerts })} />
        </div>
      );
    }

    case "xau_wave":
      return (
        <div className="space-y-3">
          <SegmentedTray<IndicatorParams["xau_wave"]["mode"]>
            value={params.xau_wave.mode}
            cols={2}
            onChange={(mode) =>
              onParamsChange({ ...params, xau_wave: { ...params.xau_wave, mode } })
            }
            options={[
              { id: "dual", label: isVi ? "Dual (LON + NY)" : "Dual (LON + NY)" },
              { id: "classic", label: isVi ? "Gốc 09:30" : "Classic 09:30" },
              { id: "challenge", label: isVi ? "Thi 3R" : "Eval 3R" },
              { id: "funded", label: "Funded 2R" },
            ]}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            {params.xau_wave.mode === "dual"
              ? (isVi
                ? "XAUUSD M1, M5, M15 · Không đánh phiên Á & NY Lunch. Slot A: London 02:00 NY (biên ≥ 0,20×ADR14, ngoài 40–60%, SL 0,50×ADR14, TP 2,5R, thoát 16:00 NY). Slot B: NY AM 08:30 NY (biên ≥ 0,25×ADR14, ngoài 45–55%, TP 2R, giữ 2 giờ)."
                : "XAUUSD M1, M5, M15 · Excludes Asia & NY Lunch. Slot A: London 02:00 NY (range ≥ 0.20×ADR14, outside 40–60%, SL 0.50×ADR14, TP 2.5R, exit 16:00 NY). Slot B: NY AM 08:30 NY (range ≥ 0.25×ADR14, outside 45–55%, TP 2R, hold 2h).")
              : (isVi
                ? "XAUUSD M1, M5, M15 · Kiểm tra lúc 09:30 New York. Bỏ qua khi biên ngày ≤ 0,5% giá đóng hoặc giá nằm trong vùng 45–55% của biên ngày."
                : "XAUUSD M1, M5 and M15 · Check at 09:30 New York. Skip when the day range is at most 0.5% of the close or the close is in the 45–55% band.")}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {params.xau_wave.mode === "dual"
              ? (isVi
                ? "Định cỡ prop firm: tối đa 0,50% rủi ro/lệnh trên Funded (0,75% khi Eval). Ưu tiên Propr 1-Step Max (phí 0,001%/chiều)."
                : "Prop sizing: cap risk at 0.50%/trade on Funded (0.75% on Eval). Prefer Propr 1-Step Max (0.001%/fill fee).")
              : params.xau_wave.mode === "classic"
                ? (isVi ? "Mục tiêu 2R, tối đa 2 giờ." : "2R target, up to two hours.")
                : (isVi
                  ? "Ngoài vùng 10–90%, chờ đến 09:45 rồi tính lại một lần. Ký hiệu ¼ giảm ngân sách rủi ro còn 25% khi giá ngoài vùng 25–75%. Giữ tối đa 3 giờ. Chuyển chế độ thủ công sau khi pass."
                  : "Outside the 10–90% band, reassess once at 09:45. The ¼ marker means a quarter of the risk budget outside the 25–75% band. Hold up to three hours. Switch modes manually after passing.")}
          </p>
          <ToggleRow
            label={isVi ? "Hiện giá vào, SL và TP" : "Show entry, SL and TP"}
            checked={params.xau_wave.showPlan}
            onCheckedChange={(showPlan) =>
              onParamsChange({ ...params, xau_wave: { ...params.xau_wave, showPlan } })
            }
          />
          <ToggleRow
            label={isVi ? "Thông báo tín hiệu mới" : "Notify on new signals"}
            checked={params.xau_wave.alerts}
            onCheckedChange={(alerts) =>
              onParamsChange({ ...params, xau_wave: { ...params.xau_wave, alerts } })
            }
          />
        </div>
      );

    case "trend_signals": {
      const ts = params.trend_signals;
      const updateTs = (patch: Partial<IndicatorParams["trend_signals"]>) => {
        const changed = (
          Object.keys(patch) as Array<keyof IndicatorParams["trend_signals"]>
        ).some((k) => patch[k] !== ts[k]);
        if (!changed) return;
        onParamsChange({ ...params, trend_signals: { ...ts, ...patch } });
      };

      return (
        <div className="space-y-3">
          {/* 1. Signal Engine & Sensitivity */}
          <ConfigSection
            title={isVi ? "Thuật toán & Độ nhạy" : "Engine & Sensitivity"}
          >
            <ConfigFieldRow
              label={isVi ? "Bộ máy tín hiệu" : "Signal Engine"}
              stacked
            >
              <Select
                items={trendEngineSelectItems}
                value={ts.engine}
                onValueChange={(val) => {
                  if (val && val !== ts.engine) {
                    updateTs({ engine: val as TrendSignalEngine });
                  }
                }}
              >
                <Select.Trigger size="sm" className="w-full h-8 text-xs focus-visible:ring-0">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content className="z-[120]">
                  {trendEngineSelectItems.map((m) => (
                    <Select.Item key={m.value} value={m.value}>
                      {m.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </ConfigFieldRow>

            <div className="px-3 py-2.5 space-y-2.5">
              <Slider
                variant="fill"
                size="sm"
                color="neutral"
                label={isVi ? "Hệ số độ nhạy ATR" : "Sensitivity (ATR Mult)"}
                min={0.5}
                max={10.0}
                step={0.1}
                value={ts.sensitivity}
                format={formatMultiplier}
                onValueChange={(next) => updateTs({ sensitivity: Number(next) })}
              />
              <Slider
                variant="fill"
                size="sm"
                color="neutral"
                label={isVi ? "Chu kỳ ATR" : "ATR Lookback"}
                min={1}
                max={50}
                step={1}
                value={ts.atrLen}
                onValueChange={(next) => updateTs({ atrLen: Number(next) })}
              />
            </div>

            <ConfigFieldRow label={isVi ? "Nguồn giá" : "Price Source"}>
              <SegmentedTray<TrendSignalSource>
                value={ts.source}
                cols={3}
                onChange={(source) => updateTs({ source })}
                options={[
                  { id: "close", label: "Close" },
                  { id: "hl2", label: "HL2" },
                  { id: "hlc3", label: "HLC3" },
                ]}
              />
            </ConfigFieldRow>

            <div>
              <ToggleRow
                label={isVi ? "Làm mượt SuperSmoother" : "Ehlers SuperSmoother"}
                checked={ts.smoothFilter}
                onCheckedChange={(smoothFilter) => updateTs({ smoothFilter })}
              />
              {ts.smoothFilter && (
                <div className="px-3 pb-2.5 pt-0.5">
                  <Slider
                    variant="fill"
                    size="sm"
                    color="neutral"
                    label={isVi ? "Chu kỳ làm mượt" : "Smooth Length"}
                    min={1}
                    max={50}
                    step={1}
                    value={ts.smoothLen}
                    onValueChange={(next) => updateTs({ smoothLen: Number(next) })}
                  />
                </div>
              )}
            </div>
          </ConfigSection>

          {/* 2. Anti-Whipsaw & Trend Continuation */}
          <ConfigSection
            title={isVi ? "Chống nhiễu & Bồi lệnh" : "Anti-Whipsaw & Continuation"}
          >
            <ConfigFieldRow
              label={isVi ? "Xác nhận đảo chiều" : "Reversal Confirmation"}
              hint={isVi ? "Giảm đảo chiều giả khi nến quét râu" : "Prevent 1-bar spike flips"}
              stacked
            >
              <SegmentedTray<number>
                value={ts.confirmBars}
                cols={3}
                onChange={(confirmBars) => updateTs({ confirmBars })}
                options={[
                  { id: 1, label: isVi ? "1 nến (Gốc)" : "1 bar (Raw)" },
                  { id: 2, label: isVi ? "2 nến" : "2 bars" },
                  { id: 3, label: isVi ? "3 nến" : "3 bars" },
                ]}
              />
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Bộ lọc xu hướng lớn" : "Macro Trend Filter"}
              hint={isVi ? "Chỉ nhận tín hiệu thuận chiều EMA" : "Filter counter-trend flips"}
              stacked
            >
              <SegmentedTray<number>
                value={ts.trendBiasLen}
                cols={4}
                onChange={(trendBiasLen) => updateTs({ trendBiasLen })}
                options={[
                  { id: 0, label: isVi ? "Tắt" : "Off" },
                  { id: 50, label: "EMA 50" },
                  { id: 89, label: "EMA 89" },
                  { id: 200, label: "EMA 200" },
                ]}
              />
            </ConfigFieldRow>

            <ToggleRow
              label={isVi ? "Bồi lệnh hồi trong Trend (BUY+/SELL+)" : "Trend Pullback Re-Entry (BUY+/SELL+)"}
              description={
                isVi
                  ? "Tạo thêm tín hiệu thuận trend khi giá hồi về EMA21 sau khi đóng lệnh"
                  : "Fire continuation signal on EMA21 pullbacks in active trend"
              }
              checked={ts.reentryPullback}
              onCheckedChange={(reentryPullback) => updateTs({ reentryPullback })}
            />
          </ConfigSection>

          {/* 3. SL, Trailing & Execution Plan */}
          <ConfigSection
            title={isVi ? "Quản lý Lệnh & SL/TP" : "SL & Trade Execution"}
          >
            <ConfigFieldRow
              label={isVi ? "Cách tính SL ban đầu" : "Initial SL Basis"}
              stacked
            >
              <SegmentedTray<TrendSlCalcMode>
                value={ts.slCalcMode}
                cols={3}
                onChange={(slCalcMode) => updateTs({ slCalcMode })}
                options={[
                  { id: "trail_atr", label: "Trailing ATR" },
                  { id: "swing", label: isVi ? "Đỉnh/Đáy" : "Swing H/L" },
                  { id: "atr_mult", label: "ATR ×" },
                ]}
              />
              {ts.slCalcMode === "swing" && (
                <div className="pt-1.5">
                  <Slider
                    variant="fill"
                    size="sm"
                    color="neutral"
                    label={isVi ? "Số nến tìm Đỉnh/Đáy" : "Swing Lookback"}
                    min={2}
                    max={20}
                    step={1}
                    value={ts.slLookback}
                    onValueChange={(next) => updateTs({ slLookback: Number(next) })}
                  />
                </div>
              )}
              {ts.slCalcMode === "atr_mult" && (
                <div className="pt-1.5">
                  <Slider
                    variant="fill"
                    size="sm"
                    color="neutral"
                    label={isVi ? "Hệ số SL ATR" : "SL ATR Multiplier"}
                    min={0.5}
                    max={5.0}
                    step={0.1}
                    value={ts.slAtrMult}
                    format={formatMultiplier}
                    onValueChange={(next) => updateTs({ slAtrMult: Number(next) })}
                  />
                </div>
              )}
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Cơ chế dời SL" : "SL Trailing Mode"}
              stacked
            >
              <Select
                items={trendTrailModeSelectItems}
                value={ts.slTrailMode}
                onValueChange={(val) => {
                  if (val && val !== ts.slTrailMode) {
                    updateTs({ slTrailMode: val as TrendSlTrailMode });
                  }
                }}
              >
                <Select.Trigger size="sm" className="w-full h-8 text-xs focus-visible:ring-0">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content className="z-[120]">
                  {trendTrailModeSelectItems.map((m) => (
                    <Select.Item key={m.value} value={m.value}>
                      {m.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Điều kiện chạm SL" : "SL Trigger"}
            >
              <SegmentedTray<TrendSlExitMode>
                value={ts.slExitMode}
                cols={2}
                onChange={(slExitMode) => updateTs({ slExitMode })}
                options={[
                  { id: "wick", label: isVi ? "Râu (H/L)" : "Wick" },
                  { id: "close", label: isVi ? "Đóng nến" : "Close" },
                ]}
              />
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Luồng vào lệnh" : "Trade Execution"}
            >
              <SegmentedTray<TrendExecMode>
                value={ts.tradeExecMode}
                cols={2}
                onChange={(tradeExecMode) => updateTs({ tradeExecMode })}
                options={[
                  { id: "reverse", label: isVi ? "Đảo chiều" : "Reverse" },
                  { id: "wait_exit", label: isVi ? "Chờ SL/TP" : "Wait Exit" },
                ]}
              />
            </ConfigFieldRow>

            <ConfigFieldRow
              label={isVi ? "Xử lý tại TP3" : "Action at TP3"}
              stacked
            >
              <SegmentedTray<TrendTp3Action>
                value={ts.tp3Action}
                cols={3}
                onChange={(tp3Action) => updateTs({ tp3Action })}
                options={[
                  { id: "exit_full", label: isVi ? "Chốt hết" : "Exit Full" },
                  { id: "trailing_runner", label: isVi ? "Gồng Runner" : "Runner" },
                  { id: "lock_tp1", label: isVi ? "Khóa TP1" : "Lock TP1" },
                ]}
              />
            </ConfigFieldRow>

            <ToggleRow
              label={isVi ? "Dời SL về Hòa Vốn (BE) tại TP1" : "Move SL to Breakeven at TP1"}
              checked={ts.enableBe}
              onCheckedChange={(enableBe) => updateTs({ enableBe })}
            />
            <ToggleRow
              label={isVi ? "Khóa lãi TP1 khi chạm TP2" : "Lock TP1 Profit at TP2"}
              checked={ts.enableTrailTp2}
              onCheckedChange={(enableTrailTp2) => updateTs({ enableTrailTp2 })}
            />
          </ConfigSection>
        </div>
      );
    }
  }
}

function IndicatorStyleTab({
  indicatorKey,
  indicators,
  onIndicatorsChange,
  muted,
  onToggleMuted,
  params,
  onParamsChange,
  isVi,
}: {
  indicatorKey: IndicatorKey;
  indicators: IndicatorVisibility;
  onIndicatorsChange: (next: IndicatorVisibility) => void;
  muted: IndicatorMutedMap;
  onToggleMuted: (key: IndicatorKey) => void;
  params: IndicatorParams;
  onParamsChange: (next: IndicatorParams) => void;
  isVi: boolean;
}) {
  return (
    <div className="space-y-2.5">
      {/* Core Visibility Switches */}
      <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
        <ToggleRow
          label={isVi ? "Kích hoạt chỉ báo" : "Enable Indicator"}
          description={isVi ? "Gắn vào danh sách chỉ báo biểu đồ" : "Keep attached on chart"}
          checked={Boolean(indicators[indicatorKey])}
          onCheckedChange={(checked) =>
            onIndicatorsChange({ ...indicators, [indicatorKey]: checked })
          }
        />
        <ToggleRow
          label={isVi ? "Hiển thị lớp vẽ (Mắt)" : "Visible on Chart (Eye)"}
          description={isVi ? "Ẩn tạm lớp vẽ mà không gỡ chỉ báo" : "Mute plot without removing"}
          checked={Boolean(indicators[indicatorKey]) && !muted[indicatorKey]}
          disabled={!indicators[indicatorKey]}
          onCheckedChange={() => onToggleMuted(indicatorKey)}
        />
      </div>

      {/* Indicator-Specific Style & Label Options */}
      {indicatorKey === "pp" && (
        <>
          <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Hiện nhãn mức (P, R1, S1...)" : "Show Level Labels (P, R1...)"}
              checked={params.pp.showLabels}
              onCheckedChange={(showLabels) =>
                onParamsChange({ ...params, pp: { ...params.pp, showLabels } })
              }
            />
            <ToggleRow
              label={isVi ? "Hiện giá trên đường" : "Show Price Values"}
              checked={params.pp.showPrices}
              onCheckedChange={(showPrices) =>
                onParamsChange({ ...params, pp: { ...params.pp, showPrices } })
              }
            />
          </div>

          <LineStyleSelector
            label={isVi ? "Kiểu nét đường Pivot" : "Pivot Line Style"}
            value={params.pp.lineStyle}
            isVi={isVi}
            onChange={(lineStyle) =>
              onParamsChange({ ...params, pp: { ...params.pp, lineStyle } })
            }
          />

          <div className={cn("rounded-xl p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Độ dày đường Pivot" : "Pivot Line Width"}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {PIVOT_WIDTH_OPTIONS.map((w) => (
                <Button
                  key={w}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, pp: { ...params.pp, lineWidth: w } })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[11px] font-mono",
                    params.pp.lineWidth === w ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {w}px
                </Button>
              ))}
            </div>
          </div>
        </>
      )}

      {indicatorKey === "ema" && (
        <>
          <div className={cn("rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Hiện nhãn giá trên trục Y" : "Show Y-Axis Price Label"}
              checked={params.ema.showPriceLine}
              onCheckedChange={(showPriceLine) =>
                onParamsChange({ ...params, ema: { ...params.ema, showPriceLine } })
              }
            />
          </div>

          <LineStyleSelector
            label={isVi ? "Kiểu nét đường EMA" : "EMA Line Style"}
            value={params.ema.lineStyle}
            isVi={isVi}
            onChange={(lineStyle) =>
              onParamsChange({ ...params, ema: { ...params.ema, lineStyle } })
            }
          />

          <div className={cn("rounded-xl p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Độ dày đường" : "Line Width"}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {LINE_WIDTH_OPTIONS.map((w) => (
                <Button
                  key={w}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, ema: { ...params.ema, lineWidth: w } })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[10.5px] font-mono",
                    params.ema.lineWidth === w ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {w === 0 ? "Auto" : `${w}px`}
                </Button>
              ))}
            </div>
          </div>
        </>
      )}

      {indicatorKey === "vwap" && (
        <>
          <div className={cn("rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Tô nền mây giữa 2 dải ±σ" : "Fill Background Cloud"}
              checked={params.vwap.showCloud}
              disabled={!params.vwap.showBands}
              onCheckedChange={(showCloud) =>
                onParamsChange({ ...params, vwap: { ...params.vwap, showCloud } })
              }
            />
          </div>

          <div className={cn("rounded-xl p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
            <div className="text-xs font-semibold text-foreground">
              {isVi ? "Độ dày đường VWAP" : "VWAP Line Width"}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {([1, 1.5, 2, 2.5] as const).map((w) => (
                <Button
                  key={w}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onParamsChange({ ...params, vwap: { ...params.vwap, lineWidth: w } })
                  }
                  className={cn(
                    "h-7 rounded-lg text-[11px] font-mono",
                    params.vwap.lineWidth === w ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                  )}
                >
                  {w}px
                </Button>
              ))}
            </div>
          </div>
        </>
      )}

      {indicatorKey === "trend_signals" && (
        <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Hiện bảng Signal Credibility & Win Rate" : "Show Signal Credibility & Win Rate HUD"}
            checked={params.trend_signals.showPerfTable}
            onCheckedChange={(showPerfTable) =>
              onParamsChange({
                ...params,
                trend_signals: { ...params.trend_signals, showPerfTable },
              })
            }
          />
          <ToggleRow
            label={isVi ? "Hiện hộp Kế hoạch Entry / SL / TP1–3" : "Show Active Entry / SL / TP Plan Box"}
            checked={params.trend_signals.showRrBox}
            onCheckedChange={(showRrBox) =>
              onParamsChange({
                ...params,
                trend_signals: { ...params.trend_signals, showRrBox },
              })
            }
          />
          <ToggleRow
            label={isVi ? "Đánh dấu chạm TP1 / TP2 / TP3 / SL / BE" : "Show TP1 / TP2 / TP3 / SL / BE Markers"}
            checked={params.trend_signals.showTpMarkers}
            onCheckedChange={(showTpMarkers) =>
              onParamsChange({
                ...params,
                trend_signals: { ...params.trend_signals, showTpMarkers },
              })
            }
          />
          <ToggleRow
            label={isVi ? "Hiện Dải Trailing Stop trên nến" : "Show Trailing Stop Line"}
            checked={params.trend_signals.showTrailLine}
            onCheckedChange={(showTrailLine) =>
              onParamsChange({
                ...params,
                trend_signals: { ...params.trend_signals, showTrailLine },
              })
            }
          />
        </div>
      )}

      {indicatorKey === "sr" && (
        <div className={cn("rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
          <ToggleRow
            label={isVi ? "Hiện nhãn chất lượng trên vùng" : "Show Zone Quality Labels"}
            checked={params.sr.showLabels}
            onCheckedChange={(showLabels) =>
              onParamsChange({ ...params, sr: { ...params.sr, showLabels } })
            }
          />
        </div>
      )}

      {indicatorKey === "kz" && (
        <div className={cn("rounded-xl p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
          <div className="text-xs font-semibold text-foreground">
            {isVi ? "Kiểu hiển thị Killzone" : "Killzone Display Mode"}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: "box", labelVi: "Khối hộp (Box)", labelEn: "Price Box" },
                { id: "ribbon", labelVi: "Dải mỏng trên (Ribbon)", labelEn: "Top Ribbon" },
              ] as const
            ).map((m) => (
              <Button
                key={m.id}
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  onParamsChange({ ...params, kz: { ...params.kz, displayMode: m.id } })
                }
                className={cn(
                  "h-7 rounded-lg text-[11px]",
                  params.kz.displayMode === m.id ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
                )}
              >
                {isVi ? m.labelVi : m.labelEn}
              </Button>
            ))}
          </div>
        </div>
      )}

      {indicatorKey === "htf" && (
        <>
          <div className={cn("rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
            <ToggleRow
              label={isVi ? "Hiện nhãn & giá bên phải" : "Show Labels & Prices"}
              checked={params.htf.showLabels}
              onCheckedChange={(showLabels) =>
                onParamsChange({ ...params, htf: { ...params.htf, showLabels } })
              }
            />
          </div>
          <LineStyleSelector
            label={isVi ? "Kiểu nét HTF" : "HTF Line Style"}
            value={params.htf.lineStyle}
            isVi={isVi}
            onChange={(lineStyle) =>
              onParamsChange({ ...params, htf: { ...params.htf, lineStyle } })
            }
          />
        </>
      )}

      {(indicatorKey === "ema" || indicatorKey === "vwap") && (
        <div className={cn("rounded-xl p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
          <div className="text-[11px] font-semibold text-foreground">
            {isVi ? "Màu đường chỉ báo" : "Line Color"}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {COLOR_SWATCHES.map((hex) => {
              const currentColor =
                indicatorKey === "ema" ? params.ema.color : params.vwap.color;
              const active = currentColor === hex;
              return (
                <button
                  key={hex || "auto"}
                  type="button"
                  onClick={() => {
                    if (indicatorKey === "ema") {
                      onParamsChange({
                        ...params,
                        ema: { ...params.ema, color: hex },
                      });
                    } else {
                      onParamsChange({
                        ...params,
                        vwap: { ...params.vwap, color: hex },
                      });
                    }
                  }}
                  className={cn(
                    "h-6 rounded-md px-2 text-[10px] font-mono border transition-all cursor-pointer flex items-center gap-1 focus-visible:outline-none",
                    active
                      ? "border-border-strong bg-foreground text-background font-bold"
                      : "border-border bg-muted/50 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {hex ? (
                    <span
                      className="size-2.5 rounded-full ring-1 ring-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ) : (
                    <span>Auto</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
