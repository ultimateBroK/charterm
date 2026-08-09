"use client";

import { ShieldCheckIcon, AlertTriangleIcon, ActivityIcon, ZapIcon, LockIcon } from "lucide-react";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type PropRiskCardProps = {
  account: Mt5AccountSummary;
  dailyMaxDrawdownPercent?: number; // e.g. 5.0%
  overallMaxDrawdownPercent?: number; // e.g. 10.0%
};

export function PropRiskCard({
  account,
  dailyMaxDrawdownPercent = 5.0,
  overallMaxDrawdownPercent = 10.0,
}: PropRiskCardProps) {
  const { t } = useI18n();
  const m = t.mt5Monitor;

  const initialBalance = account.initialBalance || 50000;
  const currentEquity = account.equity;

  // Total Account PnL percentage relative to initial balance
  const totalDrawdownDollar = initialBalance - currentEquity;
  const totalDrawdownPercent = (totalDrawdownDollar / initialBalance) * 100;

  // Allowed overall loss dollar limit (e.g. 10% of $50,000 = $5,000)
  const maxOverallAllowedLossDollar = (initialBalance * overallMaxDrawdownPercent) / 100;
  const remainingOverallBufferDollar = Math.max(0, maxOverallAllowedLossDollar - Math.max(0, totalDrawdownDollar));
  const overallUsedPercent = Math.min(100, Math.max(0, (totalDrawdownDollar / maxOverallAllowedLossDollar) * 100));

  // Allowed daily loss dollar limit (e.g. 5% of initial balance = $2,500)
  const maxDailyAllowedLossDollar = (initialBalance * dailyMaxDrawdownPercent) / 100;
  const dailyLossDollar = Math.max(0, (account.dailyStartingEquity || initialBalance) - currentEquity);
  const remainingDailyBufferDollar = Math.max(0, maxDailyAllowedLossDollar - dailyLossDollar);
  const dailyUsedPercent = Math.min(100, Math.max(0, (dailyLossDollar / maxDailyAllowedLossDollar) * 100));

  const isSafe = overallUsedPercent < 50 && dailyUsedPercent < 50;
  const isWarning = (overallUsedPercent >= 50 && overallUsedPercent < 80) || (dailyUsedPercent >= 50 && dailyUsedPercent < 80);
  const isDanger = overallUsedPercent >= 80 || dailyUsedPercent >= 80;

  return (
    <div className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs space-y-5">
      {/* Header Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border/40">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "rounded-xl p-2.5",
              isSafe ? "bg-emerald-500/10 text-emerald-500" : isWarning ? "bg-amber-500/10 text-amber-500" : "bg-rose-500/10 text-rose-500"
            )}
          >
            {isSafe ? <ShieldCheckIcon className="size-5" /> : <AlertTriangleIcon className="size-5" />}
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              {m.tabPropShield}
              <span className="text-[10px] uppercase px-2 py-0.5 rounded-full font-bold bg-primary/10 text-primary border border-primary/20">
                100% Passive Read-Only
              </span>
            </h3>
            <p className="text-xs text-muted-foreground">
              Theo dõi hạn mức sụt giảm tài khoản (Drawdown Safeguard) để bảo vệ tài khoản quỹ của bạn.
            </p>
          </div>
        </div>

        {/* Safety Badge */}
        <div
          className={cn(
            "px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0 self-start sm:self-center",
            isSafe
              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-500"
              : isWarning
              ? "bg-amber-500/10 border-amber-500/25 text-amber-500"
              : "bg-rose-500/10 border-rose-500/25 text-rose-500"
          )}
        >
          <span className="size-2 rounded-full bg-current animate-pulse" />
          <span>
            {isSafe ? "TÀI KHOẢN AN TOÀN" : isWarning ? "CẢNH BÁO SỤT GIẢM (WARNING)" : "NGUY HIỂM BREACH PHẠM QUY"}
          </span>
        </div>
      </div>

      {/* Drawdown Progress Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Daily Max Drawdown Monitor */}
        <div className="rounded-xl border border-border/40 bg-muted/20 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <ZapIcon className="size-3.5 text-amber-500" />
              {m.dailyDrawdownLimit} ({dailyMaxDrawdownPercent}%)
            </span>
            <span className="font-bold text-foreground">
              -${dailyLossDollar.toFixed(2)} / -${maxDailyAllowedLossDollar.toFixed(2)}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="h-2.5 w-full rounded-full bg-muted/60 overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                dailyUsedPercent < 50
                  ? "bg-emerald-500"
                  : dailyUsedPercent < 80
                  ? "bg-amber-500"
                  : "bg-rose-500"
              )}
              style={{ width: `${dailyUsedPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{m.drawdownRemaining}:</span>
            <span className="font-bold text-emerald-500">${remainingDailyBufferDollar.toFixed(2)}</span>
          </div>
        </div>

        {/* 2. Overall Max Drawdown Monitor */}
        <div className="rounded-xl border border-border/40 bg-muted/20 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <LockIcon className="size-3.5 text-rose-500" />
              {m.maxDrawdownLimit} ({overallMaxDrawdownPercent}%)
            </span>
            <span className="font-bold text-foreground">
              -${Math.max(0, totalDrawdownDollar).toFixed(2)} / -${maxOverallAllowedLossDollar.toFixed(2)}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="h-2.5 w-full rounded-full bg-muted/60 overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                overallUsedPercent < 50
                  ? "bg-emerald-500"
                  : overallUsedPercent < 80
                  ? "bg-amber-500"
                  : "bg-rose-500"
              )}
              style={{ width: `${overallUsedPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{m.drawdownRemaining}:</span>
            <span className="font-bold text-emerald-500">${remainingOverallBufferDollar.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
