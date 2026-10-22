"use client";

import {
  TrophyIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  BarChart3Icon,
  ShieldCheckIcon,
  WalletIcon,
  DollarSignIcon,
  ScaleIcon,
  ActivityIcon,
} from "lucide-react";

import type { BacktestStats } from "@/lib/desk/backtest";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Props = {
  stats: BacktestStats;
};

export function BacktestStatsView({ stats }: Props) {
  const { t, locale } = useI18n();

  const isProfit = stats.portfolio.totalPnlUsd >= 0;
  const pf = stats.profitTracking.profitFactor;

  return (
    <div className="space-y-4">
      {/* SECTION 1: PROFIT & PNL PERFORMANCE TRACKING */}
      <div>
        <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-primary">
          <DollarSignIcon className="size-3.5" />
          <span>{t.backtest.profitTrackingTitle}</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* CARD 1: DEMO BALANCE & EQUITY GROWTH */}
          <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/[0.14] via-primary/[0.03] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                {t.backtest.demoAccount}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-primary/15 text-primary border border-primary/20">
                <WalletIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2 font-mono">
              <span className="text-2xl sm:text-3xl font-black tracking-tight text-foreground tabular-nums">
                ${stats.portfolio.currentBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">{t.backtest.growth}:</span>
              <span
                className={cn(
                  "font-mono font-bold flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border",
                  isProfit
                    ? "text-bull bg-bull/10 border-bull/20"
                    : "text-bear bg-bear/10 border-bear/20",
                )}
              >
                {isProfit ? (
                  <TrendingUpIcon className="size-3" />
                ) : (
                  <TrendingDownIcon className="size-3" />
                )}
                {isProfit ? `+${stats.portfolio.growthPct}%` : `${stats.portfolio.growthPct}%`} ($
                {isProfit ? `+${stats.portfolio.totalPnlUsd}` : stats.portfolio.totalPnlUsd})
              </span>
            </div>
            <div className="mt-2 text-[10px] text-muted-foreground/80 font-mono flex items-center justify-between border-t border-border/30 pt-2">
              <span>{locale === "vi" ? "Thời gian hoạt động" : "Journal Age"}</span>
              <span className="font-semibold text-foreground/80">
                {stats.accountAgeDays && stats.accountAgeDays > 0
                  ? (locale === "vi" ? `${stats.accountAgeDays} ngày` : `${stats.accountAgeDays} days`) +
                    (stats.firstTradeDate ? ` (${locale === "vi" ? "từ" : "since"} ${stats.firstTradeDate})` : "")
                  : (locale === "vi" ? "Chưa có lệnh" : "No trades")}
              </span>
            </div>
            <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-primary/[0.08] blur-3xl pointer-events-none" />
          </div>

          {/* CARD 2: PROFIT FACTOR & NET PIPS */}
          <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-bull/[0.12] via-bull/[0.03] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                {t.backtest.profitFactor} & Pips
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-bull/15 text-bull border border-bull/20">
                <ScaleIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between font-mono">
              <span className={cn("text-2xl sm:text-3xl font-black tracking-tight tabular-nums", pf >= 1.5 ? "text-bull" : pf >= 1 ? "text-foreground" : "text-bear")}>
                {pf} PF
              </span>
              <span className={cn("text-sm font-bold px-1.5 py-0.5 rounded-md border", stats.totalPips >= 0 ? "text-bull bg-bull/10 border-bull/20" : "text-bear bg-bear/10 border-bear/20")}>
                {stats.totalPips >= 0 ? `+${stats.totalPips}` : stats.totalPips} pips
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Avg R:R 1:{stats.avgRR}</span>
              <span className="font-semibold text-foreground">Net: ${stats.portfolio.totalPnlUsd}</span>
            </div>
            <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-bull/[0.08] blur-3xl pointer-events-none" />
          </div>

          {/* CARD 3: TOTAL WIN $ VS TOTAL LOSS $ */}
          <div className="glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                {t.backtest.totalProfit}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <ActivityIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between font-mono">
              <span className="text-lg font-bold text-bull">
                +${stats.profitTracking.totalWinUsd}
              </span>
              <span className="text-lg font-bold text-bear">
                -${stats.profitTracking.totalLossUsd}
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px]">
              <span className="text-bull font-medium">Largest: +${stats.profitTracking.largestWinUsd}</span>
              <span className="text-bear font-medium">Largest: -${stats.profitTracking.largestLossUsd}</span>
            </div>
          </div>

          {/* CARD 4: AVG WIN $ VS AVG LOSS $ */}
          <div className="glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                {t.backtest.avgWinLoss}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <DollarSignIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between font-mono">
              <span className="text-lg font-bold text-bull">
                +${stats.profitTracking.avgWinUsd}
              </span>
              <span className="text-lg font-bold text-bear">
                -${stats.profitTracking.avgLossUsd}
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Avg Trade PnL</span>
              <span className="font-semibold text-foreground">
                {stats.closedTrades > 0 ? `$${Math.round((stats.portfolio.totalPnlUsd / stats.closedTrades) * 100) / 100}` : "$0"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: ORDER STATUS & EXECUTION ACCURACY TRACKING */}
      <div>
        <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          <ShieldCheckIcon className="size-3.5" />
          <span>{t.backtest.orderTrackingTitle}</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-3">
          {/* CARD 1: WIN RATE % */}
          <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-bull/[0.12] via-bull/[0.03] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                {t.backtest.winRate}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-bull/15 text-bull border border-bull/20">
                <TrophyIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl sm:text-3xl font-black tracking-tight text-foreground tabular-nums">
                {stats.winRate}%
              </span>
              <span className="text-xs text-muted-foreground">
                ({stats.wins}W / {stats.losses}L)
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px]">
              <span className="text-bull font-semibold flex items-center gap-1">
                <TrendingUpIcon className="size-3" /> BUY {stats.buyWinRate}%
              </span>
              <span className="text-bear font-semibold flex items-center gap-1">
                <TrendingDownIcon className="size-3" /> SELL {stats.sellWinRate}%
              </span>
            </div>
            <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-bull/[0.08] blur-3xl pointer-events-none" />
          </div>

          {/* CARD 2: TOTAL TRADES & STATUS BREAKDOWN */}
          <div className="glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                {t.backtest.totalTrades}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <BarChart3Icon className="size-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="font-mono text-2xl sm:text-3xl font-black tracking-tight text-foreground tabular-nums">
                {stats.totalTrades}
              </span>
              {stats.pending > 0 ? (
                <span className="rounded-md bg-warn/15 border border-warn/20 px-2 py-0.5 text-xs font-semibold text-warn">
                  {stats.pending} {t.backtest.statusPending}
                </span>
              ) : null}
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[11px]">
              <div className="rounded-lg bg-bull/10 border border-bull/20 py-1 font-semibold text-bull">
                {stats.wins} Win
              </div>
              <div className="rounded-lg bg-bear/10 border border-bear/20 py-1 font-semibold text-bear">
                {stats.losses} Loss
              </div>
              <div className="rounded-lg bg-muted border border-border/40 py-1 font-semibold text-muted-foreground">
                {stats.breakevens} BE
              </div>
            </div>
          </div>

          {/* CARD 3: ACCURACY BY CONFIDENCE */}
          <div className="glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                {t.backtest.confidenceAccuracy}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <ShieldCheckIcon className="size-4" />
              </div>
            </div>

            <div className="mt-2.5 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <span className="size-2 rounded-full bg-bull" /> High Conf
                </span>
                <span className="font-mono font-bold text-bull">
                  {stats.confidenceAccuracy.high.winRate}%{" "}
                  <span className="font-normal text-muted-foreground">
                    ({stats.confidenceAccuracy.high.wins}/{stats.confidenceAccuracy.high.total})
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <span className="size-2 rounded-full bg-warn" /> Med Conf
                </span>
                <span className="font-mono font-bold text-warn">
                  {stats.confidenceAccuracy.medium.winRate}%{" "}
                  <span className="font-normal text-muted-foreground">
                    ({stats.confidenceAccuracy.medium.wins}/{stats.confidenceAccuracy.medium.total})
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <span className="size-2 rounded-full bg-muted-foreground" /> Low Conf
                </span>
                <span className="font-mono font-bold text-muted-foreground">
                  {stats.confidenceAccuracy.low.winRate}%{" "}
                  <span className="font-normal text-muted-foreground">
                    ({stats.confidenceAccuracy.low.wins}/{stats.confidenceAccuracy.low.total})
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
