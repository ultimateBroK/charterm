"use client";

import React from "react";
import { ClockIcon, InfoIcon, ArrowUpRightIcon, ArrowDownRightIcon } from "lucide-react";
import { EvilPieChart } from "@/components/evilcharts/charts/recharts-pie-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import type {
  DirectionSideStats,
  DurationBucketStat,
  QuantEdgeMetrics,
  TradingOverviewData,
} from "@/lib/mt5/analytics-types";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Progress } from "@/components/panelui/progress";
import { cn } from "@/lib/utils";

const WIN_LOSS_CONFIG = {
  Win: { label: "Win", colors: { light: ["#03624c"], dark: ["#00df81"] } },
  Loss: { label: "Loss", colors: { light: ["#e11d48"], dark: ["#f43f5e"] } },
} satisfies ChartConfig;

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
          className="rounded-lg bg-muted/40 border border-border/60 px-2 py-1 flex items-center justify-between gap-2 font-mono tabular-nums"
        >
          <span className="text-[10px] font-sans text-muted-foreground truncate">{item.label}</span>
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
        <div
          className={cn(
            "flex items-center gap-1.5 text-xs font-bold border-l-2 pl-2",
            accent === "bull" ? "text-bull border-bull" : "text-info border-info",
          )}
        >
          <Icon className="size-3.5" />
          <span>{title}</span>
        </div>
        <Badge variant="secondary" size="sm" className="font-mono text-[10px]">
          {side.trades}T ({side.sharePct.toFixed(0)}%)
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums">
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
        "flex flex-col justify-between gap-2 relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent",
      )}
    >
      <div className="flex items-center justify-between relative z-10 shrink-0 gap-2">
        <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-foreground">
          <span className="size-2 rounded-full bg-info animate-pulse shadow-xs" />
          <span>{isVi ? "Long / Short & Thời Gian Giữ Lệnh" : "Long/Short & Hold-Time Edge"}</span>
          <InfoIcon className="size-3.5 opacity-50 hover:opacity-100 transition-opacity" />
        </div>

        <ButtonGroup aria-label="Direction filter">
          {(["All", "Long", "Short"] as const).map((dir) => (
            <Button
              key={dir}
              variant="ghost"
              size="xs"
              aria-pressed={directionFilter === dir}
              onClick={() => onDirectionChange(dir)}
              className="h-6 px-2.5 text-xs font-semibold"
            >
              {dir}
            </Button>
          ))}
        </ButtonGroup>
      </div>

      {/* Top Block: Side-by-Side Long vs Short (when All) OR Filtered Win/Loss Gauge */}
      {directionFilter === "All" && longSide && shortSide ? (
        <div className="space-y-2 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
              <span className="text-bull font-semibold">
                LONG {longSide.trades} ({longSide.sharePct.toFixed(0)}%)
              </span>
              <span className="text-info font-semibold">
                SHORT {shortSide.trades} ({shortSide.sharePct.toFixed(0)}%)
              </span>
            </div>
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
            <div className="h-36 sm:h-40 w-full relative flex items-center justify-center">
              <EvilPieChart
                data={[
                  { name: "Win", value: computedLongShortStats.win.totalWinners },
                  { name: "Loss", value: computedLongShortStats.loss.totalLosers },
                ]}
                dataKey="value"
                nameKey="name"
                config={WIN_LOSS_CONFIG}
                className="h-full w-full aspect-auto"
              >
                <EvilPieChart.Pie
                  startAngle={180}
                  endAngle={0}
                  innerRadius="62%"
                  outerRadius="88%"
                  paddingAngle={2}
                  isClickable
                  pieProps={{ cx: "50%", cy: "82%", isAnimationActive: false }}
                />
              </EvilPieChart>
              <div className="absolute inset-x-0 bottom-2 flex flex-col items-center justify-end pointer-events-none select-none">
                <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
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
              <div className="flex items-center gap-2 font-bold text-bull border-l-2 border-bull pl-2">
                <span>Win Statistics</span>
              </div>
              <div className="space-y-1 text-[11px]">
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
              <div className="flex items-center gap-2 font-bold text-bear border-l-2 border-bear pl-2">
                <span>Loss Statistics</span>
              </div>
              <div className="space-y-1 text-[11px]">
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
      {durationBuckets.length > 0 && (
        <div className="pt-2 border-t border-border/70 flex-1 min-h-0 flex flex-col justify-between gap-1.5 relative z-10">
          <div className="flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-1.5 font-semibold text-foreground/90">
              <ClockIcon className="size-3.5 text-warn" />
              <span>{isVi ? "Lợi Nhuận Theo Thời Gian Giữ Lệnh" : "Holding-Time vs P&L Edge"}</span>
            </div>
            <span className="text-[10px] font-mono text-muted-foreground">
              {isVi
                ? `Thắng TB ${computedLongShortStats.win.avgWinDuration} · Thua TB ${computedLongShortStats.loss.avgLossDuration}`
                : `Avg Win ${computedLongShortStats.win.avgWinDuration} · Avg Loss ${computedLongShortStats.loss.avgLossDuration}`}
            </span>
          </div>

          <div className="flex-1 flex flex-col gap-1">
            {durationBuckets.map((b) => {
              const widthPct = b.trades > 0 ? Math.max(8, Math.round((Math.abs(b.netPnl) / maxAbsDurPnl) * 100)) : 0;
              const isBest = b.key === bestDurBucketKey;
              return (
                <div
                  key={b.key}
                  className={cn(
                    "flex-1 min-h-[28px] grid grid-cols-12 items-center gap-2 px-2 py-1 rounded-lg text-[11px] font-mono tabular-nums",
                    isBest ? "bg-bull/[0.06] border border-bull/30" : "bg-muted/25 border border-border/40",
                  )}
                >
                  <span className="col-span-3 sm:col-span-2 font-semibold text-foreground truncate">
                    {b.label}
                  </span>
                  <span className="col-span-2 text-muted-foreground">
                    {b.trades}T · {b.trades > 0 ? `${b.winRate.toFixed(0)}%` : "—"}
                  </span>
                  <div className="col-span-4 sm:col-span-5 h-2 rounded-full bg-muted/60 overflow-hidden">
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
        </div>
      )}

      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-56 rounded-full bg-[radial-gradient(closest-side,rgba(6,182,212,0.08),transparent)] pointer-events-none" />
    </div>
  );
}
