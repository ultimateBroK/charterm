"use client";

import React, { useMemo, useState } from "react";
import {
  TrendingUpIcon,
  Target,
  FlameIcon,
  CoinsIcon,
} from "lucide-react";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import { calculateAccountAgeFromTrades } from "@/lib/mt5/risk-calc";
import { formatProprQuantity, isProprAccount } from "@/lib/propr/volume-unit";
import { formatCurrency } from "@/lib/mt5/format";
import { TradingRadarCards } from "../trading-radar-cards";
import { Badge } from "@/components/panelui/badge";
import { BarChart } from "@/components/panelui/bar-chart";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { FROSTED_PANEL_CARD } from "@/components/panelui/frosted-surface";
import { Frame } from "@/components/panelui/frame";
import { PieChart } from "@/components/panelui/pie-chart";
import { Stat } from "@/components/panelui/stat";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { formatUsdAxisTick } from "@charterm/ui/format";
import { cn } from "@/lib/utils";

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
 * Detailed analytics: Net Daily P&L, Expectancy Matrix,
 * Long/Short breakdown (PanelUI BarChart + PieChart + Frame), and Radar cards.
 */
export function DetailedAnalyticsSection({
  data,
  history,
  account,
  expectancy,
  payoffRatio,
  recoveryFactor,
  isVi,
  collapsible = true,
}: DetailedAnalyticsSectionProps) {
  const isPropr = isProprAccount(account);
  const [expanded, setExpanded] = useState(!collapsible);
  const [directionFilter, setDirectionFilter] = useState<"All" | "Long" | "Short">("All");

  const accountAge = useMemo(() => calculateAccountAgeFromTrades(history, []), [history]);

  const computedDailyPnlData = useMemo(() => {
    const rawPoints = data.dailyPnl.points || [];
    if (rawPoints.length === 0) {
      return { points: [], bestDayDate: null, worstDayDate: null, bestDayVal: 0, worstDayVal: 0 };
    }
    let maxVal = -Infinity;
    let minVal = Infinity;
    let bestDayDate: string | null = null;
    let worstDayDate: string | null = null;

    const enriched = rawPoints.map((p) => {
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
        pnlPos: p.pnl >= 0 ? p.pnl : 0,
        pnlNeg: p.pnl < 0 ? p.pnl : 0,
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

  const winLossPieData = useMemo(
    () => [
      { label: isVi ? "Thắng" : "Win", value: computedLongShortStats.win.totalWinners, color: "success" as const },
      { label: isVi ? "Thua" : "Loss", value: computedLongShortStats.loss.totalLosers, color: "destructive" as const },
    ],
    [computedLongShortStats.loss.totalLosers, computedLongShortStats.win.totalWinners, isVi],
  );

  return (
    <div className="space-y-2.5">
      {collapsible && (
        <Button
          variant="outline"
          size="sm"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="w-full h-auto justify-between gap-2 px-3 py-2 rounded-xl border-border bg-card/70 dark:bg-black hover:not-disabled:bg-card dark:hover:not-disabled:bg-white/[0.03] text-micro font-semibold text-muted-foreground hover:not-disabled:text-foreground transition-[color,background-color] duration-150"
        >
          <span>
            {isVi
              ? "Phân tích chi tiết (P&L ngày, Ma trận kỳ vọng, Long/Short, Radar)"
              : "Detailed analytics (Daily P&L, Expectancy Matrix, Long/Short, Radars)"}
          </span>
          <span className="flex items-center gap-1 font-mono shrink-0">
            <span>{expanded ? (isVi ? "Thu gọn" : "Hide") : (isVi ? "Mở rộng" : "Expand")}</span>
            <ToggleChevron open={expanded} className="size-3.5" />
          </span>
        </Button>
      )}

      <CollapsibleContent open={expanded || !collapsible} innerClassName="space-y-2.5">
          {/* Net Daily P&L */}
          <Frame variant="band" className="rounded-2xl">
            <Frame.Header className="px-3.5 py-2">
              <Frame.Title className="text-micro font-semibold text-muted-foreground">
                Net Daily P&amp;L
              </Frame.Title>
              <Frame.Action className="flex items-center gap-2 font-mono text-micro">
                {computedDailyPnlData.bestDayDate && (
                  <Badge variant="success" size="sm">
                    Best: {formatCurrency(computedDailyPnlData.bestDayVal, { showSign: true, roundWhole: true, currencySymbol: "$" })}
                  </Badge>
                )}
                {computedDailyPnlData.worstDayDate && (
                  <Badge variant="destructive" size="sm">
                    Worst: {formatCurrency(computedDailyPnlData.worstDayVal, { showSign: true, roundWhole: true, currencySymbol: "$" })}
                  </Badge>
                )}
                <span className="text-muted-foreground">
                  {data.dailyPnl.daysCount} {isVi ? "ngày" : "days"}
                </span>
              </Frame.Action>
            </Frame.Header>

            <Frame.Panel className="rounded-xl p-3">
              {computedDailyPnlData.points.length > 0 ? (
                <BarChart
                  data={computedDailyPnlData.points}
                  xDataKey="date"
                  stacked
                  aspectRatio={3.4}
                  barGap={0.22}
                  barWidth={28}
                  label="Net Daily P&L"
                >
                  <BarChart.Grid rows={4} />
                  <BarChart.Bar dataKey="pnlPos" color="success" />
                  <BarChart.Bar dataKey="pnlNeg" color="destructive" />
                  <BarChart.XAxis ticks={8} />
                  <BarChart.YAxis
                    ticks={4}
                    format={(val) => formatUsdAxisTick(val, { ticks: 4 })}
                  />
                  <BarChart.Tooltip
                    labels={{
                      pnlPos: isVi ? "Lãi ngày" : "Daily Profit",
                      pnlNeg: isVi ? "Lỗ ngày" : "Daily Loss",
                    }}
                    formatValue={(v) => formatCurrency(v, { showSign: true, currencySymbol: "$" })}
                  />
                </BarChart>
              ) : (
                <div className="h-36 flex items-center justify-center text-xs text-muted-foreground">
                  {isVi ? "Chưa có dữ liệu P&L ngày." : "No daily P&L data yet."}
                </div>
              )}
            </Frame.Panel>
          </Frame>

          {/* Expectancy Matrix */}
          <Frame variant="band" className="rounded-2xl">
            <Frame.Header className="px-3.5 py-2">
              <Frame.Title className="text-micro font-semibold text-muted-foreground">
                {isVi ? "Ma trận hiệu suất & kỳ vọng" : "Performance & Expectancy Matrix"}
              </Frame.Title>
              <Frame.Action className="text-micro font-mono text-muted-foreground">
                {data.tradingActivity.totalTrades} {isVi ? "lệnh" : "trades"}, {data.tradingActivity.tradingDays} {isVi ? "ngày" : "days"}
              </Frame.Action>
            </Frame.Header>

            <Frame.Panel className="rounded-xl p-3">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                <Card size="sm" className={cn("p-3 rounded-xl space-y-1.5 text-caption", FROSTED_PANEL_CARD)}>
                  <div className="flex items-center gap-1.5 text-micro font-bold text-bull uppercase">
                    <TrendingUpIcon className="size-3.5" />
                    <span>{isVi ? "Lợi nhuận & Expectancy" : "Profit & Expectancy"}</span>
                  </div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Profit Factor</span><strong className="font-mono">{data.profitFactor.toFixed(2)}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Expectancy</span><strong className="font-mono">{expectancy >= 0 ? "+" : ""}${expectancy.toFixed(2)}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Recovery Factor</span><strong className="font-mono">{recoveryFactor.toFixed(2)}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Avg Daily PnL</span><strong className="font-mono">${data.pnlStats.avgDailyPnL.toFixed(2)}</strong></div>
                </Card>

                <Card size="sm" className={cn("p-3 rounded-xl space-y-1.5 text-caption", FROSTED_PANEL_CARD)}>
                  <div className="flex items-center gap-1.5 text-micro font-bold text-info uppercase">
                    <Target className="size-3.5" />
                    <span>{isVi ? "Động học Thắng/Thua" : "Win / Loss Dynamics"}</span>
                  </div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Win Rate</span><strong className="font-mono">{data.winRatePercent.toFixed(1)}%</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Avg Win</span><strong className="font-mono text-bull">+${(data.pnlStats.avgWinningTrade || 0).toFixed(2)}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Avg Loss</span><strong className="font-mono text-bear">-${Math.abs(data.pnlStats.avgLosingTrade || 0).toFixed(2)}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Payoff Ratio</span><strong className="font-mono">{payoffRatio.toFixed(2)}:1</strong></div>
                </Card>

                <Card size="sm" className={cn("p-3 rounded-xl space-y-1.5 text-caption", FROSTED_PANEL_CARD)}>
                  <div className="flex items-center gap-1.5 text-micro font-bold text-primary uppercase">
                    <FlameIcon className="size-3.5" />
                    <span>{isVi ? "Chuỗi & Kỷ lục" : "Streaks & Records"}</span>
                  </div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Max Win Streak</span><strong className="font-mono text-bull">{data.streaksAndPatterns.maxWinStreak}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Max Loss Streak</span><strong className="font-mono text-bear">{data.streaksAndPatterns.maxLossStreak}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Best Trade</span><strong className="font-mono text-bull">+{formatCurrency(data.performanceOverview.bestTrade)}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Worst Trade</span><strong className="font-mono text-bear">-{formatCurrency(Math.abs(data.performanceOverview.worstTrade))}</strong></div>
                </Card>

                <Card size="sm" className={cn("p-3 rounded-xl space-y-1.5 text-caption", FROSTED_PANEL_CARD)}>
                  <div className="flex items-center gap-1.5 text-micro font-bold text-warn uppercase">
                    <CoinsIcon className="size-3.5" />
                    <span>{isVi ? "Khối lượng & Phí" : "Volume & Fees"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Daily Vol</span>
                    <strong className="font-mono">
                      {isPropr
                        ? `${formatProprQuantity(data.tradingActivity.avgDailyVolume)} units`
                        : `${data.tradingActivity.avgDailyVolume.toFixed(2)} lot`}
                    </strong>
                  </div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Commissions</span><strong className="font-mono text-bear">-${Math.abs(data.costsAndFees.totalCommissions).toFixed(2)}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Swap</span><strong className="font-mono">${(data.costsAndFees?.totalSwap ?? 0).toFixed(2)}</strong></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Account Age</span><strong className="font-mono">{accountAge.accountAgeDays > 0 ? `${accountAge.accountAgeDays}d` : "—"}</strong></div>
                </Card>
              </div>
            </Frame.Panel>
          </Frame>

          {/* Long/Short Trades */}
          <Frame variant="band" className="rounded-2xl">
            <Frame.Header className="px-3.5 py-2">
              <Frame.Title className="text-micro font-semibold text-muted-foreground">
                Long / Short Trades
              </Frame.Title>
              <Frame.Action>
                <ButtonGroup aria-label="Direction filter">
                  {(["All", "Long", "Short"] as const).map((dir) => (
                    <Button
                      key={dir}
                      variant="ghost"
                      size="xs"
                      aria-pressed={directionFilter === dir}
                      onClick={() => setDirectionFilter(dir)}
                      className="h-6 px-2.5 text-micro font-semibold"
                    >
                      {dir}
                    </Button>
                  ))}
                </ButtonGroup>
              </Frame.Action>
            </Frame.Header>

            <Frame.Panel className="rounded-xl p-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 flex flex-col items-center">
                  <PieChart
                    data={winLossPieData}
                    size={152}
                    innerRadius={0.62}
                    padAngle={2}
                    label={isVi ? "Tỷ lệ Thắng / Thua" : "Win / Loss Breakdown"}
                  >
                    <PieChart.Slices cornerRadius={4} />
                    <PieChart.Center defaultLabel={isVi ? "Tổng" : "Trades"} />
                    <PieChart.Legend />
                  </PieChart>
                </div>

                <div className="md:col-span-8 grid grid-cols-2 gap-3 text-caption">
                  <Card size="sm" className={cn("p-3 rounded-xl space-y-1.5", FROSTED_PANEL_CARD)}>
                    <Stat className="mb-1">
                      <Stat.Content>
                        <Stat.Label className="text-micro font-bold text-bull uppercase">Win Stats</Stat.Label>
                      </Stat.Content>
                    </Stat>
                    <div className="flex justify-between"><span className="text-muted-foreground">Winners</span><strong className="font-mono">{computedLongShortStats.win.totalWinners}</strong></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Best Win</span><strong className="font-mono text-bull">${computedLongShortStats.win.bestWin}</strong></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Avg Win</span><strong className="font-mono text-bull">${computedLongShortStats.win.avgWin}</strong></div>
                  </Card>
                  <Card size="sm" className={cn("p-3 rounded-xl space-y-1.5", FROSTED_PANEL_CARD)}>
                    <Stat className="mb-1">
                      <Stat.Content>
                        <Stat.Label className="text-micro font-bold text-bear uppercase">Loss Stats</Stat.Label>
                      </Stat.Content>
                    </Stat>
                    <div className="flex justify-between"><span className="text-muted-foreground">Losers</span><strong className="font-mono">{computedLongShortStats.loss.totalLosers}</strong></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Worst Loss</span><strong className="font-mono text-bear">-${Math.abs(computedLongShortStats.loss.worstLoss)}</strong></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Avg Loss</span><strong className="font-mono text-bear">-${Math.abs(computedLongShortStats.loss.avgLoss)}</strong></div>
                  </Card>
                </div>
              </div>
            </Frame.Panel>
          </Frame>

          <TradingRadarCards radars={data.radars} />
      </CollapsibleContent>
    </div>
  );
}
