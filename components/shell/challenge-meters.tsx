"use client";

import { AlertOctagonIcon, AlertTriangleIcon, LockIcon, ShieldCheckIcon } from "lucide-react";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { cn } from "@/lib/utils";

type ChallengeMetersProps = {
  risk: RiskGuardCalculation | null;
  className?: string;
};

/**
 * Ring tiến độ target + thanh khiên ngày (Daily Buffer) và khiên tổng
 * (Max Drawdown) — từ calculateRiskGuard(), không tự tính.
 * Chỉ hiển thị an toàn, không vẽ lên chart.
 */
export function ChallengeMeters({ risk, className }: ChallengeMetersProps) {
  if (!risk) return null;

  // Engine đã tính sẵn progress/buffer — widget chỉ hiển thị, không tự tính.
  const targetPct = Math.min(
    100,
    Math.max(0, risk.profitTarget.progressPercent),
  );

  const dailyUsedPct = Math.min(
    100,
    Math.max(0, 100 - risk.daily.bufferPercent),
  );

  const maxDdUsedPct = Math.min(
    100,
    Math.max(0, 100 - risk.maxDrawdown.bufferPercent),
  );

  const fmtMoney = (n: number) =>
    `$${Math.round(Math.abs(n)).toLocaleString()}`;

  return (
    <div
      className={cn(
        "flex flex-col gap-2 p-2.5 rounded-lg border border-border/60 bg-card/60 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
        className
      )}
    >
      <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
        <span>Thách Thức Quỹ</span>
        <span
          className={cn(
            "font-mono font-semibold",
            risk.overallStatus === "safe"
              ? "text-bull"
              : risk.overallStatus === "warning"
                ? "text-warn"
                : "text-bear",
          )}
        >
          {risk.overallStatus === "safe"
            ? "AN TOÀN"
            : risk.overallStatus === "warning"
              ? "CẢNH BÁO"
              : "NGUY HIỂM"}
        </span>
      </div>

      {/* Target ring with Luminous Halo */}
      <div className="flex items-center gap-2 p-1.5 rounded-lg bg-muted/20 border border-border/30">
        <div
          className="relative size-11 shrink-0"
          role="progressbar"
          aria-label="Tiến độ mục tiêu lợi nhuận"
          aria-valuenow={Math.round(targetPct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <svg viewBox="0 0 40 40" className="size-11 -rotate-90">
            <circle
              cx="20" cy="20" r="16" fill="none"
              className="stroke-border/60" strokeWidth="3.5"
            />
            <circle
              cx="20" cy="20" r="16" fill="none"
              className="stroke-primary filter drop-shadow-[0_0_4px_var(--primary)]"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={`${(targetPct / 100) * 100.5} 100.5`}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[9.5px] font-bold text-primary">
            {Math.round(targetPct)}%
          </span>
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-[11px] text-foreground font-semibold truncate">
            Mục tiêu: {fmtMoney(risk.profitTarget.targetAmount)}
          </span>
          <span className="text-[9.5px] text-muted-foreground font-mono">
            Vốn hiện tại: {fmtMoney(risk.currentEquity)}
          </span>
        </div>
      </div>

      {/* 1. Daily buffer liquid tube gauge */}
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-muted-foreground">Khiên ngày (Buffer)</span>
          <span className="font-mono text-foreground font-semibold tabular-nums">
            {fmtMoney(Math.max(0, risk.todayPnl))} / {fmtMoney(risk.daily.limitAmount)}
          </span>
        </div>
        <div className="h-2 rounded-full bg-muted/70 p-0.5 border border-border/40 shadow-inner overflow-hidden relative">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              dailyUsedPct < 50
                ? "bg-gradient-to-r from-emerald-500 to-primary shadow-[0_0_8px_rgba(0,223,129,0.5)]"
                : dailyUsedPct < 80
                  ? "bg-gradient-to-r from-amber-500 to-yellow-400 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
                  : "bg-gradient-to-r from-rose-600 to-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]"
            )}
            style={{ width: `${dailyUsedPct}%` }}
          />
        </div>
      </div>

      {/* 2. Max drawdown liquid tube gauge */}
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-muted-foreground">Khiên tổng (Max DD)</span>
          <span className="font-mono text-foreground font-semibold tabular-nums">
            {fmtMoney(risk.maxDrawdown.limitAmount)}
          </span>
        </div>
        <div className="h-2 rounded-full bg-muted/70 p-0.5 border border-border/40 shadow-inner overflow-hidden relative">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              maxDdUsedPct < 50
                ? "bg-gradient-to-r from-emerald-500 to-primary shadow-[0_0_8px_rgba(0,223,129,0.5)]"
                : maxDdUsedPct < 80
                  ? "bg-gradient-to-r from-amber-500 to-yellow-400 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
                  : "bg-gradient-to-r from-rose-600 to-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]"
            )}
            style={{ width: `${maxDdUsedPct}%` }}
          />
        </div>
      </div>

      {/* 3. Daily Loss Hard Stop Badge (Luật 2 lệnh thua / dừng ngày - Mục 9.6) */}
      {dailyUsedPct >= 75 ? (
        <div className="liquid-glass-card-grade-c p-2 rounded-lg flex items-center gap-2 text-rose-900 dark:text-rose-300 font-mono text-[10.5px]">
          <LockIcon className="size-3.5 text-rose-700 dark:text-rose-400 shrink-0" />
          <span className="font-bold">KHÓA LỆNH NGÀY: Chạm giới hạn lỗ (Mục 9.6)</span>
        </div>
      ) : (
        <div className="liquid-glass-chip px-2 py-1 rounded-lg flex items-center justify-between text-[10px] font-mono">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <ShieldCheckIcon className="size-3 text-primary shrink-0" />
            <span>Kỷ luật: 2 lỗ dừng ngày</span>
          </div>
          <span className="text-primary font-bold">2/2 R Còn Lại</span>
        </div>
      )}

      {/* 4. DCA Warning Card (Mục 8.7 Playbook) */}
      <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 flex flex-col gap-0.5 text-[9.5px]">
        <div className="flex items-center gap-1.5 text-amber-900 dark:text-amber-300 font-semibold uppercase tracking-tight">
          <AlertOctagonIcon className="size-3 text-amber-500 dark:text-amber-400 shrink-0" />
          <span>Cảnh Báo DCA (Mục 8.7)</span>
        </div>
        <p className="text-amber-950/90 dark:text-amber-200/80 leading-snug">
          Cấm nhồi lệnh khi giá đi ngược. Nhồi 3–5 lần biến risk 0.5% thành 4.5%–10% tài khoản.
        </p>
      </div>
    </div>
  );
}
