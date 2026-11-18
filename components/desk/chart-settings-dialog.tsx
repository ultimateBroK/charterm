"use client";

import React, { useMemo, useState, useEffect } from "react";
import { Dialog } from "@/components/panelui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { AUTO_REFRESH_OPTIONS } from "@/lib/mt5/use-mt5-auto-refresh";
import {
  PRESETS,
  INDICATOR_PRESETS_META,
  type IndicatorKey,
  type IndicatorPresetId,
  type IndicatorVisibility,
  detectPreset,
} from "@/lib/desk/indicator-profiles";
import type {
  TradeOverlayConfig,
  TradeOverlayEntryStyle,
  TradeOverlayDensity,
} from "@/lib/desk/trade-overlays";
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
} from "lucide-react";
import { renderPresetIcon, renderIndicatorIcon } from "@/components/desk/preset-icon";

export type ChartSettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "feed" | "indicators" | "overlays";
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
};

const INDICATOR_DETAILS: Array<{
  key: IndicatorKey;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  color: string;
}> = [
  {
    key: "ob",
    labelVi: "Khối Lệnh SMC (OB & BB)",
    labelEn: "SMC Order Blocks (OB & BB)",
    descVi: "Order Blocks & Breakers kèm đường trung bình 50% MT",
    descEn: "Order Blocks & Breaker blocks with 50% MT median",
    color: "#10B981",
  },
  {
    key: "htf",
    labelVi: "Khung Lớn HTF Key Levels",
    labelEn: "HTF Key Levels",
    descVi: "Đỉnh/Đáy ngày hôm trước (PDH/PDL), 2 ngày và tuần trước",
    descEn: "Previous day, 2-day & previous week High/Low levels",
    color: "#F59E0B",
  },
  {
    key: "kz",
    labelVi: "Phiên ICT Killzones",
    labelEn: "ICT Killzone Sessions",
    descVi: "Khung giờ mở cửa biến động cao: Á, London, NY Open",
    descEn: "High-volatility opening sessions: Asian, London, NY Open",
    color: "#A855F7",
  },
  {
    key: "ema",
    labelVi: "Đường EMA 89 Xu Hướng",
    labelEn: "EMA 89 Trend Filter",
    descVi: "Đường trung bình hàm mũ phân định cấu trúc xu hướng",
    descEn: "Exponential moving average separating trend direction",
    color: "#EF4444",
  },
  {
    key: "mtf_dash",
    labelVi: "Bảng Đồng Thuận MTF",
    labelEn: "MTF Confluence Matrix",
    descVi: "Ma trận đo lường xu hướng đa khung thời gian m1-m15-h1-h4",
    descEn: "Multi-timeframe trend alignment matrix m1-m15-h1-h4",
    color: "#06B6D4",
  },
  {
    key: "vwap",
    labelVi: "Anchored VWAP & Dải Độ Lệch",
    labelEn: "Anchored VWAP & Bands",
    descVi: "VWAP neo ngày kèm 2 dải độ lệch chuẩn đo lường biên giá",
    descEn: "Daily anchored VWAP with standard deviation volatility bands",
    color: "#3B82F6",
  },
  {
    key: "breaks",
    labelVi: "Vùng Nghỉ Thị Trường (Cuối tuần / Lễ)",
    labelEn: "Market Breaks & Closures",
    descVi: "Tô sáng các vùng đóng cửa cuối tuần và ngày nghỉ lễ của sàn",
    descEn: "Highlight weekend closure gaps and exchange holiday halts",
    color: "#F43F5E",
  },
  {
    key: "pp",
    labelVi: "Điểm Xoay Pivot MTF (Fibonacci)",
    labelEn: "Pivot Points MTF (Fibonacci)",
    descVi: "Điểm xoay P, R1-R5, S1-S5 đa khung thời gian theo phiên D1/W1/M1",
    descEn: "Multi-timeframe Fibonacci pivot points (P, R1-R5, S1-S5) across D1/W1/M1 sessions",
    color: "#FB8C00",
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
}: ChartSettingsDialogProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const activePreset = detectPreset(indicators);
  const [activeTab, setActiveTab] = useState<"feed" | "indicators" | "overlays">(defaultTab);

  useEffect(() => {
    if (open && defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [open, defaultTab]);

  const presetList: IndicatorPresetId[] = [
    "smc_blocks",
    "smc_pro",
    "trend_mtf",
    "key_levels",
    "vwap",
    "pivots",
    "clean",
    "full",
  ];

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content variant="plain" className="sm:max-w-2xl">
        {/* Header */}
        <Dialog.Header className="border-b border-border/50 bg-muted/20 p-4 pb-4 sm:p-5">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="flex items-center justify-center size-9 shrink-0 rounded-xl bg-primary/10 border border-primary/20 text-primary">
              <SlidersHorizontalIcon className="size-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-base font-bold text-foreground">
                {isVi ? "Cấu hình biểu đồ" : "Chart Configuration"}
              </Dialog.Title>
              <Dialog.Description className="text-xs text-muted-foreground mt-0.5 break-words">
                {isVi
                  ? "Thống nhất nguồn dữ liệu, chu kỳ làm mới, chỉ báo kỹ thuật SMC và vị thế MT5"
                  : "Unified controls for data feeds, refresh intervals, SMC indicators, and MT5 overlays"}
              </Dialog.Description>
            </div>
          </div>
        </Dialog.Header>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as "feed" | "indicators" | "overlays")}
          className="flex min-h-0 flex-1 flex-col w-full min-w-0 gap-0"
        >
          <div className="shrink-0 px-3 sm:px-5 pt-2.5 sm:pt-3 border-b border-border/40 bg-muted/10 min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <TabsList variant="line" className="w-full justify-start gap-0.5 sm:gap-4 h-10 p-0 whitespace-nowrap">
              <TabsTrigger
                value="feed"
                className="gap-1 sm:gap-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-semibold shrink-0 data-[state=active]:text-primary"
              >
                <RadioIcon className="size-3.5 shrink-0" />
                <span className="sm:hidden">{isVi ? "Dữ liệu" : "Data Feed"}</span>
                <span className="hidden sm:inline">{isVi ? "Nguồn Dữ Liệu & Stream" : "Data Feed & Stream"}</span>
              </TabsTrigger>
              <TabsTrigger
                value="indicators"
                className="gap-1 sm:gap-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-semibold shrink-0 data-[state=active]:text-primary"
              >
                <LayersIcon className="size-3.5 shrink-0" />
                <span className="sm:hidden">{isVi ? "Chỉ báo" : "Indicators"}</span>
                <span className="hidden sm:inline">{isVi ? "Chỉ Báo & SMC" : "Indicators & SMC"}</span>
              </TabsTrigger>
              <TabsTrigger
                value="overlays"
                className="gap-1 sm:gap-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-semibold shrink-0 data-[state=active]:text-primary"
              >
                <CrosshairIcon className="size-3.5 shrink-0" />
                <span className="sm:hidden">{isVi ? "Lệnh MT5" : "MT5 Overlays"}</span>
                <span className="hidden sm:inline">{isVi ? "Lớp Phủ Lệnh MT5" : "MT5 Trade Overlays"}</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <Dialog.Body className="p-0">

          {/* TAB 1: DATA FEED & STREAM */}
          <TabsContent value="feed" className="p-3.5 sm:p-5 space-y-4 sm:space-y-5 min-w-0 focus-visible:outline-none">
            {/* Stream Provider Selection Cards */}
            <div className="space-y-2.5 min-w-0">
              <label className="text-xs font-bold text-foreground tracking-wide uppercase">
                {isVi ? "1. Nguồn phát nến trực tiếp" : "1. Candle Streaming Feed"}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                {/* Gate TradFi WS Card */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onDataSourceChange("gate")}
                  className={cn(
                    "w-full min-w-0 h-auto flex-col items-stretch justify-start text-left p-3.5 rounded-xl font-normal whitespace-normal relative",
                    dataSource === "gate"
                      ? "border-emerald-500/50 bg-emerald-500/10 shadow-xs ring-1 ring-emerald-500/30 hover:not-disabled:bg-emerald-500/15 hover:not-disabled:text-foreground"
                      : "border-border/60 bg-muted/20 hover:not-disabled:bg-muted/40 hover:not-disabled:border-border"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 w-full min-w-0 mb-1.5">
                    <span className="font-bold text-sm text-foreground flex items-center gap-1.5 min-w-0 truncate">
                      <ZapIcon className="size-4 shrink-0 text-emerald-400" />
                      <span className="truncate">Gate TradFi WS</span>
                    </span>
                    <span className="shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                      ~250ms Push
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed w-full text-left">
                    {isVi
                      ? "Đẩy nến trực tiếp qua WebSocket chính thức của Gate TradFi. Không tốn quota, không trễ mạng."
                      : "Direct real-time push via Gate TradFi WebSocket. 0 rate limit, continuous sub-second updates."}
                  </p>
                  {dataSource === "gate" && (
                    <div className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 font-mono">
                      <span className={cn("size-2 shrink-0 rounded-full", isLiveConnected ? "bg-emerald-400 animate-pulse" : "bg-muted-foreground")} />
                      {isLiveConnected
                        ? (isVi ? "Đang phát trực tiếp" : "Streaming live")
                        : (isVi ? "Đang kết nối..." : "Connecting...")}
                    </div>
                  )}
                </Button>

                {/* MT5 Native Card */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onDataSourceChange("mt5")}
                  className={cn(
                    "w-full min-w-0 h-auto flex-col items-stretch justify-start text-left p-3.5 rounded-xl font-normal whitespace-normal relative",
                    dataSource === "mt5"
                      ? "border-primary/50 bg-primary/10 shadow-xs ring-1 ring-primary/30 hover:not-disabled:bg-primary/15 hover:not-disabled:text-foreground"
                      : "border-border/60 bg-muted/20 hover:not-disabled:bg-muted/40 hover:not-disabled:border-border"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 w-full min-w-0 mb-1.5">
                    <span className="font-bold text-sm text-foreground flex items-center gap-1.5 min-w-0 truncate">
                      <ActivityIcon className="size-4 shrink-0 text-primary" />
                      <span className="truncate">MetaTrader 5 Native</span>
                    </span>
                    <span className="shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded bg-primary/20 text-primary font-bold border border-primary/30">
                      1:1 Broker
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed w-full text-left">
                    {isVi
                      ? "Lấy nến trực tiếp từ server MT5 nội bộ (~600ms). Giá nến trùng khớp 100% với giá đặt lệnh."
                      : "Direct polling from local MT5 server (~600ms). Candle prices match broker orders exactly."}
                  </p>
                  {dataSource === "mt5" && (
                    <div className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-primary font-mono">
                      <span className="size-2 shrink-0 rounded-full bg-primary animate-pulse" />
                      {isVi ? "Đồng bộ MT5 nội bộ" : "MT5 local stream active"}
                    </div>
                  )}
                </Button>
              </div>
            </div>

            {/* Live Broker Price Delta Box */}
            <div className="p-3 sm:p-3.5 rounded-xl border border-border/60 bg-muted/30 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5 min-w-0 truncate">
                  <ArrowRightLeftIcon className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">{isVi ? "Chênh lệch giá Broker (Basis Delta)" : "Broker Basis Variance"}</span>
                </span>
                <span className="text-xs font-mono font-bold text-foreground shrink-0">{symbol}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 py-1 text-center font-mono min-w-0">
                <div className="min-w-0 p-1.5 sm:p-2 rounded-lg bg-background/60 border border-border/40">
                  <div className="text-[9.5px] sm:text-[10px] text-muted-foreground truncate">{isVi ? "Gate TradFi" : "Gate TradFi"}</div>
                  <div className="text-[11px] sm:text-xs font-bold text-foreground mt-0.5 truncate tabular-nums">
                    {chartLastPrice != null ? (
                      <RollingNumber
                        value={chartLastPrice}
                        format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                        duration={280}
                      />
                    ) : (
                      "—"
                    )}
                  </div>
                </div>
                <div className="min-w-0 p-1.5 sm:p-2 rounded-lg bg-background/60 border border-border/40">
                  <div className="text-[9.5px] sm:text-[10px] text-muted-foreground truncate">{isVi ? "MT5 Broker" : "MT5 Broker"}</div>
                  <div className="text-[11px] sm:text-xs font-bold text-foreground mt-0.5 truncate tabular-nums">
                    {mt5LivePrice != null ? (
                      <RollingNumber
                        value={mt5LivePrice}
                        format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                        duration={280}
                      />
                    ) : (
                      "—"
                    )}
                  </div>
                </div>
                <div className="min-w-0 p-1.5 sm:p-2 rounded-lg bg-background/60 border border-border/40">
                  <div className="text-[9.5px] sm:text-[10px] text-muted-foreground truncate">{isVi ? "Độ lệch (ΔMT5)" : "Delta (ΔMT5)"}</div>
                  <div className={cn("text-[11px] sm:text-xs font-bold mt-0.5 truncate tabular-nums", brokerDeltaStr ? "text-emerald-400" : "text-muted-foreground")}>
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
              <p className="text-[11px] text-muted-foreground/80 leading-relaxed pt-1 flex items-start gap-1.5 min-w-0">
                <LightbulbIcon className="size-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span className="min-w-0">
                  {isVi
                    ? "Biểu đồ chạy theo Gate TradFi WS để phản hồi nến sub-second 250ms mượt mà, trong khi các lệnh mua/bán, SL/TP thực thi theo báo giá broker MT5."
                    : "Chart bars stream via Gate TradFi WS for sub-second 250ms fluidity, while orders and SL/TP execute at broker quotes."}
                </span>
              </p>
            </div>

            {/* MT5 Auto-Refresh Interval */}
            <div className="space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <label className="text-xs font-bold text-foreground tracking-wide uppercase flex items-center gap-1.5 min-w-0">
                  <ClockIcon className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">{isVi ? "2. Chu kỳ làm mới MT5 tự động" : "2. MT5 Auto-Refresh Interval"}</span>
                </label>
                <span className="text-xs font-mono text-muted-foreground shrink-0">
                  {autoRefreshSec === 0 ? (isVi ? "Tắt" : "Off") : `${autoRefreshSec}s`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AUTO_REFRESH_OPTIONS.map((sec) => (
                  <Button
                    key={sec}
                    variant={autoRefreshSec === sec ? "default" : "outline"}
                    size="sm"
                    onClick={() => onAutoRefreshSecChange(sec)}
                    className={cn(
                      "h-auto px-3 py-1.5 rounded-lg text-xs font-mono font-semibold",
                      autoRefreshSec === sec
                        ? "border border-primary shadow-xs font-bold"
                        : "bg-muted/30 border-border/50 text-foreground hover:not-disabled:bg-muted/60"
                    )}
                  >
                    {sec === 0 ? (isVi ? "Tắt" : "Off") : `${sec}s`}
                  </Button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground pt-0.5 leading-relaxed">
                {isVi
                  ? "Tần suất tự động làm mới vị thế mở, lịch sử và thông tin tài khoản MT5 (đồng bộ với Portfolio)."
                  : "Sync frequency for MT5 open positions, trade history, and account metrics (synced with Portfolio)."}
              </p>
            </div>

            {/* Gap Auto-Healing Status */}
            <div className="flex items-start sm:items-center justify-between gap-2.5 p-3 rounded-xl border border-border/50 bg-muted/20 min-w-0">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                <ShieldCheckIcon className="size-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-foreground">
                    {isVi ? "Tự động bù nến khuyết (Auto Gap Healing)" : "Auto Gap Healing"}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                    {isVi
                      ? "Tự động backfill nến bị mất khi đổi tab hoặc mất mạng mà không cần F5"
                      : "Automatically backfills missed bars on tab refocus without full page reload"}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 shrink-0">
                <CheckCircle2Icon className="size-3" />
                {isVi ? "Bật" : "Active"}
              </span>
            </div>
          </TabsContent>

          {/* TAB 2: INDICATORS & SMC */}
          <TabsContent value="indicators" className="p-3.5 sm:p-5 space-y-4 sm:space-y-5 min-w-0 focus-visible:outline-none">
            {/* Presets Grid */}
            <div className="space-y-2 min-w-0">
              <label className="text-xs font-bold text-foreground tracking-wide uppercase flex items-center gap-1.5">
                <SparklesIcon className="size-3.5 shrink-0 text-primary" />
                {isVi ? "Mẫu thiết lập nhanh (Presets)" : "Focus Presets"}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 min-w-0">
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
                        "group w-full min-w-0 h-auto justify-between p-2 rounded-xl text-left font-normal shadow-2xs",
                        isSelected
                          ? "bg-primary/15 border-primary/40 text-primary font-bold shadow-xs hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                          : "bg-muted/25 border-border/50 text-foreground hover:not-disabled:bg-muted/50"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "flex size-6 items-center justify-center rounded-lg shadow-2xs shrink-0 transition-colors",
                            isSelected
                              ? "bg-primary/20 text-primary"
                              : "bg-background/80 text-muted-foreground group-hover:text-foreground"
                          )}
                        >
                          {renderPresetIcon(id, "size-3.5")}
                        </span>
                        <span className="text-xs truncate">{isVi ? (meta.labelVi || meta.label) : (meta.labelEn || meta.label)}</span>
                      </div>
                      {isSelected && <CheckIcon className="size-3.5 text-primary shrink-0 ml-1.5" />}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Individual Indicator Toggles */}
            <div className="space-y-2 min-w-0">
              <label className="text-xs font-bold text-foreground tracking-wide uppercase flex items-center gap-1.5">
                <LayersIcon className="size-3.5 shrink-0 text-primary" />
                {isVi ? "Tùy chỉnh từng chỉ báo" : "Individual Indicator Toggles"}
              </label>
              <div className="divide-y divide-border/40 rounded-xl border border-border/50 bg-muted/20 overflow-hidden">
                {INDICATOR_DETAILS.map((item) => {
                  const isChecked = Boolean(indicators[item.key]);
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 p-3 transition-colors hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className="flex size-7 items-center justify-center rounded-lg shrink-0 border shadow-2xs"
                          style={{
                            backgroundColor: `${item.color}18`,
                            borderColor: `${item.color}38`,
                            color: item.color,
                          }}
                        >
                          {renderIndicatorIcon(item.key, "size-3.5")}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-foreground">
                            {isVi ? item.labelVi : item.labelEn}
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                            {isVi ? item.descVi : item.descEn}
                          </div>
                        </div>
                      </div>
                      <Switch
                        className="shrink-0"
                        checked={isChecked}
                        onCheckedChange={() => handleIndicatorToggle(item.key)}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </TabsContent>

          {/* TAB 3: MT5 TRADE OVERLAYS */}
          <TabsContent value="overlays" className="p-3.5 sm:p-5 space-y-4 sm:space-y-5 min-w-0 focus-visible:outline-none">
            {/* Open Positions Section */}
            <div className="space-y-2 min-w-0">
              <label className="text-xs font-bold text-foreground tracking-wide uppercase flex items-center gap-1.5">
                <CrosshairIcon className="size-3.5 shrink-0 text-primary" />
                {isVi ? "Vị thế đang mở (Open Positions)" : "Live Positions"}
              </label>
              <div className="divide-y divide-border/40 rounded-xl border border-border/50 bg-muted/20 overflow-hidden">
                <div className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-foreground">
                      {isVi ? "Hiển thị vị thế mở" : "Show Open Positions"}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      {isVi
                        ? "Vẽ đường giá vào lệnh (Entry), khối lượng và mã ticket"
                        : "Render entry price level, lot size, and ticket ID"}
                    </div>
                  </div>
                  <Switch
                    className="shrink-0"
                    checked={tradeOverlayConfig.showPositions}
                    onCheckedChange={() => handleOverlayToggle("showPositions")}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-foreground">
                      {isVi ? "Hiển thị Dừng lỗ & Chốt lời (SL / TP)" : "Show SL / TP Levels"}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      {isVi
                        ? "Kẻ đường Stop Loss (đỏ) và Take Profit (xanh) trên biểu đồ"
                        : "Render Stop Loss and Take Profit boundary lines"}
                    </div>
                  </div>
                  <Switch
                    className="shrink-0"
                    checked={tradeOverlayConfig.showSlTp}
                    onCheckedChange={() => handleOverlayToggle("showSlTp")}
                  />
                </div>

                <div className="p-3 space-y-2">
                  <div className="text-xs font-semibold text-foreground">
                    {isVi ? "Kiểu đường vào lệnh" : "Entry Line Style"}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { id: "ray", labelVi: "Tia tới nến hiện tại", labelEn: "Ray to Current" },
                        { id: "full", labelVi: "Đường ngang vô hạn", labelEn: "Full Horizontal" },
                        { id: "none", labelVi: "Chỉ hiện Marker", labelEn: "Marker Only" },
                      ] as const
                    ).map((style) => (
                      <Button
                        key={style.id}
                        variant={tradeOverlayConfig.entryStyle === style.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleEntryStyleChange(style.id)}
                        className={cn(
                          "w-full h-auto px-2.5 py-1.5 rounded-lg text-xs font-medium text-center whitespace-normal leading-tight",
                          tradeOverlayConfig.entryStyle === style.id
                            ? "border border-primary font-bold shadow-xs"
                            : "bg-muted/30 border-border/50 text-foreground hover:not-disabled:bg-muted/60"
                        )}
                      >
                        {isVi ? style.labelVi : style.labelEn}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Trade History Section */}
            <div className="space-y-2 min-w-0">
              <label className="text-xs font-bold text-foreground tracking-wide uppercase flex items-center gap-1.5">
                <ClockIcon className="size-3.5 shrink-0 text-primary" />
                {isVi ? "Lịch sử giao dịch đã đóng" : "Closed Trade History"}
              </label>
              <div className="divide-y divide-border/40 rounded-xl border border-border/50 bg-muted/20 overflow-hidden">
                <div className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-foreground">
                      {isVi ? "Hiển thị lệnh đã đóng" : "Show Closed Trades"}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      {isVi
                        ? "Đánh dấu điểm vào và thoát lệnh lịch sử của cặp đang xem"
                        : "Render entry and exit markers for closed trades on chart"}
                    </div>
                  </div>
                  <Switch
                    className="shrink-0"
                    checked={tradeOverlayConfig.showHistory}
                    onCheckedChange={() => handleOverlayToggle("showHistory")}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-foreground">
                      {isVi ? "Đường nối vào - thoát lệnh" : "Entry-to-Exit Segment Line"}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      {isVi
                        ? "Kẻ đường thẳng nối giữa thời điểm vào và đóng lệnh"
                        : "Connect entry and exit points with a colored line"}
                    </div>
                  </div>
                  <Switch
                    className="shrink-0"
                    checked={tradeOverlayConfig.showHistoryLines}
                    onCheckedChange={() => handleOverlayToggle("showHistoryLines")}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-foreground">
                      {isVi ? "Hiển thị nhãn PnL (+$/-$)" : "Display PnL Tag"}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      {isVi
                        ? "Hiển thị số tiền lãi/lỗ trực tiếp trên đường nối lệnh"
                        : "Show profit/loss dollar amount directly on trade lines"}
                    </div>
                  </div>
                  <Switch
                    className="shrink-0"
                    checked={tradeOverlayConfig.showHistoryPnlLabel}
                    onCheckedChange={() => handleOverlayToggle("showHistoryPnlLabel")}
                  />
                </div>

                <div className="p-3 space-y-2">
                  <div className="text-xs font-semibold text-foreground">
                    {isVi ? "Độ chi tiết hiển thị (Density)" : "Display Density"}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { id: "sleek", labelVi: "Gọn gàng (Sleek)", labelEn: "Sleek" },
                        { id: "compact", labelVi: "Tối giản (Compact)", labelEn: "Compact" },
                        { id: "detailed", labelVi: "Đầy đủ (Detailed)", labelEn: "Detailed" },
                      ] as const
                    ).map((density) => (
                      <Button
                        key={density.id}
                        variant={tradeOverlayConfig.density === density.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleDensityChange(density.id)}
                        className={cn(
                          "w-full h-auto px-2.5 py-1.5 rounded-lg text-xs font-medium text-center whitespace-normal leading-tight",
                          tradeOverlayConfig.density === density.id
                            ? "border border-primary font-bold shadow-xs"
                            : "bg-muted/30 border-border/50 text-foreground hover:not-disabled:bg-muted/60"
                        )}
                      >
                        {isVi ? density.labelVi : density.labelEn}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
          </Dialog.Body>
        </Tabs>

        {/* Footer */}
        <Dialog.Footer className="flex-wrap justify-between gap-2 bg-muted/30 px-3.5 sm:px-5 py-3.5">
          <span className="text-[11px] text-muted-foreground font-mono flex items-center gap-1.5 min-w-0">
            <CheckCircle2Icon className="size-3.5 text-emerald-500 shrink-0" />
            <span className="truncate">{isVi ? "Cài đặt được tự động lưu" : "Settings auto-saved"}</span>
          </span>
          <Dialog.Close
            render={
              <Button
                variant="default"
                size="sm"
                className="h-auto px-4 py-1.5 rounded-xl text-xs font-bold shadow-xs shrink-0"
              />
            }
          >
            {isVi ? "Hoàn tất" : "Done"}
          </Dialog.Close>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
