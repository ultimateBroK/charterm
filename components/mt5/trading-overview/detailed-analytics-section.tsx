"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  TrendingUpIcon,
  Target,
  FlameIcon,
  CoinsIcon,
} from "lucide-react";
import { ReferenceLine, ReferenceDot } from "recharts";
import { EvilComposedChart } from "@/components/evilcharts/charts/recharts-composed-chart";
import { EvilPieChart } from "@/components/evilcharts/charts/recharts-pie-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import { calculateAccountAgeFromTrades } from "@/lib/mt5/risk-calc";
import { formatCurrency } from "@/lib/mt5/format";
import { TradingRadarCards } from "../trading-radar-cards";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";

const EMERALD = { light: ["#03624c"], dark: ["#00df81"] };
const ROSE = { light: ["#e11d48"], dark: ["#f43f5e"] };
const AMBER = { light: ["#d97706"], dark: ["#f59e0b"] };
const PURPLE = { light: ["#9333ea"], dark: ["#a855f7"] };
const CYAN = { light: ["#0891b2"], dark: ["#06b6d4"] };

const WIN_LOSS_CONFIG = {
  Win: { label: "Win", colors: EMERALD },
  Loss: { label: "Loss", colors: ROSE },
} satisfies ChartConfig;

const CARD =
  "bg-card/80 border border-border rounded-xl p-3.5 sm:p-4 relative overflow-hidden";

export interface DetailedAnalyticsSectionProps {
  data: TradingOverviewData;
  history: Mt5HistoryTrade[];
  account: Mt5AccountSummary;
  expectancy: number;
  payoffRatio: number;
  recoveryFactor: number;
  isVi: boolean;
  collapsible?: boolean;
}

/**
 * Detailed analytics: Net Daily P&L, Institutional Expectancy Matrix,
 * Long/Short breakdown, and Radar cards.
 */
