"use client";

import React from "react";
import { BarChart } from "@/components/panelui/bar-chart";
import { Badge } from "@/components/panelui/badge";
import { Frame } from "@/components/panelui/frame";
import type { TradingOverviewData } from "@/lib/mt5/analytics";

export interface WeeklyDistCardProps {
  data: TradingOverviewData;
  isVi: boolean;
}

/**
 * Compact Weekly Trade Distribution rail card using PanelUI Frame + BarChart.
 */
export function WeeklyDistCard({ data, isVi }: WeeklyDistCardProps) {
  const shortWeekly = React.useMemo(
    () =>
      data.weeklyDistribution.map((row) => ({
        shortDay: row.day.slice(0, 3),
        wins: row.wins,
        losses: row.losses,
      })),
    [data.weeklyDistribution],
  );

  return (
    <Frame variant="band" className="rounded-2xl min-w-0">
      <Frame.Header className="px-3 py-1.5">
        <Frame.Title className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
          {isVi ? "Phân bổ tuần" : "Weekly distribution"}
        </Frame.Title>
        <Frame.Action className="flex items-center gap-1 font-mono">
          <Badge variant="success" size="sm">
            {data.winsCount}W
          </Badge>
          <Badge variant="destructive" size="sm">
            {data.lossesCount}L
          </Badge>
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="rounded-xl p-2.5">
        <BarChart
          data={shortWeekly}
          xDataKey="shortDay"
          aspectRatio={2.35}
          barGap={0.28}
          barWidth={18}
          label={isVi ? "Phân bổ lệnh thắng thua theo ngày trong tuần" : "Weekly win and loss distribution"}
        >
          <BarChart.Grid rows={3} />
          <BarChart.Bar dataKey="wins" color="success" />
          <BarChart.Bar dataKey="losses" color="destructive" />
          <BarChart.XAxis />
          <BarChart.YAxis ticks={3} />
          <BarChart.Tooltip
            labels={{
              wins: isVi ? "Thắng" : "Wins",
              losses: isVi ? "Thua" : "Losses",
            }}
          />
        </BarChart>
      </Frame.Panel>
    </Frame>
  );
}
