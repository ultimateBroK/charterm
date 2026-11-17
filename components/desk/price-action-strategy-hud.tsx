"use client";

import React, { useState, memo } from "react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  XIcon,
  CheckIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  DollarSignIcon,
  CrosshairIcon,
  SendIcon,
  TargetIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { UsePriceActionStrategyReturn } from "@/components/panels/terminal-canvas/use-price-action-strategy";
import type { TradingCandle } from "@/lib/charts/types";
import { getPipSize } from "@/lib/forex/instruments";
import type { PriceActionSignal } from "@/lib/signals/price-action-engine";
export interface PriceActionStrategyHudProps {
  strategy: UsePriceActionStrategyReturn;
  timeframe: string;
  symbol: string;
  decimals?: number;
  className?: string;
  onExecute?: (signal: PriceActionSignal) => void;
  isOpen?: boolean;
  onClose?: () => void;
  candles?: TradingCandle[];
}

export const PriceActionStrategyHud = memo(function PriceActionStrategyHud({
  strategy,
  timeframe,
  symbol,
  decimals = 2,
  className,
  onExecute,
  isOpen = true,
  onClose,
  candles,
}: PriceActionStrategyHudProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);

  const { isEnabled, signal, executionModel } = strategy;

  if (!isOpen || !isEnabled || !signal) {
    return null;
  }

  const isHtf = timeframe === "d1" || timeframe === "w1" || timeframe === "mn1";
  const hasNewsBlackout =
    signal.notesVi.some((n) => n.toLowerCase().includes("tin đỏ") || n.toLowerCase().includes("blackout")) ||
    signal.invalidationVi.toLowerCase().includes("tin");

  const handleOrderDispatch = () => {
    if (!signal.executable) {
      toast.warning("Lệnh chưa đủ điều kiện A+ (Score < 7 hoặc R:R < 2.0)", {
        description: "Tuân thủ nghiêm ngặt SOP 10.2 để bảo toàn vốn.",
      });
      return;
    }

    if (onExecute) {
      onExecute(signal);
    }

    toast.success(`Đã chuẩn bị lệnh MT5 Price Action 2026`, {
      description: `${signal.symbol} ${signal.stance.toUpperCase()} ${signal.lotSize} lot @ ${signal.entryPrice.toFixed(
        decimals
      )} | SL: ${signal.stopLoss.toFixed(decimals)} | TP1: ${signal.takeProfit1.toFixed(decimals)} (+${signal.rrRatio.toFixed(1)}R)`,
      duration: 5000,
    });
  };

  const handleEvaluateTrade = () => {
    const res = strategy.evaluateTrade();
    if (!res) {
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
  const pipSize = getPipSize(symbol);
  const tpPips = Math.abs(signal.takeProfit1 - signal.entryPrice) / pipSize;
  const slPips = Math.abs(signal.entryPrice - signal.stopLoss) / pipSize;

  // 1. Collapsed Mini Pill State
  if (collapsed) {
    return (
      <div
        className={cn(
          "pointer-events-auto absolute z-20 flex items-center gap-2 rounded-lg border border-border/60 bg-background/95 px-2.5 py-1.5 shadow-2xl backdrop-blur-md transition-all select-none animate-in fade-in duration-150",
          signal.stance === "buy"
            ? "border-emerald-500/50 shadow-emerald-950/30"
            : signal.stance === "sell"
              ? "border-rose-500/50 shadow-rose-950/30"
              : "border-border/60",
          className
        )}
      >
        <TargetIcon
          className={cn(
            "size-3.5",
            signal.stance === "buy"
              ? "text-emerald-400 fill-emerald-400/20"
              : signal.stance === "sell"
                ? "text-rose-400 fill-rose-400/20"
                : "text-muted-foreground"
          )}
        />
        <span className="font-mono text-[11px] font-bold text-foreground">
          PA 2026
        </span>
        <span
          className={cn(
            "rounded px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase",
            signal.stance === "buy"
              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
              : signal.stance === "sell"
                ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                : "bg-muted/40 text-muted-foreground"
          )}
        >
          {signal.stance.toUpperCase()}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground inline-flex items-baseline">
          <RollingNumber value={signal.scorecard.totalScore} format={{ maximumFractionDigits: 0 }} duration={260} />
          /9 ({signal.scorecard.grade})
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setCollapsed(false)}
          className="size-5 rounded text-muted-foreground hover:not-disabled:bg-muted/60 hover:not-disabled:text-foreground ml-0.5"
          title="Mở rộng Strategy Cockpit HUD"
        >
          <ChevronDownIcon className="size-3.5" />
        </Button>
      </div>
    );
  }

  // 2. Full Expanded Strategy Cockpit
  return (
    <div
      className={cn(
        "pointer-events-auto absolute z-20 flex flex-col gap-2 rounded-xl border border-border/70 bg-background/95 p-3 shadow-2xl backdrop-blur-xl transition-all duration-200 select-none w-[310px] sm:w-[335px] text-xs text-foreground font-sans",
        signal.stance === "buy"
          ? "border-emerald-500/40 shadow-emerald-950/20 ring-1 ring-emerald-500/20"
          : signal.stance === "sell"
            ? "border-rose-500/40 shadow-rose-950/20 ring-1 ring-rose-500/20"
            : "border-border/60",
        className
      )}
    >
      {/* A. Header Bar */}
      <div className="flex items-center justify-between border-b border-border/50 pb-2 gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <TargetIcon
            className={cn(
              "size-4 shrink-0",
              signal.stance === "buy"
                ? "text-emerald-400 fill-emerald-400/20"
                : signal.stance === "sell"
                  ? "text-rose-400 fill-rose-400/20"
                  : "text-muted-foreground"
            )}
          />
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-extrabold tracking-wider uppercase font-mono text-foreground">
              PA STRATEGY COCKPIT
            </span>
            <span className="text-[9.5px] font-mono text-muted-foreground truncate">
              {symbol} • {timeframe.toUpperCase()} • Model: {executionModel}
            </span>
          </div>
        </div>

        <ButtonGroup aria-label="HUD controls" className="shrink-0">
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={handleEvaluateTrade}
            className="size-6 text-cyan-400"
            title="Kiểm tra TP / SL tức thì"
            aria-label="Kiểm tra TP / SL tức thì"
          >
            <TargetIcon className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => setCollapsed(true)}
            className="size-6"
            title="Thu gọn HUD"
            aria-label="Thu gọn HUD"
          >
            <ChevronUpIcon className="size-3.5" />
          </Button>
          {onClose && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onClose}
              className="size-6"
              title="Đóng HUD"
              aria-label="Đóng HUD"
            >
              <XIcon className="size-3.5" />
            </Button>
          )}
        </ButtonGroup>
      </div>

      {/* B. Stance / Outcome & Grade Banner */}
      {signal.executionStatus === "in_profit" ? (
        <div className="flex flex-col gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/15 p-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="rounded px-2 py-0.5 font-mono text-xs font-black uppercase tracking-wide bg-emerald-500 text-slate-950 shadow-xs">
              ĐÃ CHỐT LỜI TP1 (+{signal.rrRatio.toFixed(1)}R)
            </span>
            <span className="rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold border border-emerald-500/50 bg-emerald-500/20 text-emerald-300">
              +{((signal.outcome?.pips ?? 0) > 0 ? (signal.outcome?.pips ?? 0) : tpPips).toFixed(1)} pips
            </span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono pt-0.5 border-t border-emerald-500/20 text-emerald-300/80">
            <span>TP1: <strong className="text-white font-bold">{signal.takeProfit1.toFixed(decimals)}</strong></span>
            <span className="text-emerald-400 font-bold">~+${(signal.riskUsd * signal.rrRatio).toFixed(1)} USD</span>
          </div>
          <div className="text-[11px] font-semibold text-foreground/90 mt-0.5 leading-snug">
            {signal.setupNameVi}
          </div>
        </div>
      ) : signal.executionStatus === "invalidated" ? (
        <div className="flex flex-col gap-1 rounded-lg border border-rose-500/50 bg-rose-500/15 p-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="rounded px-2 py-0.5 font-mono text-xs font-black uppercase tracking-wide bg-rose-500 text-white shadow-xs">
              ĐÃ CẮT LỖ SL (-1.0R)
            </span>
            <span className="rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold border border-rose-500/50 bg-rose-500/20 text-rose-300">
              {signal.outcome?.pips != null ? `${signal.outcome.pips.toFixed(1)} pips` : `-${slPips.toFixed(1)} pips`}
            </span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono pt-0.5 border-t border-rose-500/20 text-rose-300/80">
            <span>SL: <strong className="text-white font-bold">{signal.stopLoss.toFixed(decimals)}</strong></span>
            <span className="text-rose-400 font-bold">{`-$${signal.riskUsd.toFixed(1)} USD`}</span>
          </div>
          <div className="text-[11px] font-semibold text-foreground/90 mt-0.5 leading-snug">
            {signal.invalidationVi || signal.setupNameVi}
          </div>
        </div>
      ) : signal.executionStatus === "chased" ? (
        <div className="flex flex-col gap-1 rounded-lg border border-amber-500/50 bg-amber-500/15 p-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="rounded px-2 py-0.5 font-mono text-xs font-black uppercase tracking-wide bg-amber-500 text-slate-950 shadow-xs">
              BỎ LỠ (CHASED)
            </span>
            <span className="rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold border border-amber-500/50 bg-amber-500/20 text-amber-300">
              &gt; 65% tới TP1
            </span>
          </div>
          <div className="text-[10px] text-amber-300/90 leading-tight">
            Giá đã chạy quá 65% tới TP1. Kiên nhẫn chờ setup tiếp theo per SOP 7.1.
          </div>
          <div className="text-[11px] font-semibold text-foreground/90 mt-0.5 leading-snug">
            {signal.setupNameVi}
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-col gap-1 rounded-lg border p-2",
            signal.stance === "buy"
              ? "border-emerald-500/30 bg-emerald-500/10"
              : signal.stance === "sell"
                ? "border-rose-500/30 bg-rose-500/10"
                : "border-border/50 bg-muted/20"
          )}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "rounded px-2 py-0.5 font-mono text-xs font-black uppercase tracking-wide",
                  signal.stance === "buy"
                    ? "bg-emerald-500 text-slate-950 font-bold shadow-xs"
                    : signal.stance === "sell"
                      ? "bg-rose-500 text-white font-bold shadow-xs"
                      : "bg-muted text-muted-foreground"
                )}
              >
                {signal.stance === "buy" ? "MUA (BUY)" : signal.stance === "sell" ? "BÁN (SELL)" : "CHỜ (WAIT)"}
              </span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold border",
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

            <div className="text-[10px] font-mono font-semibold text-muted-foreground">
              {signal.executable ? (
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <CheckIcon className="size-3" /> Đạt chuẩn A+
                </span>
              ) : (
                <span className="text-amber-400">Chờ chuẩn A+</span>
              )}
            </div>
          </div>

          {signal.executionStatus === "in_zone" && (
            <div className="text-[10px] font-mono font-bold text-emerald-400">
              Đang trong vùng kích hoạt lệnh
            </div>
          )}
          {signal.executionStatus === "pending" && (
            <div className="text-[10px] font-mono font-bold text-amber-400">
              Đang chờ hồi về Limit/Retest
            </div>
          )}

          {/* Setup Title */}
          <div className="text-[11px] font-semibold text-foreground/90 mt-0.5 leading-snug">
            {signal.setupNameVi}
          </div>
        </div>
      )}

      {/* C. Advisories & Contingency Warnings */}
      {isHtf && (
        <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[10.5px] text-amber-300 leading-tight">
          <AlertTriangleIcon className="size-3.5 shrink-0 mt-0.5 text-amber-400" />
          <span>
            Khung {timeframe.toUpperCase()} là HTF. Khuyến nghị chuyển sang M15/M5 để tìm điểm vào lệnh theo Section 3.4.
          </span>
        </div>
      )}

      {hasNewsBlackout && (
        <div className="flex items-start gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-[10.5px] text-rose-300 leading-tight">
          <ShieldAlertIcon className="size-3.5 shrink-0 mt-0.5 text-rose-400" />
          <span>
            Tin tức đỏ tác động cao trong vòng 30 phút. Bắt buộc bảo toàn vốn theo Section 5.3 & 9.2.
          </span>
        </div>
      )}

      {/* D. Level Matrix (Entry, SL, TP1, R:R) */}
      <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-border/50 bg-muted/20 p-2 font-mono text-center">
        <div className="flex flex-col">
          <span className="text-[9px] uppercase font-bold text-muted-foreground">ENTRY</span>
          <span className="text-[11px] font-extrabold text-blue-400 truncate">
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
          <span className="text-[8.5px] text-muted-foreground/80">Giá vào</span>
        </div>

        <div className="flex flex-col border-l border-border/40 pl-1">
          <span className="text-[9px] uppercase font-bold text-rose-400">STOP LOSS</span>
          <span className="text-[11px] font-extrabold text-rose-400 truncate">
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
          <span className="text-[8.5px] text-rose-400/80">-1.0R</span>
        </div>

        <div className="flex flex-col border-l border-border/40 pl-1">
          <span className="text-[9px] uppercase font-bold text-emerald-400">TP 1</span>
          <span className="text-[11px] font-extrabold text-emerald-400 truncate">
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
          <span className="text-[8.5px] text-emerald-400/80 inline-flex items-baseline justify-center">
            +
            <RollingNumber value={signal.rrRatio} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} duration={260} />
            R
          </span>
        </div>

        <div className="flex flex-col border-l border-border/40 pl-1">
          <span className="text-[9px] uppercase font-bold text-amber-400">TỶ LỆ R:R</span>
          <span className="text-[11px] font-extrabold text-amber-400 truncate inline-flex items-baseline justify-center">
            1:
            {signal.rrRatio > 0 ? (
              <RollingNumber value={signal.rrRatio} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} duration={260} />
            ) : (
              "0"
            )}
          </span>
          <span className="text-[8.5px] text-amber-400/80">
            {signal.rrRatio >= 2.0 ? "≥ 1:2 Đạt" : "< 1:2"}
          </span>
        </div>
      </div>

      {/* E. Capital Management (Section 8.5) */}
      <div className="flex items-center justify-between rounded-lg border border-border/50 bg-muted/30 px-2.5 py-1.5 text-[10.5px] font-mono">
        <div className="flex items-center gap-1 text-muted-foreground">
          <DollarSignIcon className="size-3 text-emerald-400 shrink-0" />
          <span className="inline-flex items-baseline gap-0.5">
            <span>Vốn:</span>
            <RollingNumber
              value={signal.accountBalance}
              format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
              duration={320}
            />
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-muted-foreground inline-flex items-baseline gap-0.5">
            <span>Rủi ro:</span>
            <RollingNumber
              value={signal.riskUsd}
              format={{ style: "currency", currency: "USD", maximumFractionDigits: 2 }}
              duration={300}
            />
            <span>({signal.riskPercent}%)</span>
          </span>
          <span className="text-primary bg-primary/10 border border-primary/30 px-1.5 py-0.2 rounded font-extrabold inline-flex items-baseline gap-0.5">
            <RollingNumber
              value={signal.lotSize > 0 ? signal.lotSize : 0}
              format={{ minimumFractionDigits: 2, maximumFractionDigits: 3, useGrouping: false }}
              duration={280}
            />
            <span>Lot</span>
          </span>
        </div>
      </div>

      {/* Invalidation note */}
      {signal.invalidationVi && (
        <div className="text-[10px] text-muted-foreground italic px-1 leading-snug">
          <span className="font-semibold text-rose-400/90 not-italic">Hủy setup: </span>
          {signal.invalidationVi}
        </div>
      )}

      {/* F. 9-Point Scorecard Accordion */}
      <div className="border border-border/50 rounded-lg overflow-hidden bg-background/50">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowChecklist((v) => !v)}
          className="w-full h-auto justify-between rounded-none px-2.5 py-1.5 bg-muted/30 hover:not-disabled:bg-muted/50 text-[10.5px] font-mono font-semibold"
        >
          <span className="flex items-center gap-1.5">
            <CrosshairIcon className="size-3 text-primary" />
            <span>9 Tiêu chí A+ Gatekeeper ({signal.scorecard.totalScore}/9đ)</span>
          </span>
          {showChecklist ? (
            <ChevronUpIcon className="size-3 text-muted-foreground" />
          ) : (
            <ChevronDownIcon className="size-3 text-muted-foreground" />
          )}
        </Button>

        {showChecklist && (
          <div className="p-2 flex flex-col gap-1 text-[10px] border-t border-border/40 max-h-48 overflow-y-auto scrollbar-thin">
            {signal.scorecard.items && signal.scorecard.items.length > 0 ? (
              signal.scorecard.items.map((item, idx) => {
                const passed = item.score > 0;
                return (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-1.5 py-0.5 border-b border-border/30 last:border-0"
                  >
                    <div className="flex items-start gap-1 min-w-0">
                      <span
                        className={cn(
                          "size-3 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[8px] font-bold",
                          passed ? "bg-emerald-500/20 text-emerald-400" : "bg-muted text-muted-foreground"
                        )}
                      >
                        {passed ? "✓" : "–"}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className={cn("font-medium", passed ? "text-foreground" : "text-muted-foreground")}>
                          {item.nameVi || item.name}
                        </span>
                        {item.reasonVi && (
                          <span className="text-[9px] text-muted-foreground truncate">
                            {item.reasonVi}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "font-mono font-bold shrink-0",
                        passed ? "text-emerald-400" : "text-muted-foreground"
                      )}
                    >
                      +{item.score}/{item.maxScore}
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="text-muted-foreground text-center py-1">
                Chưa có dữ liệu tiêu chí chi tiết.
              </div>
            )}
          </div>
        )}
      </div>

      {/* G. 1-Click MT5 Dispatch Button */}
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
            : "Chưa đủ điều kiện vào lệnh (Cần A+ ≥ 7đ)"}
        </span>
      </Button>
    </div>
  );
});
