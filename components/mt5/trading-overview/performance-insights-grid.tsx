"use client";

import React from "react";
import { ClockIcon, ArrowUpRightIcon, ArrowDownRightIcon } from "lucide-react";
import { PieChart } from "@/components/panelui/pie-chart";
import type {
  DirectionSideStats,
  DurationBucketStat,
  QuantEdgeMetrics,
  TradingOverviewData,
} from "@/lib/mt5/analytics-types";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Progress } from "@/components/panelui/progress";
import { cn } from "@/lib/utils";

export function QuantEdgeStrip({
  quant,
  isVi,
}: {
  quant?: QuantEdgeMetrics;
  isVi: boolean;
}) {
  if (!quant) return null;

  const items = [
    {
      label: "Sharpe",
      value: quant.sharpe.toFixed(2),
      tone: quant.sharpe >= 1.5 ? "text-bull" : quant.sharpe >= 0.5 ? "text-foreground" : "text-bear",
      hint: isVi ? "Lợi nhuận điều chỉnh rủi ro (ngày)" : "Annualized daily Sharpe ratio",
    },
    {
      label: "Sortino",
      value: quant.sortino.toFixed(2),
      tone: quant.sortino >= 2 ? "text-bull" : quant.sortino >= 0.5 ? "text-foreground" : "text-bear",
      hint: isVi ? "Chỉ tính độ biến động ngày thua" : "Downside-risk adjusted return",
    },
    {
      label: "SQN",
      value: quant.sqn.toFixed(2),
      tone: quant.sqn >= 2 ? "text-bull" : quant.sqn >= 1 ? "text-info" : "text-warn",
      hint: isVi ? "Van Tharp System Quality Number" : "Van Tharp System Quality Number",
    },
    {
      label: "Half-Kelly",
      value: `${quant.halfKellyPct.toFixed(1)}%`,
      tone: quant.halfKellyPct > 0 ? "text-primary" : "text-muted-foreground",
      hint: isVi ? "Tỷ trọng rủi ro tối ưu an toàn" : "Conservative optimal risk per trade",
    },
    {
      label: "Z-Score",
      value: quant.zScore.toFixed(2),
      tone: Math.abs(quant.zScore) >= 1.96 ? "text-warn" : "text-foreground",
      hint: isVi ? "Kiểm định chuỗi thắng/thua ngẫu nhiên" : "Runs-test streak dependence Z-score",
    },
    {
      label: "Max DD",
      value: `${quant.maxDrawdownPct.toFixed(1)}%`,
      tone: Math.abs(quant.maxDrawdownPct) >= 5 ? "text-bear" : "text-foreground",
      hint: isVi ? "Sụt giảm tối đa từ đỉnh equity" : "Max peak-to-trough drawdown %",
    },
  ];

  return (
    <div className="mt-1.5 pt-1.5 border-t border-border/70 grid grid-cols-3 sm:grid-cols-6 gap-1.5 relative z-10">
      {items.map((item) => (
        <div
          key={item.label}
          title={item.hint}
          className="flex flex-col gap-0.5 font-mono tabular-nums xl:flex-row xl:items-baseline xl:gap-2"
        >
          <span className="text-micro font-sans text-muted-foreground truncate">{item.label}</span>
          <span className={cn("text-xs font-bold shrink-0", item.tone)}>{item.value}</span>
        </div>
      ))}
    </div>
  );
}

