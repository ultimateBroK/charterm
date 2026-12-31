"use client";

import React, { memo, useCallback, useMemo, useRef } from "react";
import { ShieldAlertIcon, BarChart3Icon } from "lucide-react";
import { AreaChart } from "@/components/panelui/area-chart";
import type { QuantEdgeMetrics, RDistributionBucket } from "@/lib/mt5/analytics-types";
import type { EnrichedCumulativePoint } from "@/lib/mt5/cumulative-analytics";
import { Badge } from "@/components/panelui/badge";
import { Frame } from "@/components/panelui/frame";
import { Kpi } from "@/components/panelui/kpi";
import { formatCompactUsdCell, formatUsdAxisTick } from "@charterm/ui/format";
import { formatCurrency } from "@/lib/mt5/format";
import { cn } from "@/lib/utils";
import { useContainerHeight } from "./use-container-height";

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

export const PnlRiskStrip = memo(function PnlRiskStrip({
  cumulativePoints,
  quantMetrics,
  rDistribution,
  isVi,
  className,
}: PnlRiskStripProps) {
  const drawdownWrapRef = useRef<HTMLDivElement>(null);
  const drawdownHeight = useContainerHeight(drawdownWrapRef, 120, 96);

  const drawdownSpan = useMemo(() => {
    let min = 0;
    let max = 0;
    for (const pt of cumulativePoints) {
      const dd = Number(pt.drawdown ?? 0);
      if (dd < min) min = dd;
      if (dd > max) max = dd;
    }
    return max - min;
  }, [cumulativePoints]);

  const formatDrawdownTick = useCallback(
    (val: number) => formatUsdAxisTick(val, { span: drawdownSpan, ticks: 4 }),
    [drawdownSpan],
  );

  const drawdownData = useMemo(
    () => cumulativePoints.map((pt) => ({ date: pt.date, drawdown: Number(pt.drawdown ?? 0) })),
    [cumulativePoints],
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
        <Frame.Header className="px-3 py-1.5 flex flex-wrap justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlertIcon className="size-3.5 shrink-0" />
            <Frame.Title className="text-xs sm:text-sm font-semibold text-foreground whitespace-normal">
              {isVi ? "Sụt Giảm Vốn (Underwater Drawdown)" : "Underwater Drawdown & Recovery"}
            </Frame.Title>
          </div>
          <Frame.Action className="flex items-center gap-1.5 flex-wrap font-mono text-micro">
            <Badge variant="destructive" size="sm">
              Max {maxDdUsd < 0 ? formatCurrency(maxDdUsd, { roundWhole: true, currencySymbol: "$" }) : "$0"} ({maxDdPct.toFixed(1)}%)
            </Badge>
            <Badge variant="secondary" size="sm">
              {isVi ? "Phục hồi" : "Rec"}: {longestRec}T
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="rounded-xl p-2.5 flex-1 min-h-0 flex flex-col justify-between gap-1.5">
          <div ref={drawdownWrapRef} className="relative min-h-28 lg:flex-1 lg:min-h-[112px] w-full">
            {drawdownData.length > 0 ? (
              <div className="absolute inset-0 flex items-center">
                <AreaChart
                  data={drawdownData}
                  xDataKey="date"
                  height={drawdownHeight}
                  className="w-full"
                  label="Underwater Drawdown"
                >
                  <AreaChart.Grid />
                  <AreaChart.XAxis />
                  <AreaChart.YAxis format={formatDrawdownTick} />
                  <AreaChart.ReferenceLine y={0} color="muted-foreground" />
                  <AreaChart.Area dataKey="drawdown" color="destructive" fillOpacity={0.22} />
                  <AreaChart.Tooltip
                    labels={{ drawdown: "Drawdown" }}
                    formatValue={(val) => (val < 0 ? formatCurrency(val, { currencySymbol: "$" }) : "$0.00")}
                  />
                </AreaChart>
              </div>
            ) : (
              <div className="h-28 flex items-center justify-center text-xs text-muted-foreground">
                {isVi ? "Chưa có dữ liệu drawdown" : "No drawdown series yet"}
              </div>
            )}
          </div>

          <Kpi.Group
            orientation="horizontal"
            className="grid grid-cols-2 sm:grid-cols-4 gap-y-2 pt-2 border-t border-border/60 divide-border/60 shrink-0 *:px-2 *:first:ps-0 *:last:pe-0"
          >
            <Kpi className="gap-0.5">
              <Kpi.Title className="text-micro">Max DD</Kpi.Title>
              <Kpi.Value className="text-xs font-mono font-bold text-bear">
                {maxDdUsd < 0 ? formatCurrency(maxDdUsd, { decimals: 1, currencySymbol: "$" }) : "$0.0"}
              </Kpi.Value>
            </Kpi>
            <Kpi className="gap-0.5">
              <Kpi.Title className="text-micro">Current DD</Kpi.Title>
              <Kpi.Value className={cn("text-xs font-mono font-bold", currentDdUsd < -0.01 ? "text-warn" : "text-bull")}>
                {currentDdUsd < 0 ? formatCurrency(currentDdUsd, { decimals: 1, currencySymbol: "$" }) : "$0.0"}
              </Kpi.Value>
            </Kpi>
            <Kpi className="gap-0.5">
              <Kpi.Title className="text-micro">Sharpe</Kpi.Title>
              <Kpi.Value className={cn("text-xs font-mono font-bold", sharpe >= 1 ? "text-bull" : sharpe >= 0 ? "text-foreground" : "text-bear")}>
                {sharpe.toFixed(2)}
              </Kpi.Value>
            </Kpi>
            <Kpi className="gap-0.5">
              <Kpi.Title className="text-micro">Sortino</Kpi.Title>
              <Kpi.Value className={cn("text-xs font-mono font-bold", sortino >= 1 ? "text-bull" : sortino >= 0 ? "text-foreground" : "text-bear")}>
                {sortino.toFixed(2)}
              </Kpi.Value>
            </Kpi>
          </Kpi.Group>
        </Frame.Panel>
      </Frame>

      {/* Right: R-Multiple Distribution Histogram */}
      <Frame variant="band" className="rounded-2xl flex flex-col justify-between lg:h-full lg:min-h-0">
        <Frame.Header className="px-3 py-1.5 flex flex-wrap justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3Icon className="size-3.5 shrink-0" />
            <Frame.Title className="text-xs sm:text-sm font-semibold text-foreground whitespace-normal">
              {isVi ? "Phân Phối R-Multiple" : "R-Multiple Distribution"}
            </Frame.Title>
            {rDistribution?.estimatedFromAvgLoss && (
              <span className="text-micro font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-muted/60">
                {isVi ? "ước tính theo Avg Loss" : "vs Avg Loss"}
              </span>
            )}
          </div>
          <Frame.Action className="flex items-center gap-1.5 flex-wrap font-mono text-micro">
            <Badge variant="success" size="sm">
              ≥+2R: {rDistribution?.above2RCount ?? 0}
            </Badge>
            <Badge variant="destructive" size="sm">
              &lt;-1R: {rDistribution?.belowMinus1RCount ?? 0}
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="rounded-xl p-2.5 flex-1 min-h-0 flex flex-col justify-between gap-1.5">
          <div className="max-sm:overflow-x-auto sm:contents">
          <div className="max-sm:min-w-[420px] grid grid-cols-7 gap-1.5 items-end h-28 lg:h-auto lg:flex-1 lg:min-h-[90px] pt-3">
            {(rDistribution?.buckets ?? []).map((b) => {
              const heightPct = b.count > 0 ? Math.max(12, Math.round((b.count / maxBucketCount) * 100)) : 4;
              const barColor =
                b.count === 0
                  ? "bg-muted/40"
                  : b.tone === "win"
                    ? "bg-[#00df81] hover:brightness-95"
                    : b.tone === "loss"
                      ? "bg-[#f43f5e] hover:brightness-95"
                      : "bg-info/70 hover:bg-info";
              return (
                <div
                  key={b.bucket}
                  title={`${b.bucket}: ${b.count} ${isVi ? "lệnh" : "trades"}, Net ${b.netPnl >= 0 ? "+" : "-"}$${Math.abs(b.netPnl).toFixed(1)}`}
                  className="h-full flex flex-col items-center justify-end gap-1"
                >
                  <span className="text-micro font-mono font-bold text-foreground/85 leading-none">
                    {b.count}
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      className={cn("w-full rounded-t-md transition-colors duration-200", barColor)}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="max-sm:min-w-[420px] grid grid-cols-7 gap-1.5 pt-1.5 border-t border-border/60 text-center font-mono shrink-0">
            {(rDistribution?.buckets ?? []).map((b) => (
              <div key={b.bucket} className="min-w-0">
                <div className="text-micro font-medium text-foreground/90">{b.bucket}</div>
                <div
                  className={cn(
                    "text-micro",
                    b.netPnl > 0.01 ? "text-bull" : b.netPnl < -0.01 ? "text-bear" : "text-muted-foreground",
                  )}
                >
                  {b.count > 0
                    ? formatCompactUsdCell(b.netPnl, "$")
                    : "—"}
                </div>
              </div>
            ))}
          </div>
          </div>
        </Frame.Panel>
      </Frame>
    </div>
  );
});
