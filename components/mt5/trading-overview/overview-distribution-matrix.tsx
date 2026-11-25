"use client";

import React from "react";
import { TrendingUpIcon, TrendingDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { BarChart } from "@/components/panelui/bar-chart";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { Stat } from "@/components/panelui/stat";
import type { TradingOverviewData } from "@/lib/mt5/analytics";

export interface OverviewDistributionMatrixProps {
  data: TradingOverviewData;
  isVi: boolean;
  className?: string;
}

export const OverviewDistributionMatrix: React.FC<
  OverviewDistributionMatrixProps
> = ({ data, isVi, className }) => {
  const weeklyRows = React.useMemo(
    () =>
      data.weeklyDistribution.map((row) => ({
        day: row.day,
        wins: row.wins,
        losses: row.losses,
      })),
    [data.weeklyDistribution],
  );

  return (
    <div className={cn("grid grid-cols-1 xl:grid-cols-12 gap-2.5 lg:min-h-0", className)}>
      {/* Weekly Trade Distribution */}
      <Frame variant="band" className="xl:col-span-7 rounded-2xl lg:h-full">
        <Frame.Header className="px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="size-2 rounded-full bg-bull shrink-0" />
            <Frame.Title className="text-sm font-semibold text-foreground truncate">
              {isVi ? "Phân Bổ Giao Dịch Tuần" : "Weekly Trade Distribution"}
            </Frame.Title>
          </div>
          <Frame.Action className="flex items-center gap-1.5 font-mono">
            <Badge variant="success" size="sm">
              {data.winsCount} {isVi ? "Thắng" : "Wins"}
            </Badge>
            <Badge variant="destructive" size="sm">
              {data.lossesCount} {isVi ? "Thua" : "Losses"}
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="flex-1 min-h-[180px] rounded-xl p-3 justify-center">
          <BarChart
            data={weeklyRows}
            xDataKey="day"
            aspectRatio={2.5}
            barGap={0.25}
            barWidth={22}
            label={isVi ? "Phân bổ giao dịch tuần" : "Weekly Trade Distribution"}
          >
            <BarChart.Grid rows={4} />
            <BarChart.Bar dataKey="wins" color="success" />
            <BarChart.Bar dataKey="losses" color="destructive" />
            <BarChart.XAxis />
            <BarChart.YAxis ticks={4} />
            <BarChart.Tooltip
              labels={{
                wins: isVi ? "Thắng" : "Wins",
                losses: isVi ? "Thua" : "Losses",
              }}
            />
          </BarChart>
        </Frame.Panel>
      </Frame>

      {/* 4 Market Sessions Matrix */}
      <div className="xl:col-span-5 grid grid-cols-2 grid-rows-2 gap-2.5 lg:h-full">
        {[
          data.sessions.london,
          data.sessions.newYork,
          data.sessions.asia,
          data.sessions.outside,
        ].map((sess) => {
          const isProfit = sess.type === "PROFIT";
          const isLoss = sess.type === "LOSS";
          const badgeVariant = isProfit ? "success" : isLoss ? "destructive" : "secondary";

          return (
            <Card
              key={sess.name}
              size="sm"
              className="rounded-xl p-3 justify-between shadow-none hover:border-primary/40 transition-colors"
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

              <Stat className="my-1.5 items-baseline justify-between gap-1.5">
                <Stat.Value
                  size="sm"
                  className={cn(
                    "text-lg sm:text-xl font-bold flex items-center gap-1",
                    isProfit && "text-bull",
                    isLoss && "text-bear",
                    !isProfit && !isLoss && "text-foreground",
                  )}
                >
                  {isProfit && <TrendingUpIcon className="size-4 shrink-0" />}
                  {isLoss && <TrendingDownIcon className="size-4 shrink-0" />}
                  <span>
                    {sess.profitPercent > 0 ? "+" : ""}
                    {sess.profitPercent.toFixed(2)}%
                  </span>
                </Stat.Value>
                <Badge variant={badgeVariant} size="sm" className="uppercase shrink-0">
                  {sess.type}
                </Badge>
              </Stat>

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
            </Card>
          );
        })}
      </div>
    </div>
  );
};
