"use client";

import React, { memo } from "react";
import {
  Loader2Icon,
  CheckIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  DollarSignIcon,
  CrosshairIcon,
  SendIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  InfoIcon,
  TargetIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { UsePriceActionStrategyReturn } from "@/components/panels/terminal-canvas/use-price-action-strategy";
import type { TradingCandle } from "@/lib/charts/types";
import {
  type PriceActionSignal,
  type ExecutionModel,
  type PriceActionSetupType,
} from "@/lib/signals/price-action-engine";

export interface PriceActionStrategyDockProps {
  strategy: UsePriceActionStrategyReturn;
  timeframe: string;
  symbol: string;
  decimals?: number;
  className?: string;
  onExecute?: (signal: PriceActionSignal) => void;
  candles?: TradingCandle[];
}

const EXECUTION_MODELS: Array<{
  id: ExecutionModel;
  titleVi: string;
  section: string;
  descVi: string;
}> = [
  {
    id: "confirmation",
    titleVi: "Xác nhận (Confirmation)",
    section: "Section 7.1",
    descVi: "Vào lệnh ngay khi nến tín hiệu đóng cửa",
  },
  {
    id: "retest",
    titleVi: "Retest (Kiểm tra lại)",
    section: "Section 7.2",
    descVi: "Vào lệnh khi giá hồi quy chạm biên POI",
  },
  {
    id: "limit_ce",
    titleVi: "Limit CE 50%",
    section: "Section 7.3",
    descVi: "Limit tại 50% Consequent Encroachment",
  },
];

const SETUP_FILTERS: Array<{
  id: "all" | PriceActionSetupType;
  labelVi: string;
  section: string;
}> = [
  { id: "all", labelVi: "Tất cả (All)", section: "All" },
  { id: "trend_pullback", labelVi: "6.1 Trend Pullback", section: "6.1" },
  { id: "breakout_retest", labelVi: "6.2 Breakout Retest", section: "6.2" },
  { id: "liquidity_sweep_reversal", labelVi: "6.3 Sweep Reversal", section: "6.3" },
  { id: "range_fade", labelVi: "6.4 Range Fade", section: "6.4" },
  { id: "false_breakout", labelVi: "6.5 False Breakout", section: "6.5" },
  { id: "smc_a_sequence", labelVi: "6.6 SMC Chuỗi A", section: "6.6" },
];

export const PriceActionStrategyDock = memo(function PriceActionStrategyDock({
  strategy,
  timeframe,
  symbol,
  decimals = 2,
  className,
  onExecute,
  candles,
}: PriceActionStrategyDockProps) {
  const {
    isEnabled,
    toggleIsEnabled,
    executionModel,
    setExecutionModel,
    selectedSetupFilter,
    setSelectedSetupFilter,
    signal,
  } = strategy;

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

  const handleEvaluateTrade = () => {
    const res = strategy.evaluateTrade();
    if (!res || !signal) {
      toast.info("Chưa có setup đạt chuẩn hoặc không có dữ liệu nến để kiểm tra.");
      return;
    }

    const direction = signal.outcome?.direction
      ? signal.outcome.direction
      : signal.stance === "sell" || signal.takeProfit1 < signal.entryPrice
        ? "sell"
        : "buy";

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

  // State 1: Strategy Disabled
  if (!isEnabled) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center h-full p-6 text-center select-none bg-background/50",
          className
        )}
      >
        <div className="flex flex-col items-center max-w-md p-6 rounded-2xl border border-border/70 bg-card/60 backdrop-blur-md shadow-xl">
          <div className="size-12 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center mb-3">
            <TargetIcon className="size-6 text-emerald-400" />
          </div>
          <h3 className="text-base font-bold text-foreground mb-1">
            Chiến Lược Price Action 2026 Chưa Kích Hoạt
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed mb-4">
            Bật chiến lược để tự động quét 6 mô hình vào lệnh A+ (Mục 6.1 – 6.6), tính điểm 9 tiêu chí Gatekeeper, tính toán đệm ATR cho Stop Loss và khối lượng lệnh chuẩn xác theo Section 8.5.
          </p>
          <Button
            variant="default"
            size="md"
            onClick={toggleIsEnabled}
            className="font-mono text-xs font-bold"
          >
            <TargetIcon className="size-4" />
            Kích hoạt Chiến Lược PA 2026
          </Button>
        </div>
      </div>
    );
  }

  // State 2: Active Strategy, Waiting for Data
  if (!signal) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center h-full p-6 text-center text-xs text-muted-foreground",
          className
        )}
      >
        <div className="animate-pulse flex items-center gap-2 font-mono">
          <Loader2Icon className="size-4 text-emerald-400 animate-spin" />
          Đang phân tích cấu trúc thị trường và tính toán điểm số Price Action...
        </div>
      </div>
    );
  }

  const isHtf = timeframe === "d1" || timeframe === "w1" || timeframe === "mn1";
  const hasNewsBlackout =
    signal.notesVi.some(
      (n) => n.toLowerCase().includes("tin đỏ") || n.toLowerCase().includes("blackout")
    ) || signal.invalidationVi.toLowerCase().includes("tin");

  const isJpy = symbol.toUpperCase().includes("JPY");
  const isGold = symbol.toUpperCase().includes("XAU");
  const pipMultiplier = isGold ? 10 : isJpy ? 100 : 10000;
  const slPips = Math.abs(signal.entryPrice - signal.stopLoss) * pipMultiplier;
  const tpPips = Math.abs(signal.takeProfit1 - signal.entryPrice) * pipMultiplier;

  return (
    <div
      className={cn(
        "grid grid-cols-1 md:grid-cols-3 gap-3 p-3 h-full overflow-y-auto font-sans text-foreground text-xs select-none",
        className
      )}
    >
      {/* CỘT 1: TÍN HIỆU & MÔ HÌNH THỰC THI (STANCE & EXECUTION) */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-border/70 bg-card/40 p-3 backdrop-blur-sm">
        <div className="flex items-center justify-between border-b border-border/50 pb-2">
          <div className="flex items-center gap-2">
            <TargetIcon
              className={cn(
                "size-4 shrink-0",
                signal.stance === "buy"
                  ? "text-emerald-400 fill-emerald-400/20 animate-pulse"
                  : signal.stance === "sell"
                    ? "text-rose-400 fill-rose-400/20 animate-pulse"
                    : "text-muted-foreground"
              )}
            />
            <span className="font-mono text-xs font-black uppercase tracking-wider text-foreground">
              TÍN HIỆU & THỰC THI
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              onClick={handleEvaluateTrade}
              className="h-6 gap-1 px-2 border-cyan-500/40 bg-cyan-500/10 hover:not-disabled:bg-cyan-500/20 text-cyan-300 hover:not-disabled:text-cyan-300 font-mono text-[10px] font-bold"
              title="Kiểm tra tức thì setup đối chiếu với chuỗi nến xem đã chạm TP1 hoặc SL chưa"
            >
              <TargetIcon className="size-3 text-cyan-400" />
              <span>Kiểm tra TP/SL</span>
            </Button>
            <span className="text-[10px] font-mono text-muted-foreground uppercase">
              {symbol} • {timeframe.toUpperCase()}
            </span>
          </div>
        </div>
        {/* 1. Large Stance / Outcome Banner */}
        {signal.executionStatus === "in_profit" ? (
          <div className="flex flex-col gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/15 p-3 shadow-lg shadow-emerald-950/20">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-md font-mono text-xs font-black uppercase tracking-wide bg-emerald-500 text-slate-950 shadow-md">
                ĐÃ CHỐT LỜI TP1 (+{signal.rrRatio.toFixed(1)}R)
              </span>
              <span className="px-2 py-0.5 rounded font-mono text-[11px] font-bold border border-emerald-500/50 bg-emerald-500/20 text-emerald-300">
                +{((signal.outcome?.pips ?? 0) > 0 ? (signal.outcome?.pips ?? 0) : tpPips).toFixed(1)} pips
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-emerald-500/20">
              <span className="text-emerald-300/80">
                Giá chạm TP1: <strong className="text-white font-bold">{signal.takeProfit1.toFixed(decimals)}</strong>
              </span>
              <span className="text-emerald-400 font-bold">
                ~+${(signal.riskUsd * signal.rrRatio).toFixed(1)} USD
              </span>
            </div>
            <div className="text-xs font-semibold text-foreground/90">
              {signal.setupNameVi}
            </div>
          </div>
        ) : signal.executionStatus === "invalidated" ? (
          <div className="flex flex-col gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 p-3 shadow-lg shadow-rose-950/20">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-md font-mono text-xs font-black uppercase tracking-wide bg-rose-500 text-white shadow-md">
                ĐÃ CẮT LỖ SL (-1.0R)
              </span>
              <span className="px-2 py-0.5 rounded font-mono text-[11px] font-bold border border-rose-500/50 bg-rose-500/20 text-rose-300">
                {signal.outcome?.pips != null ? `${signal.outcome.pips.toFixed(1)} pips` : `-${slPips.toFixed(1)} pips`}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-rose-500/20">
              <span className="text-rose-300/80">
                Giá chạm SL: <strong className="text-white font-bold">{signal.stopLoss.toFixed(decimals)}</strong>
              </span>
              <span className="text-rose-400 font-bold">
                {`-$${signal.riskUsd.toFixed(1)} USD`}
              </span>
            </div>
            <div className="text-xs font-semibold text-foreground/90">
              {signal.invalidationVi || signal.setupNameVi}
            </div>
          </div>
        ) : signal.executionStatus === "chased" ? (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 p-3 shadow-md shadow-amber-950/20">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-md font-mono text-xs font-black uppercase tracking-wide bg-amber-500 text-slate-950 shadow-md">
                BỎ LỠ (CHASED)
              </span>
              <span className="px-2 py-0.5 rounded font-mono text-[11px] font-bold border border-amber-500/50 bg-amber-500/20 text-amber-300">
                &gt; 65% tới TP1
              </span>
            </div>
            <div className="text-xs text-amber-300/90 leading-snug">
              Giá đã chạy quá 65% quãng đường tới TP1 mà không hồi về POI. Kiên nhẫn chờ setup tiếp theo theo Playbook 7.1.
            </div>
            <div className="text-xs font-semibold text-foreground/90">
              {signal.setupNameVi}
            </div>
          </div>
        ) : (
          <div
            className={cn(
              "flex flex-col gap-1.5 rounded-xl border p-3 transition-colors",
              signal.stance === "buy"
                ? "border-emerald-500/40 bg-emerald-500/10 shadow-xs"
                : signal.stance === "sell"
                  ? "border-rose-500/40 bg-rose-500/10 shadow-xs"
                  : "border-border/60 bg-muted/20"
            )}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "px-2.5 py-1 rounded-md font-mono text-sm font-black uppercase tracking-wide",
                    signal.stance === "buy"
                      ? "bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-950/30"
                      : signal.stance === "sell"
                        ? "bg-rose-500 text-white font-bold shadow-md shadow-rose-950/30"
                        : "bg-muted text-muted-foreground"
                  )}
                >
                  {signal.stance === "buy"
                    ? "MUA (BUY)"
                    : signal.stance === "sell"
                      ? "BÁN (SELL)"
                      : "CHỜ (WAIT)"}
                </span>

                <span
                  className={cn(
                    "px-2 py-0.5 rounded font-mono text-[11px] font-bold border",
                    signal.scorecard.totalScore >= 7
                      ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-400"
                      : signal.scorecard.totalScore >= 5
                        ? "border-amber-500/50 bg-amber-500/20 text-amber-400"
                        : "border-border/60 bg-muted/30 text-muted-foreground"
                  )}
                >
                  Hạng {signal.scorecard.grade} ({signal.scorecard.totalScore}/9đ)
                </span>
              </div>

              {signal.stance === "buy" ? (
                <TrendingUpIcon className="size-5 text-emerald-400 shrink-0" />
              ) : signal.stance === "sell" ? (
                <TrendingDownIcon className="size-5 text-rose-400 shrink-0" />
              ) : null}
            </div>

            {signal.executionStatus === "in_zone" && (
              <div className="text-[11px] font-mono font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                Đang trong vùng kích hoạt lệnh
              </div>
            )}
            {signal.executionStatus === "pending" && (
              <div className="text-[11px] font-mono font-bold text-amber-400 flex items-center gap-1 mt-0.5">
                Đang chờ hồi về Limit/Retest
              </div>
            )}

            <div className="text-xs font-semibold text-foreground/90 mt-1">
              {signal.setupNameVi}
            </div>
          </div>
        )}

        {/* 2. Advisories & Warnings */}
        {isHtf && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-300 leading-tight">
            <AlertTriangleIcon className="size-4 shrink-0 mt-0.5 text-amber-400" />
            <span>
              {`Khung ${timeframe.toUpperCase()} là HTF. Khuyến nghị chuyển sang M15/M5 để tìm điểm vào lệnh theo Section 3.4.`}
            </span>
          </div>
        )}

        {hasNewsBlackout && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-[11px] text-rose-300 leading-tight">
            <ShieldAlertIcon className="size-4 shrink-0 mt-0.5 text-rose-400" />
            <span>
              Cảnh báo tin tức đỏ tác động cao trong vòng 30 phút. Bắt buộc bảo toàn vốn theo Section 5.3.
            </span>
          </div>
        )}

        {/* 3. Invalidation Rule */}
        {signal.invalidationVi && (
          <div className="rounded-lg border border-border/50 bg-muted/20 p-2 text-[11px] text-muted-foreground leading-snug">
            <span className="font-bold text-rose-400/90">Quy tắc hủy setup: </span>
            {signal.invalidationVi}
          </div>
        )}

        {/* 4. Execution Model Selector */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10.5px] font-mono font-semibold text-muted-foreground uppercase">
            Mô hình vào lệnh (Section 7)
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {EXECUTION_MODELS.map((m) => (
              <Button
                key={m.id}
                variant="outline"
                size="sm"
                onClick={() => setExecutionModel(m.id)}
                className={cn(
                  "h-auto flex-col items-center justify-center gap-0 p-2 rounded-lg text-center font-mono",
                  executionModel === m.id
                    ? "border-primary/60 bg-primary/15 text-primary font-bold shadow-xs ring-1 ring-primary/30 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                    : "border-border/60 bg-muted/30 text-muted-foreground hover:not-disabled:bg-muted/60 hover:not-disabled:text-foreground"
                )}
                title={m.descVi}
              >
                <span className="text-[11px] font-bold leading-tight">{m.id.toUpperCase()}</span>
                <span className="text-[9.5px] opacity-80 mt-0.5 leading-none">{m.section}</span>
              </Button>
            ))}
          </div>
        </div>

        {/* 5. Setup Filter Pills */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10.5px] font-mono font-semibold text-muted-foreground uppercase">
            Lọc Setup (Mục 6.1 – 6.6)
          </span>
          <div className="flex flex-wrap gap-1">
            {SETUP_FILTERS.map((s) => (
              <Button
                key={s.id}
                variant="outline"
                size="sm"
                onClick={() => setSelectedSetupFilter(s.id)}
                className={cn(
                  "h-auto px-2 py-0.5 rounded text-[10px] font-mono",
                  selectedSetupFilter === s.id
                    ? "border-amber-500/60 bg-amber-500/20 text-amber-400 font-bold hover:not-disabled:bg-amber-500/25 hover:not-disabled:text-amber-400"
                    : "border-border/60 bg-muted/30 text-muted-foreground hover:not-disabled:text-foreground"
                )}
              >
                {s.section}
              </Button>
            ))}
          </div>
        </div>

        {/* 6. 1-Click MT5 Dispatch Button */}
        <div className="mt-auto pt-2">
          <Button
            variant={signal.executable && signal.stance === "sell" ? "destructive" : "outline"}
            size="md"
            fullWidth
            disabled={!signal.executable}
            onClick={handleOrderDispatch}
            className={cn(
              "font-mono text-xs font-black",
              signal.executable
                ? signal.stance === "buy"
                  ? "border-emerald-500 bg-emerald-500 hover:not-disabled:bg-emerald-400 text-slate-950 hover:not-disabled:text-slate-950"
                  : "bg-rose-500 hover:not-disabled:bg-rose-400 text-white"
                : "text-muted-foreground"
            )}
          >
            <SendIcon className="size-3.5 shrink-0" />
            <span>
              {signal.executable
                ? `Vào lệnh MT5: ${signal.stance.toUpperCase()} ${signal.lotSize} Lot`
                : "Chưa đủ chuẩn A+ để vào lệnh (Cần ≥ 7/9đ & R:R ≥ 2.0)"}
            </span>
          </Button>
        </div>
      </div>

      {/* CỘT 2: MA TRẬN MỨC GIÁ & QUẢN LÝ VỐN (LEVELS & SIZING) */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-border/70 bg-card/40 p-3 backdrop-blur-sm">
        <div className="flex items-center justify-between border-b border-border/50 pb-2">
          <div className="flex items-center gap-2">
            <CrosshairIcon className="size-4 text-cyan-400 shrink-0" />
            <span className="font-mono text-xs font-black uppercase tracking-wider text-foreground">
              MỨC GIÁ & QUẢN LÝ VỐN
            </span>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground">
            SOP 8.5 Sizing
          </span>
        </div>

        {/* Level Cards Grid */}
        <div className="grid grid-cols-2 gap-2">
          {/* Entry Card */}
          <div className="flex flex-col justify-between p-2.5 rounded-lg border border-blue-500/30 bg-blue-500/10 font-mono">
            <span className="text-[10px] uppercase font-bold text-blue-400">GIÁ VÀO (ENTRY)</span>
            <span className="text-base font-black text-blue-400 truncate my-1">
              {signal.entryPrice > 0 ? (
                <RollingNumber
                  value={signal.entryPrice}
                  format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false }}
                  duration={280}
                />
              ) : (
                "---"
              )}
            </span>
            <span className="text-[9.5px] text-muted-foreground">
              Mô hình: {executionModel}
            </span>
          </div>

          {/* Stop Loss Card */}
          <div className="flex flex-col justify-between p-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 font-mono">
            <span className="text-[10px] uppercase font-bold text-rose-400">STOP LOSS (-1.0R)</span>
            <span className="text-base font-black text-rose-400 truncate my-1">
              {signal.stopLoss > 0 ? (
                <RollingNumber
                  value={signal.stopLoss}
                  format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false }}
                  duration={280}
                />
              ) : (
                "---"
              )}
            </span>
            <span className="text-[9.5px] text-rose-300 inline-flex items-baseline gap-1">
              {slPips > 0 ? (
                <>
                  <RollingNumber value={slPips} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} duration={260} />
                  <span>pips • Đệm ATR</span>
                </>
              ) : (
                "Đệm ATR chuẩn"
              )}
            </span>
          </div>

          {/* Take Profit 1 Card */}
          <div className="flex flex-col justify-between p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 font-mono">
            <span className="text-[10px] uppercase font-bold text-emerald-400 inline-flex items-baseline">
              <span className="sr-only">{`TAKE PROFIT 1 (+${signal.rrRatio.toFixed(1)}R)`}</span>
              <span aria-hidden="true" className="inline-flex items-baseline">
                <span>TAKE PROFIT 1 (+</span>
                <RollingNumber value={signal.rrRatio} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} duration={260} />
                <span>R)</span>
              </span>
            </span>
            <span className="text-base font-black text-emerald-400 truncate my-1">
              {signal.takeProfit1 > 0 ? (
                <RollingNumber
                  value={signal.takeProfit1}
                  format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false }}
                  duration={280}
                />
              ) : (
                "---"
              )}
            </span>
            <span className="text-[9.5px] text-emerald-300 inline-flex items-baseline gap-1">
              {tpPips > 0 ? (
                <>
                  <RollingNumber value={tpPips} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} duration={260} />
                  <span>pips (+</span>
                  <RollingNumber value={signal.riskUsd * signal.rrRatio} format={{ maximumFractionDigits: 0 }} duration={280} />
                  <span>$)</span>
                </>
              ) : (
                "Mục tiêu 1"
              )}
            </span>
          </div>

          {/* Risk:Reward Card */}
          <div className="flex flex-col justify-between p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 font-mono">
            <span className="text-[10px] uppercase font-bold text-amber-400">TỶ LỆ R:R</span>
            <span className="text-base font-black text-amber-400 truncate my-1 inline-flex items-baseline">
              <span className="sr-only">{`1:${signal.rrRatio > 0 ? signal.rrRatio.toFixed(1) : "0"}`}</span>
              <span aria-hidden="true" className="inline-flex items-baseline">
                <span>1:</span>
                {signal.rrRatio > 0 ? (
                  <RollingNumber value={signal.rrRatio} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} duration={260} />
                ) : (
                  "0"
                )}
              </span>
            </span>
            <span className="text-[9.5px] text-amber-300">
              {signal.rrRatio >= 2.0 ? "≥ 1:2.0 Chuẩn A+" : "< 1:2.0 Không đạt"}
            </span>
          </div>
        </div>

        {/* Take Profit 2 (Runner) Card if exists */}
        {signal.takeProfit2 > 0 && (
          <div className="flex items-center justify-between p-2 rounded-lg border border-emerald-500/40 bg-emerald-500/5 font-mono text-[11px]">
            <span className="font-bold text-emerald-400">TP2 (Runner / HTF Target):</span>
            <span className="font-black text-emerald-400">
              <RollingNumber
                value={signal.takeProfit2}
                format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false }}
                duration={280}
              />
            </span>
          </div>
        )}

        {/* Capital Management Matrix (Section 8.5) */}
        <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-muted/20 p-2.5 font-mono">
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-muted-foreground uppercase border-b border-border/40 pb-1.5">
            <DollarSignIcon className="size-3.5 text-emerald-400 shrink-0" />
            <span>QUẢN LÝ VỐN TÀI KHOẢN (SOP 8.5)</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex flex-col">
              <span className="text-[10px] text-muted-foreground">Số dư vốn (Balance)</span>
              <span className="font-black text-foreground">
                <RollingNumber
                  value={signal.accountBalance}
                  format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
                  duration={320}
                />
              </span>
            </div>

            <div className="flex flex-col">
              <span className="text-[10px] text-muted-foreground">Tỷ lệ rủi ro (%)</span>
              <span className="font-black text-primary inline-flex items-baseline gap-1">
                <span>{signal.riskPercent}% (</span>
                <RollingNumber
                  value={signal.riskUsd}
                  format={{ style: "currency", currency: "USD", maximumFractionDigits: 2 }}
                  duration={280}
                />
                <span>)</span>
              </span>
            </div>

            <div className="flex flex-col">
              <span className="text-[10px] text-muted-foreground">Khối lượng đề xuất</span>
              <span className="font-black text-emerald-400 text-sm inline-flex items-baseline gap-1">
                <span className="sr-only">{signal.lotSize > 0 ? `${signal.lotSize} Lot` : "0.00 Lot"}</span>
                <span aria-hidden="true" className="inline-flex items-baseline gap-1">
                  <RollingNumber
                    value={signal.lotSize > 0 ? signal.lotSize : 0}
                    format={{ minimumFractionDigits: 2, maximumFractionDigits: 3, useGrouping: false }}
                    duration={280}
                  />
                  <span>Lot</span>
                </span>
              </span>
            </div>

            <div className="flex flex-col">
              <span className="text-[10px] text-muted-foreground">Rủi ro tối đa/ngày</span>
              <span className="font-black text-rose-400 inline-flex items-baseline gap-1">
                <RollingNumber
                  value={signal.accountBalance * 0.02}
                  format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
                  duration={320}
                />
                <span>(Max 2%)</span>
              </span>
            </div>
          </div>
        </div>

        {/* Prop Firm Drawdown Compliance Note */}
        <div className="flex items-start gap-2 rounded-lg border border-border/50 bg-muted/20 p-2 text-[10.5px] text-muted-foreground leading-snug mt-auto">
          <ShieldCheckIcon className="size-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Tuân thủ nghiêm ngặt bảo toàn vốn Prop Firm: Daily DD &le; 5%, Max DD &le; 10%. Dừng giao dịch ngay nếu chạm 2R drawdown trong ngày.
          </span>
        </div>
      </div>

      {/* CỘT 3: BẢNG ĐIỂM 9 TIÊU CHÍ A+ GATEKEEPER (SCORECARD) */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-border/70 bg-card/40 p-3 backdrop-blur-sm">
        <div className="flex items-center justify-between border-b border-border/50 pb-2">
          <div className="flex items-center gap-2">
            <ShieldCheckIcon className="size-4 text-emerald-400 shrink-0" />
            <span className="font-mono text-xs font-black uppercase tracking-wider text-foreground">
              9 TIÊU CHÍ GATEKEEPER
            </span>
          </div>
          <span
            className={cn(
              "px-2 py-0.5 rounded font-mono text-[11px] font-bold border",
              signal.scorecard.totalScore >= 7
                ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-400"
                : "border-amber-500/50 bg-amber-500/20 text-amber-400"
            )}
          >
            {`${signal.scorecard.totalScore}/9 điểm (${signal.scorecard.grade})`}
          </span>
        </div>

        {/* Scorecard Status Card */}
        <div
          className={cn(
            "flex items-center justify-between p-2 rounded-lg border font-mono text-xs",
            signal.executable
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
              : "border-amber-500/40 bg-amber-500/10 text-amber-400"
          )}
        >
          <div className="flex items-center gap-1.5">
            {signal.executable ? (
              <CheckIcon className="size-4 shrink-0" />
            ) : (
              <InfoIcon className="size-4 shrink-0" />
            )}
            <span className="font-bold">
              {signal.executable
                ? "ĐẠT CHUẨN A+ (CHO PHÉP VÀO LỆNH)"
                : "CHƯA ĐẠT CHUẨN A+ (KIÊN NHẪN CHỜ)"}
            </span>
          </div>
          <span className="text-[10px] opacity-80">
            {signal.executable ? "Rủi ro: 0.5% - 1.0%" : "Bảo toàn vốn"}
          </span>
        </div>

        {/* 9-Point Criteria Checklist List */}
        <div className="flex flex-col gap-1.5 overflow-y-auto max-h-[300px] scrollbar-thin pr-1">
          {signal.scorecard.items && signal.scorecard.items.length > 0 ? (
            signal.scorecard.items.map((item, idx) => {
              const passed = item.score > 0;
              return (
                <div
                  key={idx}
                  className="flex items-start justify-between gap-2 p-1.5 rounded-lg border border-border/40 bg-muted/20 text-xs"
                >
                  <div className="flex items-start gap-1.5 min-w-0">
                    <span
                      className={cn(
                        "size-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[9px] font-bold font-mono",
                        passed
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                          : "bg-muted text-muted-foreground border border-border/50"
                      )}
                    >
                      {passed ? "✓" : "–"}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span
                        className={cn(
                          "font-semibold leading-tight",
                          passed ? "text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {item.nameVi || item.name}
                      </span>
                      {item.reasonVi && (
                        <span className="text-[10px] text-muted-foreground/80 mt-0.5 leading-tight">
                          {item.reasonVi}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={cn(
                      "font-mono font-bold text-xs shrink-0",
                      passed ? "text-emerald-400" : "text-muted-foreground"
                    )}
                  >
                    +{item.score}/{item.maxScore}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="text-center py-4 text-xs text-muted-foreground">
              Đang chờ dữ liệu scorecard từ engine...
            </div>
          )}
        </div>

        {/* Footer Guidance */}
        <div className="text-[10px] text-muted-foreground leading-tight mt-auto pt-1 border-t border-border/40">
          <span className="font-semibold text-foreground">Quy tắc lọc Section 9.2: </span>
          Grade A (&ge; 7đ) + R:R &ge; 2.0 = Vào lệnh. Grade B (5–6đ) = Bỏ qua lệnh. Grade C (&lt; 5đ) = Loại bỏ hoàn toàn.
        </div>
      </div>
    </div>
  );
});
