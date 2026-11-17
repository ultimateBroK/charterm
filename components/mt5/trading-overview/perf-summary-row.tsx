"use client";

import React from "react";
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
 * Single horizontal row of 4 secondary metrics (13px tabular-mono, never oversized KPI tiles).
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
    <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-border/75 bg-card/80 border border-border rounded-xl overflow-hidden">
      <div className="flex items-baseline justify-between gap-2 px-3.5 py-2.5 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
          Avg R:R
        </span>
        <div className="flex items-baseline gap-1.5 shrink-0">
          <strong className="font-mono text-[13px] font-bold tabular-nums text-foreground">
            {data.lossesCount === 0 && data.winsCount > 0 ? (
              "Max"
            ) : (
              <span className="inline-flex items-baseline font-mono">
                <RollingNumber
                  value={data.avgRealizedRR ?? 0}
                  format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                />
                R
              </span>
            )}
          </strong>
          <span className="text-[11px] text-muted-foreground font-mono">
            target {data.targetRR || 2}:1
          </span>
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2 px-3.5 py-2.5 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
          Win rate
        </span>
        <div className="flex items-baseline gap-1.5 shrink-0">
          <strong className="font-mono text-[13px] font-bold tabular-nums text-foreground">
            <RollingNumber
              value={(data.winRatePercent ?? 0) / 100}
              format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
              className="font-mono"
            />
          </strong>
          <span className="text-[11px] text-muted-foreground font-mono inline-flex items-baseline gap-0.5">
            <RollingNumber value={data.winsCount} format={{ maximumFractionDigits: 0 }} duration={280} />W /{" "}
            <RollingNumber value={data.lossesCount} format={{ maximumFractionDigits: 0 }} duration={280} />L
          </span>
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2 px-3.5 py-2.5 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
          Profit factor
        </span>
        <div className="flex items-baseline gap-1.5 shrink-0">
          <strong
            className={cn(
              "font-mono text-[13px] font-bold tabular-nums",
              (data.profitFactor ?? 0) >= 1 ? "text-bull" : "text-bear"
            )}
          >
            <RollingNumber
              value={data.profitFactor ?? 0}
              format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              className="font-mono"
            />
          </strong>
          <span className="text-[11px] text-muted-foreground font-mono inline-flex items-baseline gap-1">
            <span>avg win</span>
            <RollingNumber
              value={avgWin}
              format={{ style: "currency", currency: "USD", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
              duration={350}
            />
          </span>
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2 px-3.5 py-2.5 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
          {isVi ? "Tổng Pips" : "Cumulative"}
        </span>
        <div className="flex items-baseline gap-1.5 shrink-0">
          <strong
            className={cn(
              "font-mono text-[13px] font-bold tabular-nums",
              totalPips >= 0 ? "text-bull" : "text-bear"
            )}
          >
            <RollingNumber
              value={totalPips}
              format={{ signDisplay: "exceptZero", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
              className="font-mono"
            />
          </strong>
          <span className="text-[11px] text-muted-foreground font-mono">pips</span>
        </div>
      </div>
    </div>
  );
}
