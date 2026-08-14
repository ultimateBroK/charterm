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

  const isProfitable = account.floatingProfit >= 0;
  const pnlPercent =
    account.balance > 0
      ? (account.floatingProfit / account.balance) * 100
      : 0;

  const totalRealizedPnl =
    account.totalRealizedProfit ??
    (account.initialBalance ? account.balance - account.initialBalance : 0);
  const isRealizedProfitable = totalRealizedPnl >= 0;

  // Margin Level Safety Logic
  const isMarginSafe = account.marginLevel >= 500;
  const isMarginWarning =
    account.marginLevel < 500 && account.marginLevel >= 200;
  const isMarginDanger = account.marginLevel < 200 && account.marginLevel > 0;

  // Free Margin % calculation
  const freeMarginPercent =
    account.equity > 0
      ? Math.max(0, Math.min(100, (account.freeMargin / account.equity) * 100))
      : 0;

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Balance & Equity Card */}
      <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500/[0.12] via-emerald-500/[0.03] to-transparent p-4 sm:p-5 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {m.balanceEquity}
            </span>
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-2.5 text-emerald-500">
              <WalletIcon className="size-5" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <div>
              <div className="text-2xl lg:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
                ${account.equity.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </div>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-400">
                <span>Equity</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs border-t border-border/30 pt-2">
          <span className="text-muted-foreground font-medium">{m.initialBalance}</span>
          <span className="font-mono font-bold text-foreground">
            ${account.balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </span>
        </div>

        <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-emerald-500/[0.08] blur-3xl pointer-events-none" />
      </div>

      {/* 2. Floating P/L Card */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 sm:p-5 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          isProfitable
            ? "bg-gradient-to-br from-emerald-500/[0.14] via-emerald-500/[0.04] to-transparent"
            : "bg-gradient-to-br from-rose-500/[0.14] via-rose-500/[0.04] to-transparent",
        )}
      >
        <div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {m.floatingPnl}
            </span>
            <div
              className={cn(
                "rounded-xl p-2.5 border",
                isProfitable
                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                  : "bg-rose-500/10 text-rose-500 border-rose-500/20"
              )}
            >
              <TrendingUpIcon
                className={cn("size-5", !isProfitable && "rotate-180")}
              />
            </div>
          </div>
          <div className="mt-2.5">
            <div
              className={cn(
                "text-2xl lg:text-3xl font-black font-mono tracking-tight tabular-nums",
                isProfitable ? "text-emerald-500" : "text-rose-500"
              )}
            >
              {isProfitable ? "+" : ""}
              ${account.floatingProfit.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-medium">
              <span
                className={cn(
                  "rounded-md border px-2 py-0.5 text-[11px] font-bold",
                  isProfitable
                    ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                    : "bg-rose-500/10 text-rose-500 border-rose-500/20"
                )}
              >
                {isProfitable ? "+" : ""}
                {pnlPercent.toFixed(2)}%
              </span>
              <span className="text-muted-foreground text-[11px]">{m.vsBalance}</span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs border-t border-border/30 pt-2">
          <span className="text-muted-foreground font-medium">{m.realized}</span>
          <span
            className={cn(
              "font-mono font-bold",
              isRealizedProfitable ? "text-emerald-500" : "text-rose-500"
            )}
          >
            {isRealizedProfitable ? "+" : ""}${totalRealizedPnl.toFixed(2)}
          </span>
        </div>

        <div
          className={cn(
            "absolute -bottom-6 -right-6 size-24 rounded-full blur-3xl pointer-events-none",
            isProfitable ? "bg-emerald-500/[0.08]" : "bg-rose-500/[0.08]"
          )}
        />
      </div>

      {/* 3. Free Margin Card */}
      <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500/[0.12] via-blue-500/[0.03] to-transparent p-4 sm:p-5 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {m.freeMargin}
            </span>
            <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-2.5 text-blue-500">
              <ActivityIcon className="size-5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl lg:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
              ${account.freeMargin.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 text-[11px] font-bold text-blue-400">
              <span>{freeMarginPercent.toFixed(1)}% Available</span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs border-t border-border/30 pt-2">
          <span className="text-muted-foreground font-medium">{m.usedMargin}</span>
          <span className="font-mono font-bold text-foreground">
            ${account.margin.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </span>
        </div>

        <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-blue-500/[0.08] blur-3xl pointer-events-none" />
      </div>

      {/* 4. Margin Level Card */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 sm:p-5 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          isMarginSafe && "bg-gradient-to-br from-emerald-500/[0.12] via-emerald-500/[0.03] to-transparent",
          isMarginWarning && "bg-gradient-to-br from-amber-500/[0.12] via-amber-500/[0.03] to-transparent",
          isMarginDanger && "bg-gradient-to-br from-rose-500/[0.12] via-rose-500/[0.03] to-transparent",
        )}
      >
        <div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {m.marginLevel}
            </span>
            <div
              className={cn(
                "rounded-xl p-2.5 border",
                isMarginSafe && "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
                isMarginWarning && "bg-amber-500/10 text-amber-500 border-amber-500/20",
                isMarginDanger && "bg-rose-500/10 text-rose-500 border-rose-500/20"
              )}
            >
              {isMarginSafe ? (
                <ShieldCheckIcon className="size-5" />
              ) : (
                <AlertTriangleIcon className="size-5" />
              )}
            </div>
          </div>
          <div className="mt-2.5">
            <div
              className={cn(
                "text-2xl lg:text-3xl font-black font-mono tracking-tight tabular-nums",
                isMarginSafe && "text-emerald-500",
                isMarginWarning && "text-amber-500",
                isMarginDanger && "text-rose-500"
              )}
            >
              {account.marginLevel > 0
                ? `${account.marginLevel.toFixed(1)}%`
                : m.safeMargin}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-medium">
              <span
                className={cn(
                  "rounded-md border px-2 py-0.5 text-[11px] font-bold",
                  isMarginSafe && "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
                  isMarginWarning && "bg-amber-500/10 text-amber-500 border-amber-500/20",
                  isMarginDanger && "bg-rose-500/10 text-rose-500 border-rose-500/20"
                )}
              >
                {isMarginSafe
                  ? m.accountStatusSafe || "Healthy (>500%)"
                  : isMarginWarning
                  ? m.accountStatusWarning || "Warning (200-500%)"
                  : m.accountStatusDanger || "Danger (<200%)"}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-col justify-center gap-1 border-t border-border/30 pt-2">
          <div className="w-full bg-muted/60 rounded-full h-1.5 overflow-hidden">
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

        <div
          className={cn(
            "absolute -bottom-6 -right-6 size-24 rounded-full blur-3xl pointer-events-none",
            isMarginSafe && "bg-emerald-500/[0.08]",
            isMarginWarning && "bg-amber-500/[0.08]",
            isMarginDanger && "bg-rose-500/[0.08]"
          )}
        />
      </div>
    </div>
  );
}
