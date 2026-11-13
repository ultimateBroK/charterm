"use client";

import React from "react";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import { WEEKLY_CONFIG } from "./shared-constants";

export interface WeeklyDistCardProps {
  data: TradingOverviewData;
  isVi: boolean;
}

/**
 * Compact Weekly Trade Distribution rail card (max 160px chart height).
 */
export function WeeklyDistCard({ data, isVi }: WeeklyDistCardProps) {
  const shortWeekly = React.useMemo(
    () =>
      data.weeklyDistribution.map((row) => ({
        ...row,
        shortDay: row.day.slice(0, 3),
      })),
    [data.weeklyDistribution]
  );

  return (
    <section className="bg-card/80 border border-border rounded-xl overflow-hidden min-w-0">
      <header className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-border/75">
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
          {isVi ? "Phân bổ tuần" : "Weekly distribution"}
        </h4>
        <span className="text-[11px] font-mono text-muted-foreground shrink-0">
          <span className="text-bull font-semibold">{data.winsCount}W</span>
          {" · "}
          <span className="text-bear font-semibold">{data.lossesCount}L</span>
        </span>
      </header>

      <div className="p-2">
        <div className="h-[150px] w-full">
          <EvilBarChart
            data={shortWeekly}
            config={WEEKLY_CONFIG}
            className="h-[150px] w-full"
            barGap={3}
          >
            <EvilBarChart.XAxis dataKey="shortDay" />
            <EvilBarChart.YAxis allowDecimals={false} />
            <EvilBarChart.Tooltip roundness="lg" />
            <EvilBarChart.Bar dataKey="wins" radius={3} isClickable barProps={{ maxBarSize: 18 }} />
            <EvilBarChart.Bar dataKey="losses" radius={3} isClickable barProps={{ maxBarSize: 18 }} />
          </EvilBarChart>
        </div>
      </div>
    </section>
  );
}
