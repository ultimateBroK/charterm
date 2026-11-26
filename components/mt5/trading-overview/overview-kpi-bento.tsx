"use client";

import React from "react";
import { DollarSign, Target, Percent, PieChart } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Kpi } from "@/components/panelui/kpi";
import { RollingNumber } from "@/components/panelui/rolling-number";
import type { TradingOverviewData } from "@/lib/mt5/analytics";

export interface OverviewKpiBentoProps {
  data: TradingOverviewData;
  className?: string;
}

export const OverviewKpiBento: React.FC<OverviewKpiBentoProps> = ({ data, className }) => {
  const isNetProfit = data.netPnL >= 0;
  const totalTrades =
    data.tradingActivity?.totalTrades ??
    data.winsCount + data.lossesCount + data.beCount;
  const profitFactor = data.profitFactor ?? 0;
  const pfTone = profitFactor >= 1.5 ? "good" : profitFactor >= 1.0 ? "neutral" : "bad";
  const pfBadgeVariant = profitFactor >= 1.5 ? "success" : profitFactor >= 1.0 ? "warning" : "destructive";
  const rrRatioPct =
    data.lossesCount === 0 && data.winsCount > 0
      ? 100
      : Math.min(((data.avgRealizedRR || 0) / (data.targetRR || 2)) * 100, 100);
  const quant = data.quantMetrics;
  const sqnVal = quant?.sqn ?? 0;
  const consistencyPct = quant?.consistencyBestDayPct ?? 0;
  const maxDdUsd = quant?.maxDrawdownUsd ?? 0;
  const streakCount = quant?.currentStreakCount ?? 0;
  const streakType = quant?.currentStreakType ?? "flat";

  return (
    <div className={cn("grid grid-cols-2 lg:grid-cols-4 gap-2", className)}>
      {/* Card 1: Net P&L */}
      <Kpi
        surface
        className={cn(
          "rounded-xl p-2 sm:px-2.5 sm:py-1.5 gap-1 justify-between",
          isNetProfit ? "border-bull/35" : "border-bear/35",
        )}
      >
        <Kpi.Header>
          <Kpi.Icon tone={isNetProfit ? "good" : "bad"} className="size-5 rounded-md">
            <DollarSign className="size-3" />
          </Kpi.Icon>
          <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
            Net P&amp;L
          </Kpi.Title>
          <Kpi.Actions>
            <Kpi.Trend
              value={data.netPnLChangePercent}
              variant="badge"
              caption="ROI"
            />
          </Kpi.Actions>
        </Kpi.Header>

        <Kpi.Content layout="inline" className="items-end gap-2">
          <Kpi.Stat>
            <Kpi.Value className={cn("text-kpi-sm sm:text-kpi-sub font-mono font-bold leading-none", isNetProfit ? "text-bull" : "text-bear")}>
              <RollingNumber
                value={data.netPnL}
                format={{ style: "currency", currency: "USD", signDisplay: "exceptZero" }}
              />
            </Kpi.Value>
          </Kpi.Stat>
          <Kpi.Chart
            data={data.sparklineData.map((point) => point.value)}
            color={isNetProfit ? "success" : "destructive"}
            filled
            height={22}
            strokeWidth={1.5}
            className="w-18 sm:w-22 shrink-0"
            aria-label="Net P&L trend"
          />
        </Kpi.Content>

        <Kpi.Footer className="justify-between text-micro border-t border-border/50 pt-1 tabular-nums gap-1">
          <span className="inline-flex items-baseline gap-1">
            <span>Peak:</span>
            <strong className="text-bull font-semibold font-mono">
              <RollingNumber
                value={data.cumulativePnl?.peak ?? 0}
                format={{ style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }}
                duration={380}
              />
            </strong>
          </span>
          <span className="inline-flex items-baseline gap-1">
            <span>Max DD:</span>
            <strong className="text-bear font-semibold font-mono">
              <RollingNumber
                value={maxDdUsd}
                format={{ style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }}
                duration={380}
              />
            </strong>
          </span>
          <span className="hidden xl:inline-flex items-baseline gap-1">
            <span>Trough:</span>
            <strong className="text-bear font-semibold font-mono">
              <RollingNumber
                value={data.cumulativePnl?.trough ?? 0}
                format={{ style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }}
                duration={380}
              />
            </strong>
          </span>
        </Kpi.Footer>
      </Kpi>

      {/* Card 2: Average Realized R:R */}
      <Kpi surface className="rounded-xl p-2 sm:px-2.5 sm:py-1.5 gap-1 justify-between">
        <Kpi.Header>
          <Kpi.Icon tone="neutral" className="size-5 rounded-md bg-info/15 text-info">
            <Target className="size-3" />
          </Kpi.Icon>
          <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
            Avg Realized R:R
          </Kpi.Title>
          <Kpi.Actions>
            <Badge variant="info" size="sm" className="font-mono shrink-0">
              Target {data.targetRR || 2}:1
            </Badge>
          </Kpi.Actions>
        </Kpi.Header>

        <Kpi.Content layout="below" className="items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <Kpi.Value className="text-kpi-sm sm:text-kpi-sub font-mono font-bold leading-none">
              {data.lossesCount === 0 && data.winsCount > 0 ? (
                "Max"
              ) : (
                <span className="inline-flex items-baseline">
                  <RollingNumber
                    value={data.avgRealizedRR ?? 0}
                    format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                  />
                  R
                </span>
              )}
            </Kpi.Value>
            <span className="text-micro text-muted-foreground font-mono inline-flex items-baseline gap-1 shrink-0">
              <span>Ratio:</span>
              <strong className="text-info font-bold">
                {data.lossesCount === 0 && data.winsCount > 0 ? (
                  "100%"
                ) : (
                  <RollingNumber
                    value={(data.avgRealizedRR || 0) / (data.targetRR || 2)}
                    format={{ style: "percent", maximumFractionDigits: 0 }}
                    duration={320}
                  />
                )}
              </strong>
            </span>
          </div>
          {totalTrades >= 2 && (
            <Badge
              variant={sqnVal >= 2 ? "success" : sqnVal >= 1 ? "info" : "secondary"}
              size="sm"
              className="font-mono shrink-0"
              title="System Quality Number (Van Tharp)"
            >
              SQN {sqnVal.toFixed(2)}
            </Badge>
          )}
        </Kpi.Content>

        <Kpi.Progress
          value={Math.min(((data.avgRealizedRR || 0) / 5) * 100, 100)}
          color="info"
          size="xs"
          label={`Target attainment (${Math.round(rrRatioPct)}%)`}
          className="pt-1 border-t border-border/50"
        />
      </Kpi>

      {/* Card 3: Win Rate */}
      <Kpi surface className="rounded-xl p-2 sm:px-2.5 sm:py-1.5 gap-1 justify-between">
        <Kpi.Header>
          <Kpi.Icon tone="good" className="size-5 rounded-md">
            <Percent className="size-3" />
          </Kpi.Icon>
          <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
            Win Rate
          </Kpi.Title>
          <Kpi.Actions>
            <Kpi.Trend
              value={data.winRateChangePercent ?? 0}
              variant="badge"
              caption="vs wk"
            />
          </Kpi.Actions>
        </Kpi.Header>

        <Kpi.Content layout="below" className="items-baseline gap-2">
          <Kpi.Value className="text-kpi-sm sm:text-kpi-sub font-mono font-bold leading-none">
            <RollingNumber
              value={(data.winRatePercent ?? 0) / 100}
              format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
            />
          </Kpi.Value>
          <div className="flex items-center gap-1 font-mono text-micro shrink-0 flex-wrap">
            <Badge variant="success" size="sm" className="font-bold">
              <RollingNumber value={data.winsCount ?? 0} format={{ maximumFractionDigits: 0 }} duration={280} />W
            </Badge>
            <Badge variant="destructive" size="sm" className="font-bold">
              <RollingNumber value={data.lossesCount ?? 0} format={{ maximumFractionDigits: 0 }} duration={280} />L
            </Badge>
            {(data.beCount ?? 0) > 0 && (
              <Badge variant="secondary" size="sm" className="font-bold">
                <RollingNumber value={data.beCount ?? 0} format={{ maximumFractionDigits: 0 }} duration={280} />BE
              </Badge>
            )}
            {streakCount >= 2 && streakType !== "flat" && (
              <Badge
                variant={streakType === "win" ? "success" : "warning"}
                size="sm"
                className="font-bold"
                title="Current active streak"
              >
                {streakCount}{streakType === "win" ? "W" : "L"} strk
              </Badge>
            )}
          </div>
        </Kpi.Content>

        <Kpi.Progress
          value={data.winRatePercent ?? 0}
          color={
            (data.winRatePercent ?? 0) >= 50
              ? "success"
              : (data.winRatePercent ?? 0) >= 35
                ? "warning"
                : "destructive"
          }
          size="xs"
          label={`${data.winsCount ?? 0}W / ${data.lossesCount ?? 0}L`}
          className="pt-1 border-t border-border/50"
        />
      </Kpi>

      {/* Card 4: Profit Factor */}
      <Kpi
        surface
        className={cn(
          "rounded-xl p-2 sm:px-2.5 sm:py-1.5 gap-1 justify-between",
          profitFactor >= 1.5
            ? "border-bull/35"
            : profitFactor >= 1.0
              ? "border-warn/35"
              : "border-bear/35",
        )}
      >
        <Kpi.Header>
          <Kpi.Icon tone={pfTone} className="size-5 rounded-md">
            <PieChart className="size-3" />
          </Kpi.Icon>
          <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
            Profit Factor
          </Kpi.Title>
          <Kpi.Actions>
            <Badge variant={pfBadgeVariant} size="sm" className="font-bold uppercase tracking-tight shrink-0">
              {profitFactor >= 1.5
                ? "EXCELLENT"
                : profitFactor >= 1.0
                  ? "PROFITABLE"
                  : "REDUCE RISK"}
            </Badge>
          </Kpi.Actions>
        </Kpi.Header>

        <Kpi.Content layout="below" className="items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <Kpi.Value className={cn("text-kpi-sm sm:text-kpi-sub font-mono font-bold leading-none", profitFactor >= 1.0 ? "text-bull" : "text-bear")}>
              <RollingNumber
                value={profitFactor}
                format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              />
            </Kpi.Value>
            <div className="text-micro text-muted-foreground font-sans tabular-nums shrink-0">
              Total:{" "}
              <strong className="text-foreground font-semibold font-mono">
                <RollingNumber value={totalTrades} />
              </strong>
            </div>
          </div>
          {consistencyPct > 0 && (
            <Badge
              variant={consistencyPct > 30 ? "warning" : "success"}
              size="sm"
              className="font-mono shrink-0"
              title="Best single day share of net profit (Prop consistency)"
            >
              Best Day {consistencyPct.toFixed(0)}%
            </Badge>
          )}
        </Kpi.Content>

        <Kpi.Footer className="justify-between text-micro border-t border-border/50 pt-1 tabular-nums">
          <span className="inline-flex items-baseline gap-1">
            <span>Avg Win:</span>
            <strong className="text-bull font-semibold font-mono">
              <RollingNumber
                value={data.pnlStats?.avgWinningTrade ?? 0}
                format={{ style: "currency", currency: "USD", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                duration={350}
              />
            </strong>
          </span>
          <span className="inline-flex items-baseline gap-1">
            <span>Avg Loss:</span>
            <strong className="text-bear font-semibold font-mono">
              <RollingNumber
                value={data.pnlStats?.avgLosingTrade ?? 0}
                format={{ style: "currency", currency: "USD", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                duration={350}
              />
            </strong>
          </span>
        </Kpi.Footer>
      </Kpi>
    </div>
  );
};
