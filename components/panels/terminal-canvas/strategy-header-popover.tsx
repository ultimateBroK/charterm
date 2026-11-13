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
  ShieldAlertIcon,
  AlertTriangleIcon,
  FilterIcon,
  TargetIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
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
  { id: "trend_pullback", labelVi: "6.1 Trend Pullback", section: "6.1" },
  { id: "breakout_retest", labelVi: "6.2 Breakout Retest", section: "6.2" },
  { id: "liquidity_sweep_reversal", labelVi: "6.3 Sweep Reversal", section: "6.3" },
  { id: "range_fade", labelVi: "6.4 Range Fade", section: "6.4" },
  { id: "false_breakout", labelVi: "6.5 False Breakout", section: "6.5" },
  { id: "smc_a_sequence", labelVi: "6.6 SMC Chuỗi A", section: "6.6" },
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
          size="sm"
          className={cn(
            "relative gap-1.5 h-7 px-2 text-[11px] font-mono font-semibold shrink-0 active:scale-95 select-none",
            !isEnabled &&
              "border-border/60 bg-muted/40 text-muted-foreground hover:not-disabled:bg-muted/70 hover:not-disabled:text-foreground",
            isEnabled &&
              signal?.executionStatus === "in_profit" &&
              "border-emerald-500/60 bg-emerald-500/20 text-emerald-300 shadow-xs ring-1 ring-emerald-500/40 hover:not-disabled:bg-emerald-500/30 hover:not-disabled:text-emerald-300",
            isEnabled &&
              signal?.executionStatus === "invalidated" &&
              "border-rose-500/60 bg-rose-500/20 text-rose-300 shadow-xs ring-1 ring-rose-500/40 hover:not-disabled:bg-rose-500/30 hover:not-disabled:text-rose-300",
            isEnabled &&
              signal?.executionStatus === "chased" &&
              "border-amber-500/60 bg-amber-500/20 text-amber-300 shadow-xs ring-1 ring-amber-500/30 hover:not-disabled:bg-amber-500/30 hover:not-disabled:text-amber-300",
            isEnabled &&
              signal?.executionStatus !== "in_profit" &&
              signal?.executionStatus !== "invalidated" &&
              signal?.executionStatus !== "chased" &&
              signal?.stance === "buy" &&
              "border-emerald-500/50 bg-emerald-500/15 text-emerald-400 shadow-xs ring-1 ring-emerald-500/30 hover:not-disabled:bg-emerald-500/25 hover:not-disabled:text-emerald-400",
            isEnabled &&
              signal?.executionStatus !== "in_profit" &&
              signal?.executionStatus !== "invalidated" &&
              signal?.executionStatus !== "chased" &&
              signal?.stance === "sell" &&
              "border-rose-500/50 bg-rose-500/15 text-rose-400 shadow-xs ring-1 ring-rose-500/30 hover:not-disabled:bg-rose-500/25 hover:not-disabled:text-rose-400",
            isEnabled &&
              signal?.executionStatus !== "in_profit" &&
              signal?.executionStatus !== "invalidated" &&
              signal?.executionStatus !== "chased" &&
              (!signal || signal.stance === "wait") &&
              "border-amber-500/40 bg-amber-500/15 text-amber-400 shadow-xs ring-1 ring-amber-500/20 hover:not-disabled:bg-amber-500/25 hover:not-disabled:text-amber-400",
            className
          )}
          title="Chiến lược Price Action 2026: 6 Setups, 9 Tiêu chí A+ Gatekeeper, SL/TP/Lot (Click để mở điều khiển & trạng thái)"
          aria-label="Price Action 2026 Strategy Menu"
        >
          <ZapIcon
            className={cn(
              "size-3.5 shrink-0",
              !isEnabled && "text-muted-foreground",
              isEnabled &&
                signal?.stance === "buy" &&
                "text-emerald-400 fill-emerald-400/20 animate-pulse",
              isEnabled &&
                signal?.stance === "sell" &&
                "text-rose-400 fill-rose-400/20 animate-pulse",
              isEnabled &&
                (!signal || signal.stance === "wait") &&
                "text-amber-400 fill-amber-400/10"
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
        className="w-[330px] sm:w-[360px] p-3 rounded-xl glass-elevated border border-border/70 shadow-2xl z-50 text-xs font-sans text-foreground"
      >
        {/* Top Header Row with Toggle */}
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50">
          <div className="flex items-center gap-1.5 min-w-0">
            <ZapIcon
              className={cn(
                "size-4 shrink-0",
                isEnabled
                  ? "text-emerald-400 fill-emerald-400/20"
                  : "text-muted-foreground"
              )}
            />
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-extrabold uppercase font-mono tracking-wider text-foreground truncate">
                Chiến Lược PA 2026
              </span>
              <span className="text-[9.5px] font-mono text-muted-foreground truncate">
                6 Setups • 9 Tiêu chí A+ Gatekeeper
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={toggleIsEnabled}
            className={cn(
              "h-auto px-2.5 py-1 text-[10.5px] font-mono font-bold active:scale-95",
              isEnabled
                ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-400 shadow-xs ring-1 ring-emerald-500/30 hover:not-disabled:bg-emerald-500/30 hover:not-disabled:text-emerald-400"
                : "border-border/60 bg-muted/40 text-muted-foreground hover:not-disabled:bg-muted/70 hover:not-disabled:text-foreground"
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
                  size="sm"
                  disabled={!isEnabled}
                  className="justify-between gap-1 px-2 py-1 h-7 border-border/60 bg-muted/30 text-[10.5px] font-mono hover:not-disabled:bg-muted/60"
                  title="Mô hình vào lệnh (Section 7)"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <CrosshairIcon className="size-3 text-cyan-400 shrink-0" />
                    <span className="truncate font-semibold">
                      {activeModel?.titleEn || "Model"}
                    </span>
                  </div>
                  <ChevronDownIcon className="size-2.5 text-muted-foreground shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-60 p-1.5 rounded-xl glass-elevated z-50">
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground border-b border-border/50 mb-1 font-mono">
                  MÔ HÌNH VÀO LỆNH (SECTION 7)
                </div>
                <div className="flex flex-col gap-0.5">
                  {EXECUTION_MODELS.map((m) => (
                    <Button
                      key={m.id}
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setExecutionModel(m.id);
                        setModelSelectOpen(false);
                      }}
                      className={cn(
                        "h-auto items-start justify-between px-2 py-1.5 rounded-lg text-left text-xs font-normal whitespace-normal",
                        executionModel === m.id
                          ? "bg-primary/15 text-primary font-bold border border-primary/30 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                          : "text-foreground hover:not-disabled:bg-muted/60"
                      )}
                    >
                      <div>
                        <div className="font-semibold text-[11px]">{m.titleVi}</div>
                        <div className="text-[9.5px] text-muted-foreground mt-0.5 leading-snug">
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
                  size="sm"
                  disabled={!isEnabled}
                  className="justify-between gap-1 px-2 py-1 h-7 border-border/60 bg-muted/30 text-[10.5px] font-mono hover:not-disabled:bg-muted/60"
                  title="Lọc Setup Price Action (Mục 6.1 – 6.6)"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <FilterIcon className="size-3 text-amber-400 shrink-0" />
                    <span className="truncate font-semibold">
                      {activeSetup ? activeSetup.section : "All 6"}
                    </span>
                  </div>
                  <ChevronDownIcon className="size-2.5 text-muted-foreground shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-56 p-1.5 rounded-xl glass-elevated z-50">
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground border-b border-border/50 mb-1 font-mono">
                  LỌC THEO SETUP (MỤC 6.1 - 6.6)
                </div>
                <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto scrollbar-thin">
                  {SETUP_OPTIONS.map((opt) => (
                    <Button
                      key={opt.id}
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedSetupFilter(opt.id);
                        setFilterSelectOpen(false);
                      }}
                      className={cn(
                        "h-auto justify-between px-2 py-1.5 rounded-lg text-left text-xs font-normal whitespace-normal",
                        selectedSetupFilter === opt.id
                          ? "bg-primary/15 text-primary font-bold border border-primary/30 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                          : "text-foreground hover:not-disabled:bg-muted/60"
                      )}
                    >
                      <span className="text-[11px] font-mono">{opt.labelVi}</span>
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
          <div className="flex items-center justify-between px-2 py-1 rounded-md border border-border/50 bg-muted/20 text-[10.5px] font-mono">
            <span className="flex items-center gap-1 text-muted-foreground">
              <HistoryIcon className="size-3 shrink-0" />
              Tín hiệu nến lịch sử (150 nến)
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={!isEnabled}
              onClick={toggleHistoricalSignals}
              className={cn(
                "h-auto px-1.5 py-0.5 rounded text-[10px] font-bold",
                showHistoricalSignals
                  ? "border-primary/50 bg-primary/20 text-primary hover:not-disabled:bg-primary/30 hover:not-disabled:text-primary"
                  : "border-border/60 bg-muted/40 text-muted-foreground hover:not-disabled:text-foreground"
              )}
            >
              {showHistoricalSignals ? "HIỆN" : "ẨN"}
            </Button>
          </div>

          {/* Quick Evaluator Button */}
          <div className="flex items-center justify-between px-2 py-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 text-[10.5px] font-mono">
            <span className="text-cyan-300 flex items-center gap-1 font-semibold">
              <TargetIcon className="size-3 text-cyan-400" /> Kiểm tra TP / SL
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleEvaluateTrade}
              className="h-auto px-2 py-0.5 rounded border-cyan-500/40 bg-cyan-500/20 hover:not-disabled:bg-cyan-500/30 hover:not-disabled:text-cyan-200 text-cyan-200 font-bold active:scale-95 text-[10px]"
            >
              Kiểm tra ngay
            </Button>
          </div>
        </div>

        {/* Signal Summary Matrix */}
        {isEnabled && signal ? (
          <div className="flex flex-col gap-2 pt-2 border-t border-border/50">
            {/* Stance Banner */}
            {/* Stance / Outcome Banner */}
            {signal.executionStatus === "in_profit" ? (
              <div className="flex items-center justify-between p-2 rounded-lg border border-emerald-500/50 bg-emerald-500/15">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="px-2 py-0.5 rounded font-mono text-[11px] font-black uppercase tracking-wide bg-emerald-500 text-slate-950 shadow-xs">
                    TP1 HIT (+{signal.rrRatio.toFixed(1)}R)
                  </span>
                  <span className="text-[10.5px] font-semibold text-emerald-300 truncate">
                    +{((signal.outcome?.pips ?? 0) > 0 ? (signal.outcome?.pips ?? 0) : 0).toFixed(1)} pips
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border border-emerald-500/40 bg-emerald-500/20 text-emerald-300 shrink-0">
                  ~+${(signal.riskUsd * signal.rrRatio).toFixed(1)}
                </span>
              </div>
            ) : signal.executionStatus === "invalidated" ? (
              <div className="flex items-center justify-between p-2 rounded-lg border border-rose-500/50 bg-rose-500/15">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="px-2 py-0.5 rounded font-mono text-[11px] font-black uppercase tracking-wide bg-rose-500 text-white shadow-xs">
                    SL HIT (-1.0R)
                  </span>
                  <span className="text-[10.5px] font-semibold text-rose-300 truncate">
                    {signal.outcome?.pips != null ? `${signal.outcome.pips.toFixed(1)} pips` : "-1R"}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border border-rose-500/40 bg-rose-500/20 text-rose-300 shrink-0">
                  {`-$${signal.riskUsd.toFixed(1)}`}
                </span>
              </div>
            ) : signal.executionStatus === "chased" ? (
              <div className="flex items-center justify-between p-2 rounded-lg border border-amber-500/50 bg-amber-500/15">
                <span className="px-2 py-0.5 rounded font-mono text-[11px] font-black uppercase tracking-wide bg-amber-500 text-slate-950 shadow-xs">
                  CHASED (&gt; 65%)
                </span>
                <span className="text-[10.5px] font-semibold text-amber-300 truncate">
                  Bỏ lỡ entry • Chờ setup mới
                </span>
              </div>
            ) : (
              <div
                className={cn(
                  "flex items-center justify-between p-2 rounded-lg border",
                  signal.stance === "buy"
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : signal.stance === "sell"
                      ? "border-rose-500/30 bg-rose-500/10"
                      : "border-border/50 bg-muted/20"
                )}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded font-mono text-[11px] font-black uppercase tracking-wide",
                      signal.stance === "buy"
                        ? "bg-emerald-500 text-slate-950 font-bold shadow-xs"
                        : signal.stance === "sell"
                          ? "bg-rose-500 text-white font-bold shadow-xs"
                          : "bg-muted text-muted-foreground"
                    )}
                  >
                    {signal.stance.toUpperCase()}
                  </span>
                  <span className="text-[11px] font-semibold text-foreground/90 truncate">
                    {signal.setupNameVi}
                  </span>
                </div>

                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded font-mono text-[10.5px] font-bold border shrink-0",
                    signal.scorecard.totalScore >= 7
                      ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-400"
                      : signal.scorecard.totalScore >= 5
                        ? "border-amber-500/50 bg-amber-500/20 text-amber-400"
                        : "border-border/60 bg-muted/30 text-muted-foreground"
                  )}
                >
                  {signal.scorecard.totalScore}/9 ({signal.scorecard.grade})
                </span>
              </div>
            )}

            {/* Level Matrix */}
            <div className="grid grid-cols-4 gap-1 rounded-lg border border-border/50 bg-muted/20 p-1.5 font-mono text-center">
              <div className="flex flex-col">
                <span className="text-[8.5px] uppercase font-bold text-muted-foreground">ENTRY</span>
                <span className="text-[10.5px] font-bold text-blue-400 truncate">
                  {signal.entryPrice > 0 ? signal.entryPrice.toFixed(decimals) : "---"}
                </span>
              </div>
              <div className="flex flex-col border-l border-border/40 pl-0.5">
                <span className="text-[8.5px] uppercase font-bold text-rose-400">SL</span>
                <span className="text-[10.5px] font-bold text-rose-400 truncate">
                  {signal.stopLoss > 0 ? signal.stopLoss.toFixed(decimals) : "---"}
                </span>
              </div>
              <div className="flex flex-col border-l border-border/40 pl-0.5">
                <span className="text-[8.5px] uppercase font-bold text-emerald-400">TP1</span>
                <span className="text-[10.5px] font-bold text-emerald-400 truncate">
                  {signal.takeProfit1 > 0 ? signal.takeProfit1.toFixed(decimals) : "---"}
                </span>
              </div>
              <div className="flex flex-col border-l border-border/40 pl-0.5">
                <span className="text-[8.5px] uppercase font-bold text-amber-400">R:R</span>
                <span className="text-[10.5px] font-bold text-amber-400 truncate">
                  1:{signal.rrRatio > 0 ? signal.rrRatio.toFixed(1) : "0"}
                </span>
              </div>
            </div>

            {/* Position Sizing Info */}
            <div className="flex items-center justify-between px-2 py-1 rounded-md border border-border/50 bg-muted/30 text-[10px] font-mono">
              <span className="text-muted-foreground">
                Rủi ro: ${signal.riskUsd} ({signal.riskPercent}%)
              </span>
              <span className="text-primary font-bold">
                Lot: {signal.lotSize > 0 ? `${signal.lotSize} Lot` : "0.00 Lot"}
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-1.5 pt-1">
              {/* 1-Click MT5 Dispatch Button */}
              <Button
                variant={signal.executable && signal.stance === "sell" ? "destructive" : "outline"}
                size="sm"
                disabled={!signal.executable}
                onClick={handleOrderDispatch}
                className={cn(
                  "w-full h-auto gap-1.5 py-1.5 px-2.5 rounded-lg font-mono text-[11px] font-bold shadow-md active:scale-98",
                  signal.executable
                    ? signal.stance === "buy"
                      ? "border-emerald-500 bg-emerald-500 hover:not-disabled:bg-emerald-400 text-slate-950 hover:not-disabled:text-slate-950 shadow-emerald-950/40"
                      : "bg-rose-500 hover:not-disabled:bg-rose-400 text-white shadow-rose-950/40"
                    : "bg-muted/40 border-border/60 text-muted-foreground opacity-60"
                )}
              >
                <SendIcon className="size-3 shrink-0" />
                <span>
                  {signal.executable
                    ? `Vào lệnh MT5: ${signal.stance.toUpperCase()} ${signal.lotSize} Lot`
                    : "Chưa đủ điều kiện A+ (≥7đ & R:R≥2.0)"}
                </span>
              </Button>

              {/* Open in Bottom Dock Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenDock}
                className="w-full h-auto gap-1.5 py-1.5 px-2.5 rounded-lg font-mono text-[11px] font-medium border-border/60 bg-muted/30 hover:not-disabled:bg-muted/60 text-foreground"
              >
                <ExternalLinkIcon className="size-3 text-primary shrink-0" />
                <span>Mở chi tiết ở Dock dưới</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 pt-2 border-t border-border/50 text-center py-2 text-muted-foreground text-[11px]">
            <span>Chưa kích hoạt chiến lược hoặc đang chờ nến.</span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenDock}
              className="w-full h-auto gap-1.5 py-1.5 px-2.5 rounded-lg font-mono text-[11px] font-medium border-border/60 bg-muted/30 hover:not-disabled:bg-muted/60 text-foreground"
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
