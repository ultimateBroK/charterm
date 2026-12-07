"use client";

import React, { memo, useCallback, useMemo } from "react";
import { ShieldAlertIcon, BarChart3Icon } from "lucide-react";
import { Area, ReferenceLine, Tooltip } from "recharts";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import type { QuantEdgeMetrics, RDistributionBucket } from "@/lib/mt5/analytics-types";
import type { EnrichedCumulativePoint } from "@/lib/mt5/cumulative-analytics";
import { Badge } from "@/components/panelui/badge";
import { Frame } from "@/components/panelui/frame";
import { Kpi } from "@/components/panelui/kpi";
import { cn } from "@/lib/utils";
import { FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";

const DD_CONFIG = {
  drawdown: {
    label: "Drawdown",
    colors: { light: ["#e11d48"], dark: ["#f43f5e"] },
  },
} satisfies ChartConfig;

export interface PnlRiskStripProps {
  cumulativePoints: EnrichedCumulativePoint[];
  quantMetrics?: QuantEdgeMetrics;
  rDistribution?: {
    estimatedFromAvgLoss: boolean;
    buckets: RDistributionBucket[];
    above2RCount: number;
    belowMinus1RCount: number;
  };
  isVi: boolean;
  className?: string;
}

function DrawdownTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload?: EnrichedCumulativePoint }> }) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;
  const dd = Number(pt.drawdown ?? 0);
  return (
    <div className={cn("rounded-xl p-2.5 text-xs font-mono space-y-1 z-50", FROSTED_TOOLTIP_SURFACE)}>
      <div className="font-bold text-foreground border-b border-border/60 pb-1">{pt.date}</div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground font-sans">Drawdown:</span>
        <span className={cn("font-bold", dd < -0.01 ? "text-bear" : "text-bull")}>
          {dd < 0 ? `-$${Math.abs(dd).toFixed(2)}` : "$0.00"}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground font-sans">Cum. P&amp;L:</span>
        <span className={cn("font-bold", pt.cumulativePnl >= 0 ? "text-bull" : "text-bear")}>
          {pt.cumulativePnl >= 0 ? "+" : "-"}${Math.abs(pt.cumulativePnl).toFixed(2)}
        </span>
      </div>
    </div>
  );
}