function SideCard({
  title,
  side,
  accent,
  isVi,
}: {
  title: string;
  side: DirectionSideStats;
  accent: "bull" | "info";
  isVi: boolean;
}) {
  const Icon = accent === "bull" ? ArrowUpRightIcon : ArrowDownRightIcon;
  return (
    <div className="bg-muted/45 border border-border rounded-xl p-2 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <Icon className={cn("size-3.5", accent === "bull" ? "text-bull" : "text-info")} />
          <span>{title}</span>
        </div>
        <span className="font-mono text-micro tabular-nums text-muted-foreground">
          {side.trades} {isVi ? "lệnh" : side.trades === 1 ? "trade" : "trades"} · {side.sharePct.toFixed(0)}%
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-micro font-mono tabular-nums">
        <div className="flex justify-between">
          <span className="font-sans text-muted-foreground">Net P&amp;L</span>
          <strong className={side.netPnl >= 0 ? "text-bull" : "text-bear"}>
            {side.netPnl >= 0 ? "+" : "-"}${Math.abs(side.netPnl).toFixed(2)}
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-muted-foreground">Win Rate</span>
          <strong className="text-foreground">{side.winRate.toFixed(1)}%</strong>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-muted-foreground">PF</span>
          <strong className="text-foreground">{side.profitFactor.toFixed(2)}</strong>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-muted-foreground">Avg R:R</span>
          <strong className="text-foreground">{side.avgRR.toFixed(2)}R</strong>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-muted-foreground">{isVi ? "Kỳ vọng" : "Exp."}</span>
          <strong className={side.expectancy >= 0 ? "text-bull" : "text-bear"}>
            {side.expectancy >= 0 ? "+" : "-"}${Math.abs(side.expectancy).toFixed(1)}
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-muted-foreground">{isVi ? "Giữ TB" : "Hold"}</span>
          <strong className="text-foreground">{side.avgDuration}</strong>
        </div>
      </div>
    </div>
  );
}

export interface DirectionAndDurationPanelProps {
  directionFilter: "All" | "Long" | "Short";
  onDirectionChange: (dir: "All" | "Long" | "Short") => void;
  computedLongShortStats: TradingOverviewData["longShortStats"];
  directionComparison?: TradingOverviewData["directionComparison"];
  durationBuckets?: DurationBucketStat[];
  isVi: boolean;
  cardClassName: string;
}

