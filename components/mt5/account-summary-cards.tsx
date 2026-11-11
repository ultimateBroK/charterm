"use client";

import { useMemo } from "react";
import {
  WalletIcon,
  TrendingUpIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  ActivityIcon,
  CalendarDaysIcon,
} from "lucide-react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { calculateAccountAgeFromTrades } from "@/lib/mt5/risk-calc";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type AccountSummaryCardsProps = {
  account: Mt5AccountSummary;
  history?: Mt5HistoryTrade[];
  positions?: Mt5Position[];
};

export function AccountSummaryCards({ account, history = [], positions = [] }: AccountSummaryCardsProps) {
  const { t } = useI18n();
  const m = t.mt5Monitor;

  const { locale } = useI18n();
  const accountAge = useMemo(
    () => calculateAccountAgeFromTrades(history, positions),
    [history, positions]
  );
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
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {/* 1. Balance & Equity Compact Bento */}
      <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-2.5 sm:p-3 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group shadow-[var(--glass-hairline-specular)]">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="size-5 sm:size-6 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <WalletIcon className="size-3.5 sm:size-4" />
            </div>
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {m.balanceEquity}
            </span>
          </div>
          <span
            className="hidden sm:inline-block text-[11px] font-mono font-medium px-1.5 py-0.5 rounded bg-secondary/60 text-muted-foreground truncate max-w-[110px] shrink-0"
            title={account.broker || account.server || "MT5"}
          >
            {account.broker || account.server || "MT5"}
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-1.5 flex-wrap">
          <div className="text-lg sm:text-2xl font-black font-mono tracking-tight text-foreground tabular-nums">
            ${equity.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
          <div className="text-right">
            <span className="text-[11px] sm:text-xs text-muted-foreground font-mono">
              Bal: <strong className="text-foreground font-bold">${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}</strong>
            </span>
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[11px] sm:text-xs border-t border-border/40 pt-1.5 text-muted-foreground font-mono font-medium">
          <span className="text-foreground/80 truncate">{account.login ? `#${account.login}` : "MT5 Terminal"}</span>
          {accountAge.accountAgeDays > 0 ? (
            <span
              className="text-primary font-bold flex items-center gap-1 shrink-0"
              title={accountAge.firstTradeDate ? (locale === "vi" ? `Lệnh đầu tiên: ${accountAge.firstTradeDate}` : `First trade: ${accountAge.firstTradeDate}`) : undefined}
            >
              <CalendarDaysIcon className="size-3" />
              <span>{locale === "vi" ? `${accountAge.accountAgeDays} ngày tuổi` : `${accountAge.accountAgeDays}d age`}</span>
            </span>
          ) : (
            <span className="text-foreground/80 shrink-0">Lev 1:{account.leverage || 100}</span>
          )}
        </div>
      </div>

      {/* 2. Floating & Realized P/L Compact Bento */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-xl border p-2.5 sm:p-3 transition-all duration-200 flex flex-col justify-between group shadow-[var(--glass-hairline-specular)]",
          isProfitable
            ? "border-bull/40 bg-gradient-to-br from-bull/[0.1] to-transparent"
            : "border-bear/40 bg-gradient-to-br from-bear/[0.1] to-transparent"
        )}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <div
              className={cn(
                "size-5 sm:size-6 rounded-md flex items-center justify-center shrink-0",
                isProfitable ? "bg-bull/20 text-bull" : "bg-bear/20 text-bear"
              )}
            >
              <TrendingUpIcon className={cn("size-3.5 sm:size-4", !isProfitable && "rotate-180")} />
            </div>
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {m.floatingPnl}
            </span>
          </div>
          <span
            className={cn(
              "text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border shrink-0",
              isProfitable ? "bg-bull/15 text-bull border-bull/30" : "bg-bear/15 text-bear border-bear/30"
            )}
          >
            {isProfitable ? "+" : ""}
            {pnlPercent.toFixed(2)}%
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <div
            className={cn(
              "text-lg sm:text-2xl font-black font-mono tracking-tight tabular-nums",
              isProfitable ? "text-bull" : "text-bear"
            )}
          >
            {floatingProfit < 0
              ? `-$${Math.abs(floatingProfit).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : floatingProfit > 0
              ? `+$${floatingProfit.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : "$0.00"}
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[11px] sm:text-xs border-t border-border/40 pt-1.5 text-muted-foreground">
          <span className="font-medium text-foreground/70">{m.realized}:</span>
          <span
            className={cn(
              "font-mono font-bold text-[11px] sm:text-xs",
              isRealizedProfitable ? "text-bull" : "text-bear"
            )}
          >
            {totalRealizedPnl < 0
              ? `-$${Math.abs(totalRealizedPnl).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : totalRealizedPnl > 0
              ? `+$${totalRealizedPnl.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : "$0.00"}
          </span>
        </div>
      </div>

      {/* 3. Free Margin & Utilization Compact Bento */}
      <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-2.5 sm:p-3 transition-all duration-200 hover:border-info/40 flex flex-col justify-between group shadow-[var(--glass-hairline-specular)]">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="size-5 sm:size-6 rounded-md bg-info/15 text-info flex items-center justify-center shrink-0">
              <ActivityIcon className="size-3.5 sm:size-4" />
            </div>
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {m.freeMargin}
            </span>
          </div>
          <span className="text-[11px] font-mono font-semibold text-info shrink-0">
            {freeMarginPercent.toFixed(1)}% Avail
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-1.5 flex-wrap">
          <div className="text-lg sm:text-2xl font-black font-mono tracking-tight text-foreground tabular-nums">
            ${freeMargin.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
          <div className="text-right">
            <span className="text-[11px] sm:text-xs text-muted-foreground font-mono">
              Used: <strong className="text-foreground/90 font-bold">${margin.toLocaleString("en-US", { minimumFractionDigits: 2 })}</strong>
            </span>
          </div>
        </div>

        <div className="mt-1.5 flex flex-col justify-center border-t border-border/25 pt-1.5">
          <div className="w-full bg-secondary/50 rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full bg-info rounded-full transition-all duration-300 shadow-[0_0_6px_rgba(6,182,212,0.5)]"
              style={{ width: `${Math.min(100, Math.max(2, freeMarginPercent))}%` }}
            />
          </div>
        </div>
      </div>

      {/* 4. Margin Level & Health Status Compact Bento */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-xl border p-2.5 sm:p-3 transition-all duration-200 flex flex-col justify-between group shadow-[var(--glass-hairline-specular)]",
          isMarginSafe && "border-bull/30 bg-gradient-to-br from-bull/[0.06] to-transparent",
          isMarginWarning && "border-warn/30 bg-gradient-to-br from-warn/[0.06] to-transparent",
          isMarginDanger && "border-bear/30 bg-gradient-to-br from-bear/[0.06] to-transparent"
        )}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <div
              className={cn(
                "size-5 sm:size-6 rounded-md flex items-center justify-center shrink-0",
                isMarginSafe && "bg-bull/15 text-bull",
                isMarginWarning && "bg-warn/15 text-warn",
                isMarginDanger && "bg-bear/15 text-bear"
              )}
            >
              {isMarginSafe ? (
                <ShieldCheckIcon className="size-3.5 sm:size-4" />
              ) : (
                <AlertTriangleIcon className="size-3.5 sm:size-4" />
              )}
            </div>
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {m.marginLevel}
            </span>
          </div>
          <span
            className={cn(
              "text-[11px] font-bold uppercase tracking-tight px-1.5 py-0.5 rounded shrink-0",
              isMarginSafe && "bg-bull/15 text-bull",
              isMarginWarning && "bg-warn/15 text-warn",
              isMarginDanger && "bg-bear/15 text-bear"
            )}
          >
            {isMarginSafe
              ? "SAFE"
              : isMarginWarning
              ? "WARNING"
              : "DANGER"}
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <div
            className={cn(
              "text-lg sm:text-2xl font-black font-mono tracking-tight tabular-nums",
              isMarginSafe && "text-bull",
              isMarginWarning && "text-warn",
              isMarginDanger && "text-bear"
            )}
          >
            {marginLevel > 0
              ? `${marginLevel.toFixed(1)}%`
              : m.safeMargin}
          </div>
        </div>

        <div className="mt-1.5 flex flex-col justify-center border-t border-border/25 pt-1.5">
          <div className="w-full bg-secondary/50 rounded-full h-1.5 overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                isMarginSafe && "bg-bull shadow-[0_0_6px_rgba(16,185,129,0.5)]",
                isMarginWarning && "bg-warn shadow-[0_0_6px_rgba(245,158,11,0.5)]",
                isMarginDanger && "bg-bear shadow-[0_0_6px_rgba(244,63,94,0.5)]"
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
