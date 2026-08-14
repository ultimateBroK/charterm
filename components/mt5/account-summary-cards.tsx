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
      <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500/[0.12] via-purple-500/[0.03] to-transparent p-4 sm:p-5 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {m.balanceEquity}
            </span>
            <div className="glass-chip rounded-xl p-2.5 text-purple-400">
              <WalletIcon className="size-5" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <div>
              <div className="text-2xl lg:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
                ${account.equity.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </div>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-lg glass-chip px-2.5 py-0.5 text-[11px] font-bold text-purple-300 border-purple-500/30">
                <span className="size-1.5 rounded-full bg-purple-400 animate-pulse" />
                <span>Equity</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs border-t glass-hairline pt-2.5">
          <span className="text-muted-foreground font-medium">{m.initialBalance}</span>
          <span className="font-mono font-bold text-foreground">
            ${account.balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </span>
        </div>

        {/* Ambient Glow */}
        <div className="absolute -bottom-8 -right-8 size-36 rounded-full bg-purple-500/[0.15] blur-3xl pointer-events-none" />
      </div>

      {/* 2. Floating P/L Card */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 sm:p-5 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent",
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
                "glass-chip rounded-xl p-2.5 border",
                isProfitable
                  ? "text-emerald-400 border-emerald-500/30"
                  : "text-rose-400 border-rose-500/30"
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
                isProfitable ? "text-emerald-400" : "text-rose-400"
              )}
            >
              {isProfitable ? "+" : ""}
              ${account.floatingProfit.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-medium">
              <span
                className={cn(
                  "rounded-lg border px-2.5 py-0.5 text-[11px] font-bold glass-chip",
                  isProfitable
                    ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                    : "text-rose-400 border-rose-500/30 bg-rose-500/10"
                )}
              >
                {isProfitable ? "+" : ""}
                {pnlPercent.toFixed(2)}%
              </span>
              <span className="text-muted-foreground text-[11px]">{m.vsBalance}</span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs border-t glass-hairline pt-2.5">
          <span className="text-muted-foreground font-medium">{m.realized}</span>
          <span
            className={cn(
              "font-mono font-bold",
              isRealizedProfitable ? "text-emerald-400" : "text-rose-400"
            )}
          >
            {isRealizedProfitable ? "+" : ""}${totalRealizedPnl.toFixed(2)}
          </span>
        </div>

        {/* Ambient Glow */}
        <div
          className={cn(
            "absolute -bottom-8 -right-8 size-36 rounded-full blur-3xl pointer-events-none",
            isProfitable ? "bg-emerald-500/[0.18]" : "bg-rose-500/[0.18]"
          )}
        />
      </div>

      {/* 3. Free Margin Card */}
      <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-cyan-500/[0.12] via-cyan-500/[0.03] to-transparent p-4 sm:p-5 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {m.freeMargin}
            </span>
            <div className="glass-chip rounded-xl p-2.5 text-cyan-400">
              <ActivityIcon className="size-5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl lg:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
              ${account.freeMargin.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-lg glass-chip px-2.5 py-0.5 text-[11px] font-bold text-cyan-300 border-cyan-500/30">
              <span>{freeMarginPercent.toFixed(1)}% Available</span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs border-t glass-hairline pt-2.5">
          <span className="text-muted-foreground font-medium">{m.usedMargin}</span>
          <span className="font-mono font-bold text-foreground">
            ${account.margin.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </span>
        </div>

        {/* Ambient Glow */}
        <div className="absolute -bottom-8 -right-8 size-36 rounded-full bg-cyan-500/[0.15] blur-3xl pointer-events-none" />
      </div>

      {/* 4. Margin Level Card */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 sm:p-5 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent",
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
                "glass-chip rounded-xl p-2.5 border",
                isMarginSafe && "text-emerald-400 border-emerald-500/30",
                isMarginWarning && "text-amber-400 border-amber-500/30",
                isMarginDanger && "text-rose-400 border-rose-500/30"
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
                isMarginSafe && "text-emerald-400",
                isMarginWarning && "text-amber-400",
                isMarginDanger && "text-rose-400"
              )}
            >
              {account.marginLevel > 0
                ? `${account.marginLevel.toFixed(1)}%`
                : m.safeMargin}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-medium">
              <span
                className={cn(
                  "rounded-lg border px-2.5 py-0.5 text-[11px] font-bold glass-chip",
                  isMarginSafe && "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
                  isMarginWarning && "text-amber-400 border-amber-500/30 bg-amber-500/10",
                  isMarginDanger && "text-rose-400 border-rose-500/30 bg-rose-500/10"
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

        <div className="mt-3 flex flex-col justify-center gap-1 border-t glass-hairline pt-2.5">
          <div className="w-full glass-inset rounded-full h-2 p-0.5 overflow-hidden">
            <div
              className={cn(
                "h-full transition-all duration-500 rounded-full shadow-xs",
                isMarginSafe && "bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.6)]",
                isMarginWarning && "bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.6)]",
                isMarginDanger && "bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.6)]"
              )}
              style={{
                width: `${Math.min(100, Math.max(5, (account.marginLevel / 1000) * 100))}%`,
              }}
            />
          </div>
        </div>

        {/* Ambient Glow */}
        <div
          className={cn(
            "absolute -bottom-8 -right-8 size-36 rounded-full blur-3xl pointer-events-none",
            isMarginSafe && "bg-emerald-500/[0.18]",
            isMarginWarning && "bg-amber-500/[0.18]",
            isMarginDanger && "bg-rose-500/[0.18]"
          )}
        />
      </div>
    </div>
  );
}
