"use client";

import React, { useMemo, useState, useEffect } from "react";
import { Sheet } from "@/components/panelui/sheet";
import { Tabs } from "@/components/panelui/tabs";
import { Switch } from "@/components/panelui/switch";
import { Button } from "@/components/panelui/button";
import { AnimatedHeightSwitch, CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { cn } from "@/lib/utils";
import { FROSTED_PANEL_CHROME } from "@/components/panelui/frosted-surface";
import { useI18n } from "@/lib/i18n";
import { useDemo } from "@/lib/gate/use-demo";
import { formatDemoSymbol } from "@/lib/gate/demo";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { AUTO_REFRESH_OPTIONS } from "@/lib/mt5/use-mt5-auto-refresh";
import {
  ACTIVE_INDICATOR_KEYS,
  ACTIVE_INDICATOR_META_LIST,
  type IndicatorKey,
  type IndicatorMetaGroup,
  type IndicatorVisibility,
} from "@/lib/desk/indicator-profiles";
import type {
  NewsPriorityFilter,
  TradeOverlayConfig,
  TradeOverlayEntryStyle,
  TradeOverlayDensity,
} from "@/lib/desk/trade-overlays";
import {
  DEFAULT_RIGHT_MARGIN_PRESET,
  type RightMarginPreset,
} from "@/lib/desk/chart-viewport";
import { useTheme } from "@/components/theme-provider";
import { getAuroraTheme, normalizeHexColor } from "@auroragl/core";
import {
  SERIES_STYLES,
  normalizeSeriesStyle,
} from "@auroragl/core";
import { renderSeriesStyleIcon } from "@/components/desk/chart-style-button";
import {
  CHART_APPEARANCE_TEMPLATES,
  DEFAULT_CHART_APPEARANCE,
  applyChartAppearanceTemplate,
  detectChartAppearanceTemplate,
  type ChartAppearanceConfig,
} from "@/lib/desk/chart-appearance";
import {
  SlidersHorizontalIcon,
  CheckIcon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react";
import {
  resetIndicatorParam,
  type IndicatorMutedMap,
  type IndicatorParams,
} from "@/lib/desk/indicator-params";
import {
  CLASSIC_CALM_MODE,
  DEFAULT_CALM_MODE,
  buildMutedMapForLens,
  detectFocusLens,
  type ChartCalmMode,
  type ChartFocusLens,
} from "@/lib/desk/chart-calm-mode";
import { isKillzoneVisibleTimeframe } from "@/lib/desk/chart-cleaner";
import {
  SETTINGS_CHECK_CIRCLE,
  SETTINGS_CHECK_CIRCLE_ACTIVE,
  SETTINGS_OPTION,
  SETTINGS_SEGMENT,
} from "@/components/settings/settings-styles";
import type {
  TrendSignalEngine,
  TrendSlTrailMode,
} from "@/lib/forex/indicators/suite/signals/trend-signals-pro";
import { PIVOT_METHODS } from "@/components/desk/indicator-legend/constants";
import { IndicatorParamInputs } from "@/components/desk/indicator-legend/param-inputs";
import { IndicatorStyleTab } from "@/components/desk/indicator-legend/style-tab";

export type ChartSettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "feed" | "indicators" | "overlays" | "appearance";
  // Data Feed Settings
  dataSource: ForexDataSource;
  onDataSourceChange: (source: ForexDataSource) => void;
  dataSourceDisabled?: boolean;
  decimals?: number;
  isLiveConnected: boolean;
  symbol: string;
  chartLastPrice: number | null;
  mt5LivePrice: number | null;
  brokerDeltaStr: string | null;
  autoRefreshSec: number;
  onAutoRefreshSecChange: (sec: number) => void;
  // Indicator Settings
  indicators: IndicatorVisibility;
  onIndicatorsChange: (indicators: IndicatorVisibility) => void;
  indicatorParams?: IndicatorParams;
  onIndicatorParamsChange?: (params: IndicatorParams) => void;
  mutedIndicators?: IndicatorMutedMap;
  onMutedIndicatorsChange?: (muted: IndicatorMutedMap) => void;
  timeframe?: string;
  // Trade Overlay Settings
  tradeOverlayConfig: TradeOverlayConfig;
  onTradeOverlayConfigChange: (config: TradeOverlayConfig) => void;
  // Right margin preset
  rightMarginPreset?: RightMarginPreset;
  onRightMarginPresetChange?: (preset: RightMarginPreset) => void;
  // Chart Appearance (Background, Candle Colors, Grid, Templates)
  chartAppearance?: ChartAppearanceConfig;
  onChartAppearanceChange?: (config: ChartAppearanceConfig) => void;
  // Calm display & focus lens settings
  calmMode?: ChartCalmMode;
  onCalmModeChange?: (next: ChartCalmMode) => void;
};

const INDICATOR_GROUP_SECTIONS: Array<{
  group: IndicatorMetaGroup;
  titleVi: string;
  titleEn: string;
}> = [
  {
    group: "reaction_structure",
    titleVi: "Mức giá, phiên và SMC",
    titleEn: "Key levels, sessions & SMC",
  },
  {
    group: "pivot_trend_ui",
    titleVi: "Xu hướng và tiện ích",
    titleEn: "Trend & utilities",
  },
  {
    group: "signal_engine",
    titleVi: "Tín hiệu giao dịch",
    titleEn: "Signal engine",
  },
];

const MONO_OPTION_CARD = cn("rounded-2xl", SETTINGS_OPTION);

const MONO_SEGMENT_PILL = SETTINGS_SEGMENT;

const SETTINGS_GROUP_CARD =
  "rounded-2xl border border-border-subtle bg-foreground/[0.02] overflow-hidden";

function OverlayOptions<T extends string>({
  label, options, value, onChange, disabled,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="min-w-0 py-3">
      <legend className="float-left mb-2 w-full text-xs font-medium text-foreground/90">{label}</legend>
      <div className="clear-both grid grid-cols-3 gap-1 rounded-full bg-foreground/[0.045] dark:bg-white/[0.045] p-1">
        {options.map(([key, title]) => (
          <Button
            key={key}
            variant="ghost"
            size="xs"
            aria-pressed={value === key}
            disabled={disabled}
            onClick={() => onChange(key)}
            className={cn("h-auto min-h-8 whitespace-normal px-2 py-1 text-caption", MONO_SEGMENT_PILL)}
          >
            {title}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

export function ChartSettingsDialog({
  open,
  onOpenChange,
  defaultTab = "feed",
  dataSource,
  onDataSourceChange,
  dataSourceDisabled = false,
  decimals = 2,
  symbol,
  chartLastPrice,
  mt5LivePrice,
  brokerDeltaStr,
  autoRefreshSec,
  onAutoRefreshSecChange,
  indicators,
  onIndicatorsChange,
  indicatorParams,
  onIndicatorParamsChange,
  mutedIndicators = {},
  onMutedIndicatorsChange,
  timeframe,
  tradeOverlayConfig,
  onTradeOverlayConfigChange,
  rightMarginPreset = DEFAULT_RIGHT_MARGIN_PRESET,
  onRightMarginPresetChange,
  chartAppearance = DEFAULT_CHART_APPEARANCE,
  onChartAppearanceChange,
  calmMode,
  onCalmModeChange,
}: ChartSettingsDialogProps) {
  const { locale } = useI18n();
  const demo = useDemo();
  const isVi = locale === "vi";
  const { resolvedTheme } = useTheme();
  const appIsDark = resolvedTheme !== "light";
  const appBaseAurora = getAuroraTheme(appIsDark);
  const activeAppearanceTemplate = detectChartAppearanceTemplate(chartAppearance);
  const activeSeriesStyle = normalizeSeriesStyle(chartAppearance.seriesStyle);
  const [activeTab, setActiveTab] = useState<
    "feed" | "indicators" | "overlays" | "appearance"
  >(defaultTab);
  const [expandedIndicatorKey, setExpandedIndicatorKey] = useState<IndicatorKey | null>(null);
  const indicatorId = React.useId();
  const [expandedIndicatorTab, setExpandedIndicatorTab] = useState<"inputs" | "style">("inputs");

  const pivotMethodSelectItems = useMemo(
    () => PIVOT_METHODS.map((m) => ({ value: m.value, label: isVi ? m.labelVi : m.labelEn })),
    [isVi],
  );
  const trendEngineSelectItems = useMemo<Array<{ value: TrendSignalEngine; label: string }>>(
    () => [
      { value: "twin_trend", label: isVi ? "Twin Trend Volatility (Mặc định)" : "Twin Trend Volatility (Default)" },
      { value: "chandelier", label: "Chandelier Volatility (1-Bar)" },
      { value: "chandelier_pro", label: "Chandelier Pro (Hysteresis)" },
      { value: "supertrend", label: "SuperTrend ATR Trailing" },
      { value: "range_filter", label: "Range Filter Pro" },
    ],
    [isVi],
  );
  const trendTrailModeSelectItems = useMemo<Array<{ value: TrendSlTrailMode; label: string }>>(
    () => [
      { value: "dynamic_trail", label: isVi ? "Bám dải động (Dynamic Trail)" : "Dynamic Trail (Post TP3)" },
      { value: "step_lock", label: isVi ? "Khóa từng bậc (Step Lock)" : "Step Lock (BE → TP1)" },
      { value: "be_tp1", label: isVi ? "Hòa vốn tại TP1 (BE at TP1)" : "Move to BE at TP1" },
      { value: "fixed", label: isVi ? "Giữ SL cố định (Fixed SL)" : "Fixed SL" },
    ],
    [isVi],
  );

  useEffect(() => {
    if (open && defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [open, defaultTab]);

  const handleIndicatorToggle = (key: IndicatorKey) => {
    onIndicatorsChange({
      ...indicators,
      [key]: !indicators[key],
    });
  };

  const activeIndicatorCount = ACTIVE_INDICATOR_KEYS.filter((k) =>
    Boolean(indicators[k]),
  ).length;

  const handleClearIndicators = () => {
    const next = { ...indicators };
    for (const k of Object.keys(next) as IndicatorKey[]) {
      next[k] = false;
    }
    onIndicatorsChange(next);
  };

  const overlaySwitch = (
    key: keyof TradeOverlayConfig & `show${string}`,
    label: string,
    description?: string,
  ) => (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <div className="text-xs font-medium">{label}</div>
        {description && <p className="mt-0.5 text-caption text-muted-foreground">{description}</p>}
      </div>
      <Switch
        label={label}
        checked={tradeOverlayConfig[key]}
        onCheckedChange={(checked) => onTradeOverlayConfigChange({ ...tradeOverlayConfig, [key]: checked })}
      />
    </div>
  );

  const handleEntryStyleChange = (style: TradeOverlayEntryStyle) => {
    onTradeOverlayConfigChange({
      ...tradeOverlayConfig,
      entryStyle: style,
    });
  };

  const handleDensityChange = (density: TradeOverlayDensity) => {
    onTradeOverlayConfigChange({
      ...tradeOverlayConfig,
      density,
    });
  };

  const handleNewsPriorityChange = (newsPriorityFilter: NewsPriorityFilter) => {
    onTradeOverlayConfigChange({
      ...tradeOverlayConfig,
      newsPriorityFilter,
    });
  };

  const updateAppearance = (patch: Partial<ChartAppearanceConfig>) => {
    if (!onChartAppearanceChange) return;
    const merged: ChartAppearanceConfig = {
      ...chartAppearance,
      ...patch,
    };
    merged.template = detectChartAppearanceTemplate(merged);
    onChartAppearanceChange(merged);
  };

  const effectiveBg =
    normalizeHexColor(chartAppearance.background) ?? appBaseAurora.background;
  const effectiveBullBody =
    normalizeHexColor(chartAppearance.bullColor) ?? appBaseAurora.bull;
  const effectiveBearBody =
    normalizeHexColor(chartAppearance.bearColor) ?? appBaseAurora.bear;
  const effectiveBullWick =
    normalizeHexColor(chartAppearance.bullWickColor) ??
    normalizeHexColor(chartAppearance.bullBorderColor) ??
    effectiveBullBody;
  const effectiveBearWick =
    normalizeHexColor(chartAppearance.bearWickColor) ??
    normalizeHexColor(chartAppearance.bearBorderColor) ??
    effectiveBearBody;
  const bullBorderEnabled = Boolean(normalizeHexColor(chartAppearance.bullBorderColor));
  const bearBorderEnabled = Boolean(normalizeHexColor(chartAppearance.bearBorderColor));
  const effectiveBullBorder =
    normalizeHexColor(chartAppearance.bullBorderColor) ?? "#111111";
  const effectiveBearBorder =
    normalizeHexColor(chartAppearance.bearBorderColor) ?? "#111111";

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

  const handleApplyLens = (lens: Exclude<ChartFocusLens, "custom">) => {
    if (onMutedIndicatorsChange) {
      onMutedIndicatorsChange(buildMutedMapForLens(lens, indicators, mutedIndicators));
    }
    if (calmMode && onCalmModeChange) {
      onCalmModeChange({ ...calmMode, focusLens: lens });
    }
  };

  const handleToggleCalmKey = (key: Exclude<keyof ChartCalmMode, "focusLens">) => {
    if (!calmMode || !onCalmModeChange) return;
    onCalmModeChange({ ...calmMode, [key]: !calmMode[key] });
  };

  const BG_SWATCHES = ["#ffffff", "#f8fafc", "#000000", "#0b0e14", "#131722"] as const;

  return (
    <Sheet side="right" open={open} onOpenChange={onOpenChange}>
      <Sheet.Content
        detached={true}
        showClose={false}
        showGrabber={false}
        blur={false}
        data-chart-settings-door="right"
        className="w-[min(calc(100vw-1rem),520px)] sm:w-[min(calc(100vw-1.5rem),680px)] lg:w-[min(calc(100vw-2rem),760px)] max-w-none h-full rounded-2xl p-0 overflow-hidden"
      >
        <Sheet.Header className={cn("flex-row items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-3.5 border-0", FROSTED_PANEL_CHROME, "bg-transparent dark:bg-transparent")}>
          <div className="flex items-center gap-2.5 min-w-0">
            <Sheet.Title className="text-base font-semibold tracking-tight text-foreground">
              {isVi ? "Cài đặt biểu đồ" : "Chart settings"}
            </Sheet.Title>
            <span className="inline-flex items-center rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] px-2.5 py-0.5 font-mono text-micro font-semibold text-foreground/80 border border-foreground/[0.10] shrink-0">
              {formatDemoSymbol(symbol)}
            </span>
          </div>
          <div>
            <Sheet.Close
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={isVi ? "Đóng cài đặt biểu đồ" : "Close chart settings"}
                  className="size-9 rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] text-muted-foreground hover:text-foreground hover:bg-foreground/[0.10] dark:hover:bg-white/[0.12] sm:size-8"
                />
              }
            >
              <XIcon className="size-4" aria-hidden="true" />
            </Sheet.Close>
          </div>
        </Sheet.Header>

        {/* Monochrome glass pill tabs */}
        <Tabs
          variant="pills"
          value={activeTab}
          onValueChange={(val) =>
            setActiveTab(val as "feed" | "indicators" | "overlays" | "appearance")
          }
          className="flex min-h-0 flex-1 flex-col w-full min-w-0 gap-0"
        >
          <div className="shrink-0 min-w-0 px-4 pb-3 sm:px-6 border-b border-foreground/[0.08]">
            <Tabs.List className="inline-flex w-full sm:w-fit items-center gap-1 rounded-full bg-foreground/[0.04] dark:bg-white/[0.04] p-1 border border-foreground/[0.09] [&_[data-slot=tabs-indicator]]:hidden">
              {[
                { value: "feed", label: isVi ? "Nguồn giá" : "Data feed", short: isVi ? "Giá" : "Feed" },
                { value: "indicators", label: isVi ? "Chỉ báo" : "Indicators" },
                { value: "overlays", label: isVi ? "Lệnh và tin tức" : "Trades & news", short: isVi ? "Lệnh & tin" : "Overlays" },
                { value: "appearance", label: isVi ? "Giao diện" : "Appearance", short: isVi ? "Giao diện" : "Style" },
              ].map(({ value, label, short }) => (
                <Tabs.Trigger
                  key={value}
                  value={value}
                  aria-label={label}
                  className="relative flex-1 sm:flex-initial h-8 rounded-full px-2.5 sm:px-4 text-caption sm:text-xs font-medium text-muted-foreground transition-[background-color,color,border-color,box-shadow] duration-150 border border-transparent hover:text-foreground data-active:bg-(--tab-active-bg) data-active:text-(--tab-active-fg) data-active:font-semibold data-active:border-(--tab-active-ring) data-active:shadow-(--tab-active-shadow) after:hidden"
                >
                  {short ? (
                    <>
                      <span className="sm:hidden">{short}</span>
                      <span className="hidden sm:inline">{label}</span>
                    </>
                  ) : label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </div>

          <Sheet.Body
            key={activeTab}
            className="w-full min-w-0 p-0 [container-type:inline-size] animate-[charterm-panel-enter_180ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
          >
            <Tabs.Content value="feed" className="p-4 sm:p-6 min-w-0 focus-visible:outline-none">
              <div className="space-y-5 min-w-0">
                {demo ? (
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-foreground/90">
                        {isVi ? "Loại dữ liệu Gate (Demo)" : "Gate data type (Demo)"}
                      </h3>
                      <span className="text-micro text-muted-foreground">
                        {demo.market === "futures" ? "USDT Perps · 24/7" : "TradFi CFD"}
                      </span>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2 rounded-2xl bg-foreground/[0.025] dark:bg-white/[0.028] p-1.5 border border-foreground/[0.10]">
                      {([
                        ["cfd", "Gate CFD (TradFi)", isVi ? "Lot · phiên thị trường" : "Lots · market sessions"],
                        ["futures", "Gate Perpetual Futures", isVi ? "24/7 · volume thật & funding" : "24/7 · real volume & funding"],
                      ] as const).map(([m, name, detail]) => {
                        const active = demo.market === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            aria-pressed={active}
                            onClick={() => demo.setMarket(m)}
                            className={cn(
                              "flex cursor-pointer items-start justify-between gap-2 p-3 text-left",
                              MONO_OPTION_CARD,
                            )}
                          >
                            <span className="min-w-0">
                              <span className="block text-xs font-semibold leading-snug text-foreground">{name}</span>
                              <span className="mt-1 inline-flex items-center font-mono text-micro text-muted-foreground">{detail}</span>
                            </span>
                            <span
                              aria-hidden="true"
                              className={cn(
                                SETTINGS_CHECK_CIRCLE,
                                active && SETTINGS_CHECK_CIRCLE_ACTIVE,
                              )}
                            >
                              {active && <CheckIcon className="size-3 stroke-[2.5]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ) : null}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-foreground/90">
                      {isVi ? "Nguồn giá" : "Price source"}
                    </h3>
                    <span className="text-micro text-muted-foreground">
                      {dataSourceDisabled
                        ? isVi
                          ? "Khóa theo chế độ tài khoản"
                          : "Locked by active mode"
                        : isVi
                          ? "Luồng trực tiếp"
                          : "Live stream"}
                    </span>
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-3 rounded-2xl bg-foreground/[0.025] p-1.5 border border-border-subtle">
                    {([
                      ["gate", "Gate TradFi WS", "~250 ms"],
                      ["mt5", "MetaTrader 5", isVi ? "Giá từ broker" : "Broker quotes"],
                      ["propr", "Propr Live", "Hyperliquid · ~4 Hz"],
                    ] as const).map(([source, name, detail]) => {
                      const active = source === dataSource;
                      return (
                        <button
                          key={source}
                          type="button"
                          disabled={dataSourceDisabled}
                          aria-pressed={active}
                          onClick={() => onDataSourceChange(source)}
                          className={cn(
                            "flex items-start justify-between gap-2 p-3 text-left disabled:cursor-not-allowed disabled:opacity-50",
                            dataSourceDisabled ? "cursor-not-allowed" : "cursor-pointer",
                            MONO_OPTION_CARD,
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold leading-snug text-foreground">{name}</span>
                            <span className="mt-1 inline-flex items-center font-mono text-micro text-muted-foreground">{detail}</span>
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              SETTINGS_CHECK_CIRCLE,
                              active && SETTINGS_CHECK_CIRCLE_ACTIVE,
                            )}
                          >
                            {active && <CheckIcon className="size-3 stroke-[2.5]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-foreground/90">
                    {isVi ? "Tự làm mới MT5" : "MT5 refresh interval"}
                  </h3>
                  <div className="grid grid-cols-4 gap-1 min-[400px]:grid-cols-7 rounded-full bg-foreground/[0.04] dark:bg-white/[0.04] p-1 border border-foreground/[0.09]">
                    {AUTO_REFRESH_OPTIONS.map((sec) => (
                      <Button
                        key={sec}
                        variant="ghost"
                        size="sm"
                        aria-pressed={autoRefreshSec === sec}
                        onClick={() => onAutoRefreshSecChange(sec)}
                        className={cn("h-8 px-1 text-xs font-mono tabular-nums", MONO_SEGMENT_PILL)}
                      >
                        {sec === 0 ? (isVi ? "Tắt" : "Off") : `${sec}s`}
                      </Button>
                    ))}
                  </div>
                </section>

                <section className={cn(SETTINGS_GROUP_CARD, "p-4 space-y-4")}>
                  <h3 className="flex items-center justify-between gap-2 text-xs font-semibold text-foreground/90">
                    <span>{isVi ? "So sánh giá" : "Price comparison"}</span>
                    <span className="rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-mono text-micro font-semibold text-foreground">
                      {formatDemoSymbol(symbol)}
                    </span>
                  </h3>
                  <dl className="grid gap-2 sm:grid-cols-3">
                    {[
                      [isVi ? "Biểu đồ" : "Chart", chartLastPrice],
                      ["MetaTrader 5", mt5LivePrice],
                      [isVi ? "MT5 − biểu đồ" : "MT5 − chart", mt5LivePrice != null && chartLastPrice != null ? mt5LivePrice - chartLastPrice : null],
                    ].map(([name, price], index) => {
                      const isDelta = index === 2;
                      const deltaPositive = isDelta && typeof price === "number" && price > 0;
                      const deltaNegative = isDelta && typeof price === "number" && price < 0;
                      const digits = Math.max(0, Math.min(6, Number.isFinite(decimals) ? Math.round(decimals) : 2));
                      return (
                        <div
                          key={name}
                          className="flex items-baseline justify-between gap-1 sm:flex-col sm:items-start rounded-xl bg-foreground/[0.03] px-3.5 py-3"
                        >
                          <dt className="text-micro text-muted-foreground">{name}</dt>
                          <dd
                            className={cn(
                              "font-mono text-sm font-semibold tabular-nums",
                              deltaPositive && "text-bull",
                              deltaNegative && "text-bear",
                            )}
                          >
                            {typeof price === "number" ? (
                              <RollingNumber
                                value={price}
                                format={{
                                  minimumFractionDigits: digits,
                                  maximumFractionDigits: digits,
                                  ...(isDelta ? { signDisplay: "exceptZero" } : {}),
                                }}
                                duration={280}
                              />
                            ) : isDelta && brokerDeltaStr ? brokerDeltaStr : "—"}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                  <p className="text-caption text-muted-foreground">
                    {isVi
                      ? "Lệnh MT5, kể cả SL và TP, khớp theo giá của broker."
                      : "MT5 orders, including stops and take profits, use broker quotes."}
                  </p>
                </section>

                <div className="flex items-center gap-2.5 rounded-2xl bg-foreground/[0.03] dark:bg-white/[0.03] px-4 py-3 text-xs text-muted-foreground">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-foreground/[0.07] dark:bg-white/[0.09] text-foreground">
                    <CheckIcon aria-hidden className="size-3" />
                  </span>
                  <span>
                    {isVi ? "Tự bù nến bị thiếu khi bạn quay lại tab." : "Missing candles are restored when you return to this tab."}
                  </span>
                </div>
              </div>
            </Tabs.Content>

            {/* TAB 2: INDICATORS */}
            <Tabs.Content value="indicators" className="p-4 sm:p-6 min-w-0 focus-visible:outline-none">
              <div className="space-y-4 min-w-0">
                <div className="flex items-center justify-between min-h-8 gap-2">
                  <span className="inline-flex items-center rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] px-2.5 py-1 text-micro font-medium text-muted-foreground tabular-nums">
                    {isVi
                      ? `Đang bật ${activeIndicatorCount}/${ACTIVE_INDICATOR_META_LIST.length} chỉ báo`
                      : `${activeIndicatorCount}/${ACTIVE_INDICATOR_META_LIST.length} active`}
                  </span>
                  {activeIndicatorCount > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={handleClearIndicators}
                      className="h-8 rounded-full px-3 text-caption gap-1.5 text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcwIcon className="size-3" />
                      <span>{isVi ? "Tắt tất cả" : "Turn off all"}</span>
                    </Button>
                  )}
                </div>

                {INDICATOR_GROUP_SECTIONS.map((section) => {
                  const items = ACTIVE_INDICATOR_META_LIST.filter(
                    (item) => item.group === section.group,
                  );
                  return (
                    <section key={section.group} className="space-y-2">
                      <h3 className="px-1 text-xs font-semibold text-foreground/85">
                        {isVi ? section.titleVi : section.titleEn}
                      </h3>
                      <div className={SETTINGS_GROUP_CARD}>
                        <ul className="divide-y divide-foreground/[0.06] dark:divide-white/[0.07]">
                          {items.map((item) => {
                            const name = isVi ? item.labelVi : item.labelEn;
                            const expanded = expandedIndicatorKey === item.key;
                            const hidden = item.key === "kz" && timeframe && !isKillzoneVisibleTimeframe(timeframe);
                            const id = `${indicatorId}-${item.key}`;
                            const configure = isVi ? `Cấu hình ${name}` : `Configure ${name}`;
                            return (
                              <li key={item.key} className="min-w-0 px-3.5 sm:px-4">
                                <div className="flex items-center gap-2 py-3 sm:gap-4">
                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-semibold leading-snug text-foreground">{name}</div>
                                    <p id={id} className="mt-1 text-caption leading-snug text-muted-foreground">
                                      {isVi ? item.descVi : item.descEn}
                                      {hidden && (
                                        <span className="block font-medium text-foreground/80 sm:ml-2 sm:inline sm:border-l sm:border-border-strong sm:pl-2">
                                          {isVi ? "Tự ẩn trên" : "Hidden on"} {timeframe.toUpperCase()}
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                  {indicatorParams && onIndicatorParamsChange && (
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      data-testid={`settings-config-ind-${item.key}`}
                                      aria-label={configure}
                                      title={configure}
                                      aria-expanded={expanded}
                                      aria-controls={expanded ? `${id}-config` : undefined}
                                      onClick={() => {
                                        setExpandedIndicatorKey(expanded ? null : item.key);
                                        setExpandedIndicatorTab("inputs");
                                      }}
                                      className="size-10 shrink-0 rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 active:scale-95 aria-expanded:bg-foreground/[0.09] dark:aria-expanded:bg-white/[0.12] aria-expanded:text-foreground sm:size-8"
                                    >
                                      <SlidersHorizontalIcon className="size-3.5" aria-hidden />
                                    </Button>
                                  )}
                                  <Switch
                                    label={name}
                                    aria-describedby={id}
                                    checked={Boolean(indicators[item.key])}
                                    onCheckedChange={() => handleIndicatorToggle(item.key)}
                                  />
                                </div>
                                {indicatorParams && onIndicatorParamsChange && (
                                  <CollapsibleContent open={expanded} fast>
                                    <div
                                      id={`${id}-config`}
                                      data-testid={`settings-config-drawer-${item.key}`}
                                      className="mb-3 space-y-3 rounded-xl bg-foreground/[0.035] dark:bg-white/[0.04] p-2.5 sm:p-3.5"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="inline-flex gap-1 rounded-full bg-foreground/[0.05] dark:bg-white/[0.05] p-0.5">
                                          {(["inputs", "style"] as const).map((tab) => (
                                            <Button
                                              key={tab}
                                              variant="ghost"
                                              size="sm"
                                              aria-pressed={expandedIndicatorTab === tab}
                                              onClick={() => setExpandedIndicatorTab(tab)}
                                              className={cn("h-7 px-3 text-caption", MONO_SEGMENT_PILL)}
                                            >
                                              {tab === "inputs" ? (isVi ? "Thông số" : "Inputs") : (isVi ? "Hiển thị" : "Style")}
                                            </Button>
                                          ))}
                                        </div>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => onIndicatorParamsChange(resetIndicatorParam(indicatorParams, item.key))}
                                          className="h-7 rounded-full gap-1 px-2.5 text-caption text-muted-foreground hover:text-foreground"
                                        >
                                          <RotateCcwIcon className="size-3.5" aria-hidden />
                                          {isVi ? "Đặt lại" : "Reset"}
                                        </Button>
                                      </div>
                                      <AnimatedHeightSwitch
                                        switchKey={`${item.key}:${expandedIndicatorTab}`}
                                      >
                                        {expandedIndicatorTab === "inputs" ? (
                                          <IndicatorParamInputs
                                            indicatorKey={item.key}
                                            params={indicatorParams}
                                            onParamsChange={onIndicatorParamsChange}
                                            isVi={isVi}
                                            pivotMethodSelectItems={pivotMethodSelectItems}
                                            trendEngineSelectItems={trendEngineSelectItems}
                                            trendTrailModeSelectItems={trendTrailModeSelectItems}
                                          />
                                        ) : (
                                          <IndicatorStyleTab
                                            indicatorKey={item.key}
                                            indicators={indicators}
                                            onIndicatorsChange={onIndicatorsChange}
                                            muted={mutedIndicators}
                                            onToggleMuted={(k) => {
                                              if (!onMutedIndicatorsChange) return;
                                              const next = { ...mutedIndicators };
                                              if (next[k]) delete next[k];
                                              else next[k] = true;
                                              onMutedIndicatorsChange(next);
                                              if (calmMode && onCalmModeChange) {
                                                onCalmModeChange({
                                                  ...calmMode,
                                                  focusLens: detectFocusLens(indicators, next),
                                                });
                                              }
                                            }}
                                            params={indicatorParams}
                                            onParamsChange={onIndicatorParamsChange}
                                            isVi={isVi}
                                          />
                                        )}
                                      </AnimatedHeightSwitch>
                                    </div>
                                  </CollapsibleContent>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </section>
                  );
                })}
              </div>
            </Tabs.Content>

            {/* TAB 3: TRADES & NEWS */}
            <Tabs.Content value="overlays" className="p-4 sm:p-6 min-w-0 focus-visible:outline-none">
              <div className="grid gap-4 sm:grid-cols-2 items-start">
                <div className="space-y-4 min-w-0">
                  <section className="space-y-2">
                    <h3 className="px-1 text-xs font-semibold text-foreground/85">{isVi ? "Trục thời gian" : "Timeline"}</h3>
                    <div className={cn(SETTINGS_GROUP_CARD, "px-3.5 sm:px-4 divide-y divide-foreground/[0.06]")}>
                      {overlaySwitch("showTimelineNews", isVi ? "Tin kinh tế" : "Economic news",
                        isVi ? "Ghim tin trên trục thời gian" : "Show releases on the timeline")}
                      <OverlayOptions
                        label={isVi ? "Mức tác động" : "News impact"}
                        value={tradeOverlayConfig.newsPriorityFilter}
                        onChange={handleNewsPriorityChange}
                        disabled={!tradeOverlayConfig.showTimelineNews}
                        options={[
                          ["high", isVi ? "Cao" : "High"],
                          ["medium_high", isVi ? "Vừa và cao" : "Med + high"],
                          ["all", isVi ? "Tất cả" : "All"],
                        ]}
                      />
                      {overlaySwitch("showTimelineTrades", isVi ? "Dấu mua và bán" : "Trade markers",
                        isVi ? "Hiện dấu B/S sau mốc tin tức" : "Show buy and sell markers after news")}
                    </div>
                  </section>
                  <section className="space-y-2">
                    <h3 className="px-1 text-xs font-semibold text-foreground/85">{isVi ? "Lịch sử lệnh" : "Trade history"}</h3>
                    <div className={cn(SETTINGS_GROUP_CARD, "px-3.5 sm:px-4 divide-y divide-foreground/[0.06]")}>
                      {overlaySwitch("showHistory", isVi ? "Lệnh đã đóng" : "Closed trades")}
                      {overlaySwitch("showHistoryLines", isVi ? "Đường nối" : "Trade lines")}
                      {overlaySwitch("showHistoryPnlLabel", isVi ? "Nhãn PnL" : "PnL labels")}
                    </div>
                  </section>
                </div>
                <div className="space-y-4 min-w-0">
                  <section className="space-y-2">
                    <h3 className="px-1 text-xs font-semibold text-foreground/85">{isVi ? "Lệnh trên biểu đồ" : "Trades on chart"}</h3>
                    <div className={cn(SETTINGS_GROUP_CARD, "px-3.5 sm:px-4 divide-y divide-foreground/[0.06]")}>
                      {overlaySwitch("showPositions", isVi ? "Vị thế mở" : "Open positions")}
                      {overlaySwitch("showSlTp", isVi ? "Mức SL / TP" : "SL / TP lines")}
                      {overlaySwitch("showPendingOrders", isVi ? "Lệnh chờ (Limit / Stop)" : "Pending orders")}
                      <OverlayOptions
                        label={isVi ? "Đường vào lệnh" : "Entry line"}
                        value={tradeOverlayConfig.entryStyle}
                        onChange={handleEntryStyleChange}
                        options={[
                          ["ray", isVi ? "Tia" : "Ray"],
                          ["full", isVi ? "Ngang" : "Full"],
                          ["none", isVi ? "Ẩn" : "Hidden"],
                        ]}
                      />
                    </div>
                  </section>
                  <section className="space-y-2">
                    <h3 className="px-1 text-xs font-semibold text-foreground/85">{isVi ? "Bố cục" : "Layout"}</h3>
                    <div className={cn(SETTINGS_GROUP_CARD, "px-3.5 sm:px-4 divide-y divide-foreground/[0.06]")}>
                      <OverlayOptions
                        label={isVi ? "Mật độ" : "Density"}
                        value={tradeOverlayConfig.density}
                        onChange={handleDensityChange}
                        options={[
                          ["sleek", isVi ? "Chuẩn" : "Standard"],
                          ["compact", isVi ? "Gọn" : "Compact"],
                          ["detailed", isVi ? "Chi tiết" : "Detailed"],
                        ]}
                      />
                      {onRightMarginPresetChange && (
                        <OverlayOptions
                          label={isVi ? "Lề phải" : "Right margin"}
                          value={rightMarginPreset}
                          onChange={onRightMarginPresetChange}
                          options={[
                            ["compact", isVi ? "Hẹp" : "Narrow"],
                            ["balanced", isVi ? "Vừa" : "Balanced"],
                            ["wide", isVi ? "Rộng" : "Wide"],
                          ]}
                        />
                      )}
                      {overlaySwitch("showPositionHud", isVi ? "Thẻ vị thế nổi" : "Position panel")}
                    </div>
                  </section>
                </div>
              </div>
            </Tabs.Content>

            {/* TAB 4: APPEARANCE (Templates, Grid, Background, Bull/Bear Colors) */}
            <Tabs.Content value="appearance" className="p-4 sm:p-6 min-w-0 focus-visible:outline-none">
              <div className="space-y-5 min-w-0">
                {/* 1. Templates */}
                <div className="space-y-2.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <h3 className="text-xs font-semibold text-foreground/90">{isVi ? "Mẫu biểu đồ" : "Chart theme"}</h3>
                    {(activeAppearanceTemplate === "custom" ||
                      activeSeriesStyle !== "candles" ||
                      !chartAppearance.showGrid ||
                      chartAppearance.showMarketBreaks === false ||
                      chartAppearance.showMarketBreakLabels === false) &&
                      onChartAppearanceChange && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => onChartAppearanceChange({ ...DEFAULT_CHART_APPEARANCE })}
                        className="h-7 rounded-full px-2.5 text-caption gap-1 text-muted-foreground hover:text-foreground"
                      >
                        <RotateCcwIcon className="size-3" />
                        <span>{isVi ? "Đặt lại" : "Reset"}</span>
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-2xl bg-foreground/[0.025] dark:bg-white/[0.028] p-1.5 border border-foreground/[0.10]">
                    {(["default", "monochrome_paper"] as const).map((tplId) => {
                      const tpl = CHART_APPEARANCE_TEMPLATES[tplId];
                      const selected = activeAppearanceTemplate === tplId;
                      const isMono = tplId === "monochrome_paper";
                      const previewBg = isMono ? "#ffffff" : appBaseAurora.background;
                      const previewGrid = isMono
                        ? "rgba(15, 23, 42, 0.08)"
                        : appIsDark
                          ? "rgba(255, 255, 255, 0.07)"
                          : "rgba(15, 23, 42, 0.08)";
                      const previewBull = isMono ? "#ffffff" : appBaseAurora.bull;
                      const previewBear = isMono ? "#111111" : appBaseAurora.bear;
                      const previewStroke = isMono ? "#111111" : "none";

                      return (
                        <Button
                          key={tplId}
                          aria-pressed={selected}
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={!onChartAppearanceChange}
                          onClick={() =>
                            onChartAppearanceChange?.(
                              applyChartAppearanceTemplate(chartAppearance, tplId),
                            )
                          }
                          className={cn(
                            "w-full min-w-0 h-auto flex-col items-stretch justify-start text-left p-3 rounded-xl font-normal whitespace-normal gap-2.5",
                            MONO_OPTION_CARD,
                          )}
                        >
                          <div className="flex items-start justify-between gap-2 w-full">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-foreground leading-snug">
                                {isVi ? tpl.labelVi : tpl.labelEn}
                              </div>
                              <p className="text-caption text-muted-foreground leading-snug mt-0.5">
                                {isVi ? tpl.descVi : tpl.descEn}
                              </p>
                            </div>
                            <span
                              aria-hidden="true"
                              className={cn(
                                SETTINGS_CHECK_CIRCLE,
                                selected && SETTINGS_CHECK_CIRCLE_ACTIVE,
                              )}
                            >
                              {selected && <CheckIcon className="size-3 stroke-[2.5]" />}
                            </span>
                          </div>

                          {/* Mini Candle Preview */}
                          <div
                            className={cn(
                              "w-full h-14 rounded-lg border border-foreground/[0.11] overflow-hidden",
                              isMono && "dark:opacity-90",
                            )}
                            style={{ backgroundColor: previewBg }}
                            aria-hidden="true"
                          >
                            <svg
                              viewBox="0 0 220 56"
                              preserveAspectRatio="xMidYMid slice"
                              className="size-full block"
                            >
                              {[18, 38].map((y) => (
                                <line
                                  key={`h-${y}`}
                                  x1="0"
                                  y1={y}
                                  x2="220"
                                  y2={y}
                                  stroke={previewGrid}
                                  strokeWidth="1"
                                />
                              ))}
                              {[44, 88, 132, 176].map((x) => (
                                <line
                                  key={`v-${x}`}
                                  x1={x}
                                  y1="0"
                                  x2={x}
                                  y2="56"
                                  stroke={previewGrid}
                                  strokeWidth="1"
                                />
                              ))}
                              {[
                                { x: 18, wTop: 22, wBot: 46, bTop: 27, bH: 13, up: false },
                                { x: 35, wTop: 24, wBot: 48, bTop: 29, bH: 12, up: true },
                                { x: 52, wTop: 18, wBot: 40, bTop: 22, bH: 11, up: true },
                                { x: 69, wTop: 20, wBot: 43, bTop: 24, bH: 12, up: false },
                                { x: 86, wTop: 15, wBot: 38, bTop: 19, bH: 12, up: true },
                                { x: 103, wTop: 16, wBot: 42, bTop: 21, bH: 14, up: false },
                                { x: 120, wTop: 13, wBot: 36, bTop: 17, bH: 13, up: true },
                                { x: 137, wTop: 9, wBot: 29, bTop: 12, bH: 11, up: true },
                                { x: 154, wTop: 11, wBot: 31, bTop: 14, bH: 10, up: false },
                                { x: 171, wTop: 8, wBot: 25, bTop: 11, bH: 9, up: true },
                              ].map((bar) => {
                                const fill = bar.up ? previewBull : previewBear;
                                const wick = bar.up
                                  ? isMono
                                    ? "#111111"
                                    : previewBull
                                  : previewBear;
                                return (
                                  <g key={bar.x}>
                                    <line
                                      x1={bar.x}
                                      y1={bar.wTop}
                                      x2={bar.x}
                                      y2={bar.wBot}
                                      stroke={wick}
                                      strokeWidth="1.2"
                                    />
                                    <rect
                                      x={bar.x - 4}
                                      y={bar.bTop}
                                      width="8"
                                      height={bar.bH}
                                      fill={fill}
                                      stroke={previewStroke}
                                      strokeWidth="1"
                                    />
                                  </g>
                                );
                              })}
                              <line
                                x1="175"
                                y1="11"
                                x2="186"
                                y2="11"
                                stroke={isMono ? "#111111" : previewBull}
                                strokeWidth="1"
                                strokeDasharray="2 2"
                              />
                              <rect
                                x="186"
                                y="6"
                                width="30"
                                height="10"
                                rx="2"
                                fill={isMono ? "#111111" : previewBull}
                              />
                            </svg>
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="px-1 text-xs font-semibold text-foreground/90">{isVi ? "Kiểu biểu đồ" : "Chart type"}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 rounded-2xl bg-foreground/[0.025] dark:bg-white/[0.028] p-1.5 border border-foreground/[0.10]">
                    {SERIES_STYLES.map((item) => {
                      const selected = activeSeriesStyle === item.id;
                      return (
                        <Button
                          key={item.id}
                          aria-pressed={selected}
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={!onChartAppearanceChange}
                          onClick={() => updateAppearance({ seriesStyle: item.id })}
                          className={cn(
                            "h-auto min-h-8 py-1.5 justify-start gap-2 px-3 rounded-xl text-xs font-medium whitespace-normal text-left leading-tight",
                            MONO_SEGMENT_PILL,
                          )}
                        >
                          {renderSeriesStyleIcon(item.id, "size-3.5 shrink-0")}
                          <span>{isVi ? item.labelVi : item.labelEn}</span>
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Grid & Session Breaks */}
                <div className={cn(SETTINGS_GROUP_CARD, "px-3.5 sm:px-4 divide-y divide-foreground/[0.06] dark:divide-white/[0.07]")}>
                  <div className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground leading-snug">
                        {isVi ? "Lưới biểu đồ" : "Chart grid"}
                      </div>
                      <div className="text-caption text-muted-foreground leading-snug">
                        {isVi
                          ? "Bật hoặc tắt các đường kẻ ngang/dọc trên nền biểu đồ"
                          : "Toggle horizontal price and vertical time gridlines"}
                      </div>
                    </div>
                    <Switch
                      className="shrink-0"
                      label={isVi ? "Lưới biểu đồ" : "Chart grid"}
                      checked={chartAppearance.showGrid}
                      onCheckedChange={(checked) => updateAppearance({ showGrid: checked })}
                    />
                  </div>
                  <div className="py-3 space-y-2">
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground leading-snug">
                          {isVi ? "Vạch nghỉ phiên" : "Session breaks"}
                        </div>
                        <div className="text-caption text-muted-foreground leading-snug">
                          {isVi
                            ? "Hiển thị đường phân cách hết phiên, sang ngày, cuối tuần và nghỉ lễ"
                            : "Show vertical dividers for session breaks, weekends, and holidays"}
                        </div>
                      </div>
                      <Switch
                        className="shrink-0"
                        label={isVi ? "Vạch nghỉ phiên" : "Session breaks"}
                        checked={chartAppearance.showMarketBreaks !== false}
                        onCheckedChange={(checked) => updateAppearance({ showMarketBreaks: checked })}
                      />
                    </div>
                    <CollapsibleContent open={chartAppearance.showMarketBreaks !== false} fast>
                      <div className="flex items-center justify-between gap-2.5 border-t border-foreground/[0.06] pt-2.5 ps-3">
                        <span className="text-caption text-muted-foreground">
                          {isVi ? "Hiện nhãn ngày trên vạch nghỉ" : "Show date label on break dividers"}
                        </span>
                        <Switch
                          className="shrink-0"
                          label={isVi ? "Hiện nhãn ngày trên vạch nghỉ" : "Show date label on break dividers"}
                          checked={chartAppearance.showMarketBreakLabels !== false}
                          onCheckedChange={(checked) =>
                            updateAppearance({ showMarketBreakLabels: checked })
                          }
                        />
                      </div>
                    </CollapsibleContent>
                  </div>
                </div>

                {/* 2.5 Calm Mode & Focus Lenses */}
                {calmMode && onCalmModeChange && (
                  <section className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 px-1">
                        <h3 className="text-xs font-semibold text-foreground/90">
                          {isVi ? "Chế độ dịu mắt & góc nhìn nhanh" : "Calm mode & focus lenses"}
                        </h3>
                        <span className="inline-flex items-center rounded-full bg-foreground/[0.05] px-2 py-0.5 font-mono text-micro font-medium text-muted-foreground tabular-nums">
                          {calmOptionCount}/7
                        </span>
                        {calmMode.focusLens === "custom" && (
                          <span className="inline-flex items-center rounded-full border border-(--tab-active-ring) bg-(--tab-active-bg) px-2 py-0.5 text-micro font-medium text-(--tab-active-fg)">
                            {isVi ? "Tùy chỉnh" : "Custom"}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          data-testid="calm-preset-classic"
                          onClick={() => {
                            if (onMutedIndicatorsChange) {
                              onMutedIndicatorsChange(
                                buildMutedMapForLens("balanced", indicators, mutedIndicators),
                              );
                            }
                            onCalmModeChange({ ...CLASSIC_CALM_MODE });
                          }}
                          className="h-7 rounded-full border border-border-subtle bg-foreground/[0.02] px-3 text-caption font-medium text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
                        >
                          {isVi ? "Mặc định cũ" : "Classic baseline"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          data-testid="calm-preset-all"
                          disabled={calmOptionCount === 7 && calmMode.focusLens === "balanced"}
                          onClick={() => {
                            if (onMutedIndicatorsChange) {
                              onMutedIndicatorsChange(
                                buildMutedMapForLens("balanced", indicators, mutedIndicators),
                              );
                            }
                            onCalmModeChange({ ...DEFAULT_CALM_MODE });
                          }}
                          className="h-7 rounded-full border border-(--tab-active-ring) bg-(--tab-active-bg) px-3 text-caption font-semibold text-(--tab-active-fg) hover:bg-foreground/[0.12] disabled:opacity-45"
                        >
                          {isVi ? "Bật hết" : "Enable all"}
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-1 rounded-2xl bg-foreground/[0.025] dark:bg-white/[0.028] p-1.5 border border-foreground/[0.10]">
                      {(
                        [
                          { id: "balanced", vi: "Cân bằng (Tất cả)", en: "Balanced (All)" },
                          { id: "trend", vi: "Xu hướng", en: "Trend" },
                          { id: "levels", vi: "Vùng giá", en: "Levels" },
                          { id: "naked", vi: "Nến trơn", en: "Naked" },
                        ] as const
                      ).map((lens) => {
                        const active = calmMode.focusLens === lens.id;
                        return (
                          <Button
                            key={lens.id}
                            type="button"
                            variant="ghost"
                            size="xs"
                            aria-pressed={active}
                            data-testid={`calm-lens-${lens.id}`}
                            onClick={() => handleApplyLens(lens.id)}
                            className={cn(
                              MONO_SEGMENT_PILL,
                              "h-auto min-h-8 py-1.5 px-2.5 rounded-xl text-caption font-medium whitespace-normal text-center leading-tight border-foreground/[0.08] sm:border-transparent",
                            )}
                          >
                            {isVi ? lens.vi : lens.en}
                          </Button>
                        );
                      })}
                    </div>

                    <div className={cn(SETTINGS_GROUP_CARD, "px-3.5 sm:px-4 divide-y divide-foreground/[0.06] dark:divide-white/[0.07]")}>
                      {(
                        [
                          {
                            key: "compactLegend",
                            labelVi: "Gom danh sách chỉ báo thành 1 thanh",
                            labelEn: "Compact single-line indicator legend",
                            descVi: "Thu gọn các chip chỉ báo thành một thanh nổi gọn",
                            descEn: "Collapse stacked indicator chips into one capsule",
                          },
                          {
                            key: "alignLabelsRight",
                            labelVi: "Gom nhãn mép phải kèm chênh lệch",
                            labelEn: "Align right-edge labels with delta",
                            descVi: "Đặt nhãn Pivot & HTF thẳng hàng bên phải cùng ±pt",
                            descEn: "Align Pivot & HTF labels along the right lane",
                          },
                          {
                            key: "proximityFocus",
                            labelVi: "Làm mờ mốc giá xa",
                            labelEn: "Fade distant price levels",
                            descVi: "Giảm độ đậm các mức giá cách xa giá hiện tại",
                            descEn: "Dim horizontal levels far from live price",
                          },
                          {
                            key: "monochromeLevels",
                            labelVi: "Màu dịu 2 tầng nhấn",
                            labelEn: "Calm 2-tier monochrome palette",
                            descVi: "Giảm bớt màu sặc sỡ để vùng giá dễ đọc hơn",
                            descEn: "Soften competing colors to a calm 2-tier palette",
                          },
                          {
                            key: "quietBreaks",
                            labelVi: "Giảm rối vạch nghỉ phiên",
                            labelEn: "Quiet session break lines",
                            descVi: "Dùng đường kẻ mảnh trung tính và nhãn ngày ngắn",
                            descEn: "Use minimal neutral hairlines and short date tags",
                          },
                          {
                            key: "showDecisionStrip",
                            labelVi: "Tóm tắt 3 giây dưới biểu đồ",
                            labelEn: "3-second decision strip",
                            descVi: "Hiện tóm tắt nhanh giá so với EMA và hỗ trợ/kháng cự gần nhất",
                            descEn: "Show live summary of price vs EMA and nearest S/R",
                          },
                          {
                            key: "hideBottomLegend",
                            labelVi: "Ẩn thanh lặp đáy trái",
                            labelEn: "Hide duplicate bottom legend",
                            descVi: "Ẩn dòng chú thích lặp ở góc dưới bên trái",
                            descEn: "Hide redundant bottom-left summary pill",
                          },
                        ] as const
                      ).map((opt) => {
                        const label = isVi ? opt.labelVi : opt.labelEn;
                        return (
                          <div key={opt.key} className="flex items-center justify-between gap-3 py-3">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-foreground leading-snug">
                                {label}
                              </div>
                              <div className="text-caption text-muted-foreground leading-snug">
                                {isVi ? opt.descVi : opt.descEn}
                              </div>
                            </div>
                            <Switch
                              className="shrink-0"
                              label={label}
                              checked={calmMode[opt.key]}
                              data-testid={`calm-toggle-${opt.key}`}
                              onCheckedChange={() => handleToggleCalmKey(opt.key)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* 3. Background Color */}
                <div className={cn(SETTINGS_GROUP_CARD, "p-4 space-y-3")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground leading-snug">
                        {isVi ? "Màu nền biểu đồ" : "Chart background"}
                      </div>
                      <div className="text-caption text-muted-foreground leading-snug">
                        {chartAppearance.background
                          ? effectiveBg.toUpperCase()
                          : isVi
                            ? "Đang theo giao diện ứng dụng"
                            : "Following app light/dark theme"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="color"
                        aria-label={isVi ? "Chọn màu nền biểu đồ" : "Pick chart background color"}
                        value={effectiveBg}
                        onChange={(e) => updateAppearance({ background: e.target.value })}
                        className="size-7 cursor-pointer overflow-hidden rounded-full border border-foreground/[0.16] bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-moz-color-swatch]:rounded-full"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        aria-pressed={chartAppearance.background === null}
                        onClick={() => updateAppearance({ background: null })}
                        className={cn(
                          "h-7 px-3 rounded-full text-caption border border-foreground/[0.10]",
                          MONO_SEGMENT_PILL,
                        )}
                      >
                        {isVi ? "Theo giao diện" : "Use app theme"}
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-caption text-muted-foreground">
                      {isVi ? "Màu nền" : "Colors"}
                    </span>
                    {BG_SWATCHES.map((hex) => {
                      const isActive =
                        normalizeHexColor(chartAppearance.background) === hex;
                      return (
                        <button
                          key={hex}
                          aria-pressed={isActive}
                          type="button"
                          aria-label={`${isVi ? "Màu nền" : "Background"} ${hex}`}
                          onClick={() => updateAppearance({ background: hex })}
                          className={cn(
                            "size-6 rounded-full border transition-colors cursor-pointer",
                            isActive
                              ? "border-foreground ring-2 ring-foreground/25 dark:border-white dark:ring-white/30"
                              : "border-foreground/[0.18]",
                          )}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* 4. Candle Colors (Bull & Bear) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        side: "bull",
                        title: isVi ? "Nến tăng" : "Bullish candle",
                        body: effectiveBullBody,
                        borderEnabled: bullBorderEnabled,
                        border: effectiveBullBorder,
                        wick: effectiveBullWick,
                        bodyKey: "bullColor",
                        borderKey: "bullBorderColor",
                        wickKey: "bullWickColor",
                        bodyAria: isVi ? "Màu thân nến tăng" : "Bullish body color",
                        borderAria: isVi ? "Màu viền nến tăng" : "Bullish border color",
                        borderSwitchLabel: isVi ? "Bật viền nến tăng" : "Enable bullish border",
                        wickAria: isVi ? "Màu râu nến tăng" : "Bullish wick color",
                      },
                      {
                        side: "bear",
                        title: isVi ? "Nến giảm" : "Bearish candle",
                        body: effectiveBearBody,
                        borderEnabled: bearBorderEnabled,
                        border: effectiveBearBorder,
                        wick: effectiveBearWick,
                        bodyKey: "bearColor",
                        borderKey: "bearBorderColor",
                        wickKey: "bearWickColor",
                        bodyAria: isVi ? "Màu thân nến giảm" : "Bearish body color",
                        borderAria: isVi ? "Màu viền nến giảm" : "Bearish border color",
                        borderSwitchLabel: isVi ? "Bật viền nến giảm" : "Enable bearish border",
                        wickAria: isVi ? "Màu râu nến giảm" : "Bearish wick color",
                      },
                    ] as const
                  ).map((candle) => (
                    <div
                      key={candle.side}
                      className={cn(SETTINGS_GROUP_CARD, "space-y-3 min-w-0 p-4")}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground leading-snug">
                          {candle.title}
                        </span>
                        <span
                          className="size-4 rounded-sm border shrink-0"
                          style={{
                            backgroundColor: candle.body,
                            borderColor: candle.borderEnabled ? candle.border : candle.body,
                          }}
                        />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-caption text-muted-foreground">
                            {isVi ? "Thân nến" : "Body"}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-caption text-foreground">
                              {candle.body}
                            </span>
                            <input
                              type="color"
                              aria-label={candle.bodyAria}
                              value={candle.body}
                              onChange={(e) =>
                                updateAppearance({ [candle.bodyKey]: e.target.value })
                              }
                              className="size-6 cursor-pointer overflow-hidden rounded-full border border-foreground/[0.16] bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-moz-color-swatch]:rounded-full"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-caption text-muted-foreground">
                            {isVi ? "Viền nến" : "Border"}
                          </span>
                          <div className="flex items-center gap-2">
                            {candle.borderEnabled && (
                              <input
                                type="color"
                                aria-label={candle.borderAria}
                                value={candle.border}
                                onChange={(e) =>
                                  updateAppearance({ [candle.borderKey]: e.target.value })
                                }
                                className="size-6 cursor-pointer overflow-hidden rounded-full border border-foreground/[0.16] bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-moz-color-swatch]:rounded-full"
                              />
                            )}
                            <Switch
                              className="shrink-0"
                              label={candle.borderSwitchLabel}
                              checked={candle.borderEnabled}
                              onCheckedChange={(checked) =>
                                updateAppearance({
                                  [candle.borderKey]: checked ? candle.border : null,
                                })
                              }
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-caption text-muted-foreground">
                            {isVi ? "Râu nến" : "Wick"}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-caption text-foreground">
                              {candle.wick}
                            </span>
                            <input
                              type="color"
                              aria-label={candle.wickAria}
                              value={candle.wick}
                              onChange={(e) =>
                                updateAppearance({ [candle.wickKey]: e.target.value })
                              }
                              className="size-6 cursor-pointer overflow-hidden rounded-full border border-foreground/[0.16] bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-moz-color-swatch]:rounded-full"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Tabs.Content>
          </Sheet.Body>
        </Tabs>

        {/* Footer */}
        <Sheet.Footer className="flex-row flex-wrap items-center justify-end gap-2 border-t border-foreground/[0.08] bg-transparent px-4 sm:px-6 py-3">
          <Sheet.Close
            render={
              <Button
                variant="ghost"
                size="sm"
                className="h-9 px-6 rounded-full border border-foreground/[0.18] bg-foreground/[0.10] text-foreground hover:bg-foreground/[0.16] text-xs font-semibold shadow-none"
              />
            }
          >
            {isVi ? "Hoàn tất" : "Done"}
          </Sheet.Close>
        </Sheet.Footer>
      </Sheet.Content>
    </Sheet>
  );
}
