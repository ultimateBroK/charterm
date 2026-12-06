"use client";

import React, { useMemo } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Frame } from "@/components/panelui/frame";
import { Kpi } from "@/components/panelui/kpi";
import { LineChart } from "@/components/panelui/line-chart";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { useI18n } from "@/lib/i18n";
import type { TradingOverviewData } from "@/lib/mt5/analytics";

export interface OverviewKpiBentoProps {
  data: TradingOverviewData;
  className?: string;
}

export const OverviewKpiBento: React.FC<OverviewKpiBentoProps> = ({ data, className }) => {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const totalTrades =
    data.tradingActivity?.totalTrades ??
    data.winsCount + data.lossesCount + data.beCount;
  const profitFactor = data.profitFactor ?? 0;
  const quant = data.quantMetrics;
  const sqnVal = quant?.sqn ?? 0;
  const sharpeVal = quant?.sharpe ?? 0;
  const maxDdUsd = quant?.maxDrawdownUsd ?? 0;
  const maxDdPct = quant?.maxDrawdownPct ?? 0;
  const currentDdUsd = quant?.currentDrawdownUsd ?? 0;
  const longestRecTrades = quant?.longestRecoveryTrades ?? 0;
  const streakCount = quant?.currentStreakCount ?? 0;
  const streakType = quant?.currentStreakType ?? "flat";
  const maxWinStreak = data.streaksAndPatterns?.maxWinStreak ?? 0;

  const winRate = data.winRatePercent ?? 0;
  const winRateDelta = data.winRateChangePercent ?? 0;
  const wins = data.winsCount ?? 0;
  const losses = data.lossesCount ?? 0;
  const bes = data.beCount ?? 0;
  const outcomeTotal = Math.max(1, wins + losses + bes);

  // Mathematically coherent Expectancy & Breakeven Edge
  const avgWin = data.pnlStats?.avgWinningTrade ?? 0;
  const avgLoss = Math.abs(data.pnlStats?.avgLosingTrade ?? 0);
  const expectancyUsd =
    data.pnlStats?.avgTradePnL ??
    (totalTrades > 0 ? data.netPnL / totalTrades : 0);
  const payoffRatio = avgLoss > 0 ? avgWin / avgLoss : data.avgRealizedRR ?? 0;
  const breakevenWinRate = payoffRatio > 0 ? (1 / (1 + payoffRatio)) * 100 : 50;
  const edgeOverBreakeven = totalTrades > 0 ? winRate - breakevenWinRate : 0;

  // Underwater drawdown curve (distinct from equity curve in AccountSpine)
  const drawdownChartData = useMemo(() => {
    const pts = data.cumulativePnl?.points ?? [];
    if (pts.length > 1) {
      let runningPeak = 0;
      return pts.map((pt, idx) => {
        if (pt.cumulativePnl > runningPeak) runningPeak = pt.cumulativePnl;
        const dd = Math.min(0, pt.cumulativePnl - runningPeak);
        return {
          label: pt.date || `T${idx + 1}`,
          value: Number(dd.toFixed(2)),
        };
      });
    }
    return [
      { label: "Start", value: 0 },
      { label: "Now", value: Math.min(0, currentDdUsd) },
    ];
  }, [data.cumulativePnl?.points, currentDdUsd]);

  const hasDrawdown = maxDdUsd < -0.01;
  const isAtPeak = Math.abs(currentDdUsd) < 0.5;
  const pfVariant =
    totalTrades === 0
      ? "secondary"
      : profitFactor >= 1.5
        ? "success"
        : profitFactor >= 1.0
          ? "info"
          : "destructive";
  const pfLabel =
    totalTrades === 0
      ? isVi
        ? "Chưa có lệnh"
        : "No trades"
      : profitFactor >= 1.5
        ? isVi
          ? "Hiệu suất cao"
          : "Strong edge"
        : profitFactor >= 1.0
          ? isVi
            ? "Có lợi nhuận"
            : "Net positive"
          : isVi
            ? "Giảm rủi ro"
            : "Below 1.0";

  return (
    <Frame variant="band" className={cn("min-w-0", className)}>
      <Frame.Panel className="p-0 overflow-hidden">
        <Kpi.Group
          orientation="horizontal"
          className={cn(
            "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0",
            "divide-y sm:divide-y-0 lg:divide-x divide-border/60",
            "sm:[&>*:nth-child(odd)]:border-r sm:[&>*:nth-child(n+3)]:border-t",
            "lg:[&>*:nth-child(odd)]:border-r-0 lg:[&>*:nth-child(n+3)]:border-t-0",
            "*:px-3 *:py-2.5 *:first:ps-3 *:last:pe-3",
          )}
        >
          {/* Cell 1: Max Drawdown & Underwater Curve */}
          <Kpi className="justify-between gap-1.5">
            <Kpi.Header className="gap-1.5">
              <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
                {isVi ? "Sụt giảm tối đa" : "Max Drawdown"}
              </Kpi.Title>
              <Kpi.Actions>
                <Badge
                  variant={!hasDrawdown ? "success" : Math.abs(maxDdPct) >= 6 ? "destructive" : "warning"}
                  size="sm"
                  className="font-mono shrink-0"
                >
                  {hasDrawdown
                    ? `-${Math.abs(maxDdPct).toFixed(1)}% DD`
                    : isVi
                      ? "Đỉnh mới"
                      : "At Peak"}
                </Badge>
              </Kpi.Actions>
            </Kpi.Header>

            <Kpi.Content layout="inline" className="items-end gap-2">
              <Kpi.Stat className="gap-0">
                <Kpi.Value
                  className={cn(
                    "text-lg sm:text-xl font-mono font-semibold leading-none",
                    hasDrawdown ? "text-bear" : "text-bull",
                  )}
                >
                  <RollingNumber
                    value={maxDdUsd}
                    format={{
                      style: "currency",
                      currency: "USD",
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    }}
                  />
                </Kpi.Value>
              </Kpi.Stat>
              <LineChart
                data={drawdownChartData}
                xDataKey="label"
                compact
                height={30}
                curve="monotone"
                className="w-20 sm:w-22 shrink-0"
                label={isVi ? "Đường sụt giảm vốn" : "Underwater drawdown"}
              >
                <LineChart.Area
                  dataKey="value"
                  color={hasDrawdown ? "destructive" : "success"}
                  opacity={0.22}
                />
                <LineChart.Line
                  dataKey="value"
                  color={hasDrawdown ? "destructive" : "success"}
                  strokeWidth={1.75}
                />
                <LineChart.ReferenceLine y={0} dashArray="2 3" color="muted-foreground" />
                <LineChart.Tooltip
                  showLabel={false}
                  formatValue={(v) => (v < 0 ? `-$${Math.abs(v).toFixed(2)}` : "$0.00")}
                />
              </LineChart>
            </Kpi.Content>

            <Kpi.Footer className="justify-between text-[11px] pt-1 border-t border-border/50 tabular-nums gap-1">
              <span className="inline-flex items-baseline gap-1">
                <span>{isVi ? "Đỉnh" : "Peak"}</span>
                <strong className="text-bull font-semibold font-mono">
                  <RollingNumber
                    value={Math.max(0, data.cumulativePnl?.peak ?? 0)}
                    format={{
                      style: "currency",
                      currency: "USD",
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    }}
                    duration={380}
                  />
                </strong>
              </span>
              <span className="inline-flex items-baseline gap-1">
                <span>{isVi ? "Hiện tại" : "Current"}</span>
                <strong className={cn("font-semibold font-mono", isAtPeak ? "text-bull" : "text-warn")}>
                  {isAtPeak ? "$0" : `-$${Math.abs(currentDdUsd).toFixed(0)}`}
                </strong>
                {longestRecTrades > 0 && (
                  <span className="text-muted-foreground font-mono">· {longestRecTrades}T</span>
                )}
              </span>
            </Kpi.Footer>
          </Kpi>

          {/* Cell 2: Expectancy & Breakeven Edge */}
          <Kpi className="justify-between gap-1.5">
            <Kpi.Header className="gap-1.5">
              <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
                {isVi ? "Kỳ vọng" : "Expectancy"}
              </Kpi.Title>
              <Kpi.Actions>
                <Badge
                  variant={
                    totalTrades === 0
                      ? "secondary"
                      : edgeOverBreakeven >= 5
                        ? "success"
                        : edgeOverBreakeven >= 0
                          ? "info"
                          : "destructive"
                  }
                  size="sm"
                  className="font-mono shrink-0"
                  title={isVi ? "Lợi thế win rate so với điểm hòa vốn" : "Win rate edge above breakeven"}
                >
                  {totalTrades > 0
                    ? `${edgeOverBreakeven >= 0 ? "+" : ""}${edgeOverBreakeven.toFixed(1)}% vs BE`
                    : isVi
                      ? "Chưa có dữ liệu"
                      : "No edge"}
                </Badge>
              </Kpi.Actions>
            </Kpi.Header>

            <Kpi.Content className="items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1 min-w-0">
                <Kpi.Value
                  className={cn(
                    "text-lg sm:text-xl font-mono font-semibold leading-none",
                    expectancyUsd > 0 ? "text-bull" : expectancyUsd < 0 ? "text-bear" : "text-foreground",
                  )}
                >
                  <RollingNumber
                    value={expectancyUsd}
                    format={{
                      style: "currency",
                      currency: "USD",
                      signDisplay: "exceptZero",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }}
                  />
                </Kpi.Value>
                <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                  {isVi ? "/lệnh" : "/trade"}
                </span>
              </div>
              {totalTrades >= 2 ? (
                <Badge
                  variant={sqnVal >= 2 ? "success" : sqnVal >= 1 ? "info" : "secondary"}
                  size="sm"
                  className="font-mono shrink-0"
                  title="System Quality Number (Van Tharp)"
                >
                  SQN {sqnVal.toFixed(2)}
                </Badge>
              ) : null}
            </Kpi.Content>

            <Kpi.Footer className="justify-between text-[11px] pt-1 border-t border-border/50 tabular-nums gap-1">
              <span>
                Payoff{" "}
                <strong className="font-mono text-foreground">
                  {losses === 0 && wins > 0 ? "Max" : `${payoffRatio.toFixed(2)}:1`}
                </strong>
              </span>
              <span>
                BE WR{" "}
                <strong className="font-mono text-foreground">
                  {breakevenWinRate.toFixed(1)}%
                </strong>
              </span>
            </Kpi.Footer>
          </Kpi>

          {/* Cell 3: Win Rate & Outcome Distribution */}
          <Kpi className="justify-between gap-1.5">
            <Kpi.Header className="gap-1.5">
              <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
                {isVi ? "Tỷ lệ thắng" : "Win Rate"}
              </Kpi.Title>
              <Kpi.Actions>
                <Kpi.Trend
                  value={winRateDelta}
                  variant="badge"
                  caption={isVi ? "tuần" : "vs wk"}
                />
              </Kpi.Actions>
            </Kpi.Header>

            <div className="space-y-1.5">
              <Kpi.Content className="items-baseline justify-between gap-2">
                <Kpi.Value className="text-lg sm:text-xl font-mono font-semibold leading-none">
                  <RollingNumber
                    value={winRate / 100}
                    format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                  />
                </Kpi.Value>
                <div className="flex items-center gap-1 font-mono text-[11px] shrink-0">
                  <span className="text-bull font-semibold">{wins}W</span>
                  <span className="text-muted-foreground">/</span>
                  <span className="text-bear font-semibold">{losses}L</span>
                  {bes > 0 && (
                    <>
                      <span className="text-muted-foreground">/</span>
                      <span className="text-muted-foreground font-semibold">{bes}BE</span>
                    </>
                  )}
                </div>
              </Kpi.Content>

              <Progress
                size="xs"
                aria-label={`${wins} wins, ${losses} losses`}
                segments={
                  wins + losses + bes > 0
                    ? [
                        { value: (wins / outcomeTotal) * 100, color: "success", label: "Wins" },
                        { value: (bes / outcomeTotal) * 100, color: "muted", label: "BE" },
                        { value: (losses / outcomeTotal) * 100, color: "destructive", label: "Losses" },
                      ]
                    : [{ value: 0, color: "muted" }]
                }
              />
            </div>

            <Kpi.Footer className="justify-between text-[11px] pt-1 border-t border-border/50 tabular-nums gap-1">
              <span>
                {isVi ? "Chuỗi thắng:" : "Best streak:"}{" "}
                <strong className="font-mono text-foreground">{maxWinStreak}W</strong>
              </span>
              <span>
                {isVi ? "Hiện tại:" : "Current:"}{" "}
                <strong
                  className={cn(
                    "font-mono",
                    streakType === "win"
                      ? "text-bull"
                      : streakType === "loss"
                        ? "text-bear"
                        : "text-muted-foreground",
                  )}
                >
                  {streakCount > 0 && streakType !== "flat"
                    ? `${streakCount}${streakType === "win" ? "W" : "L"}`
                    : "—"}
                </strong>
              </span>
            </Kpi.Footer>
          </Kpi>

          {/* Cell 4: Profit Factor & Risk-Adjusted Ratio */}
          <Kpi className="justify-between gap-1.5">
            <Kpi.Header className="gap-1.5">
              <Kpi.Title className="text-micro font-semibold uppercase tracking-wider">
                Profit Factor
              </Kpi.Title>
              <Kpi.Actions>
                <Badge variant={pfVariant} size="sm" className="shrink-0">
                  {pfLabel}
                </Badge>
              </Kpi.Actions>
            </Kpi.Header>

            <Kpi.Content className="items-baseline justify-between gap-2">
              <Kpi.Value
                className={cn(
                  "text-lg sm:text-xl font-mono font-semibold leading-none",
                  profitFactor >= 1.0 ? "text-bull" : "text-bear",
                )}
              >
                <RollingNumber
                  value={profitFactor}
                  format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                />
              </Kpi.Value>
              {totalTrades >= 2 ? (
                <Badge
                  variant={sharpeVal >= 1 ? "success" : sharpeVal >= 0 ? "secondary" : "destructive"}
                  size="sm"
                  className="font-mono shrink-0"
                  title="Annualized Sharpe Ratio"
                >
                  Sharpe {sharpeVal.toFixed(2)}
                </Badge>
              ) : (
                <span className="text-[11px] font-mono text-muted-foreground">
                  {totalTrades} {isVi ? "lệnh" : totalTrades === 1 ? "trade" : "trades"}
                </span>
              )}
            </Kpi.Content>

            <Kpi.Footer className="justify-between text-[11px] pt-1 border-t border-border/50 tabular-nums gap-1">
              <span className="inline-flex items-baseline gap-1">
                <span>{isVi ? "TB thắng" : "Avg Win"}</span>
                <strong className="text-bull font-semibold font-mono">
                  <RollingNumber
                    value={avgWin}
                    format={{
                      style: "currency",
                      currency: "USD",
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    }}
                    duration={350}
                  />
                </strong>
              </span>
              <span className="inline-flex items-baseline gap-1">
                <span>{isVi ? "TB thua" : "Avg Loss"}</span>
                <strong className="text-bear font-semibold font-mono">
                  <RollingNumber
                    value={avgLoss}
                    format={{
                      style: "currency",
                      currency: "USD",
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    }}
                    duration={350}
                  />
                </strong>
              </span>
            </Kpi.Footer>
          </Kpi>
        </Kpi.Group>
      </Frame.Panel>
    </Frame>
  );
};
