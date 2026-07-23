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

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* CARD 1: DEMO BALANCE & EQUITY GROWTH */}
          <div className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-background to-background p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {t.backtest.demoAccount}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <WalletIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2 font-mono">
              <span className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                ${stats.portfolio.currentBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">{t.backtest.growth}:</span>
              <span
                className={cn(
                  "font-mono font-bold flex items-center gap-0.5",
                  isProfit ? "text-bull" : "text-bear",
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
            <div className="mt-1.5 text-[10px] text-muted-foreground/80 font-mono flex items-center justify-between border-t border-border/30 pt-1.5">
              <span>{locale === "vi" ? "Đòn bẩy mặc định" : "Default Leverage"}</span>
              <span className="font-semibold text-foreground/80">{locale === "vi" ? "Forex 1:50 · Chỉ số 1:10" : "Forex 1:50 · Indices 1:10"}</span>
            </div>
          </div>

          {/* CARD 2: PROFIT FACTOR & NET PIPS */}
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {t.backtest.profitFactor} & Pips
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-bull/15 text-bull">
                <ScaleIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between font-mono">
              <span className={cn("text-2xl sm:text-3xl font-black tracking-tight", pf >= 1.5 ? "text-bull" : pf >= 1 ? "text-foreground" : "text-bear")}>
                {pf} PF
              </span>
              <span className={cn("text-sm font-bold", stats.totalPips >= 0 ? "text-bull" : "text-bear")}>
                {stats.totalPips >= 0 ? `+${stats.totalPips}` : stats.totalPips} pips
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Avg R:R 1:{stats.avgRR}</span>
              <span>Net: ${stats.portfolio.totalPnlUsd}</span>
            </div>
          </div>

          {/* CARD 3: TOTAL WIN $ VS TOTAL LOSS $ */}
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {t.backtest.totalProfit}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <ActivityIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between font-mono">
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
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {t.backtest.avgWinLoss}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <DollarSignIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between font-mono">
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
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {t.backtest.winRate}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-bull/15 text-bull">
                <TrophyIcon className="size-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl sm:text-3xl font-black tracking-tight text-foreground">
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
          </div>

          {/* CARD 2: TOTAL TRADES & STATUS BREAKDOWN */}
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {t.backtest.totalTrades}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <BarChart3Icon className="size-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                {stats.totalTrades}
              </span>
              {stats.pending > 0 ? (
                <span className="rounded-md bg-warn/15 px-2 py-0.5 text-xs font-semibold text-warn">
                  {stats.pending} {t.backtest.statusPending}
                </span>
              ) : null}
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-1 text-center text-[11px]">
              <div className="rounded-lg bg-bull/10 py-1 font-semibold text-bull">
                {stats.wins} Win
              </div>
              <div className="rounded-lg bg-bear/10 py-1 font-semibold text-bear">
                {stats.losses} Loss
              </div>
              <div className="rounded-lg bg-muted py-1 font-semibold text-muted-foreground">
                {stats.breakevens} BE
              </div>
            </div>
          </div>

          {/* CARD 3: ACCURACY BY CONFIDENCE */}
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {t.backtest.confidenceAccuracy}
              </span>
              <div className="flex size-8 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <ShieldCheckIcon className="size-4" />
              </div>
            </div>

            <div className="mt-2 space-y-1 text-[11px]">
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
