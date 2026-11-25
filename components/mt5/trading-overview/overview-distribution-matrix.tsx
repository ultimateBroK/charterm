"use client";

import React from "react";
import { TrendingUpIcon, TrendingDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import { WEEKLY_CONFIG } from "./shared-constants";

export interface OverviewDistributionMatrixProps {
  data: TradingOverviewData;
  isVi: boolean;
  className?: string;
}

export const OverviewDistributionMatrix: React.FC<
  OverviewDistributionMatrixProps
> = ({ data, isVi, className }) => {
  return (
    <div className={cn("grid grid-cols-1 xl:grid-cols-12 gap-2.5 lg:min-h-0", className)}>
      {/* Weekly Trade Distribution */}
      <div className="xl:col-span-7 bg-card relative overflow-hidden rounded-xl border border-border p-3 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between lg:h-full">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/70 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="size-2 rounded-full bg-bull animate-pulse shrink-0" />
            <span className="text-sm font-semibold text-foreground truncate">
              {isVi ? "Phân Bổ Giao Dịch Tuần" : "Weekly Trade Distribution"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-sans tabular-nums shrink-0">
            <span className="px-2 py-0.5 rounded bg-bull/10 text-bull font-semibold border border-bull/20">
              <span className="font-mono">{data.winsCount}</span> {isVi ? "Thắng" : "Wins"}
            </span>
            <span className="px-2 py-0.5 rounded bg-bear/10 text-bear font-semibold border border-bear/20">
              <span className="font-mono">{data.lossesCount}</span> {isVi ? "Thua" : "Losses"}
            </span>
          </div>
        </div>

        <div className="h-44 lg:h-auto lg:flex-1 lg:min-h-[160px] mt-2 relative z-10">
          <EvilBarChart
            data={data.weeklyDistribution}
            config={WEEKLY_CONFIG}
            className="h-44 lg:h-full w-full aspect-auto"
            barGap={4}
          >
            <EvilBarChart.XAxis
              dataKey="day"
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            />
            <EvilBarChart.YAxis
              allowDecimals={false}
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            />
            <EvilBarChart.Tooltip roundness="lg" />
            <EvilBarChart.Bar
              dataKey="wins"
              radius={3}
              isClickable
              barProps={{ maxBarSize: 24 }}
            />
            <EvilBarChart.Bar
              dataKey="losses"
              radius={3}
              isClickable
              barProps={{ maxBarSize: 24 }}
            />
          </EvilBarChart>
        </div>
      </div>

      {/* 4 Market Sessions Matrix */}
      <div className="xl:col-span-5 grid grid-cols-2 grid-rows-2 gap-2.5 lg:h-full">
        {[
          { ...data.sessions.london, color: "emerald" },
          { ...data.sessions.newYork, color: "cyan" },
          { ...data.sessions.asia, color: "rose" },
          { ...data.sessions.outside, color: "purple" },
        ].map((sess) => {
          const isProfit = sess.type === "PROFIT";
          const isLoss = sess.type === "LOSS";

          return (
            <div
              key={sess.name}
              className="bg-card relative overflow-hidden rounded-xl border border-border p-3 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group"
            >
              <div className="flex items-center justify-between text-xs gap-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-foreground truncate text-[13px] sm:text-sm">
                  <span className="text-sm">{sess.flag}</span>
                  <span className="truncate">{sess.name}</span>
                </div>
                {sess.timeRangeUtc7 && (
                  <span className="text-xs text-muted-foreground font-mono font-medium shrink-0 tabular-nums">
                    {sess.timeRangeUtc7 === "Khác" && !isVi ? "Other" : sess.timeRangeUtc7}
                  </span>
                )}
              </div>

              <div className="my-2 flex items-baseline justify-between gap-1.5">
                <div
                  className={cn(
                    "text-lg sm:text-xl font-bold font-sans tabular-nums tracking-tight flex items-center gap-1",
                    isProfit && "text-bull",
                    isLoss && "text-bear",
                    !isProfit && !isLoss && "text-foreground",
                  )}
                >
                  {isProfit && <TrendingUpIcon className="size-4" />}
                  {isLoss && <TrendingDownIcon className="size-4" />}
                  <span>
                    {sess.profitPercent > 0 ? "+" : ""}
                    {sess.profitPercent.toFixed(2)}%
                  </span>
                </div>
                <span
                  className={cn(
                    "text-[11px] font-sans font-semibold uppercase px-1.5 py-0.5 rounded shrink-0",
                    isProfit && "text-bull bg-bull/10 border border-bull/20",
                    isLoss && "text-bear bg-bear/10 border border-bear/20",
                    !isProfit && !isLoss && "text-muted-foreground bg-secondary/50",
                  )}
                >
                  {sess.type}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground pt-1.5 border-t border-border/70 font-sans tabular-nums">
                <span>
                  <span className="font-mono text-foreground/85">{sess.trades}</span> {isVi ? "lệnh" : "trades"}
                </span>
                <span
                  className={cn(
                    "font-semibold",
                    isProfit && "text-bull",
                    isLoss && "text-bear",
                  )}
                >
                  <span className="font-mono">{sess.winRate.toFixed(0)}%</span> Win
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
