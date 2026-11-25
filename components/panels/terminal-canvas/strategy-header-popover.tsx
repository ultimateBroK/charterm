"use client";

import React, { memo, useState } from "react";
import {
  ZapIcon,
  ChevronDownIcon,
  CheckIcon,
  HistoryIcon,
  SendIcon,
  CrosshairIcon,
  ExternalLinkIcon,
  FilterIcon,
  TargetIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";
import { deskToast as toast } from "@/lib/ui/toaster";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { UsePriceActionStrategyReturn } from "./use-price-action-strategy";
import type { TradingCandle } from "@/lib/charts/types";
import { evaluateTradeAgainstCandles } from "@/lib/trading/execution/candle-trade-evaluator";
import {
  type ExecutionModel,
  type PriceActionSetupType,
  type PriceActionSignal,
} from "@/lib/signals/price-action-engine";

export interface StrategyHeaderPopoverProps {
  strategy: UsePriceActionStrategyReturn;
  onOpenDockTab?: () => void;
  decimals?: number;
  className?: string;
  onExecute?: (signal: PriceActionSignal) => void;
  candles?: TradingCandle[];
}

export const EXECUTION_MODELS: Array<{
  id: ExecutionModel;
  titleVi: string;
  titleEn: string;
  descVi: string;
}> = [
  {
    id: "confirmation",
    titleVi: "Xác nhận (Confirmation)",
    titleEn: "Confirmation",
    descVi: "Vào lệnh khi nến tín hiệu đóng cửa (Section 7.1)",
  },
  {
    id: "retest",
    titleVi: "Retest (Kiểm tra lại)",
    titleEn: "Retest",
    descVi: "Vào lệnh khi giá hồi quy chạm biên POI (Section 7.2)",
  },
  {
    id: "limit_ce",
    titleVi: "Limit CE 50%",
    titleEn: "Limit CE",
    descVi: "Đặt Limit tại trung điểm 50% Consequent Encroachment (Section 7.3)",
  },
];

export const SETUP_OPTIONS: Array<{
  id: "all" | PriceActionSetupType;
  labelVi: string;
  section: string;
}> = [
  { id: "all", labelVi: "Tất cả 6 Setup (Toàn diện)", section: "All 6" },
  { id: "trend_pullback", labelVi: "Hồi quy thuận xu hướng (Trend Pullback)", section: "Pullback" },
  { id: "breakout_retest", labelVi: "Phá vỡ & Retest (Breakout Retest)", section: "Breakout" },
  { id: "liquidity_sweep_reversal", labelVi: "Quét thanh khoản đảo chiều (Sweep Reversal)", section: "Sweep" },
  { id: "range_fade", labelVi: "Đánh biên đi ngang (Range Fade)", section: "Range" },
  { id: "false_breakout", labelVi: "Bẫy phá vỡ giả (False Breakout)", section: "Trap" },
  { id: "smc_a_sequence", labelVi: "Chuỗi SMC (Sweep → MSS → FVG)", section: "SMC" },
];

export const StrategyHeaderPopover = memo(function StrategyHeaderPopover({
  strategy,
  onOpenDockTab,
  decimals = 2,
  className,
  onExecute,
  candles,
}: StrategyHeaderPopoverProps) {
  const [open, setOpen] = useState(false);
  const [modelSelectOpen, setModelSelectOpen] = useState(false);
  const [filterSelectOpen, setFilterSelectOpen] = useState(false);

  const {
    isEnabled,
    toggleIsEnabled,
    executionModel,
    setExecutionModel,
    showHistoricalSignals,
    toggleHistoricalSignals,
    selectedSetupFilter,
    setSelectedSetupFilter,
    signal,
  } = strategy;

  const activeModel = EXECUTION_MODELS.find((m) => m.id === executionModel);
  const activeSetup = SETUP_OPTIONS.find((s) => s.id === selectedSetupFilter);

  const handleOrderDispatch = () => {
    if (!signal) return;
    if (!signal.executable) {
      toast.warning("Lệnh chưa đủ điều kiện A+ (Score < 7 hoặc R:R < 2.0)", {
        description: "Tuân thủ nghiêm ngặt SOP 10.2 để bảo toàn vốn.",
      });
      return;
    }

    if (onExecute) {
      onExecute(signal);
    }

    toast.success("Đã chuẩn bị lệnh MT5 Price Action 2026", {
      description: `${signal.symbol} ${signal.stance.toUpperCase()} ${signal.lotSize} lot @ ${signal.entryPrice.toFixed(
        decimals
      )} | SL: ${signal.stopLoss.toFixed(decimals)} | TP1: ${signal.takeProfit1.toFixed(decimals)} (+${signal.rrRatio.toFixed(1)}R)`,
      duration: 5000,
    });
  };

  const handleOpenDock = () => {
    setOpen(false);
    if (onOpenDockTab) {
      onOpenDockTab();
    }
  };

  const handleEvaluateTrade = () => {
    const bars = candles ?? strategy.candles ?? [];
    if (!bars || bars.length === 0) {
      toast.error("Không có dữ liệu nến để kiểm tra.");
      return;
    }
    if (!signal || signal.entryPrice <= 0) {
      toast.info("Chưa có setup đạt chuẩn để kiểm tra.");
      return;
    }

    const direction = signal.outcome?.direction
      ? signal.outcome.direction
      : signal.stance === "sell" || signal.takeProfit1 < signal.entryPrice
        ? "sell"
        : "buy";

    const tradeBars = bars.map((b) => ({
      timestamp: b.time * 1000,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
    }));

    const res = evaluateTradeAgainstCandles({
      type: direction,
      entryPrice: signal.entryPrice,
      sl: signal.stopLoss,
      tp: signal.takeProfit1,
      bars: tradeBars,
      symbol: signal.symbol,
      entryTime: signal.confirmedBarTime || signal.timestamp,
      decimals,
      exactHitPrice: true,
    });

    if (!res) {
      toast.error("Không thể phân tích chuỗi nến.");
      return;
    }

    if (res.status === "TP_HIT") {
      toast.success(`Setup đã chốt lời TP1 tại giá ${res.hitPrice?.toFixed(decimals)}!`, {
        description: `Đạt mục tiêu lúc ${res.hitTime ? new Date(res.hitTime).toLocaleTimeString("vi-VN") : "vừa xong"} (+${res.pipsGained ?? 0} pips, +${signal.rrRatio.toFixed(1)}R)`,
        duration: 5000,
      });
    } else if (res.status === "SL_HIT") {
      toast.error(`Setup đã chạm cắt lỗ SL tại giá ${res.hitPrice?.toFixed(decimals)}!`, {
        description: `Chạm cắt lỗ lúc ${res.hitTime ? new Date(res.hitTime).toLocaleTimeString("vi-VN") : "vừa xong"} (${res.pipsGained ?? 0} pips, -1.0R)`,
        duration: 5000,
      });
    } else {
      const toTp = res.distanceToTpPips != null ? `${res.distanceToTpPips.toFixed(1)} pips` : "---";
      const toSl = res.distanceToSlPips != null ? `${res.distanceToSlPips.toFixed(1)} pips` : "---";
      toast.info(`Setup đang chạy (${direction.toUpperCase()})`, {
        description: `Giá hiện tại: ${res.currentPrice.toFixed(decimals)} | Cách TP: ${toTp} | Cách SL: ${toSl}`,
        duration: 5000,
      });
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="xs"
          className={cn(
            "relative gap-1.5 px-2 text-[11px] font-semibold",
            !isEnabled && "text-muted-foreground",
            isEnabled &&
              (signal?.executionStatus === "in_profit" ||
                (signal?.executionStatus !== "invalidated" &&
                  signal?.executionStatus !== "chased" &&
                  signal?.stance === "buy")) &&
              "border-bull/50 bg-bull/15 text-bull hover:not-disabled:bg-bull/20 hover:not-disabled:text-bull",
            isEnabled &&
              (signal?.executionStatus === "invalidated" ||
                (signal?.executionStatus !== "in_profit" &&
                  signal?.executionStatus !== "chased" &&
                  signal?.stance === "sell")) &&
              "border-bear/50 bg-bear/15 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:text-bear",
            isEnabled &&
              (signal?.executionStatus === "chased" ||
                (signal?.executionStatus !== "in_profit" &&
                  signal?.executionStatus !== "invalidated" &&
                  (!signal || signal.stance === "wait"))) &&
              "border-warn/45 bg-warn/15 text-warn hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn",
            className
          )}
          title="Chiến lược Price Action 2026: 6 Setups, 9 Tiêu chí A+ Gatekeeper, SL/TP/Lot (Click để mở điều khiển & trạng thái)"
          aria-label="Price Action 2026 Strategy Menu"
        >
          <ZapIcon
            className={cn(
              "size-3.5 shrink-0",
              !isEnabled && "text-muted-foreground",
              isEnabled && signal?.stance === "buy" && "text-bull",
              isEnabled && signal?.stance === "sell" && "text-bear",
              isEnabled && (!signal || signal.stance === "wait") && "text-warn"
            )}
          />

          {!isEnabled ? (
            <>
              <span className="tracking-tight">PA 2026</span>
              <ChevronDownIcon className="size-2.5 text-muted-foreground/70 shrink-0" />
            </>
          ) : (
            <>
              <span className="tracking-tight font-bold">
                {signal?.executionStatus === "in_profit"
                  ? "TP1 HIT"
                  : signal?.executionStatus === "invalidated"
                    ? "SL HIT"
                    : signal?.executionStatus === "chased"
                      ? "CHASED"
                      : signal?.stance === "buy"
                        ? "BUY"
                        : signal?.stance === "sell"
                          ? "SELL"
                          : "PA 2026"}
              </span>
              {signal && (
                <span className="hidden sm:inline text-[10px] opacity-90 font-mono">
                  {signal.executionStatus === "in_profit"
                    ? `(+${signal.rrRatio.toFixed(1)}R)`
                    : signal.executionStatus === "invalidated"
                      ? "(-1.0R)"
                      : `(${signal.scorecard.totalScore}/9 ${signal.scorecard.grade})`}
                </span>
              )}
              <ChevronDownIcon className="size-2.5 opacity-80 shrink-0" />
            </>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={6}
        className="w-[330px] sm:w-[360px] p-3 rounded-xl bg-popover border border-border shadow-xl z-50 text-xs font-sans text-popover-foreground"
      >
        {/* Top Header Row with Toggle */}
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/60">
          <div className="flex items-center gap-1.5 min-w-0">
            <ZapIcon
              className={cn(
                "size-4 shrink-0",
                isEnabled ? "text-bull" : "text-muted-foreground"
              )}
            />
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-foreground truncate">
                Chiến Lược PA 2026
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                6 Setups • 9 Tiêu chí A+ Gatekeeper
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            size="xs"
            onClick={toggleIsEnabled}
            className={cn(
              "text-[11px] font-bold",
              isEnabled
                ? "border-bull/50 bg-bull/15 text-bull hover:not-disabled:bg-bull/20 hover:not-disabled:text-bull"
                : "text-muted-foreground"
            )}
          >
            {isEnabled ? "ĐANG BẬT" : "BẬT NGAY"}
          </Button>
        </div>

        {/* Quick Controls Grid */}
        <div className="flex flex-col gap-2 mb-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            {/* Model Selector Popover */}
            <Popover open={modelSelectOpen} onOpenChange={setModelSelectOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={!isEnabled}
                  className="justify-between gap-1 px-2 text-[11px]"
                  title="Mô hình vào lệnh (Section 7)"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <CrosshairIcon className="size-3 text-info shrink-0" />
                    <span className="truncate font-semibold">
                      {activeModel?.titleEn || "Model"}
                    </span>
                  </div>
                  <ChevronDownIcon className="size-2.5 text-muted-foreground shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-60 p-1.5 rounded-xl bg-popover border border-border shadow-lg z-50">
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground border-b border-border/60 mb-1">
                  MÔ HÌNH VÀO LỆNH (SECTION 7)
                </div>
                <div className="flex flex-col gap-0.5">
                  {EXECUTION_MODELS.map((m) => (
                    <Button
                      key={m.id}
                      variant={executionModel === m.id ? "secondary" : "ghost"}
                      size="sm"
                      fullWidth
                      onClick={() => {
                        setExecutionModel(m.id);
                        setModelSelectOpen(false);
                      }}
                      className={cn(
                        "h-auto items-start justify-between px-2 py-1.5 text-left text-xs font-normal whitespace-normal",
                        executionModel === m.id &&
                          "bg-primary/15 text-primary font-bold border border-primary/30 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                      )}
                    >
                      <div>
                        <div className="font-semibold text-[11px]">{m.titleVi}</div>
                        <div className="text-[10px] text-muted-foreground mt-0.5 leading-snug">
                          {m.descVi}
                        </div>
                      </div>
                      {executionModel === m.id && (
                        <CheckIcon className="size-3.5 text-primary shrink-0 mt-0.5" />
                      )}
                    </Button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            {/* Setup Filter Popover */}
            <Popover open={filterSelectOpen} onOpenChange={setFilterSelectOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={!isEnabled}
                  className="justify-between gap-1 px-2 text-[11px]"
                  title="Lọc Setup Price Action (Mục 6.1 – 6.6)"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <FilterIcon className="size-3 text-warn shrink-0" />
                    <span className="truncate font-semibold">
                      {activeSetup ? activeSetup.section : "All 6"}
                    </span>
                  </div>
                  <ChevronDownIcon className="size-2.5 text-muted-foreground shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-56 p-1.5 rounded-xl bg-popover border border-border shadow-lg z-50">
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground border-b border-border/60 mb-1">
                  LỌC THEO SETUP (MỤC 6.1 - 6.6)
                </div>
                <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto scrollbar-thin">
                  {SETUP_OPTIONS.map((opt) => (
                    <Button
                      key={opt.id}
                      variant={selectedSetupFilter === opt.id ? "secondary" : "ghost"}
                      size="sm"
                      fullWidth
                      onClick={() => {
                        setSelectedSetupFilter(opt.id);
                        setFilterSelectOpen(false);
                      }}
                      className={cn(
                        "h-auto justify-between px-2 py-1.5 text-left text-xs font-normal whitespace-normal",
                        selectedSetupFilter === opt.id &&
                          "bg-primary/15 text-primary font-bold border border-primary/30 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                      )}
                    >
                      <span className="text-[11px]">{opt.labelVi}</span>
                      {selectedSetupFilter === opt.id && (
                        <CheckIcon className="size-3.5 text-primary shrink-0" />
                      )}
                    </Button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          {/* Historical signals toggle */}
          <div className="flex items-center justify-between px-2 py-1 rounded-md border border-border/60 bg-muted/30 text-[11px]">
            <span className="flex items-center gap-1 text-muted-foreground">
              <HistoryIcon className="size-3 shrink-0" />
              Tín hiệu nến lịch sử (150 nến)
            </span>
            <Button
              variant="outline"
              size="xs"
              disabled={!isEnabled}
              onClick={toggleHistoricalSignals}
              className={cn(
                "h-6 px-1.5 text-[10px] font-bold",
                showHistoricalSignals
                  ? "border-primary/50 bg-primary/15 text-primary hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                  : "text-muted-foreground"
              )}
            >
              {showHistoricalSignals ? "HIỆN" : "ẨN"}
            </Button>
          </div>

          {/* Quick Evaluator Button */}
          <div className="flex items-center justify-between px-2 py-1 rounded-md border border-info/30 bg-info/10 text-[11px]">
            <span className="text-info flex items-center gap-1 font-semibold">
              <TargetIcon className="size-3 text-info" /> Kiểm tra TP / SL
            </span>
            <Button
              variant="outline"
              size="xs"
              onClick={handleEvaluateTrade}
              className="h-6 px-2 border-info/40 bg-info/15 hover:not-disabled:bg-info/25 text-info font-bold text-[10px]"
            >
              Kiểm tra ngay
            </Button>
          </div>
        </div>

        {/* Signal Summary Matrix */}
        {isEnabled && signal ? (
          <div className="flex flex-col gap-2 pt-2 border-t border-border/60">
            {signal.executionStatus === "in_profit" ? (
              <div className="flex items-center justify-between p-2 rounded-lg border border-bull/45 bg-bull/10">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Badge variant="success" size="sm" className="font-bold">
                    TP1 HIT <span className="font-mono tabular-nums">(+{signal.rrRatio.toFixed(1)}R)</span>
                  </Badge>
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-bull truncate">
                    +{((signal.outcome?.pips ?? 0) > 0 ? (signal.outcome?.pips ?? 0) : 0).toFixed(1)} pips
                  </span>
                </div>
                <Badge variant="success" size="sm" className="font-mono tabular-nums font-bold shrink-0">
                  ~+${(signal.riskUsd * signal.rrRatio).toFixed(1)}
                </Badge>
              </div>
            ) : signal.executionStatus === "invalidated" ? (
              <div className="flex items-center justify-between p-2 rounded-lg border border-bear/45 bg-bear/10">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Badge variant="destructive" size="sm" className="font-bold">
                    SL HIT <span className="font-mono tabular-nums">(-1.0R)</span>
                  </Badge>
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-bear truncate">
                    {signal.outcome?.pips != null ? `${signal.outcome.pips.toFixed(1)} pips` : "-1R"}
                  </span>
                </div>
                <Badge variant="destructive" size="sm" className="font-mono tabular-nums font-bold shrink-0">
                  {`-$${signal.riskUsd.toFixed(1)}`}
                </Badge>
              </div>
            ) : signal.executionStatus === "chased" ? (
              <div className="flex items-center justify-between p-2 rounded-lg border border-warn/45 bg-warn/10">
                <Badge variant="warning" size="sm" className="font-bold">
                  CHASED <span className="font-mono tabular-nums">(&gt; 65%)</span>
                </Badge>
                <span className="text-[11px] font-semibold text-warn truncate">
                  Bỏ lỡ entry • Chờ setup mới
                </span>
              </div>
            ) : (
              <div
                className={cn(
                  "flex items-center justify-between p-2 rounded-lg border",
                  signal.stance === "buy"
                    ? "border-bull/35 bg-bull/10"
                    : signal.stance === "sell"
                      ? "border-bear/35 bg-bear/10"
                      : "border-border/60 bg-muted/30"
                )}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Badge
                    variant={
                      signal.stance === "buy"
                        ? "success"
                        : signal.stance === "sell"
                          ? "destructive"
                          : "secondary"
                    }
                    size="sm"
                    className="font-bold uppercase"
                  >
                    {signal.stance.toUpperCase()}
                  </Badge>
                  <span className="text-[11px] font-semibold text-foreground/90 truncate">
                    {signal.setupNameVi}
                  </span>
                </div>

                <Badge
                  variant={
                    signal.scorecard.totalScore >= 7
                      ? "success"
                      : signal.scorecard.totalScore >= 5
                        ? "warning"
                        : "secondary"
                  }
                  size="sm"
                  className="font-mono tabular-nums font-bold shrink-0"
                >
                  {signal.scorecard.totalScore}/9 ({signal.scorecard.grade})
                </Badge>
              </div>
            )}

            {/* Level Matrix */}
            <div className="grid grid-cols-4 gap-1 rounded-lg border border-border/60 bg-muted/30 p-1.5 text-center">
              <div className="flex flex-col">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">ENTRY</span>
                <span className="text-[11px] font-mono tabular-nums font-bold text-info truncate">
                  {signal.entryPrice > 0 ? signal.entryPrice.toFixed(decimals) : "---"}
                </span>
              </div>
              <div className="flex flex-col border-l border-border/40 pl-0.5">
                <span className="text-[10px] uppercase font-bold text-bear">SL</span>
                <span className="text-[11px] font-mono tabular-nums font-bold text-bear truncate">
                  {signal.stopLoss > 0 ? signal.stopLoss.toFixed(decimals) : "---"}
                </span>
              </div>
              <div className="flex flex-col border-l border-border/40 pl-0.5">
                <span className="text-[10px] uppercase font-bold text-bull">TP1</span>
                <span className="text-[11px] font-mono tabular-nums font-bold text-bull truncate">
                  {signal.takeProfit1 > 0 ? signal.takeProfit1.toFixed(decimals) : "---"}
                </span>
              </div>
              <div className="flex flex-col border-l border-border/40 pl-0.5">
                <span className="text-[10px] uppercase font-bold text-warn">R:R</span>
                <span className="text-[11px] font-mono tabular-nums font-bold text-warn truncate">
                  1:{signal.rrRatio > 0 ? signal.rrRatio.toFixed(1) : "0"}
                </span>
              </div>
            </div>

            {/* Position Sizing Info */}
            <div className="flex items-center justify-between px-2 py-1 rounded-md border border-border/60 bg-muted/30 text-[10px]">
              <span className="text-muted-foreground">
                Rủi ro: <span className="font-mono tabular-nums">${signal.riskUsd} ({signal.riskPercent}%)</span>
              </span>
              <span className="text-primary font-bold">
                Lot: <span className="font-mono tabular-nums">{signal.lotSize > 0 ? `${signal.lotSize} Lot` : "0.00 Lot"}</span>
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-1.5 pt-1">
              <Button
                variant={
                  signal.executable
                    ? signal.stance === "sell"
                      ? "destructive"
                      : "default"
                    : "outline"
                }
                size="sm"
                fullWidth
                disabled={!signal.executable}
                onClick={handleOrderDispatch}
                className="text-[11px] font-bold"
              >
                <SendIcon className="size-3 shrink-0" />
                <span>
                  {signal.executable
                    ? `Vào lệnh MT5: ${signal.stance.toUpperCase()} ${signal.lotSize} Lot`
                    : "Chưa đủ điều kiện A+ (≥7đ & R:R≥2.0)"}
                </span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                fullWidth
                onClick={handleOpenDock}
                className="text-[11px]"
              >
                <ExternalLinkIcon className="size-3 text-primary shrink-0" />
                <span>Mở chi tiết ở Dock dưới</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 pt-2 border-t border-border/60 text-center py-2 text-muted-foreground text-[11px]">
            <span>Chưa kích hoạt chiến lược hoặc đang chờ nến.</span>
            <Button
              variant="outline"
              size="sm"
              fullWidth
              onClick={handleOpenDock}
              className="text-[11px]"
            >
              <ExternalLinkIcon className="size-3 text-primary shrink-0" />
              <span>Mở bảng điều khiển Dock dưới</span>
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
});
