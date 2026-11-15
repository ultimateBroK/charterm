"use client";

import React from "react";
import { DollarSign, Target, Percent, PieChart } from "lucide-react";
import { cn } from "@/lib/utils";
import { Kpi } from "@/components/panelui/kpi";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import { BentoStatCard } from "@/components/ui/bento-stat-card";
import { ProgressMeter } from "@/components/ui/progress-meter";
import { NumberFlow } from "@/components/ui/number-flow";

export interface OverviewKpiBentoProps {
  data: TradingOverviewData;
  className?: string;
}

export const OverviewKpiBento: React.FC<OverviewKpiBentoProps> = ({ data, className }) => {
  const isNetProfit = data.netPnL >= 0;
  const totalTrades =
    data.tradingActivity?.totalTrades ??
    data.winsCount + data.lossesCount + data.beCount;

  return (
    <div className={cn("grid grid-cols-2 lg:grid-cols-4 gap-2", className)}>
      {/* Card 1: Net P&L */}
      <BentoStatCard
        variant="compact"
        title="Net P&L"
        icon={DollarSign}
        tone={isNetProfit ? "bull" : "bear"}
        delta={{
          value: data.netPnLChangePercent,
          isPercent: true,
          label: "ROI",
        }}
        value={
          <span className={isNetProfit ? "text-bull" : "text-bear"}>
            <NumberFlow
              value={data.netPnL}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero" }}
            />
          </span>
        }
        sparkline={
          <Kpi.Chart
            data={data.sparklineData.map((point) => point.value)}
            color={isNetProfit ? "success" : "destructive"}
            filled
            height={24}
            strokeWidth={1.5}
            aria-label="Net P&L"
          />
        }
        footer={
          <>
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
          </>
        }
      />

      {/* Card 2: Average Realized R:R */}
      <BentoStatCard
        variant="compact"
        title="Avg Realized R:R"
        icon={Target}
        tone="info"
        badge={
          <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-info/10 text-info border border-info/20 shrink-0">
            Target {data.targetRR || 2}:1
          </span>
        }
        value={
          <span className="text-foreground">
            {data.lossesCount === 0 && data.winsCount > 0 ? (
              "Max"
            ) : (
              <NumberFlow
                value={data.avgRealizedRR ?? 0}
                format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                suffix="R"
              />
            )}
          </span>
        }
        subValue={
          <span className="text-xs text-muted-foreground font-mono">
            Ratio:{" "}
            <strong className="text-info font-bold">
              {data.lossesCount === 0 && data.winsCount > 0
                ? "100%"
                : `${(((data.avgRealizedRR || 0) / (data.targetRR || 2)) * 100).toFixed(0)}%`}
            </strong>
          </span>
        }
        progress={
          <ProgressMeter
            value={Math.min(((data.avgRealizedRR || 0) / 5) * 100, 100)}
            tone="info"
            showGlow
          />
        }
      />

      {/* Card 3: Win Rate */}
      <BentoStatCard
        variant="compact"
        title="Win Rate"
        icon={Percent}
        tone="primary"
        delta={{
          value: data.winRateChangePercent ?? 0,
          isPercent: true,
          label: "vs wk",
        }}
        value={
          <span className="text-foreground">
            <NumberFlow
              value={data.winRatePercent ?? 0}
              format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
              suffix="%"
            />
          </span>
        }
        subValue={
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
        }
        progress={
          <ProgressMeter
            segments={[
              {
                value:
                  totalTrades > 0
                    ? ((data.winsCount ?? 0) / totalTrades) * 100
                    : 0,
                tone: "bull",
                label: "Wins",
              },
              ...((data.beCount ?? 0) > 0
                ? [
                    {
                      value: ((data.beCount ?? 0) / totalTrades) * 100,
                      tone: "muted" as const,
                      label: "BE",
                    },
                  ]
                : []),
              {
                value:
                  totalTrades > 0
                    ? ((data.lossesCount ?? 0) / totalTrades) * 100
                    : 0,
                tone: "bear",
                label: "Losses",
              },
            ]}
          />
        }
      />

      {/* Card 4: Profit Factor */}
      <BentoStatCard
        variant="compact"
        title="Profit Factor"
        icon={PieChart}
        tone={
          (data.profitFactor ?? 0) >= 1.5
            ? "bull"
            : (data.profitFactor ?? 0) >= 1.0
              ? "warn"
              : "bear"
        }
        badge={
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
        }
        value={
          <span
            className={
              (data.profitFactor ?? 0) >= 1.0 ? "text-bull" : "text-bear"
            }
          >
            <NumberFlow
              value={data.profitFactor ?? 0}
              format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
            />
          </span>
        }
        subValue={
          <div className="text-right text-xs text-muted-foreground font-sans tabular-nums">
            Total:{" "}
            <strong className="text-foreground font-semibold">
              <NumberFlow value={totalTrades} />
            </strong>{" "}
            trades
          </div>
        }
        footer={
          <>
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
          </>
        }
      />
    </div>
  );
};
