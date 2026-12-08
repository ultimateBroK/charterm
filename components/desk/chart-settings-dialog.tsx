"use client";

import React, { useMemo, useState, useEffect } from "react";
import { Sheet } from "@/components/panelui/sheet";
import { Badge } from "@/components/panelui/badge";
import { Tabs } from "@/components/panelui/tabs";
import { Switch } from "@/components/panelui/switch";
import { Button } from "@/components/panelui/button";
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_BULL_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_CARD_TINTED,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHIP_ACTIVE,
  FROSTED_PANEL_CHROME,
} from "@/components/panelui/frosted-surface";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { AUTO_REFRESH_OPTIONS } from "@/lib/mt5/use-mt5-auto-refresh";
import {
  PRESETS,
  INDICATOR_PRESETS_META,
  INDICATOR_PRESET_ORDER,
  type IndicatorKey,
  type IndicatorPresetId,
  type IndicatorVisibility,
  detectPreset,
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
import { getAuroraTheme, normalizeHexColor } from "@/components/charts/aurora/theme";
import {
  CHART_APPEARANCE_TEMPLATES,
  DEFAULT_CHART_APPEARANCE,
  applyChartAppearanceTemplate,
  detectChartAppearanceTemplate,
  type ChartAppearanceConfig,
} from "@/lib/desk/chart-appearance";
import {
  SlidersHorizontalIcon,
  ActivityIcon,
  LayersIcon,
  CrosshairIcon,
  RadioIcon,
  ZapIcon,
  ClockIcon,
  ShieldCheckIcon,
  SparklesIcon,
  BoxesIcon,
  TrendingUpIcon,
  TargetIcon,
  WavesIcon,
  CheckIcon,
  ArrowRightLeftIcon,
  RefreshCwIcon,
  CheckCircle2Icon,
  LightbulbIcon,
  NewspaperIcon,
  PaletteIcon,
  Grid3x3Icon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react";
import { renderPresetIcon, renderIndicatorIcon } from "@/components/desk/preset-icon";

export type ChartSettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "feed" | "indicators" | "overlays" | "appearance";
  // Data Feed Settings
  dataSource: ForexDataSource;
  onDataSourceChange: (source: ForexDataSource) => void;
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
  // Trade Overlay Settings
  tradeOverlayConfig: TradeOverlayConfig;
  onTradeOverlayConfigChange: (config: TradeOverlayConfig) => void;
  // Right Margin Preset
  rightMarginPreset?: RightMarginPreset;
  onRightMarginPresetChange?: (preset: RightMarginPreset) => void;
  // Chart Appearance (Background, Candle Colors, Grid, Templates)
  chartAppearance?: ChartAppearanceConfig;
  onChartAppearanceChange?: (config: ChartAppearanceConfig) => void;
};

const INDICATOR_DETAILS: Array<{
  key: IndicatorKey;
  group: "core" | "aux";
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  color: string;
}> = [
  {
    key: "sr",
    group: "core",
    labelVi: "Vùng Hỗ Trợ / Kháng Cự (ATR S/R)",
    labelEn: "Support & Resistance Zones (ATR)",
    descVi: "Mọi vùng Hỗ trợ/Kháng cự ATR trong tầm giá chạm; gắn ★ cho vùng đa chạm/hợp lưu phản ứng cao",
    descEn: "All reachable ATR Support/Resistance bands; ★ highlights high-reaction confluent zones",
    color: "#14B8A6",
  },
  {
    key: "structure",
    group: "core",
    labelVi: "Cấu Trúc BOS / CHoCH / MSS + EQ 50%",
    labelEn: "Market Structure (BOS/CHoCH/MSS & EQ)",
    descVi: "Các mốc phá cấu trúc BOS/CHoCH/MSS gần nhất kèm đường cân bằng Equilibrium 50%",
    descEn: "Recent structural breaks (BOS/CHoCH/MSS) and 50% Equilibrium",
    color: "#22D3EE",
  },
  {
    key: "pa",
    group: "core",
    labelVi: "Tín Hiệu Nến Price Action tại Vùng Giá",
    labelEn: "Location-Gated Price Action Triggers",
    descVi: "Pinbar, Engulfing, Inside Bar Break chỉ hiện khi chạm S/R, POI hoặc Sweep",
    descEn: "Pinbar, Engulfing & Inside Bar breaks strictly at S/R, POI, HTF or Sweep",
    color: "#10B981",
  },
  {
    key: "ob",
    group: "core",
    labelVi: "Khối Lệnh SMC (OB / BB / FVG Tươi)",
    labelEn: "SMC Order Blocks, Breakers & FVG",
    descVi: "Mọi khối OB/BB/FVG tươi trong tầm giá chạm (không giới hạn số lượng; ★ ưu tiên hợp lưu cao)",
    descEn: "All reachable active OB/BB & qualified FVG CE 50% (unlimited; ★ highlights high-reaction POIs)",
    color: "#10B981",
  },
  {
    key: "liq",
    group: "core",
    labelVi: "Vùng Thanh Khoản & Quét SL (BSL/SSL)",
    labelEn: "Liquidity Pools & Stop-Hunt Sweeps",
    descVi: "Vùng thanh khoản EQH/EQL, Asia H/L, PDH/PDL và cảnh báo Sweep",
    descEn: "Resting BSL/SSL pools and live/confirmed sweep alerts",
    color: "#F59E0B",
  },
  {
    key: "htf",
    group: "core",
    labelVi: "Khung Lớn HTF Key Levels",
    labelEn: "HTF Key Levels (PDH/PDL · PWH/PWL)",
    descVi: "Đỉnh/Đáy ngày hôm trước, 2 ngày và tuần trước (tự gộp mức trùng)",
    descEn: "Previous day, 2-day & previous week High/Low levels (auto-merged)",
    color: "#F59E0B",
  },
  {
    key: "kz",
    group: "core",
    labelVi: "Phiên ICT Killzones",
    labelEn: "ICT Killzone Sessions",
    descVi: "Khung giá High/Low phiên Á, London, NY Open kèm đường 50% (tối đa đến khung M30)",
    descEn: "High/Low session boxes for Asian, London, NY Open with 50% midline (max M30 timeframe)",
    color: "#A855F7",
  },
  {
    key: "mtf_dash",
    group: "core",
    labelVi: "Bảng Đồng Thuận MTF",
    labelEn: "MTF Confluence Matrix",
    descVi: "Ma trận xu hướng đa khung thời gian m1-m15-h1-h4",
    descEn: "Multi-timeframe trend alignment matrix m1-m15-h1-h4",
    color: "#06B6D4",
  },
  {
    key: "ema",
    group: "aux",
    labelVi: "Đường EMA 89 Xu Hướng (Tùy chọn)",
    labelEn: "EMA 89 Trend Filter (Optional)",
    descVi: "Đường trung bình hàm mũ lọc xu hướng phụ trợ",
    descEn: "Optional exponential moving average trend filter",
    color: "#EF4444",
  },
  {
    key: "vwap",
    group: "aux",
    labelVi: "Anchored VWAP & Dải Độ Lệch (Tùy chọn)",
    labelEn: "Anchored VWAP & Bands (Optional)",
    descVi: "VWAP neo ngày kèm 2 dải độ lệch chuẩn",
    descEn: "Optional daily anchored VWAP with standard deviation bands",
    color: "#3B82F6",
  },
  {
    key: "pp",
    group: "aux",
    labelVi: "Điểm Xoay Pivot Fibonacci (Tùy chọn)",
    labelEn: "Fibonacci Pivot Points (Optional)",
    descVi: "Điểm xoay P, R1-R3, S1-S3 chuẩn TradingView theo từng phiên",
    descEn: "TradingView-style multi-timeframe Fibonacci pivot points (P, R1-R3, S1-S3)",
    color: "#FB8C00",
  },
  {
    key: "breaks",
    group: "aux",
    labelVi: "Vùng Nghỉ Thị Trường (Tùy chọn)",
    labelEn: "Market Breaks & Closures (Optional)",
    descVi: "Tô sáng vùng đóng cửa cuối tuần và ngày nghỉ lễ của sàn",
    descEn: "Optional weekend closure gaps and exchange holiday halts",
    color: "#F43F5E",
  },
];

export function ChartSettingsDialog({
  open,
  onOpenChange,
  defaultTab = "feed",
  dataSource,
  onDataSourceChange,
  isLiveConnected,
  symbol,
  chartLastPrice,
  mt5LivePrice,
  brokerDeltaStr,
  autoRefreshSec,
  onAutoRefreshSecChange,
  indicators,
  onIndicatorsChange,
  tradeOverlayConfig,
  onTradeOverlayConfigChange,
  rightMarginPreset = DEFAULT_RIGHT_MARGIN_PRESET,
  onRightMarginPresetChange,
  chartAppearance = DEFAULT_CHART_APPEARANCE,
  onChartAppearanceChange,
}: ChartSettingsDialogProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { resolvedTheme } = useTheme();
  const appIsDark = resolvedTheme !== "light";
  const appBaseAurora = getAuroraTheme(appIsDark);
  const activePreset = detectPreset(indicators);
  const activeAppearanceTemplate = detectChartAppearanceTemplate(chartAppearance);
  const [activeTab, setActiveTab] = useState<
    "feed" | "indicators" | "overlays" | "appearance"
  >(defaultTab);

  useEffect(() => {
    if (open && defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [open, defaultTab]);

  const presetList = INDICATOR_PRESET_ORDER;

  const handlePresetSelect = (presetId: IndicatorPresetId) => {
    onIndicatorsChange({ ...PRESETS[presetId] });
  };

  const handleIndicatorToggle = (key: IndicatorKey) => {
    onIndicatorsChange({
      ...indicators,
      [key]: !indicators[key],
    });
  };

  const handleOverlayToggle = (key: keyof TradeOverlayConfig) => {
    onTradeOverlayConfigChange({
      ...tradeOverlayConfig,
      [key]: !tradeOverlayConfig[key],
    });
  };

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

  const BG_SWATCHES = ["#ffffff", "#f8fafc", "#000000", "#0b0e14", "#131722"] as const;

  return (
    <Sheet side="right" open={open} onOpenChange={onOpenChange}>
      <Sheet.Content
        detached={false}
        showClose={false}
        showGrabber={false}
        blur={false}
        data-chart-settings-door="right"
        className="w-[min(95vw,440px)] sm:w-[min(90vw,680px)] lg:w-[min(86vw,760px)] max-w-none h-full max-h-dvh rounded-l-[22px] rounded-r-none p-0 overflow-hidden"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 top-1/2 z-30 hidden sm:block h-10 w-1 -translate-y-1/2 rounded-full bg-muted-foreground/25"
        />
        <div
          aria-hidden
          className="h-0.5 w-full shrink-0 bg-gradient-to-r from-transparent via-primary/70 to-transparent"
        />
        {/* Header */}
        <Sheet.Header className={cn("border-b border-border px-4 py-3 sm:px-5 sm:py-3.5 flex-row items-center justify-between gap-3", FROSTED_PANEL_CHROME)}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center justify-center size-8 shrink-0 rounded-xl bg-primary/12 border border-primary/25 text-primary">
              <SlidersHorizontalIcon className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <Sheet.Title className="text-sm sm:text-base font-bold text-foreground leading-tight">
                {isVi ? "Cấu hình biểu đồ" : "Chart Configuration"}
              </Sheet.Title>
              <Sheet.Description className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                {isVi
                  ? "Nguồn dữ liệu · Chỉ báo SMC · Lệnh MT5 · Giao diện nến"
                  : "Data stream · SMC indicators · MT5 trades · Candle theme"}
              </Sheet.Description>
            </div>
          </div>
          <Sheet.Close
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={isVi ? "Đóng cấu hình biểu đồ" : "Close chart configuration"}
                className="size-8 rounded-lg border border-border bg-muted/40 text-muted-foreground hover:not-disabled:text-foreground shrink-0"
              />
            }
          >
            <XIcon className="size-4" aria-hidden="true" />
          </Sheet.Close>
        </Sheet.Header>

        {/* Tabs */}
        <Tabs
          variant="underline"
          value={activeTab}
          onValueChange={(val) =>
            setActiveTab(val as "feed" | "indicators" | "overlays" | "appearance")
          }
          className="flex min-h-0 flex-1 flex-col w-full min-w-0 gap-0"
        >
          <div className={cn("shrink-0 px-4 sm:px-5 border-b border-border min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", FROSTED_PANEL_CHROME)}>
            <Tabs.List className="w-full justify-start gap-2 sm:gap-5 h-9 p-0 whitespace-nowrap border-b-0">
              <Tabs.Trigger
                value="feed"
                className="gap-1.5 px-2 sm:px-3 text-xs font-semibold shrink-0 data-active:text-primary"
              >
                <RadioIcon className="size-3.5 shrink-0" />
                <span>{isVi ? "Nguồn Dữ Liệu" : "Data Feed"}</span>
              </Tabs.Trigger>
              <Tabs.Trigger
                value="indicators"
                className="gap-1.5 px-2 sm:px-3 text-xs font-semibold shrink-0 data-active:text-primary"
              >
                <LayersIcon className="size-3.5 shrink-0" />
                <span>{isVi ? "Chỉ Báo & SMC" : "Indicators & SMC"}</span>
              </Tabs.Trigger>
              <Tabs.Trigger
                value="overlays"
                className="gap-1.5 px-2 sm:px-3 text-xs font-semibold shrink-0 data-active:text-primary"
              >
                <CrosshairIcon className="size-3.5 shrink-0" />
                <span>{isVi ? "Lệnh & Tin Tức" : "Trades & News"}</span>
              </Tabs.Trigger>
              <Tabs.Trigger
                value="appearance"
                className="gap-1.5 px-2 sm:px-3 text-xs font-semibold shrink-0 data-active:text-primary"
              >
                <PaletteIcon className="size-3.5 shrink-0" />
                <span>{isVi ? "Giao Diện" : "Appearance"}</span>
              </Tabs.Trigger>
            </Tabs.List>
          </div>

          <Sheet.Body className="p-0">
          {/* TAB 1: DATA FEED & STREAM (2-Column Zero-Scroll) */}
          <Tabs.Content value="feed" className="p-4 sm:p-5 min-w-0 focus-visible:outline-none">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 min-w-0">
              {/* Left Column: Feed Provider + Refresh Interval */}
              <div className="space-y-3 min-w-0">
                <div className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase flex items-center gap-1.5">
                  <RadioIcon className="size-3.5 text-primary" />
                  <span>{isVi ? "Nguồn phát nến" : "Candle Stream Feed"}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2">
                  {/* Gate TradFi WS Card */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onDataSourceChange("gate")}
                    className={cn(
                      "w-full min-w-0 h-auto flex-col items-stretch justify-start text-left p-3 rounded-xl font-normal whitespace-normal",
                      dataSource === "gate"
                        ? FROSTED_PANEL_CARD_BULL_ACTIVE
                        : FROSTED_PANEL_CARD_INTERACTIVE
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 w-full mb-1">
                      <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                        <ZapIcon className="size-3.5 text-bull" />
                        <span>Gate TradFi WS</span>
                      </span>
                      <Badge variant="success" size="sm" className="font-mono tabular-nums text-[10px]">
                        ~250ms
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      {isVi
                        ? "Đẩy nến sub-second liên tục qua WebSocket, không tốn quota."
                        : "Sub-second WebSocket stream with zero rate limit."}
                    </p>
                  </Button>

                  {/* MT5 Native Card */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onDataSourceChange("mt5")}
                    className={cn(
                      "w-full min-w-0 h-auto flex-col items-stretch justify-start text-left p-3 rounded-xl font-normal whitespace-normal",
                      dataSource === "mt5"
                        ? FROSTED_PANEL_CARD_ACTIVE
                        : FROSTED_PANEL_CARD_INTERACTIVE
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 w-full mb-1">
                      <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                        <ActivityIcon className="size-3.5 text-primary" />
                        <span>MetaTrader 5 Native</span>
                      </span>
                      <Badge variant="default" size="sm" className="text-[10px]">
                        1:1 Broker
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      {isVi
                        ? "Nến trực tiếp từ server MT5 (~600ms), khớp 100% giá đặt lệnh."
                        : "Local MT5 stream (~600ms) matching exact broker order prices."}
                    </p>
                  </Button>

                  {/* Propr Live (Hyperliquid) Card */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onDataSourceChange("propr")}
                    className={cn(
                      "w-full min-w-0 h-auto flex-col items-stretch justify-start text-left p-3 rounded-xl font-normal whitespace-normal",
                      dataSource === "propr"
                        ? FROSTED_PANEL_CARD_BULL_ACTIVE
                        : FROSTED_PANEL_CARD_INTERACTIVE
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 w-full mb-1">
                      <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                        <ZapIcon className="size-3.5 text-bull" />
                        <span>Propr Live (Hyperliquid)</span>
                      </span>
                      <Badge variant="success" size="sm" className="font-mono tabular-nums text-[10px]">
                        ~4Hz WS
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      {isVi
                        ? "Giá & nến Hyperliquid khớp 100% tài khoản Propr Live ($5K) — tự động fallback Gate với mã không niêm yết."
                        : "Hyperliquid candles + ~4Hz Propr WS marks matching live Propr account prices."}
                    </p>
                  </Button>
                </div>

                {/* Auto-Refresh Interval */}
                <div className={cn("rounded-xl p-3 space-y-2", FROSTED_PANEL_CARD)}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <ClockIcon className="size-3.5 text-primary" />
                      {isVi ? "Làm mới MT5" : "MT5 Auto-Refresh"}
                    </span>
                    <span className={cn("text-[11px] text-muted-foreground", autoRefreshSec > 0 && "font-mono tabular-nums")}>
                      {autoRefreshSec === 0 ? (isVi ? "Tắt" : "Off") : `${autoRefreshSec}s`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {AUTO_REFRESH_OPTIONS.map((sec) => {
                      const active = autoRefreshSec === sec;
                      return (
                        <Button
                          key={sec}
                          variant="outline"
                          size="xs"
                          onClick={() => onAutoRefreshSecChange(sec)}
                          className={cn(
                            "h-7 px-2.5 rounded-lg text-[11px]",
                            sec > 0 && "font-mono tabular-nums",
                            active
                              ? FROSTED_PANEL_CHIP_ACTIVE
                              : FROSTED_PANEL_CHIP
                          )}
                        >
                          {sec === 0 ? (isVi ? "Tắt" : "Off") : `${sec}s`}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Basis Delta + Gap Healing */}
              <div className="space-y-3 min-w-0">
                <div className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <ArrowRightLeftIcon className="size-3.5 text-primary" />
                    <span>{isVi ? "Chênh lệch giá Broker" : "Broker Basis Delta"}</span>
                  </span>
                  <span className="font-mono text-foreground">{symbol}</span>
                </div>

                <div className={cn("p-3 rounded-xl space-y-2.5", FROSTED_PANEL_CARD)}>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="min-w-0 p-2 rounded-lg bg-muted/40 border border-border/70">
                      <div className="text-[10px] text-muted-foreground">Gate TradFi</div>
                      <div className="text-xs font-mono font-bold text-foreground mt-0.5 tabular-nums">
                        {chartLastPrice != null ? (
                          <RollingNumber
                            value={chartLastPrice}
                            format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                            duration={280}
                          />
                        ) : "—"}
                      </div>
                    </div>
                    <div className="min-w-0 p-2 rounded-lg bg-muted/40 border border-border/70">
                      <div className="text-[10px] text-muted-foreground">MT5 Broker</div>
                      <div className="text-xs font-mono font-bold text-foreground mt-0.5 tabular-nums">
                        {mt5LivePrice != null ? (
                          <RollingNumber
                            value={mt5LivePrice}
                            format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                            duration={280}
                          />
                        ) : "—"}
                      </div>
                    </div>
                    <div className="min-w-0 p-2 rounded-lg bg-muted/40 border border-border/70">
                      <div className="text-[10px] text-muted-foreground">ΔMT5</div>
                      <div className={cn("text-xs font-mono font-bold mt-0.5 tabular-nums", brokerDeltaStr ? "text-bull" : "text-muted-foreground")}>
                        {chartLastPrice != null && mt5LivePrice != null ? (
                          <RollingNumber
                            value={mt5LivePrice - chartLastPrice}
                            format={{ signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                            duration={280}
                          />
                        ) : (
                          brokerDeltaStr || "0.00"
                        )}
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-snug flex items-start gap-1.5">
                    <LightbulbIcon className="size-3.5 text-warn shrink-0 mt-0.5" />
                    <span>
                      {isVi
                        ? "Nến chạy qua Gate WS mượt 250ms, còn lệnh và SL/TP thực thi theo giá broker MT5."
                        : "Chart streams at 250ms via Gate WS while orders and SL/TP execute at MT5 broker quotes."}
                    </span>
                  </p>
                </div>

                <div className={cn("flex items-center justify-between gap-2.5 p-3 rounded-xl", FROSTED_PANEL_CARD)}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ShieldCheckIcon className="size-4 text-bull shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground">
                        {isVi ? "Auto Gap Healing" : "Auto Gap Healing"}
                      </div>
                      <div className="text-[11px] text-muted-foreground leading-snug">
                        {isVi ? "Tự động bù nến khuyết khi quay lại tab" : "Auto-backfills missed bars on refocus"}
                      </div>
                    </div>
                  </div>
                  <Badge variant="success" size="sm" className="shrink-0">
                    <CheckCircle2Icon className="size-3" />
                    {isVi ? "Bật" : "Active"}
                  </Badge>
                </div>
              </div>
            </div>
          </Tabs.Content>

          {/* TAB 2: INDICATORS & SMC */}
          <Tabs.Content value="indicators" className="p-4 sm:p-5 min-w-0 focus-visible:outline-none">
            <div className="space-y-4 min-w-0">
              {/* Focus Presets */}
              <div className="space-y-2 min-w-0">
                <label className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase flex items-center gap-1.5">
                  <SparklesIcon className="size-3.5 text-primary" />
                  <span>{isVi ? "Mẫu nhanh (Presets)" : "Focus Presets"}</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {presetList.map((id) => {
                    const meta = INDICATOR_PRESETS_META[id];
                    const isSelected = activePreset === id;
                    return (
                      <Button
                        key={id}
                        variant="outline"
                        size="sm"
                        onClick={() => handlePresetSelect(id)}
                        className={cn(
                          "group w-full min-w-0 h-auto min-h-9 py-2 px-3 justify-between whitespace-normal text-left rounded-xl font-normal",
                          isSelected
                            ? cn(FROSTED_PANEL_CARD_ACTIVE, "text-primary font-semibold")
                            : FROSTED_PANEL_CARD_INTERACTIVE
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              "flex size-5 items-center justify-center rounded-md shrink-0",
                              isSelected ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                            )}
                          >
                            {renderPresetIcon(id, "size-3")}
                          </span>
                          <span className="text-xs leading-snug text-left">{isVi ? (meta.labelVi || meta.label) : (meta.labelEn || meta.label)}</span>
                        </div>
                        {isSelected && <CheckIcon className="size-3 text-primary shrink-0" />}
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Core Strategy Indicator Toggles (PA · SMC · S/R) */}
              <div className="space-y-2.5 min-w-0">
                <label className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase flex items-center gap-1.5">
                  <LayersIcon className="size-3.5 text-primary" />
                  <span>{isVi ? "Chiến lược lõi (PA · SMC · S/R)" : "Core Strategy (PA · SMC · S/R)"}</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {INDICATOR_DETAILS.filter((item) => item.group === "core").map((item) => {
                    const isChecked = Boolean(indicators[item.key]);
                    const itemLabel = isVi ? item.labelVi : item.labelEn;
                    return (
                      <div
                        key={item.key}
                        className={cn(
                          "flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 min-w-0 transition-colors hover:border-border-strong",
                          FROSTED_PANEL_CARD,
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className="flex size-6 items-center justify-center rounded-lg shrink-0 border"
                            style={{
                              backgroundColor: `${item.color}18`,
                              borderColor: `${item.color}38`,
                              color: item.color,
                            }}
                          >
                            {renderIndicatorIcon(item.key, "size-3")}
                          </span>
                          <span className="text-xs font-medium text-foreground leading-snug">
                            {itemLabel}
                          </span>
                        </div>
                        <Switch
                          className="shrink-0"
                          label={itemLabel}
                          checked={isChecked}
                          onCheckedChange={() => handleIndicatorToggle(item.key)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Auxiliary / Legacy Overlays */}
              <div className="space-y-2.5 min-w-0">
                <label className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase flex items-center gap-1.5">
                  <SlidersHorizontalIcon className="size-3.5 text-muted-foreground" />
                  <span>{isVi ? "Chỉ báo phụ trợ (Tùy chọn)" : "Auxiliary Overlays (Optional)"}</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {INDICATOR_DETAILS.filter((item) => item.group === "aux").map((item) => {
                    const isChecked = Boolean(indicators[item.key]);
                    const itemLabel = isVi ? item.labelVi : item.labelEn;
                    return (
                      <div
                        key={item.key}
                        className={cn(
                          "flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 min-w-0 transition-colors hover:border-border-strong",
                          FROSTED_PANEL_CARD,
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className="flex size-6 items-center justify-center rounded-lg shrink-0 border"
                            style={{
                              backgroundColor: `${item.color}18`,
                              borderColor: `${item.color}38`,
                              color: item.color,
                            }}
                          >
                            {renderIndicatorIcon(item.key, "size-3")}
                          </span>
                          <span className="text-xs font-medium text-foreground leading-snug">
                            {itemLabel}
                          </span>
                        </div>
                        <Switch
                          className="shrink-0"
                          label={itemLabel}
                          checked={isChecked}
                          onCheckedChange={() => handleIndicatorToggle(item.key)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Tabs.Content>

          {/* TAB 3: TRADES & NEWS (Strictly 2 Columns, Zero Scrolling) */}
          <Tabs.Content value="overlays" className="p-4 sm:p-5 min-w-0 focus-visible:outline-none">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 min-w-0">
              {/* Column 1: Economic News & Bottom Timeline */}
              <div className="space-y-2 min-w-0">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase flex items-center gap-1.5">
                    <NewspaperIcon className="size-3.5 text-bear" />
                    <span>{isVi ? "Tin Tức & Timeline Đáy" : "News & Bottom Timeline"}</span>
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {isVi ? "Mặc định: Tin đỏ" : "Default: Red"}
                  </span>
                </div>

                <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
                  <div className="flex items-center justify-between gap-2.5 px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground">
                        {isVi ? "Hiển thị Tin tức (News)" : "Show Economic News"}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {isVi ? "Ghim tin kinh tế trên thanh đáy" : "Pin macro releases on timeline"}
                      </div>
                    </div>
                    <Switch
                      className="shrink-0"
                      label={isVi ? "Hiển thị Tin tức (News)" : "Show Economic News"}
                      checked={tradeOverlayConfig.showTimelineNews}
                      onCheckedChange={() => handleOverlayToggle("showTimelineNews")}
                    />
                  </div>

                  <div className="px-3 py-2.5 space-y-1.5">
                    <div className="text-xs font-semibold text-foreground">
                      {isVi ? "Mức độ News ưu tiên" : "News Priority"}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          {
                            id: "high",
                            labelVi: "Tin đỏ",
                            labelEn: "Red Only",
                            dot: "bg-bear",
                            activeCls: "border-bear/55 bg-[color-mix(in_oklab,var(--bear)_15%,var(--card))] dark:bg-[color-mix(in_oklab,var(--bear)_17%,var(--card))] text-bear font-bold backdrop-blur-none shadow-none",
                          },
                          {
                            id: "medium_high",
                            labelVi: "Đỏ + Cam",
                            labelEn: "High + Med",
                            dot: "bg-warn",
                            activeCls: "border-warn/55 bg-[color-mix(in_oklab,var(--warn)_15%,var(--card))] dark:bg-[color-mix(in_oklab,var(--warn)_17%,var(--card))] text-warn font-bold backdrop-blur-none shadow-none",
                          },
                          {
                            id: "all",
                            labelVi: "Tất cả",
                            labelEn: "All Impact",
                            dot: "bg-info",
                            activeCls: "border-info/55 bg-[color-mix(in_oklab,var(--info)_15%,var(--card))] dark:bg-[color-mix(in_oklab,var(--info)_17%,var(--card))] text-info font-bold backdrop-blur-none shadow-none",
                          },
                        ] as const
                      ).map((opt) => {
                        const selected = tradeOverlayConfig.newsPriorityFilter === opt.id;
                        return (
                          <Button
                            key={opt.id}
                            variant="outline"
                            size="xs"
                            disabled={!tradeOverlayConfig.showTimelineNews}
                            onClick={() => handleNewsPriorityChange(opt.id)}
                            className={cn(
                              "h-8 gap-1.5 px-2 rounded-lg text-[11px] justify-center",
                              selected
                                ? opt.activeCls
                                : FROSTED_PANEL_CHIP
                            )}
                          >
                            <span className={cn("size-1.5 rounded-full shrink-0", opt.dot)} />
                            <span>{isVi ? opt.labelVi : opt.labelEn}</span>
                          </Button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2.5 px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground">
                        {isVi ? "Lịch sử lệnh dưới Timeline" : "Timeline Trade Pins"}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {isVi ? "Hiển thị badge B/S sau mốc News" : "Show B/S pins after News"}
                      </div>
                    </div>
                    <Switch
                      className="shrink-0"
                      label={isVi ? "Lịch sử lệnh dưới Timeline" : "Timeline Trade Pins"}
                      checked={tradeOverlayConfig.showTimelineTrades}
                      onCheckedChange={() => handleOverlayToggle("showTimelineTrades")}
                    />
                  </div>
                </div>
              </div>

              {/* Column 2: Chart Trade Overlays (Live Positions + Closed History) */}
              <div className="space-y-2 min-w-0">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase flex items-center gap-1.5">
                    <CrosshairIcon className="size-3.5 text-primary" />
                    <span>{isVi ? "Lớp Phủ Lệnh Trên Biểu Đồ" : "Chart Trade Overlays"}</span>
                  </span>
                </div>

                <div className={cn("divide-y divide-border/60 rounded-xl overflow-hidden", FROSTED_PANEL_CARD)}>
                  {/* Live Positions compact row */}
                  <div className="grid grid-cols-2 divide-x divide-border/60">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 min-w-0">
                      <span className="text-xs font-semibold text-foreground leading-snug">
                        {isVi ? "Vị thế mở" : "Open Positions"}
                      </span>
                      <Switch
                        className="shrink-0"
                        label={isVi ? "Vị thế mở" : "Open Positions"}
                        checked={tradeOverlayConfig.showPositions}
                        onCheckedChange={() => handleOverlayToggle("showPositions")}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-2 min-w-0">
                      <span className="text-xs font-semibold text-foreground leading-snug">
                        {isVi ? "Mức SL / TP" : "SL / TP Lines"}
                      </span>
                      <Switch
                        className="shrink-0"
                        label={isVi ? "Mức SL / TP" : "SL / TP Lines"}
                        checked={tradeOverlayConfig.showSlTp}
                        onCheckedChange={() => handleOverlayToggle("showSlTp")}
                      />
                    </div>
                  </div>

                  {/* Pending Limit Orders row */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 min-w-0">
                    <span className="text-xs font-semibold text-foreground leading-snug">
                      {isVi ? "Lệnh chờ (Limit / Stop)" : "Limit / Pending Orders"}
                    </span>
                    <Switch
                      className="shrink-0"
                      label={isVi ? "Lệnh chờ (Limit / Stop)" : "Limit / Pending Orders"}
                      checked={tradeOverlayConfig.showPendingOrders}
                      onCheckedChange={() => handleOverlayToggle("showPendingOrders")}
                    />
                  </div>

                  {/* Entry Line Style */}
                  <div className="px-3 py-2.5 space-y-1.5">
                    <div className="text-xs font-semibold text-foreground">
                      {isVi ? "Đường vào" : "Entry Line"}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "ray", labelVi: "Tia", labelEn: "Ray" },
                          { id: "full", labelVi: "Ngang", labelEn: "Full" },
                          { id: "none", labelVi: "Marker", labelEn: "Pin" },
                        ] as const
                      ).map((style) => {
                        const selected = tradeOverlayConfig.entryStyle === style.id;
                        return (
                          <Button
                            key={style.id}
                            variant="outline"
                            size="xs"
                            onClick={() => handleEntryStyleChange(style.id)}
                            className={cn(
                              "h-7 px-2 rounded-md text-[11px] justify-center",
                              selected
                                ? FROSTED_PANEL_CHIP_ACTIVE
                                : FROSTED_PANEL_CHIP
                            )}
                          >
                            {isVi ? style.labelVi : style.labelEn}
                          </Button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Closed History compact toggles */}
                  <div className="divide-y divide-border/60">
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="text-xs font-medium text-foreground leading-snug">
                        {isVi ? "Lệnh đóng" : "History"}
                      </span>
                      <Switch
                        className="shrink-0"
                        label={isVi ? "Lệnh đóng" : "History"}
                        checked={tradeOverlayConfig.showHistory}
                        onCheckedChange={() => handleOverlayToggle("showHistory")}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="text-xs font-medium text-foreground leading-snug">
                        {isVi ? "Đường nối" : "Lines"}
                      </span>
                      <Switch
                        className="shrink-0"
                        label={isVi ? "Đường nối" : "Lines"}
                        checked={tradeOverlayConfig.showHistoryLines}
                        onCheckedChange={() => handleOverlayToggle("showHistoryLines")}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="text-xs font-medium text-foreground leading-snug">
                        {isVi ? "Nhãn PnL" : "PnL"}
                      </span>
                      <Switch
                        className="shrink-0"
                        label={isVi ? "Nhãn PnL" : "PnL"}
                        checked={tradeOverlayConfig.showHistoryPnlLabel}
                        onCheckedChange={() => handleOverlayToggle("showHistoryPnlLabel")}
                      />
                    </div>
                  </div>

                  {/* Density */}
                  <div className="px-3 py-2.5 space-y-1.5">
                    <div className="text-xs font-semibold text-foreground">
                      {isVi ? "Mật độ" : "Density"}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "sleek", label: "Sleek" },
                          { id: "compact", label: "Compact" },
                          { id: "detailed", label: "Detailed" },
                        ] as const
                      ).map((density) => {
                        const selected = tradeOverlayConfig.density === density.id;
                        return (
                          <Button
                            key={density.id}
                            variant="outline"
                            size="xs"
                            onClick={() => handleDensityChange(density.id)}
                            className={cn(
                              "h-7 px-2 rounded-md text-[11px] justify-center",
                              selected
                                ? FROSTED_PANEL_CHIP_ACTIVE
                                : FROSTED_PANEL_CHIP
                            )}
                          >
                            {density.label}
                          </Button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Margin & Floating Position HUD */}
                  {onRightMarginPresetChange && (
                    <div className="px-3 py-2.5 space-y-1.5">
                      <div className="text-xs font-semibold text-foreground">
                        {isVi ? "Lề phải" : "Right Margin"}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: "compact", labelVi: "Gọn 15%", labelEn: "Compact" },
                            { id: "balanced", labelVi: "Chuẩn 30%", labelEn: "Balanced" },
                            { id: "wide", labelVi: "Rộng 45%", labelEn: "Wide" },
                          ] as const
                        ).map((opt) => {
                          const selected = rightMarginPreset === opt.id;
                          return (
                            <Button
                              key={opt.id}
                              variant="outline"
                              size="xs"
                              onClick={() => onRightMarginPresetChange(opt.id)}
                              className={cn(
                                "h-7 px-2 rounded-md text-[11px] justify-center",
                                selected
                                  ? FROSTED_PANEL_CHIP_ACTIVE
                                  : FROSTED_PANEL_CHIP
                              )}
                            >
                              {isVi ? opt.labelVi : opt.labelEn}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="text-xs font-medium text-foreground leading-snug">
                      {isVi ? "Thẻ vị thế nổi" : "Position HUD"}
                    </span>
                    <Switch
                      className="shrink-0"
                      label={isVi ? "Thẻ vị thế nổi" : "Position HUD"}
                      checked={tradeOverlayConfig.showPositionHud}
                      onCheckedChange={() => handleOverlayToggle("showPositionHud")}
                    />
                  </div>
                </div>
              </div>
            </div>
          </Tabs.Content>

          {/* TAB 4: APPEARANCE (Templates, Grid, Background, Bull/Bear Colors) */}
          <Tabs.Content value="appearance" className="p-4 sm:p-5 min-w-0 focus-visible:outline-none">
            <div className="space-y-4 min-w-0">
              {/* 1. Templates */}
              <div className="space-y-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase flex items-center gap-1.5">
                    <PaletteIcon className="size-3.5 text-primary" />
                    <span>{isVi ? "Mẫu biểu đồ" : "Chart Templates"}</span>
                  </span>
                  {(activeAppearanceTemplate === "custom" || !chartAppearance.showGrid) && onChartAppearanceChange && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => onChartAppearanceChange({ ...DEFAULT_CHART_APPEARANCE })}
                      className="h-6 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcwIcon className="size-3" />
                      <span>{isVi ? "Đặt lại mặc định" : "Reset Default"}</span>
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!onChartAppearanceChange}
                        onClick={() =>
                          onChartAppearanceChange?.(
                            applyChartAppearanceTemplate(chartAppearance, tplId),
                          )
                        }
                        className={cn(
                          "w-full min-w-0 h-auto flex-col items-stretch justify-start text-left p-3 rounded-xl font-normal whitespace-normal gap-2.5",
                          selected
                            ? FROSTED_PANEL_CARD_ACTIVE
                            : FROSTED_PANEL_CARD_INTERACTIVE,
                        )}
                      >
                        <div className="flex items-start justify-between gap-2 w-full">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-foreground leading-snug">
                              {isVi ? tpl.labelVi : tpl.labelEn}
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                              {isVi ? tpl.descVi : tpl.descEn}
                            </p>
                          </div>
                          {selected && <CheckIcon className="size-3.5 text-primary shrink-0 mt-0.5" />}
                        </div>

                        {/* Mini Candle Preview */}
                        <div
                          className="w-full h-14 rounded-lg border border-border overflow-hidden"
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

              {/* 2. Grid Toggle */}
              <div className={cn("flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5", FROSTED_PANEL_CARD)}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Grid3x3Icon className="size-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground leading-snug">
                      {isVi ? "Hiển thị lưới biểu đồ (Grid)" : "Show Chart Gridlines"}
                    </div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
                      {isVi
                        ? "Bật hoặc tắt các đường kẻ ngang/dọc trên nền biểu đồ"
                        : "Toggle horizontal price and vertical time gridlines"}
                    </div>
                  </div>
                </div>
                <Switch
                  className="shrink-0"
                  label={isVi ? "Hiển thị lưới biểu đồ (Grid)" : "Show Chart Gridlines"}
                  checked={chartAppearance.showGrid}
                  onCheckedChange={(checked) => updateAppearance({ showGrid: checked })}
                />
              </div>

              {/* 3. Background Color */}
              <div className={cn("rounded-xl p-3 space-y-2.5", FROSTED_PANEL_CARD)}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground leading-snug">
                      {isVi ? "Màu nền biểu đồ" : "Chart Background"}
                    </div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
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
                      className="size-7 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => updateAppearance({ background: null })}
                      className={cn(
                        "h-7 px-2 rounded-md text-[11px]",
                        chartAppearance.background === null
                          ? FROSTED_PANEL_CHIP_ACTIVE
                          : FROSTED_PANEL_CHIP,
                      )}
                    >
                      {isVi ? "Theo theme" : "Auto Theme"}
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">
                    {isVi ? "Gợi ý nhanh:" : "Quick swatches:"}
                  </span>
                  {BG_SWATCHES.map((hex) => {
                    const isActive =
                      normalizeHexColor(chartAppearance.background) === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`${isVi ? "Màu nền" : "Background"} ${hex}`}
                        onClick={() => updateAppearance({ background: hex })}
                        className={cn(
                          "size-6 rounded-md border transition-transform hover:scale-105 cursor-pointer",
                          isActive
                            ? "border-primary ring-2 ring-primary/35"
                            : "border-border-strong",
                        )}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* 4. Candle Colors (Bull & Bear) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      side: "bull",
                      title: isVi ? "Nến tăng (Bull)" : "Bullish Candle",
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
                      title: isVi ? "Nến giảm (Bear)" : "Bearish Candle",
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
                    className={cn("rounded-xl p-3 space-y-2.5 min-w-0", FROSTED_PANEL_CARD)}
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
                        <span className="text-[11px] text-muted-foreground">
                          {isVi ? "Thân nến" : "Body"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] text-foreground">
                            {candle.body}
                          </span>
                          <input
                            type="color"
                            aria-label={candle.bodyAria}
                            value={candle.body}
                            onChange={(e) =>
                              updateAppearance({ [candle.bodyKey]: e.target.value })
                            }
                            className="size-6 cursor-pointer rounded border border-border bg-transparent p-0.5"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-muted-foreground">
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
                              className="size-6 cursor-pointer rounded border border-border bg-transparent p-0.5"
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
                        <span className="text-[11px] text-muted-foreground">
                          {isVi ? "Râu nến" : "Wick"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] text-foreground">
                            {candle.wick}
                          </span>
                          <input
                            type="color"
                            aria-label={candle.wickAria}
                            value={candle.wick}
                            onChange={(e) =>
                              updateAppearance({ [candle.wickKey]: e.target.value })
                            }
                            className="size-6 cursor-pointer rounded border border-border bg-transparent p-0.5"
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
        <Sheet.Footer className={cn("flex-row flex-wrap items-center justify-between gap-2 border-t border-border px-4 sm:px-5 py-2.5", FROSTED_PANEL_CHROME)}>
          <span className="text-[11px] text-muted-foreground flex items-center gap-1.5 min-w-0">
            <CheckCircle2Icon className="size-3.5 text-bull shrink-0" />
            <span className="truncate">{isVi ? "Cài đặt tự động lưu" : "Settings auto-saved"}</span>
          </span>
          <Sheet.Close
            render={
              <Button
                variant="outline"
                size="sm"
                className={cn("h-8 px-4 rounded-lg text-xs font-bold shrink-0", FROSTED_PANEL_CHIP_ACTIVE)}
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
