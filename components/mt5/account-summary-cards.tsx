"use client";

import {
  WalletIcon,
  TrendingUpIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  ActivityIcon,
  CoinsIcon,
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

  const isProfitable = account.floatingProfit >= 0;
  const pnlPercent =
    account.balance > 0
      ? (account.floatingProfit / account.balance) * 100
      : 0;

  const totalRealizedPnl = account.totalRealizedProfit ?? (account.initialBalance ? account.balance - account.initialBalance : 0);
  const isRealizedProfitable = totalRealizedPnl >= 0;

  // Margin Level Safety Logic
  const isMarginSafe = account.marginLevel >= 500;
  const isMarginWarning =
    account.marginLevel < 500 && account.marginLevel >= 200;
  const isMarginDanger = account.marginLevel < 200 && account.marginLevel > 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Equity & Balance Card */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs transition-all duration-300 hover:border-primary/40 hover:shadow-md">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {m.balanceEquity}
          </span>
          <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
            <WalletIcon className="size-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold tracking-tight text-foreground">
            ${account.equity.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>{m.initialBalance}:</span>
            <span className="font-semibold text-foreground">
              ${account.balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
        <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-primary/5 blur-2xl pointer-events-none" />
      </div>

      {/* 2. Floating P/L & Total Realized P/L Card */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs transition-all duration-300 hover:border-primary/40 hover:shadow-md">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {m.floatingPnl}
          </span>
          <div
            className={cn(
              "rounded-xl p-2.5",
              isProfitable
                ? "bg-emerald-500/10 text-emerald-500"
                : "bg-rose-500/10 text-rose-500"
            )}
          >
            <TrendingUpIcon
              className={cn("size-5", !isProfitable && "rotate-180")}
            />
          </div>
        </div>
        <div className="mt-3">
          <div
            className={cn(
              "text-2xl font-bold tracking-tight flex items-center justify-between",
              isProfitable ? "text-emerald-500" : "text-rose-500"
            )}
          >
            <span>
              {isProfitable ? "+" : ""}
              ${account.floatingProfit.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              {m.realized}:{" "}
              <span className={cn("font-bold", isRealizedProfitable ? "text-emerald-500" : "text-rose-500")}>
                {isRealizedProfitable ? "+" : ""}${totalRealizedPnl.toFixed(2)}
              </span>
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs font-medium">
            <span
              className={cn(
                "rounded-md px-1.5 py-0.5 font-bold",
                isProfitable
                  ? "bg-emerald-500/15 text-emerald-500"
                  : "bg-rose-500/15 text-rose-500"
              )}
            >
              {isProfitable ? "+" : ""}
              {pnlPercent.toFixed(2)}%
            </span>
            <span className="text-muted-foreground">{m.vsBalance}</span>
          </div>
        </div>
        <div
          className={cn(
            "absolute -bottom-6 -right-6 size-24 rounded-full blur-2xl pointer-events-none",
            isProfitable ? "bg-emerald-500/10" : "bg-rose-500/10"
          )}
        />
      </div>

      {/* 3. Margin & Free Margin Card */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs transition-all duration-300 hover:border-primary/40 hover:shadow-md">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {m.freeMargin}
          </span>
          <div className="rounded-xl bg-blue-500/10 p-2.5 text-blue-500">
            <ActivityIcon className="size-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold tracking-tight text-foreground">
            ${account.freeMargin.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span>{m.usedMargin}:</span>
            <span className="font-semibold text-foreground">
              ${account.margin.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      {/* 4. Margin Level % & Account Health Card */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs transition-all duration-300 hover:border-primary/40 hover:shadow-md">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {m.marginLevel}
          </span>
          <div
            className={cn(
              "rounded-xl p-2.5",
              isMarginSafe && "bg-emerald-500/10 text-emerald-500",
              isMarginWarning && "bg-amber-500/10 text-amber-500",
              isMarginDanger && "bg-rose-500/10 text-rose-500"
            )}
          >
            {isMarginSafe ? (
              <ShieldCheckIcon className="size-5" />
            ) : (
              <AlertTriangleIcon className="size-5" />
            )}
          </div>
        </div>
        <div className="mt-3">
          <div
            className={cn(
              "text-2xl font-bold tracking-tight",
              isMarginSafe && "text-emerald-500",
              isMarginWarning && "text-amber-500",
              isMarginDanger && "text-rose-500"
            )}
          >
            {account.marginLevel > 0
              ? `${account.marginLevel.toFixed(1)}%`
              : m.safeMargin}
          </div>
          <div className="mt-2 w-full bg-muted/60 rounded-full h-2 overflow-hidden">
            <div
              className={cn(
                "h-full transition-all duration-500 rounded-full",
                isMarginSafe && "bg-emerald-500",
                isMarginWarning && "bg-amber-500",
                isMarginDanger && "bg-rose-500"
              )}
              style={{
                width: `${Math.min(100, Math.max(5, (account.marginLevel / 1000) * 100))}%`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
