"use client";

import {
  WalletIcon,
  TrendingUpIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  ActivityIcon,
} from "lucide-react";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type AccountSummaryCardsProps = {
  account: Mt5AccountSummary;
};

export function AccountSummaryCards({ account }: AccountSummaryCardsProps) {
  const { t } = useI18n();
  const m = t.mt5Monitor;

  const floatingProfit = Number(account.floatingProfit) || 0;
  const balance = Number(account.balance) || 0;
  const equity = Number(account.equity) || 0;
  const margin = Number(account.margin) || 0;
  const freeMargin = Number(account.freeMargin) || 0;
  const marginLevel = Number(account.marginLevel) || 0;

  const isProfitable = floatingProfit >= 0;
  const pnlPercent = balance > 0 ? (floatingProfit / balance) * 100 : 0;

  const totalRealizedPnl =
    account.totalRealizedProfit ??
    (account.initialBalance ? balance - account.initialBalance : 0);
  const isRealizedProfitable = totalRealizedPnl >= 0;

  // Margin Level Safety Logic: When marginLevel is 0 (no open positions / no margin used), it is 100% SAFE
  const isMarginSafe = marginLevel === 0 || marginLevel >= 500;
  const isMarginWarning = marginLevel > 0 && marginLevel < 500 && marginLevel >= 200;
  const isMarginDanger = marginLevel > 0 && marginLevel < 200;

  // Free Margin % calculation
  const freeMarginPercent =
    equity > 0
      ? Math.max(0, Math.min(100, (freeMargin / equity) * 100))
      : margin === 0
      ? 100
      : 0;

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Balance & Equity Compact Bento */}
      <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-6 rounded-md bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0">
              <WalletIcon className="size-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {m.balanceEquity}
            </span>
          </div>
          <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0">
            {account.broker || account.server || "MT5"}
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div>
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
              ${equity.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs text-muted-foreground font-mono">
              Bal: <strong className="text-foreground/90 font-bold">${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}</strong>
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
          <span>{account.login ? `#${account.login}` : "MT5 Terminal"}</span>
          <span>Lev 1:{account.leverage || 100}</span>
        </div>
      </div>

      {/* 2. Floating & Realized P/L Compact Bento */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-xl border p-3 sm:p-3.5 transition-all duration-200 flex flex-col justify-between group",
          isProfitable
            ? "border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.08] to-transparent"
            : "border-rose-500/30 bg-gradient-to-br from-rose-500/[0.08] to-transparent"
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={cn(
                "size-6 rounded-md flex items-center justify-center shrink-0",
                isProfitable ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
              )}
            >
              <TrendingUpIcon className={cn("size-4", !isProfitable && "rotate-180")} />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {m.floatingPnl}
            </span>
          </div>
          <span
            className={cn(
              "text-xs font-mono font-bold px-2 py-0.5 rounded shrink-0",
              isProfitable ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
            )}
          >
            {isProfitable ? "+" : ""}
            {pnlPercent.toFixed(2)}%
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div
            className={cn(
              "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
              isProfitable ? "text-emerald-400" : "text-rose-400"
            )}
          >
            {isProfitable ? "+" : ""}
            ${floatingProfit.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground">
          <span>{m.realized}:</span>
          <span
            className={cn(
              "font-mono font-bold text-xs",
              isRealizedProfitable ? "text-emerald-400" : "text-rose-400"
            )}
          >
            {isRealizedProfitable ? "+" : ""}${totalRealizedPnl.toFixed(2)}
          </span>
        </div>
      </div>

      {/* 3. Free Margin & Utilization Compact Bento */}
      <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-cyan-500/40 flex flex-col justify-between group">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-6 rounded-md bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
              <ActivityIcon className="size-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {m.freeMargin}
            </span>
          </div>
          <span className="text-xs font-mono font-semibold text-cyan-400 shrink-0">
            {freeMarginPercent.toFixed(1)}% Avail
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
            ${freeMargin.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
          <div className="text-right">
            <span className="text-xs text-muted-foreground font-mono">
              Used: <strong className="text-foreground/90 font-bold">${margin.toLocaleString("en-US", { minimumFractionDigits: 2 })}</strong>
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-col justify-center border-t border-border/25 pt-2">
          <div className="w-full bg-secondary/50 rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full bg-cyan-400 rounded-full transition-all duration-300 shadow-[0_0_6px_rgba(6,182,212,0.5)]"
              style={{ width: `${Math.min(100, Math.max(2, freeMarginPercent))}%` }}
            />
          </div>
        </div>
      </div>

      {/* 4. Margin Level & Health Status Compact Bento */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-xl border p-3 sm:p-3.5 transition-all duration-200 flex flex-col justify-between group",
          isMarginSafe && "border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.06] to-transparent",
          isMarginWarning && "border-amber-500/30 bg-gradient-to-br from-amber-500/[0.06] to-transparent",
          isMarginDanger && "border-rose-500/30 bg-gradient-to-br from-rose-500/[0.06] to-transparent"
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={cn(
                "size-6 rounded-md flex items-center justify-center shrink-0",
                isMarginSafe && "bg-emerald-500/15 text-emerald-400",
                isMarginWarning && "bg-amber-500/15 text-amber-400",
                isMarginDanger && "bg-rose-500/15 text-rose-400"
              )}
            >
              {isMarginSafe ? (
                <ShieldCheckIcon className="size-4" />
              ) : (
                <AlertTriangleIcon className="size-4" />
              )}
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {m.marginLevel}
            </span>
          </div>
          <span
            className={cn(
              "text-xs font-bold uppercase tracking-tight px-2 py-0.5 rounded shrink-0",
              isMarginSafe && "bg-emerald-500/15 text-emerald-400",
              isMarginWarning && "bg-amber-500/15 text-amber-400",
              isMarginDanger && "bg-rose-500/15 text-rose-400"
            )}
          >
            {isMarginSafe
              ? "SAFE"
              : isMarginWarning
              ? "WARNING"
              : "DANGER"}
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div
            className={cn(
              "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
              isMarginSafe && "text-emerald-400",
              isMarginWarning && "text-amber-400",
              isMarginDanger && "text-rose-400"
            )}
          >
            {marginLevel > 0
              ? `${marginLevel.toFixed(1)}%`
              : m.safeMargin}
          </div>
        </div>

        <div className="mt-2.5 flex flex-col justify-center border-t border-border/25 pt-2">
          <div className="w-full bg-secondary/50 rounded-full h-1.5 overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                isMarginSafe && "bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.5)]",
                isMarginWarning && "bg-amber-400 shadow-[0_0_6px_rgba(245,158,11,0.5)]",
                isMarginDanger && "bg-rose-400 shadow-[0_0_6px_rgba(244,63,94,0.5)]"
              )}
              style={{
                width: `${marginLevel === 0 ? 100 : Math.min(100, Math.max(5, (marginLevel / 1000) * 100))}%`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
