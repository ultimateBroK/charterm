"use client";

import React from "react";
import { DollarSign, Target, Percent, PieChart } from "lucide-react";
import { formatCurrency } from "@/lib/common/formatting";
import { cn } from "@/lib/utils";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import { SPARK_CONFIG_PROFIT, SPARK_CONFIG_LOSS } from "./shared-constants";

export interface OverviewKpiBentoProps {
  data: TradingOverviewData;
}

export const OverviewKpiBento: React.FC<OverviewKpiBentoProps> = ({ data }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
      {/* Card 1: Net P&L */}
      <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={cn(
                "size-6 rounded-md flex items-center justify-center shrink-0",
                data.netPnL >= 0 ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear",
              )}
            >
              <DollarSign className="size-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              Net P&L
            </span>
          </div>
          <span
            className={cn(
              "text-xs font-mono font-bold px-2 py-0.5 rounded shrink-0",
              data.netPnLChangePercent >= 0 ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear",
            )}
          >
            {data.netPnLChangePercent >= 0 ? "+" : ""}
            {data.netPnLChangePercent.toFixed(2)}% ROI
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div
            className={cn(
              "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
              data.netPnL >= 0 ? "text-bull" : "text-bear",
            )}
          >
            {formatCurrency(data.netPnL)}
          </div>
          {/* Embedded Micro Sparkline */}
          <div className="h-8 w-24 shrink-0 overflow-hidden opacity-85 group-hover:opacity-100 transition-opacity">
            <EvilAreaChart
              data={data.sparklineData}
              config={data.netPnL >= 0 ? SPARK_CONFIG_PROFIT : SPARK_CONFIG_LOSS}
              className="h-8 w-full"
            >
              <EvilAreaChart.Area
                dataKey="value"
                variant="gradient"
                strokeVariant="solid"
                strokeWidth={1.5}
                curveType="monotone"
              />
            </EvilAreaChart>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
          <span>
            Peak:{" "}
            <strong className="text-bull font-bold">
              {data.cumulativePnl?.peak < 0
                ? `-$${Math.abs(data.cumulativePnl.peak).toFixed(2)}`
                : `$${(data.cumulativePnl?.peak ?? 0).toFixed(2)}`}
            </strong>
          </span>
          <span>
            Trough:{" "}
            <strong className="text-bear font-bold">
              {data.cumulativePnl?.trough < 0
                ? `-$${Math.abs(data.cumulativePnl.trough).toFixed(2)}`
                : `$${(data.cumulativePnl?.trough ?? 0).toFixed(2)}`}
            </strong>
          </span>
        </div>
      </div>

      {/* Card 2: Average Realized R:R */}
      <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-info/40 flex flex-col justify-between group">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-6 rounded-md bg-info/15 text-info flex items-center justify-center shrink-0">
              <Target className="size-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              Avg Realized R:R
            </span>
          </div>
          <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-info/10 text-info border border-info/20 shrink-0">
            Target {data.targetRR || 2}:1
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
            {data.lossesCount === 0 && data.winsCount > 0
              ? "Max"
              : `${(data.avgRealizedRR ?? 0).toFixed(2)}R`}
          </div>
          <div className="text-right">
            <span className="text-xs text-muted-foreground font-mono">
              Ratio:{" "}
              <strong className="text-info font-bold">
                {data.lossesCount === 0 && data.winsCount > 0
                  ? "100%"
                  : `${(((data.avgRealizedRR || 0) / (data.targetRR || 2)) * 100).toFixed(0)}%`}
              </strong>
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-col justify-center border-t border-border/25 pt-2">
          <div className="w-full bg-secondary/50 rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full bg-info rounded-full transition-all duration-300 shadow-[0_0_6px_rgba(6,182,212,0.5)]"
              style={{
                width: `${Math.min(((data.avgRealizedRR || 0) / 5) * 100, 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Card 3: Win Rate */}
      <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-6 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Percent className="size-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              Win Rate
            </span>
          </div>
          <span
            className={cn(
              "text-xs font-mono font-bold px-2 py-0.5 rounded shrink-0",
              (data.winRateChangePercent ?? 0) >= 0
                ? "bg-primary/15 text-primary"
                : "bg-muted text-muted-foreground",
            )}
          >
            {(data.winRateChangePercent ?? 0) >= 0 ? "+" : ""}
            {(data.winRateChangePercent ?? 0).toFixed(1)}% vs wk
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
            {(data.winRatePercent ?? 0).toFixed(1)}%
          </div>
          <div className="flex items-center gap-1 font-mono text-xs">
            <span className="px-2 py-0.5 rounded bg-bull/15 text-bull font-bold">
              {data.winsCount ?? 0}W
            </span>
            <span className="px-2 py-0.5 rounded bg-bear/15 text-bear font-bold">
              {data.lossesCount ?? 0}L
            </span>
            {(data.beCount ?? 0) > 0 && (
              <span className="px-2 py-0.5 rounded bg-muted text-muted-foreground font-bold">
                {data.beCount}BE
              </span>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex flex-col justify-center border-t border-border/25 pt-2">
          <div className="w-full bg-secondary/50 rounded-full h-1.5 overflow-hidden flex">
            <div
              className="h-full bg-bull transition-all duration-300"
              style={{
                width: `${
                  (data.tradingActivity?.totalTrades ?? 0) > 0
                    ? ((data.winsCount ?? 0) / data.tradingActivity.totalTrades) * 100
                    : 0
                }%`,
              }}
            />
            {(data.beCount ?? 0) > 0 && (
              <div
                className="h-full bg-muted-foreground/60 transition-all duration-300"
                style={{
                  width: `${
                    (data.tradingActivity?.totalTrades ?? 0) > 0
                      ? ((data.beCount ?? 0) / data.tradingActivity.totalTrades) * 100
                      : 0
                  }%`,
                }}
              />
            )}
            <div
              className="h-full bg-bear transition-all duration-300"
              style={{
                width: `${
                  (data.tradingActivity?.totalTrades ?? 0) > 0
                    ? ((data.lossesCount ?? 0) / data.tradingActivity.totalTrades) * 100
                    : 0
                }%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Card 4: Profit Factor */}
      <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-warn/40 flex flex-col justify-between group">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-6 rounded-md bg-warn/15 text-warn flex items-center justify-center shrink-0">
              <PieChart className="size-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              Profit Factor
            </span>
          </div>
          <span
            className={cn(
              "text-xs font-bold uppercase tracking-tight px-2 py-0.5 rounded shrink-0",
              (data.profitFactor ?? 0) >= 1.5
                ? "bg-bull/15 text-bull"
                : (data.profitFactor ?? 0) >= 1.0
                  ? "bg-warn/15 text-warn"
                  : "bg-bear/15 text-bear",
            )}
          >
            {(data.profitFactor ?? 0) >= 1.5
              ? "EXCELLENT"
              : (data.profitFactor ?? 0) >= 1.0
                ? "PROFITABLE"
                : "REDUCE RISK"}
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div
            className={cn(
              "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
              (data.profitFactor ?? 0) >= 1.0 ? "text-bull" : "text-bear",
            )}
          >
            {(data.profitFactor ?? 0).toFixed(2)}
          </div>
          <div className="text-right text-xs text-muted-foreground font-mono">
            Total:{" "}
            <strong className="text-foreground font-bold">
              {data.tradingActivity?.totalTrades ??
                data.winsCount + data.lossesCount + data.beCount}
            </strong>{" "}
            trades
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
          <span>
            Avg Win:{" "}
            <strong className="text-bull font-bold">
              ${(data.pnlStats?.avgWinningTrade ?? 0).toFixed(1)}
            </strong>
          </span>
          <span>
            Avg Loss:{" "}
            <strong className="text-bear font-bold">
              ${(data.pnlStats?.avgLosingTrade ?? 0).toFixed(1)}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
};
