"use client";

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
        "flex flex-col gap-2 p-2.5 rounded-lg border border-border/50 bg-muted/20",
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

      {/* Target ring */}
      <div className="flex items-center gap-2.5">
        <div
          className="relative size-10 shrink-0"
          role="progressbar"
          aria-label="Tiến độ mục tiêu lợi nhuận"
          aria-valuenow={Math.round(targetPct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <svg viewBox="0 0 40 40" className="size-10 -rotate-90">
            <circle
              cx="20" cy="20" r="16" fill="none"
              className="stroke-border" strokeWidth="4"
            />
            <circle
              cx="20" cy="20" r="16" fill="none"
              className="stroke-primary" strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={`${(targetPct / 100) * 100.5} 100.5`}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] font-bold text-primary">
            {Math.round(targetPct)}%
          </span>
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-[11px] text-foreground font-semibold truncate">
            Mục tiêu: {fmtMoney(risk.profitTarget.targetAmount)}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            Equity {fmtMoney(risk.currentEquity)}
          </span>
        </div>
      </div>

      {/* Daily buffer bar */}
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-muted-foreground">Khiên ngày</span>
          <span className="font-mono text-foreground/80">
            {fmtMoney(Math.max(0, risk.todayPnl))} / {fmtMoney(risk.daily.limitAmount)}
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full",
              dailyUsedPct < 50
                ? "bg-bull"
                : dailyUsedPct < 80
                  ? "bg-warn"
                  : "bg-bear",
            )}
            style={{ width: `${dailyUsedPct}%` }}
          />
        </div>
      </div>

      {/* Max drawdown bar */}
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-muted-foreground">Khiên tổng (Max DD)</span>
          <span className="font-mono text-foreground/80">
            {fmtMoney(risk.maxDrawdown.limitAmount)}
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full",
              maxDdUsedPct < 50
                ? "bg-bull"
                : maxDdUsedPct < 80
                  ? "bg-warn"
                  : "bg-bear",
            )}
            style={{ width: `${maxDdUsedPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