export function DetailedAnalyticsSection({
  data,
  history,
  expectancy,
  payoffRatio,
  recoveryFactor,
  isVi,
  collapsible = true,
}: DetailedAnalyticsSectionProps) {
  const [expanded, setExpanded] = useState(!collapsible);
  const [directionFilter, setDirectionFilter] = useState<"All" | "Long" | "Short">("All");

  const accountAge = useMemo(() => calculateAccountAgeFromTrades(history, []), [history]);

  const computedDailyPnlData = useMemo(() => {
    const rawPoints = data.dailyPnl.points || [];
    if (rawPoints.length === 0) {
      return { points: [], bestDayDate: null, worstDayDate: null, bestDayVal: 0, worstDayVal: 0 };
    }
    const pnlVals = rawPoints.map((p) => p.pnl);
    let maxVal = -Infinity;
    let minVal = Infinity;
    let bestDayDate: string | null = null;
    let worstDayDate: string | null = null;

    const enriched = rawPoints.map((p, i) => {
      const window7 = pnlVals.slice(Math.max(0, i - 6), i + 1);
      const ma7 = window7.reduce((a, b) => a + b, 0) / window7.length;
      if (p.pnl > maxVal) {
        maxVal = p.pnl;
        bestDayDate = p.date;
      }
      if (p.pnl < minVal) {
        minVal = p.pnl;
        worstDayDate = p.date;
      }
      return {
        date: p.date,
        pnl: p.pnl,
        pnlPos: p.pnl >= 0 ? p.pnl : 0,
        pnlNeg: p.pnl < 0 ? p.pnl : 0,
        ma7: parseFloat(ma7.toFixed(2)),
      };
    });

    return {
      points: enriched,
      bestDayDate: maxVal > 0 ? bestDayDate : null,
      bestDayVal: maxVal > 0 ? maxVal : 0,
      worstDayDate: minVal < 0 ? worstDayDate : null,
      worstDayVal: minVal < 0 ? minVal : 0,
    };
  }, [data.dailyPnl.points]);

  const DAILY_CONFIG = useMemo(
    () =>
      ({
        pnlPos: { label: "Profit", colors: EMERALD },
        pnlNeg: { label: "Loss", colors: ROSE },
        ma7: { label: "7-Day MA", colors: PURPLE },
      }) satisfies ChartConfig,
    []
  );

  const computedLongShortStats = useMemo(() => {
    if (directionFilter === "All") return data.longShortStats;
    const isLong = directionFilter === "Long";
    const filtered = (history ?? []).filter((t) => (isLong ? t.type === "BUY" : t.type === "SELL"));
    if (filtered.length === 0) {
      return {
        totalTrades: 0,
        win: { totalWinners: 0, bestWin: 0, avgWin: 0, avgWinDuration: "--", avgWinStreak: 0, maxWinStreak: 0 },
        loss: { totalLosers: 0, worstLoss: 0, avgLoss: 0, avgLossDuration: "--", avgLossStreak: 0, maxLossStreak: 0 },
      };
    }

    const winTrades = filtered.filter((t) => (t.profit || 0) + (t.swap || 0) + (t.commission || 0) > 0.001);
    const lossTrades = filtered.filter((t) => (t.profit || 0) + (t.swap || 0) + (t.commission || 0) < -0.001);
    const winPnls = winTrades.map((t) => (t.profit || 0) + (t.swap || 0) + (t.commission || 0));
    const lossPnls = lossTrades.map((t) => Math.abs((t.profit || 0) + (t.swap || 0) + (t.commission || 0)));

    return {
      totalTrades: filtered.length,
      win: {
        totalWinners: winTrades.length,
        bestWin: winPnls.length ? parseFloat(Math.max(...winPnls).toFixed(2)) : 0,
        avgWin: winPnls.length ? parseFloat((winPnls.reduce((a, b) => a + b, 0) / winPnls.length).toFixed(2)) : 0,
        avgWinDuration: "--",
        avgWinStreak: 0,
        maxWinStreak: 0,
      },
      loss: {
        totalLosers: lossTrades.length,
        worstLoss: lossPnls.length ? parseFloat((-Math.max(...lossPnls)).toFixed(2)) : 0,
        avgLoss: lossPnls.length ? parseFloat((-(lossPnls.reduce((a, b) => a + b, 0) / lossPnls.length)).toFixed(2)) : 0,
        avgLossDuration: "--",
        avgLossStreak: 0,
        maxLossStreak: 0,
      },
    };
  }, [data.longShortStats, history, directionFilter]);

  return (
    <div className="space-y-2.5">
      {collapsible && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setExpanded((v) => !v)}
          className="w-full h-auto justify-between gap-2 px-3 py-2 rounded-xl border-border bg-card/70 hover:not-disabled:bg-card text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground hover:not-disabled:text-foreground"
        >
          <span>
            {isVi
              ? "Phân tích chi tiết (P&L ngày · Ma trận kỳ vọng · Long/Short · Radar)"
              : "Detailed analytics (Daily P&L · Expectancy Matrix · Long/Short · Radars)"}
          </span>
          <span className="flex items-center gap-1 font-mono shrink-0">
            <span>{expanded ? (isVi ? "Thu gọn" : "Hide") : (isVi ? "Mở rộng" : "Expand")}</span>
            {expanded ? <ChevronUpIcon className="size-3.5" /> : <ChevronDownIcon className="size-3.5" />}
          </span>
        </Button>
      )}

      {(expanded || !collapsible) && (
        <div className="space-y-2.5">
          {/* Net Daily P&L */}
          <div className={CARD}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Net Daily P&amp;L
              </h4>
              <span className="text-[11px] font-mono text-muted-foreground">
                {data.dailyPnl.daysCount} {isVi ? "ngày" : "days"}
              </span>
            </div>
            <div className="h-56 w-full">
              <EvilComposedChart data={computedDailyPnlData.points} config={DAILY_CONFIG} className="h-56 w-full">
                <EvilComposedChart.XAxis dataKey="date" />
                <EvilComposedChart.YAxis tickFormatter={(val) => (val < 0 ? `-$${Math.abs(val)}` : `$${val}`)} />
                <EvilComposedChart.Tooltip roundness="lg" />
                <EvilComposedChart.Bar dataKey="pnlPos" radius={4} barProps={{ stackId: "pnl", maxBarSize: 36 }} />
                <EvilComposedChart.Bar dataKey="pnlNeg" radius={4} barProps={{ stackId: "pnl", maxBarSize: 36 }} />
                <EvilComposedChart.Line dataKey="ma7" strokeVariant="dashed" curveType="monotone" />
                <ReferenceLine y={0} strokeDasharray="3 3" stroke="#9ca3af" />
                {computedDailyPnlData.bestDayDate && (
                  <ReferenceDot x={computedDailyPnlData.bestDayDate} y={computedDailyPnlData.bestDayVal} r={4} fill="#00df81" stroke="#03624c" strokeWidth={2} />
                )}
                {computedDailyPnlData.worstDayDate && (
                  <ReferenceDot x={computedDailyPnlData.worstDayDate} y={computedDailyPnlData.worstDayVal} r={4} fill="#f43f5e" stroke="#be123c" strokeWidth={2} />
                )}
              </EvilComposedChart>
            </div>
          </div>

          {/* Expectancy Matrix */}
          <div className={CARD}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                {isVi ? "Ma trận hiệu suất & kỳ vọng" : "Performance & Expectancy Matrix"}
              </h4>
              <span className="text-[11px] font-mono text-muted-foreground">
                {data.tradingActivity.totalTrades} {isVi ? "lệnh" : "trades"} · {data.tradingActivity.tradingDays} {isVi ? "ngày" : "days"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl border border-border/80 bg-background/40 space-y-1.5 text-[12px]">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-bull uppercase">
                  <TrendingUpIcon className="size-3.5" />
                  <span>{isVi ? "Lợi nhuận & Expectancy" : "Profit & Expectancy"}</span>
                </div>
                <div className="flex justify-between"><span className="text-muted-foreground">Profit Factor</span><strong className="font-mono">{data.profitFactor.toFixed(2)}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Expectancy</span><strong className="font-mono">{expectancy >= 0 ? "+" : ""}${expectancy.toFixed(2)}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Recovery Factor</span><strong className="font-mono">{recoveryFactor.toFixed(2)}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Avg Daily PnL</span><strong className="font-mono">${data.pnlStats.avgDailyPnL.toFixed(2)}</strong></div>
              </div>

              <div className="p-3 rounded-xl border border-border/80 bg-background/40 space-y-1.5 text-[12px]">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-info uppercase">
                  <Target className="size-3.5" />
                  <span>{isVi ? "Động học Thắng/Thua" : "Win / Loss Dynamics"}</span>
                </div>
                <div className="flex justify-between"><span className="text-muted-foreground">Win Rate</span><strong className="font-mono">{data.winRatePercent.toFixed(1)}%</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Avg Win</span><strong className="font-mono text-bull">+${(data.pnlStats.avgWinningTrade || 0).toFixed(2)}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Avg Loss</span><strong className="font-mono text-bear">-${Math.abs(data.pnlStats.avgLosingTrade || 0).toFixed(2)}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Payoff Ratio</span><strong className="font-mono">{payoffRatio.toFixed(2)}:1</strong></div>
              </div>

              <div className="p-3 rounded-xl border border-border/80 bg-background/40 space-y-1.5 text-[12px]">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-primary uppercase">
                  <FlameIcon className="size-3.5" />
                  <span>{isVi ? "Chuỗi & Kỷ lục" : "Streaks & Records"}</span>
                </div>
                <div className="flex justify-between"><span className="text-muted-foreground">Max Win Streak</span><strong className="font-mono text-bull">{data.streaksAndPatterns.maxWinStreak}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Max Loss Streak</span><strong className="font-mono text-bear">{data.streaksAndPatterns.maxLossStreak}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Best Trade</span><strong className="font-mono text-bull">+{formatCurrency(data.performanceOverview.bestTrade)}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Worst Trade</span><strong className="font-mono text-bear">-{formatCurrency(Math.abs(data.performanceOverview.worstTrade))}</strong></div>
              </div>

              <div className="p-3 rounded-xl border border-border/80 bg-background/40 space-y-1.5 text-[12px]">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-warn uppercase">
                  <CoinsIcon className="size-3.5" />
                  <span>{isVi ? "Khối lượng & Phí" : "Volume & Fees"}</span>
                </div>
                <div className="flex justify-between"><span className="text-muted-foreground">Avg Daily Vol</span><strong className="font-mono">{data.tradingActivity.avgDailyVolume.toFixed(2)} lot</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Commissions</span><strong className="font-mono text-bear">-${Math.abs(data.costsAndFees.totalCommissions).toFixed(2)}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Swap</span><strong className="font-mono">${(data.costsAndFees?.totalSwap ?? 0).toFixed(2)}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Account Age</span><strong className="font-mono">{accountAge.accountAgeDays > 0 ? `${accountAge.accountAgeDays}d` : "—"}</strong></div>
              </div>
            </div>
          </div>

          {/* Long/Short Trades */}
          <div className={CARD}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Long / Short Trades
              </h4>
              <div className="flex items-center gap-1 bg-muted/40 p-0.5 rounded-lg border border-border/80">
                {(["All", "Long", "Short"] as const).map((dir) => (
                  <Button
                    key={dir}
                    variant="outline"
                    size="sm"
                    onClick={() => setDirectionFilter(dir)}
                    className={cn(
                      "h-auto px-2.5 py-0.5 rounded-md text-[11px] font-semibold",
                      directionFilter === dir
                        ? "bg-primary/15 text-primary border-primary/40 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                        : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground shadow-none"
                    )}
                  >
                    {dir}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-4 flex flex-col items-center">
                <span className="text-[11px] text-muted-foreground">Total: {computedLongShortStats.totalTrades}</span>
                <div className="h-32 w-full">
                  <EvilPieChart
                    data={[
                      { name: "Win", value: computedLongShortStats.win.totalWinners },
                      { name: "Loss", value: computedLongShortStats.loss.totalLosers },
                    ]}
                    dataKey="value"
                    nameKey="name"
                    config={WIN_LOSS_CONFIG}
                    className="h-32 w-full"
                  >
                    <EvilPieChart.Pie
                      startAngle={180}
                      endAngle={0}
                      innerRadius={48}
                      outerRadius={66}
                      paddingAngle={2}
                      isClickable
                      pieProps={{ cx: "50%", cy: "78%", isAnimationActive: false }}
                    />
                  </EvilPieChart>
                </div>
              </div>

              <div className="md:col-span-8 grid grid-cols-2 gap-3 text-[12px]">
                <div className="p-3 rounded-xl border border-border/80 bg-background/40 space-y-1">
                  <div className="text-[11px] font-bold text-bull mb-1">Win Stats</div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Winners</span><strong className="font-mono">{computedLongShortStats.win.totalWinners}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Best Win</span><strong className="font-mono text-bull">${computedLongShortStats.win.bestWin}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Avg Win</span><strong className="font-mono text-bull">${computedLongShortStats.win.avgWin}</strong></div>
                </div>
                <div className="p-3 rounded-xl border border-border/80 bg-background/40 space-y-1">
                  <div className="text-[11px] font-bold text-bear mb-1">Loss Stats</div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Losers</span><strong className="font-mono">{computedLongShortStats.loss.totalLosers}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Worst Loss</span><strong className="font-mono text-bear">-${Math.abs(computedLongShortStats.loss.worstLoss)}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Avg Loss</span><strong className="font-mono text-bear">-${Math.abs(computedLongShortStats.loss.avgLoss)}</strong></div>
                </div>
              </div>
            </div>
          </div>

          <TradingRadarCards radars={data.radars} />
        </div>
      )}
    </div>
  );
}