export const PnlRiskStrip = memo(function PnlRiskStrip({
  cumulativePoints,
  quantMetrics,
  rDistribution,
  isVi,
  className,
}: PnlRiskStripProps) {
  const formatDrawdownTick = useCallback(
    (val: number) => (val < 0 ? `-$${Math.abs(val).toFixed(0)}` : "$0"),
    [],
  );

  const maxBucketCount = useMemo(() => {
    const counts = rDistribution?.buckets.map((b) => b.count) ?? [0];
    return Math.max(1, ...counts);
  }, [rDistribution]);

  const maxDdUsd = quantMetrics?.maxDrawdownUsd ?? 0;
  const maxDdPct = quantMetrics?.maxDrawdownPct ?? 0;
  const currentDdUsd = quantMetrics?.currentDrawdownUsd ?? 0;
  const longestRec = quantMetrics?.longestRecoveryTrades ?? 0;
  const sharpe = quantMetrics?.sharpe ?? 0;
  const sortino = quantMetrics?.sortino ?? 0;

  return (
    <div className={cn("grid grid-cols-1 xl:grid-cols-2 gap-2 items-stretch", className)}>
      {/* Left: Underwater Drawdown & Risk Telemetry */}
      <Frame variant="band" className="rounded-2xl flex flex-col justify-between lg:h-full lg:min-h-0">
        <Frame.Header className="px-3 py-1.5 flex-wrap gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlertIcon className="size-3.5 text-bear shrink-0" />
            <Frame.Title className="text-xs sm:text-sm font-bold text-foreground truncate">
              {isVi ? "Sụt Giảm Vốn (Underwater Drawdown)" : "Underwater Drawdown & Recovery"}
            </Frame.Title>
          </div>
          <Frame.Action className="flex items-center gap-1.5 flex-wrap font-mono text-[11px]">
            <Badge variant="destructive" size="sm">
              Max {maxDdUsd < 0 ? `-$${Math.abs(maxDdUsd).toFixed(0)}` : "$0"} ({maxDdPct.toFixed(1)}%)
            </Badge>
            <Badge variant="secondary" size="sm">
              {isVi ? "Phục hồi" : "Rec"}: {longestRec}T
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="rounded-xl p-2.5 flex-1 min-h-0 flex flex-col justify-between gap-1.5">
          <div className="h-28 lg:h-auto lg:flex-1 lg:min-h-[90px] w-full">
            {cumulativePoints.length > 0 ? (
              <EvilAreaChart
                data={cumulativePoints}
                config={DD_CONFIG}
                className="h-28 lg:h-full w-full aspect-auto"
              >
                <EvilAreaChart.XAxis dataKey="date" />
                <EvilAreaChart.YAxis
                  tickFormatter={formatDrawdownTick}
                />
                <Tooltip content={<DrawdownTooltip />} />
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.22)" strokeDasharray="3 3" />
                <Area
                  type="monotone"
                  dataKey="drawdown"
                  stroke="#f43f5e"
                  fill="#f43f5e"
                  fillOpacity={0.18}
                  strokeWidth={1.8}
                  baseValue={0}
                  isAnimationActive={false}
                />
              </EvilAreaChart>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                {isVi ? "Chưa có dữ liệu drawdown" : "No drawdown series yet"}
              </div>
            )}
          </div>

          <Kpi.Group
            orientation="horizontal"
            className="grid grid-cols-4 gap-0 pt-2 border-t border-border/60 divide-border/60 shrink-0 *:px-2 *:first:ps-0 *:last:pe-0"
          >
            <Kpi className="gap-0.5">
              <Kpi.Title className="text-[11px]">Max DD</Kpi.Title>
              <Kpi.Value className="text-xs font-mono font-bold text-bear">
                {maxDdUsd < 0 ? `-$${Math.abs(maxDdUsd).toFixed(1)}` : "$0.0"}
              </Kpi.Value>
            </Kpi>
            <Kpi className="gap-0.5">
              <Kpi.Title className="text-[11px]">Current DD</Kpi.Title>
              <Kpi.Value className={cn("text-xs font-mono font-bold", currentDdUsd < -0.01 ? "text-warn" : "text-bull")}>
                {currentDdUsd < 0 ? `-$${Math.abs(currentDdUsd).toFixed(1)}` : "$0.0"}
              </Kpi.Value>
            </Kpi>
            <Kpi className="gap-0.5">
              <Kpi.Title className="text-[11px]">Sharpe</Kpi.Title>
              <Kpi.Value className={cn("text-xs font-mono font-bold", sharpe >= 1 ? "text-bull" : sharpe >= 0 ? "text-foreground" : "text-bear")}>
                {sharpe.toFixed(2)}
              </Kpi.Value>
            </Kpi>
            <Kpi className="gap-0.5">
              <Kpi.Title className="text-[11px]">Sortino</Kpi.Title>
              <Kpi.Value className={cn("text-xs font-mono font-bold", sortino >= 1 ? "text-bull" : sortino >= 0 ? "text-foreground" : "text-bear")}>
                {sortino.toFixed(2)}
              </Kpi.Value>
            </Kpi>
          </Kpi.Group>
        </Frame.Panel>
      </Frame>

      {/* Right: R-Multiple Distribution Histogram */}
      <Frame variant="band" className="rounded-2xl flex flex-col justify-between lg:h-full lg:min-h-0">
        <Frame.Header className="px-3 py-1.5 flex-wrap gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3Icon className="size-3.5 text-info shrink-0" />
            <Frame.Title className="text-xs sm:text-sm font-bold text-foreground truncate">
              {isVi ? "Phân Phối R-Multiple" : "R-Multiple Distribution"}
            </Frame.Title>
            {rDistribution?.estimatedFromAvgLoss && (
              <span className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-muted/60">
                {isVi ? "ước tính theo Avg Loss" : "vs Avg Loss"}
              </span>
            )}
          </div>
          <Frame.Action className="flex items-center gap-1.5 flex-wrap font-mono text-[11px]">
            <Badge variant="success" size="sm">
              ≥+2R: {rDistribution?.above2RCount ?? 0}
            </Badge>
            <Badge variant="destructive" size="sm">
              &lt;-1R: {rDistribution?.belowMinus1RCount ?? 0}
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="rounded-xl p-2.5 flex-1 min-h-0 flex flex-col justify-between gap-1.5">
          <div className="grid grid-cols-7 gap-1.5 items-end h-28 lg:h-auto lg:flex-1 lg:min-h-[90px] pt-3">
            {(rDistribution?.buckets ?? []).map((b) => {
              const heightPct = b.count > 0 ? Math.max(12, Math.round((b.count / maxBucketCount) * 100)) : 4;
              const barColor =
                b.count === 0
                  ? "bg-muted/40"
                  : b.tone === "win"
                    ? "bg-bull/80 hover:bg-bull"
                    : b.tone === "loss"
                      ? "bg-bear/80 hover:bg-bear"
                      : "bg-info/70 hover:bg-info";
              return (
                <div
                  key={b.bucket}
                  title={`${b.bucket}: ${b.count} ${isVi ? "lệnh" : "trades"} · Net ${b.netPnl >= 0 ? "+" : "-"}$${Math.abs(b.netPnl).toFixed(1)}`}
                  className="h-full flex flex-col items-center justify-end gap-1"
                >
                  <span className="text-[10px] font-mono font-bold text-foreground/85 leading-none">
                    {b.count}
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      className={cn("w-full rounded-t-md transition-[height,background-color] duration-200", barColor)}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-7 gap-1.5 pt-1.5 border-t border-border/60 text-center font-mono shrink-0">
            {(rDistribution?.buckets ?? []).map((b) => (
              <div key={b.bucket} className="min-w-0">
                <div className="text-[10px] font-bold text-foreground/90 truncate">{b.bucket}</div>
                <div
                  className={cn(
                    "text-[9px] truncate",
                    b.netPnl > 0.01 ? "text-bull" : b.netPnl < -0.01 ? "text-bear" : "text-muted-foreground",
                  )}
                >
                  {b.count > 0
                    ? `${b.netPnl >= 0 ? "+" : "-"}$${Math.abs(b.netPnl).toFixed(0)}`
                    : "—"}
                </div>
              </div>
            ))}
          </div>
        </Frame.Panel>
      </Frame>
    </div>
  );
});
