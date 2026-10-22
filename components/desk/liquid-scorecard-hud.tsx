"use client";

import {
  CheckCircle2Icon,
  AlertTriangleIcon,
  XCircleIcon,
  ShieldCheckIcon,
  SparklesIcon,
  LockIcon,
  BookOpenIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  HelpCircleIcon,
} from "lucide-react";
import type { PriceActionScorecardResult } from "@/lib/forex/price-action-scorecard";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type LiquidScorecardHudProps = {
  scorecard: PriceActionScorecardResult;
  symbol: string;
  timeframe?: string;
  className?: string;
  compact?: boolean;
};

export function LiquidScorecardHud({
  scorecard,
  symbol,
  timeframe = "H1",
  className,
  compact = false,
}: LiquidScorecardHudProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const {
    totalScore,
    maxPossibleScore,
    grade,
    direction = "wait",
    setupName,
    entryPrice,
    stopLoss,
    takeProfit,
    riskRewardRatio,
    htfTimeframe,
    htfBias,
    items,
    actionVi,
    actionEn,
  } = scorecard;
  const pct = Math.round((totalScore / maxPossibleScore) * 100);

  const isBuy = direction === "buy";
  const isSell = direction === "sell";
  const isWait = direction === "wait";

  return (
    <div
      className={cn(
        "liquid-glass-panel rounded-xl p-3.5 flex flex-col gap-3 text-xs select-none",
        className
      )}
    >
      {/* 1. Header with Grade Badge and Total Score */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/50">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={cn(
              "flex items-center justify-center size-7 rounded-lg font-mono font-black text-sm shrink-0",
              grade === "A"
                ? "bg-primary text-primary-foreground shadow-[0_0_12px_var(--primary)]"
                : grade === "B"
                  ? "bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-500/40"
                  : "bg-destructive/20 text-destructive border border-destructive/40"
            )}
          >
            {grade}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-foreground text-[13px] tracking-tight truncate">
              {isVi
                ? `${symbol} · ${timeframe.toUpperCase()} — Bảng Điểm 9 Tiêu Chí`
                : `${symbol} · ${timeframe.toUpperCase()} — 9-Point Scorecard`}
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">
              {isVi
                ? "Cẩm nang Price Action 2026 (Mục 9.2 & 10.2)"
                : "Price Action Playbook (Rule 9.2 & 10.2)"}
            </span>
          </div>
        </div>

        {/* Score pill */}
        <div
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono font-bold text-xs shrink-0 border",
            grade === "A"
              ? "bg-primary/15 text-primary border-primary/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
              : grade === "B"
                ? "bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-500/40"
                : "bg-destructive/10 text-destructive border-destructive/30"
          )}
        >
          <span>{totalScore}/{maxPossibleScore} {isVi ? "điểm" : "pts"}</span>
          <span className="text-[10px] opacity-75">({pct}%)</span>
        </div>
      </div>

      {/* 2. Explicit Signal & Trade Direction Pill */}
      <div
        className={cn(
          "p-2.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all",
          isBuy
            ? "bg-bull/15 border-bull/35 text-bull"
            : isSell
              ? "bg-bear/15 border-bear/35 text-bear"
              : "bg-muted/40 border-border/50 text-muted-foreground"
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={cn(
              "size-6 rounded-md flex items-center justify-center shrink-0 font-bold",
              isBuy
                ? "bg-bull text-white"
                : isSell
                  ? "bg-bear text-white"
                  : "bg-muted text-foreground"
            )}
          >
            {isBuy ? (
              <TrendingUpIcon className="size-3.5" />
            ) : isSell ? (
              <TrendingDownIcon className="size-3.5" />
            ) : (
              <HelpCircleIcon className="size-3.5" />
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-black text-xs uppercase tracking-wide">
                {isBuy
                  ? (isVi ? "▲ TÍN HIỆU: MUA (BUY)" : "▲ SIGNAL: BUY")
                  : isSell
                    ? (isVi ? "▼ TÍN HIỆU: BÁN (SELL)" : "▼ SIGNAL: SELL")
                    : (isVi ? "◆ TRẠNG THÁI: CHỜ ĐỢI (WAIT)" : "◆ STATUS: STAND ASIDE (WAIT)")}
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold border border-current/30">
                {grade === "A"
                  ? (isVi ? "ĐỦ CHUẨN A+ VÀO LỆNH" : "QUALIFIED A+ SETUP")
                  : grade === "B"
                    ? (isVi ? "B-TRADE: BẮT BUỘC BỎ QUA" : "B-TRADE: MANDATORY SKIP")
                    : (isVi ? "DƯỚI CHUẨN: KHÓA LỆNH" : "BELOW STANDARD: LOCKOUT")}
              </span>
            </div>
            <span className="text-[11px] opacity-90 truncate font-medium">
              {setupName || (isWait ? (isVi ? "Thị trường đi ngang / Chưa có cấu trúc rõ ràng" : "Choppy market / No clear structure") : `${direction.toUpperCase()} Price Action Setup`)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center font-mono text-[11px] shrink-0">
          {htfTimeframe && (
            <span className="px-2 py-0.5 rounded bg-background/50 border border-border/50 text-foreground/80">
              HTF {htfTimeframe.toUpperCase()}: <strong className="uppercase">{htfBias || "Neutral"}</strong>
            </span>
          )}
        </div>
      </div>

      {/* 2b. Execution Parameters Box (Entry, SL, TP, R:R) */}
      {!isWait && (entryPrice || stopLoss || takeProfit) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-card/60 border border-border/40 font-mono text-xs">
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground uppercase font-sans">{isVi ? "Giá Vào Lệnh" : "Entry Price"}</span>
            <span className="font-bold text-foreground">
              {entryPrice ? `@${entryPrice}` : (isVi ? "Giá thị trường" : "Market Price")}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-bear uppercase font-sans font-semibold">{isVi ? "Cắt Lỗ (SL)" : "Stop Loss (SL)"}</span>
            <span className="font-bold text-bear">
              {stopLoss ? stopLoss : "—"}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-bull uppercase font-sans font-semibold">{isVi ? "Chốt Lời (TP)" : "Take Profit (TP)"}</span>
            <span className="font-bold text-bull">
              {takeProfit ? takeProfit : "—"}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground uppercase font-sans">{isVi ? "Tỉ Lệ R:R" : "Risk:Reward"}</span>
            <span className="font-bold text-foreground">
              {riskRewardRatio ? `${riskRewardRatio.toFixed(1)}R` : "≥ 2.0R"}
            </span>
          </div>
        </div>
      )}

      {/* 2c. Actionable Verdict Banner */}
      <div
        className={cn(
          "p-2.5 rounded-lg border flex items-center justify-between gap-2.5 transition-all text-xs",
          grade === "A"
            ? "liquid-glass-card-grade-a text-primary"
            : grade === "B"
              ? "liquid-glass-card-grade-b text-amber-950 dark:text-amber-200 border-amber-500/40"
              : "liquid-glass-card-grade-c text-rose-950 dark:text-rose-300"
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          {grade === "A" ? (
            <ShieldCheckIcon className="size-4 text-primary shrink-0" />
          ) : grade === "B" ? (
            <BookOpenIcon className="size-4 text-amber-400 shrink-0" />
          ) : (
            <LockIcon className="size-4 text-rose-400 shrink-0" />
          )}
          <span className="font-semibold text-[11px] leading-tight">
            {isVi ? actionVi : (actionEn || actionVi)}
          </span>
        </div>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded uppercase font-bold shrink-0 bg-background/40 border border-border/50">
          {grade === "A" ? (isVi ? "VÀO LỆNH" : "EXECUTE") : grade === "B" ? (isVi ? "BỎ QUA" : "SKIP") : (isVi ? "KHÓA LỆNH" : "LOCKOUT")}
        </span>
      </div>

      {/* 3. Detailed 7 Criteria List */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold px-1">
          <span>{isVi ? "Giải Phẫu Tiêu Chí (Playbook 9.2)" : "Criteria Breakdown (Playbook 9.2)"}</span>
          <span>{isVi ? "Điểm Số" : "Score"}</span>
        </div>

        <div className={cn("grid gap-1.5", compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2")}>
          {items.map((it) => {
            const isFull = it.score >= it.maxScore;
            const isPartial = it.score > 0 && it.score < it.maxScore;
            return (
              <div
                key={it.id}
                className="flex items-start justify-between gap-2 p-2 rounded-lg bg-card/60 border border-border/40 hover:border-border/70 transition-colors"
              >
                <div className="flex items-start gap-1.5 min-w-0">
                  {isFull ? (
                    <CheckCircle2Icon className="size-3.5 text-primary shrink-0 mt-0.5" />
                  ) : isPartial ? (
                    <AlertTriangleIcon className="size-3.5 text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircleIcon className="size-3.5 text-muted-foreground/60 shrink-0 mt-0.5" />
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-foreground text-[11px] truncate">
                      {isVi ? it.nameVi : it.name}
                    </span>
                    <span className="text-[10px] text-muted-foreground line-clamp-2 leading-tight">
                      {isVi ? it.reasonVi : it.reason}
                    </span>
                  </div>
                </div>

                <span
                  className={cn(
                    "font-mono font-bold text-[11px] shrink-0 px-1.5 py-0.5 rounded",
                    isFull
                      ? "text-primary bg-primary/10 border border-primary/25"
                      : isPartial
                        ? "text-amber-900 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30"
                        : "text-muted-foreground bg-muted/40 border border-border/30"
                  )}
                >
                  {it.score}/{it.maxScore}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Playbook Discipline Footer */}
      <div className="pt-2 border-t border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <SparklesIcon className="size-3 text-primary shrink-0" />
          <span>{isVi ? "Luật: Chỉ vào lệnh khi ≥ 7/9 điểm. 5–6 điểm ghi nhật ký là B trade đã bỏ." : "Rule: Execute only when ≥ 7/9 points. 5-6 points logged as skipped B trade."}</span>
        </div>
        <span className="font-mono text-foreground/80 font-semibold shrink-0">
          {isVi ? "Quy tắc 2 lỗ dừng ngày" : "Daily 2-loss stop rule"}
        </span>
      </div>
    </div>
  );
}
