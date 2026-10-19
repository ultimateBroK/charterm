"use client";

import {
  CheckCircle2Icon,
  AlertTriangleIcon,
  XCircleIcon,
  ShieldCheckIcon,
  SparklesIcon,
  LockIcon,
  BookOpenIcon,
} from "lucide-react";
import type { PriceActionScorecardResult } from "@/lib/forex/price-action-scorecard";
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
  const { totalScore, maxPossibleScore, grade, executable, items, actionVi } = scorecard;
  const pct = Math.round((totalScore / maxPossibleScore) * 100);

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
              {symbol} · {timeframe.toUpperCase()} — Bảng Điểm 9 Tiêu Chí
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">
              Cẩm nang Price Action 2026 (Mục 9.2 & 10.2)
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
          <span>{totalScore}/{maxPossibleScore} điểm</span>
          <span className="text-[10px] opacity-75">({pct}%)</span>
        </div>
      </div>

      {/* 2. Interactive Execution Verdict Banner */}
      <div
        className={cn(
          "p-2.5 rounded-lg border flex items-center justify-between gap-2.5 transition-all",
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
          <span className="font-semibold text-[11.5px] leading-tight">
            {grade === "A"
              ? "Kế Hoạch A+ Đạt Chuẩn — Sizing 0.5% (Tối Đa 1.0%) — R:R ≥ 2.0"
              : grade === "B"
                ? "Lệnh B Trade — Bắt Buộc Bỏ Qua & Ghi Nhật Ký (Hành Động Đúng)"
                : "Lệnh Dưới Tiêu Chuẩn (< 5đ) — Khóa Lệnh Cứng — Đóng Biểu Đồ"}
          </span>
        </div>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded uppercase font-bold shrink-0 bg-background/40 border border-border/50">
          {grade === "A" ? "Execute" : grade === "B" ? "Pass & Log" : "Lockout"}
        </span>
      </div>

      {/* 3. Detailed 7 Criteria List */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold px-1">
          <span>Giải Phẫu Tiêu Chí (Playbook 9.2)</span>
          <span>Điểm Số</span>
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
                      {it.nameVi}
                    </span>
                    <span className="text-[10px] text-muted-foreground line-clamp-2 leading-tight">
                      {it.reasonVi}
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
          <span>Luật: Chỉ vào lệnh khi ≥ 7/9 điểm. 5–6 điểm ghi nhật ký là B trade đã bỏ.</span>
        </div>
        <span className="font-mono text-foreground/80 font-semibold shrink-0">
          Quy tắc 2 lỗ dừng ngày
        </span>
      </div>
    </div>
  );
}