export function DirectionAndDurationPanel({
  directionFilter,
  onDirectionChange,
  computedLongShortStats,
  directionComparison,
  durationBuckets = [],
  isVi,
  cardClassName,
}: DirectionAndDurationPanelProps) {
  const maxAbsDurPnl = Math.max(1, ...durationBuckets.map((b) => Math.abs(b.netPnl)));
  const bestDurBucketKey = React.useMemo(() => {
    const active = durationBuckets.filter((b) => b.trades > 0);
    if (!active.length) return null;
    const top = [...active].sort((a, b) => b.netPnl - a.netPnl)[0];
    return top && top.netPnl > 0 ? top.key : null;
  }, [durationBuckets]);

  const longSide = directionComparison?.long;
  const shortSide = directionComparison?.short;

  return (
    <div
      className={cn(
        cardClassName,
        "flex flex-col justify-between gap-2 relative overflow-y-auto scrollbar-thin",
      )}
    >
      <div className="flex flex-wrap items-center justify-between relative z-10 shrink-0 gap-2">
        <h3 className="text-sm font-semibold">
          {isVi ? "Hướng và thời gian giữ lệnh" : "Trade direction and duration"}
        </h3>
        <ButtonGroup aria-label={isVi ? "Hướng lệnh" : "Direction filter"}>
          {(["All", "Long", "Short"] as const).map((dir) => (
            <Button
              key={dir}
              variant="ghost"
              size="xs"
              aria-pressed={directionFilter === dir}
              onClick={() => onDirectionChange(dir)}
              className="h-6 px-2.5 text-xs font-semibold"
            >
              {isVi && dir === "All" ? "Tất cả" : dir}
            </Button>
          ))}
        </ButtonGroup>
      </div>

      {/* Top Block: Side-by-Side Long vs Short (when All) OR Filtered Win/Loss Gauge */}
      {directionFilter === "All" && longSide && shortSide ? (
        <div className="space-y-2 relative z-10">
          <div className="space-y-1">
            <Progress
              size="xs"
              aria-label="Long vs Short split"
              segments={
                longSide.trades + shortSide.trades > 0
                  ? [
                      { value: longSide.sharePct, color: "success", label: "Long" },
                      { value: shortSide.sharePct, color: "info", label: "Short" },
                    ]
                  : [{ value: 100, color: "muted" }]
              }
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <SideCard title="LONG (BUY)" side={longSide} accent="bull" isVi={isVi} />
            <SideCard title="SHORT (SELL)" side={shortSide} accent="info" isVi={isVi} />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center relative z-10">
          <div className="md:col-span-4 flex flex-col items-center justify-center">
            <div className="h-36 sm:h-40 w-full relative flex items-center justify-center overflow-hidden">
              <PieChart
                data={[
                  { label: "Win", value: computedLongShortStats.win.totalWinners, color: "success" },
                  { label: "Loss", value: computedLongShortStats.loss.totalLosers, color: "destructive" },
                ]}
                size={156}
                innerRadius={0.62}
                startAngle={-90}
                endAngle={90}
                padAngle={2}
                label="Win/Loss Split"
                className="translate-y-7"
              >
                <PieChart.Slices />
              </PieChart>
              <div className="absolute inset-x-0 bottom-2 flex flex-col items-center justify-end pointer-events-none select-none">
                <span className="text-micro text-muted-foreground font-medium">
                  {computedLongShortStats.totalTrades} {isVi ? "lệnh" : "trades"}
                </span>
                <span className="text-lg font-black font-mono text-foreground leading-tight tabular-nums">
                  {computedLongShortStats.totalTrades > 0
                    ? `${((computedLongShortStats.win.totalWinners / computedLongShortStats.totalTrades) * 100).toFixed(1)}%`
                    : "0.0%"}
                </span>
              </div>
            </div>
          </div>

          <div className="md:col-span-8 grid grid-cols-2 gap-2.5 text-xs">
            <div className="space-y-1.5 bg-muted/50 border border-border p-2.5 rounded-xl">
              <div className="flex items-center gap-2 font-bold text-bull">
                <span>Win Statistics</span>
              </div>
              <div className="space-y-1 text-micro">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Winners</span>
                  <span className="font-bold font-mono text-foreground">{computedLongShortStats.win.totalWinners}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Best Win</span>
                  <span className="font-bold font-mono text-bull">
                    {computedLongShortStats.win.bestWin > 0 ? `$${computedLongShortStats.win.bestWin}` : "-"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Average Win</span>
                  <span className="font-bold font-mono text-bull">
                    {computedLongShortStats.win.avgWin > 0 ? `$${computedLongShortStats.win.avgWin}` : "-"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avg Win Duration</span>
                  <span className="font-bold font-mono text-foreground">{computedLongShortStats.win.avgWinDuration}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Max Win Streak</span>
                  <span className="font-bold font-mono text-foreground">{computedLongShortStats.win.maxWinStreak}</span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 bg-muted/50 border border-border p-2.5 rounded-xl">
              <div className="flex items-center gap-2 font-bold text-bear">
                <span>Loss Statistics</span>
              </div>
              <div className="space-y-1 text-micro">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Losers</span>
                  <span className="font-bold font-mono text-foreground">{computedLongShortStats.loss.totalLosers}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Worst Loss</span>
                  <span className="font-bold font-mono text-bear">
                    {computedLongShortStats.loss.worstLoss < 0 ? `-$${Math.abs(computedLongShortStats.loss.worstLoss)}` : "-"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Average Loss</span>
                  <span className="font-bold font-mono text-bear">
                    {computedLongShortStats.loss.avgLoss < 0 ? `-$${Math.abs(computedLongShortStats.loss.avgLoss)}` : "-"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avg Loss Duration</span>
                  <span className="font-bold font-mono text-foreground">{computedLongShortStats.loss.avgLossDuration}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Max Loss Streak</span>
                  <span className="font-bold font-mono text-foreground">{computedLongShortStats.loss.maxLossStreak}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Block: Holding Duration vs P&L Buckets */}
      {durationBuckets.length > 0 && (() => {
        const activeDur = durationBuckets.filter((b) => b.trades > 0);
        const bestDur = activeDur.length >= 2
          ? activeDur.reduce((best, b) => (b.netPnl > best.netPnl ? b : best), activeDur[0]!)
          : null;
        const worstDur = activeDur.length >= 2
          ? activeDur.reduce((worst, b) => (b.netPnl < worst.netPnl ? b : worst), activeDur[0]!)
          : null;
        const showDurInsight = Boolean(bestDur && worstDur && bestDur.key !== worstDur.key && (bestDur.netPnl > 0 || worstDur.netPnl < 0));
        return (
        <div className="pt-1.5 border-t border-border/70 flex-1 min-h-0 flex flex-col gap-1.5 relative z-10">
          <div className="flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-1.5 font-semibold text-foreground/90">
              <ClockIcon className="size-3.5 text-warn" />
              <span>{isVi ? "Lợi nhuận theo thời gian giữ lệnh" : "P&L by holding time"}</span>
            </div>
            <span className="text-micro font-mono text-muted-foreground">
              {isVi
                ? `Thắng TB ${computedLongShortStats.win.avgWinDuration} · Thua TB ${computedLongShortStats.loss.avgLossDuration}`
                : `Avg Win ${computedLongShortStats.win.avgWinDuration} · Avg Loss ${computedLongShortStats.loss.avgLossDuration}`}
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col gap-1.5">
            {durationBuckets.map((b) => {
              const widthPct = b.trades > 0 ? Math.max(8, Math.round((Math.abs(b.netPnl) / maxAbsDurPnl) * 100)) : 0;
              const isBest = b.key === bestDurBucketKey;
              return (
                <div
                  key={b.key}
                  className={cn(
                    "flex-1 min-h-[28px] grid grid-cols-12 items-center gap-2 px-2.5 py-1 rounded-lg text-micro font-mono tabular-nums",
                    isBest ? "bg-bull/[0.06] border border-bull/30" : "bg-muted/25 border border-border/40",
                  )}
                >
                  <span className="col-span-3 sm:col-span-2 font-semibold text-foreground truncate">
                    {b.label}
                  </span>
                  <span className="col-span-2 text-muted-foreground">
                    {b.trades}T · {b.trades > 0 ? `${b.winRate.toFixed(0)}%` : "—"}
                  </span>
                  <div className="col-span-4 sm:col-span-5 h-1.5 rounded-full bg-muted/60 overflow-hidden">
                    {b.trades > 0 && (
                      <div
                        className={cn("h-full rounded-full", b.netPnl >= 0 ? "bg-bull" : "bg-bear")}
                        style={{ width: `${widthPct}%` }}
                      />
                    )}
                  </div>
                  <span
                    className={cn(
                      "col-span-3 text-right font-bold",
                      b.netPnl > 0.01 ? "text-bull" : b.netPnl < -0.01 ? "text-bear" : "text-muted-foreground",
                    )}
                  >
                    {b.trades > 0
                      ? `${b.netPnl >= 0 ? "+" : "-"}$${Math.abs(b.netPnl).toFixed(0)} · PF ${b.profitFactor.toFixed(1)}`
                      : "—"}
                  </span>
                </div>
              );
            })}
          </div>

          {showDurInsight && bestDur && worstDur && (
            <div className="mt-auto pt-1 flex flex-wrap items-center justify-between gap-2 text-micro font-mono text-muted-foreground border-t border-border/40">
              <span>
                {isVi ? "Khung hiệu quả nhất:" : "Best window:"}{" "}
                <strong className="text-bull">{bestDur.label}</strong> ({bestDur.netPnl >= 0 ? "+" : "-"}${Math.abs(bestDur.netPnl).toFixed(0)} · {bestDur.winRate.toFixed(0)}% WR)
              </span>
              <span>
                {isVi ? "Rò rỉ nhất:" : "Weakest:"}{" "}
                <strong className="text-bear">{worstDur.label}</strong> ({worstDur.netPnl >= 0 ? "+" : "-"}${Math.abs(worstDur.netPnl).toFixed(0)} · {worstDur.winRate.toFixed(0)}% WR)
              </span>
            </div>
          )}
        </div>
        );
      })()}

    </div>
  );
}
