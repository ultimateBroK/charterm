"use client";

import React from "react";
import { Kpi } from "@/components/panelui/kpi";
import { RollingNumber } from "@/components/panelui/rolling-number";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import { calculatePipDifference } from "@/lib/forex/instruments";
import { cn } from "@/lib/utils";

export interface PerfSummaryRowProps {
  data: TradingOverviewData;
  history: Mt5HistoryTrade[];
  isVi: boolean;
}

/**
 * Single horizontal row of 4 secondary metrics grouped via PanelUI Kpi.Group.
 */
export function PerfSummaryRow({ data, history, isVi }: PerfSummaryRowProps) {
  const totalPips = React.useMemo(() => {
    let sum = 0;
    for (const t of history) {
      const diff = t.type === "BUY" ? t.closePrice - t.openPrice : t.openPrice - t.closePrice;
      sum += calculatePipDifference(diff, t.symbol);
    }
    return Number(sum.toFixed(1));
  }, [history]);

  const avgWin = data.pnlStats?.avgWinningTrade ?? 0;

  return (
    <Kpi.Group
      surface
      orientation="horizontal"
      className="grid grid-cols-2 lg:grid-cols-4 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-border/75 rounded-xl p-0 *:px-3.5 *:py-2.5 *:first:ps-3.5 *:last:pe-3.5"
    >
      <Kpi className="gap-0.5">
        <Kpi.Header>
          <Kpi.Title className="text-[11px] font-semibold uppercase tracking-[0.06em]">
            Payoff
          </Kpi.Title>
          <Kpi.Actions className="text-[11px] font-mono text-muted-foreground">
            {isVi ? "thắng / thua" : "win / loss"}
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Value className="font-mono text-sm font-bold">
          {data.lossesCount === 0 && data.winsCount > 0 ? (
            "Max"
          ) : (
            <span className="inline-flex items-baseline font-mono">
              <RollingNumber
                value={data.avgRealizedRR ?? 0}
                format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              />
              :1
            </span>
          )}
        </Kpi.Value>
      </Kpi>

      <Kpi className="gap-0.5">
        <Kpi.Header>
          <Kpi.Title className="text-[11px] font-semibold uppercase tracking-[0.06em]">
            Win rate
          </Kpi.Title>
          <Kpi.Actions className="text-[11px] font-mono text-muted-foreground inline-flex items-baseline gap-0.5">
            <RollingNumber value={data.winsCount} format={{ maximumFractionDigits: 0 }} duration={280} />W /{" "}
            <RollingNumber value={data.lossesCount} format={{ maximumFractionDigits: 0 }} duration={280} />L
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Value className="font-mono text-sm font-bold">
          <RollingNumber
            value={(data.winRatePercent ?? 0) / 100}
            format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
            className="font-mono"
          />
        </Kpi.Value>
      </Kpi>

      <Kpi className="gap-0.5">
        <Kpi.Header>
          <Kpi.Title className="text-[11px] font-semibold uppercase tracking-[0.06em]">
            Profit factor
          </Kpi.Title>
          <Kpi.Actions className="text-[11px] font-mono text-muted-foreground inline-flex items-baseline gap-1">
            <span>avg</span>
            <RollingNumber
              value={avgWin}
              format={{ style: "currency", currency: "USD", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
              duration={350}
            />
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Value
          className={cn(
            "font-mono text-sm font-bold",
            (data.profitFactor ?? 0) >= 1 ? "text-bull" : "text-bear",
          )}
        >
          <RollingNumber
            value={data.profitFactor ?? 0}
            format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
            className="font-mono"
          />
        </Kpi.Value>
      </Kpi>

      <Kpi className="gap-0.5">
        <Kpi.Header>
          <Kpi.Title className="text-[11px] font-semibold uppercase tracking-[0.06em]">
            {isVi ? "Tổng Pips" : "Cumulative"}
          </Kpi.Title>
          <Kpi.Actions className="text-[11px] font-mono text-muted-foreground">
            pips
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Value
          className={cn(
            "font-mono text-sm font-bold",
            totalPips >= 0 ? "text-bull" : "text-bear",
          )}
        >
          <RollingNumber
            value={totalPips}
            format={{ signDisplay: "exceptZero", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
            className="font-mono"
          />
        </Kpi.Value>
      </Kpi>
    </Kpi.Group>
  );
}
