"use client";

import React, { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ToggleChevron } from "@/components/panelui/collapsible-motion";
import {
  ComposedChart,
  type ComposedChartTooltipContent,
} from "@/components/panelui/composed-chart";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/panelui/popover";
import { Switch } from "@/components/panelui/switch";
import {
  calculateCumulativeAnalytics,
  calculateCumulativeYAxis,
} from "@/lib/mt5/cumulative-analytics";
import { formatShortUtcDate, parseCalendarDateMs } from "@/lib/mt5/daily-analytics";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { formatUsdAxisTick } from "@charterm/ui/format";
import { formatCurrency } from "@/lib/mt5/format";
import { cn } from "@/lib/utils";
import { useContainerHeight } from "./use-container-height";

const HERO_CHART_MARGIN = { top: 18, right: 18, left: 62, bottom: 24 };
const SHARPE_Y_DOMAIN: [number, number] = [-3.5, 3.5];
const SHARPE_Y_TICKS = [-3, 0, 3];

function formatCumulativeTooltip(
  datum: Record<string, unknown>,
  showStdDev: boolean,
): ComposedChartTooltipContent {
  const fmt = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? formatCurrency(v) : "--";
  const cumulative = typeof datum.cumulativePnl === "number" ? datum.cumulativePnl : 0;
  const isPos = cumulative >= 0;
  const rows = [
    {
      label: "Cumulative P&L",
      value: fmt(datum.cumulativePnl),
      color: isPos ? "#00df81" : "#f43f5e",
    },
  ];
  if (showStdDev && typeof datum.stdDevPlus2 === "number") {
    rows.push(
      {
        label: "+2σ / -2σ",
        value: `${fmt(datum.stdDevPlus2)} / ${fmt(datum.stdDevMinus2)}`,
        color: "#a855f7",
      },
      {
        label: "+1σ / -1σ",
        value: `${fmt(datum.stdDevPlus1)} / ${fmt(datum.stdDevMinus1)}`,
        color: "#a855f7",
      },
      {
        label: "Mean",
        value: fmt(datum.stdDevMean),
        color: "var(--foreground)",
      },
    );
  }
  return {
    title: typeof datum.date === "string" ? datum.date : "",
    rows,
  };
}

export interface EquityHeroCardProps {
  data: TradingOverviewData;
  expectancy: number;
  isVi: boolean;
}

/**
 * Primary Hero card on the MT5 surface: Daily Net Cumulative P&L curve (>= 300px tall)
 * with timeframe chips, Insights overlay controls, and compact inline footer stats.
 */
export function EquityHeroCard({ data, expectancy, isVi }: EquityHeroCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const chartWrapRef = useRef<HTMLDivElement>(null);
  const chartHeight = useContainerHeight(chartWrapRef, 220, 180);
  const [timeframe, setTimeframe] = useState<"All" | "1Y" | "1M" | "1W" | "1D">("All");
  const [cumInsightsOpen, setCumInsightsOpen] = useState(false);

  const [cumShowMa7, setCumShowMa7] = useState(false);
  const [cumShowEma10, setCumShowEma10] = useState(false);
  const [cumShowEma20, setCumShowEma20] = useState(false);
  const [cumShowMa30, setCumShowMa30] = useState(false);
  const [cumShowLinearReg, setCumShowLinearReg] = useState(false);
  const [cumShowStdDevBands, setCumShowStdDevBands] = useState(false);
  const [cumShowMarketRegime, setCumShowMarketRegime] = useState(false);
  const [cumShowRollingSharpe, setCumShowRollingSharpe] = useState(false);
  const [cumShowDailyPnlBars, setCumShowDailyPnlBars] = useState(false);
  const [cumShowMonthlyDividers, setCumShowMonthlyDividers] = useState(false);
  const [cumViewMode, setCumViewMode] = useState<"equity" | "drawdown" | "both">("equity");
  const [cumXAxisDays, setCumXAxisDays] = useState<"trading" | "weekdays" | "calendar">("trading");

  const activeInsightsCount = [
    cumShowMa7,
    cumShowEma10,
    cumShowEma20,
    cumShowMa30,
    cumShowLinearReg,
    cumShowStdDevBands,
    cumShowMarketRegime,
    cumShowRollingSharpe,
    cumShowDailyPnlBars,
    cumShowMonthlyDividers,
  ].filter(Boolean).length;

  const filteredCumulative = useMemo(() => {
    const points = data.cumulativePnl.points || [];
    if (points.length === 0 || timeframe === "All") {
      return data.cumulativePnl;
    }

    const parseTs = (p: (typeof points)[0]) => {
      if (typeof p.ts === "number" && p.ts > 0) return p.ts;
      if (p.fullDate) {
        const parsed = new Date(p.fullDate).getTime();
        if (!isNaN(parsed)) return parsed;
      }
      const parsed = new Date(p.date).getTime();
      return isNaN(parsed) ? 0 : parsed;
    };

    const latestTs = Math.max(...points.map((p) => parseTs(p)));
    let activePoints: typeof points = [];
    if (timeframe === "1D") {
      const cutoffTs = latestTs - 24 * 60 * 60 * 1000;
      const filtered = points.filter((p) => parseTs(p) >= cutoffTs);
      activePoints = filtered.length >= 2 ? filtered : points.slice(-Math.min(points.length, 3));
    } else if (timeframe === "1W") {
      const cutoffTs = latestTs - 7 * 24 * 60 * 60 * 1000;
      const filtered = points.filter((p) => parseTs(p) >= cutoffTs);
      activePoints = filtered.length > 0 ? filtered : points.slice(-3);
    } else if (timeframe === "1M") {
      const cutoffTs = latestTs - 30 * 24 * 60 * 60 * 1000;
      const filtered = points.filter((p) => parseTs(p) >= cutoffTs);
      activePoints = filtered.length > 0 ? filtered : points.slice(-10);
    } else if (timeframe === "1Y") {
      const cutoffTs = latestTs - 365 * 24 * 60 * 60 * 1000;
      const filtered = points.filter((p) => parseTs(p) >= cutoffTs);
      activePoints = filtered.length > 0 ? filtered : points.slice(-250);
    } else {
      activePoints = points;
    }

    const startCumulative = activePoints[0].cumulativePnl - (activePoints[0].pnl || 0);
    const currentPnL = activePoints[activePoints.length - 1].cumulativePnl;
    const periodPnL = currentPnL - startCumulative;

    let peakVal = -Infinity;
    let troughVal = Infinity;
    let peakIdx = -1;
    let troughIdx = -1;

    const markedPoints = activePoints.map((p, idx) => {
      if (p.cumulativePnl > peakVal) {
        peakVal = p.cumulativePnl;
        peakIdx = idx;
      }
      if (p.cumulativePnl < troughVal) {
        troughVal = p.cumulativePnl;
        troughIdx = idx;
      }
      return { ...p, isPeak: false, isTrough: false };
    });

    if (peakIdx >= 0) markedPoints[peakIdx].isPeak = true;
    if (troughIdx >= 0) markedPoints[troughIdx].isTrough = true;

    return {
      points: markedPoints,
      current: currentPnL,
      period: periodPnL,
      peak: peakVal === -Infinity ? 0 : peakVal,
      trough: troughVal === Infinity ? 0 : troughVal,
      bestDayDate: data.cumulativePnl.bestDayDate,
      worstDayDate: data.cumulativePnl.worstDayDate,
    };
  }, [data.cumulativePnl, timeframe]);

  const computedCumulativeData = useMemo(
    () => calculateCumulativeAnalytics(filteredCumulative.points, cumXAxisDays),
    [filteredCumulative.points, cumXAxisDays]
  );

  const { cumYDomain, cumYTicks } = useMemo(
    () => calculateCumulativeYAxis(computedCumulativeData.points),
    [computedCumulativeData.points]
  );

  const heroChartData = useMemo(
    () =>
      computedCumulativeData.points.map((pt) => ({
        ...pt,
      })),
    [computedCumulativeData.points],
  );

  const equityStroke =
    (heroChartData[heroChartData.length - 1]?.cumulativePnl ?? 0) >= 0 ? "#00df81" : "#f43f5e";

  const maxDrawdownDollars = useMemo(() => {
    const drawdowns = computedCumulativeData.points.map((p) => Math.abs(p.drawdown || 0));
    return drawdowns.length > 0 ? Math.max(...drawdowns) : 0;
  }, [computedCumulativeData.points]);

  const fmtSigned = (v: number) =>
    formatCurrency(v, { showSign: true, currencySymbol: "$" });

  return (
    <Frame
      variant="band"
      render={<section />}
      aria-label={isVi ? "Đường vốn tích luỹ theo ngày" : "Daily Net Cumulative P&L"}
      className="rounded-2xl flex flex-col justify-between min-w-0 lg:h-full lg:min-h-0"
    >
      {/* Header */}
      <Frame.Header className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <Frame.Title className="text-micro font-semibold text-muted-foreground min-w-0">
          {isVi ? "Đường vốn: P&L tích luỹ theo ngày" : "Equity Curve: Daily Net Cumulative P&L"}
        </Frame.Title>

        <Frame.Action className="flex items-center gap-1.5 flex-wrap max-w-full">
          <ButtonGroup aria-label="Timeframe">
            {(["1D", "1W", "1M", "1Y", "All"] as const).map((tf) => (
              <Button
                key={tf}
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={timeframe === tf}
                onClick={() => setTimeframe(tf)}
                className="h-8 sm:h-6 px-1.5 sm:px-2 text-micro font-mono font-semibold"
              >
                {tf}
              </Button>
            ))}
          </ButtonGroup>

          <Popover open={cumInsightsOpen} onOpenChange={setCumInsightsOpen}>
            <PopoverTrigger
              render={
                <Button
                  variant="outline"
                  size="xs"
                  className={cn(
                    "text-micro font-semibold gap-1",
                    (cumInsightsOpen || activeInsightsCount > 0) && "border-primary/40 text-primary hover:not-disabled:text-primary"
                  )}
                >
                  <span>Analysis{activeInsightsCount > 0 ? ` (${activeInsightsCount})` : ""}</span>
                  <ToggleChevron open={cumInsightsOpen} className="size-3" />
                </Button>
              }
            />
            <PopoverContent
              align="end"
              className="w-72 p-4 rounded-xl space-y-3 text-xs select-none"
            >
              <div>
                <div className="text-micro font-bold text-muted-foreground mb-2">
                  Trend Lines
                </div>
                <div className="space-y-2">
                  {[
                    { label: "MA 7", checked: cumShowMa7, set: setCumShowMa7 },
                    { label: "EMA 10", checked: cumShowEma10, set: setCumShowEma10 },
                    { label: "EMA 20", checked: cumShowEma20, set: setCumShowEma20 },
                    { label: "MA 30", checked: cumShowMa30, set: setCumShowMa30 },
                    { label: "Linear Regression", checked: cumShowLinearReg, set: setCumShowLinearReg },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center justify-between">
                      <span className="font-medium text-foreground">{item.label}</span>
                      <Switch size="sm" label={item.label} checked={item.checked} onCheckedChange={item.set} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-border/40">
                <div className="text-micro font-bold text-muted-foreground mb-2">
                  Statistical &amp; Visual
                </div>
                <div className="space-y-2">
                  {[
                    { label: "Std-Dev Bands", checked: cumShowStdDevBands, set: setCumShowStdDevBands },
                    { label: "Market Regime", checked: cumShowMarketRegime, set: setCumShowMarketRegime },
                    { label: "Rolling Sharpe", checked: cumShowRollingSharpe, set: setCumShowRollingSharpe },
                    { label: "Daily P&L Bars", checked: cumShowDailyPnlBars, set: setCumShowDailyPnlBars },
                    { label: "Monthly Dividers", checked: cumShowMonthlyDividers, set: setCumShowMonthlyDividers },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center justify-between">
                      <span className="font-medium text-foreground">{item.label}</span>
                      <Switch size="sm" label={item.label} checked={item.checked} onCheckedChange={item.set} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-border/40">
                <div className="text-micro font-bold text-muted-foreground mb-1.5">
                  View Mode
                </div>
                <ButtonGroup aria-label="View Mode" className="w-full *:flex-1">
                  {(["equity", "drawdown", "both"] as const).map((mode) => (
                    <Button
                      key={mode}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={cumViewMode === mode}
                      onClick={() => setCumViewMode(mode)}
                      className="h-7 text-micro capitalize font-semibold"
                    >
                      {mode}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>

              <div className="pt-2 border-t border-border/40">
                <div className="text-micro font-bold text-muted-foreground mb-1.5">
                  X-Axis Days
                </div>
                <ButtonGroup aria-label="X-Axis Days" className="w-full *:flex-1">
                  {(["trading", "weekdays", "calendar"] as const).map((days) => (
                    <Button
                      key={days}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={cumXAxisDays === days}
                      onClick={() => setCumXAxisDays(days)}
                      className="h-7 text-micro capitalize font-semibold"
                    >
                      {days}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>
            </PopoverContent>
          </Popover>
        </Frame.Action>
      </Frame.Header>

      {/* Main Chart */}
      <Frame.Panel className="rounded-xl px-2 pt-1.5 pb-1 flex-1 min-h-0 flex flex-col">
        <motion.div
          ref={chartWrapRef}
          key={`${timeframe}-${cumViewMode}-${cumXAxisDays}`}
          className="h-[220px] lg:h-auto lg:flex-1 lg:min-h-[210px] w-full relative"
          initial={shouldReduceMotion ? false : { opacity: 0.72 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <ComposedChart
            data={heroChartData}
            xDataKey="date"
            height={chartHeight}
            className="w-full"
            margin={HERO_CHART_MARGIN}
            yDomain={cumYDomain}
            yTicks={cumYTicks}
            yTickFormatter={(val) =>
              formatUsdAxisTick(val, {
                span: cumYDomain[1] - cumYDomain[0],
                ticks: cumYTicks?.length ?? 5,
              })
            }
          >
            <ComposedChart.Grid opacity={0.45} dashArray="3 3" />
            <ComposedChart.XAxis dataKey="date" />
            <ComposedChart.YAxis />
            <ComposedChart.Tooltip
              formatContent={({ datum }) => formatCumulativeTooltip(datum, cumShowStdDevBands)}
            />

            {cumShowDailyPnlBars && (
              <>
                <ComposedChart.Bar
                  dataKey="dayPnlPos"
                  label="Daily Profit"
                  fill="rgba(16, 185, 129, 0.45)"
                  maxBarWidth={28}
                  radius={4}
                />
                <ComposedChart.Bar
                  dataKey="dayPnlNeg"
                  label="Daily Loss"
                  fill="rgba(244, 63, 94, 0.45)"
                  maxBarWidth={28}
                  radius={4}
                />
              </>
            )}

            {cumShowMarketRegime &&
              computedCumulativeData.regimeSegments.map((seg, idx) => (
                <ComposedChart.ReferenceArea
                  key={`regime-${idx}-${seg.startDate}-${seg.endDate}`}
                  x1={seg.startDate}
                  x2={seg.endDate}
                  fill={
                    seg.regime === "Uptrend"
                      ? "rgba(16, 185, 129, 0.08)"
                      : seg.regime === "Downtrend"
                      ? "rgba(244, 63, 94, 0.14)"
                      : "rgba(245, 158, 11, 0.09)"
                  }
                />
              ))}

            {cumShowStdDevBands && computedCumulativeData.stdDevBands && (
              <>
                <ComposedChart.ReferenceArea
                  y1={computedCumulativeData.stdDevBands.plus1}
                  y2={computedCumulativeData.stdDevBands.plus2}
                  fill="rgba(168, 85, 247, 0.12)"
                />
                <ComposedChart.ReferenceArea
                  y1={computedCumulativeData.stdDevBands.minus2}
                  y2={computedCumulativeData.stdDevBands.minus1}
                  fill="rgba(168, 85, 247, 0.12)"
                />
                <ComposedChart.ReferenceLine
                  y={computedCumulativeData.stdDevBands.mean}
                  stroke="#a855f7"
                  strokeWidth={1.2}
                />
              </>
            )}

            {(cumViewMode === "equity" || cumViewMode === "both") && (
              <ComposedChart.Area
                dataKey="cumulativePnl"
                label="Cumulative P&L"
                stroke={equityStroke}
                fill={equityStroke}
                fillOpacity={0.16}
                strokeWidth={2}
                baseValue={0}
              />
            )}

            {(cumViewMode === "drawdown" || cumViewMode === "both") && (
              <ComposedChart.Area
                dataKey="drawdown"
                label="Drawdown"
                stroke="#f43f5e"
                fill="#f43f5e"
                fillOpacity={0.15}
                strokeWidth={1.8}
                baseValue={0}
              />
            )}

            {cumShowMa7 && (
              <ComposedChart.Line
                dataKey="ma7"
                label="MA 7"
                stroke="#a855f7"
                strokeWidth={1.4}
                strokeDasharray="4 4"
              />
            )}
            {cumShowEma10 && (
              <ComposedChart.Line
                dataKey="ema10"
                label="EMA 10"
                stroke="#ec4899"
                strokeWidth={1.4}
                strokeDasharray="3 3"
              />
            )}
            {cumShowEma20 && (
              <ComposedChart.Line
                dataKey="ema20"
                label="EMA 20"
                stroke="#06b6d4"
                strokeWidth={1.4}
                strokeDasharray="3 3"
              />
            )}
            {cumShowMa30 && (
              <ComposedChart.Line
                dataKey="ma30"
                label="MA 30"
                stroke="#f59e0b"
                strokeWidth={1.4}
                strokeDasharray="4 4"
              />
            )}
            {cumShowLinearReg && (
              <ComposedChart.Line
                dataKey="linReg"
                label="Linear Reg"
                stroke="#14b8a6"
                strokeWidth={1.8}
                curve="linear"
              />
            )}

            {cumShowMonthlyDividers &&
              computedCumulativeData.monthDividers.map((divider) => (
                <ComposedChart.ReferenceLine
                  key={`month-${divider.date}`}
                  x={divider.date}
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeDasharray="3 3"
                  label={divider.label}
                  labelColor="#9ca3af"
                />
              ))}

            <ComposedChart.ReferenceLine
              y={0}
              stroke="rgba(255, 255, 255, 0.2)"
              strokeDasharray="3 3"
            />

            {(() => {
              const pts = computedCumulativeData.points;
              if (pts.length === 0) return null;

              const bestIdx = filteredCumulative.bestDayDate
                ? (() => {
                    const matched = pts.findIndex((p) => {
                      if (p.date === filteredCumulative.bestDayDate) return true;
                      const ms = parseCalendarDateMs(p);
                      return ms !== null && formatShortUtcDate(ms) === filteredCumulative.bestDayDate;
                    });
                    return matched >= 0 ? matched : pts.findIndex((p) => p.isPeak);
                  })()
                : -1;
              const bestPt = bestIdx >= 0 ? pts[bestIdx] : null;

              const worstIdx = filteredCumulative.worstDayDate
                ? (() => {
                    const matched = pts.findIndex((p) => {
                      if (p.date === filteredCumulative.worstDayDate) return true;
                      const ms = parseCalendarDateMs(p);
                      return ms !== null && formatShortUtcDate(ms) === filteredCumulative.worstDayDate;
                    });
                    return matched >= 0 ? matched : pts.findIndex((p) => p.isTrough);
                  })()
                : -1;
              const worstPt = worstIdx >= 0 ? pts[worstIdx] : null;

              return (
                <>
                  {bestPt && (
                    <ComposedChart.ReferenceDot
                      x={bestPt.date}
                      y={bestPt.cumulativePnl}
                      r={4}
                      fill="#00df81"
                      stroke="#03624c"
                      strokeWidth={2}
                      label="Best Day"
                      labelColor="#00df81"
                      labelPosition="top"
                    />
                  )}
                  {worstPt && (
                    <ComposedChart.ReferenceDot
                      x={worstPt.date}
                      y={worstPt.cumulativePnl}
                      r={4}
                      fill="#f43f5e"
                      stroke="#be123c"
                      strokeWidth={2}
                      label="Worst Day"
                      labelColor="#f43f5e"
                      labelPosition="bottom"
                    />
                  )}
                </>
              );
            })()}
          </ComposedChart>
        </motion.div>

        {cumShowRollingSharpe && (
          <div className="mt-2 pt-2 border-t border-border/75">
            <div className="flex items-center justify-between mb-1 text-micro text-muted-foreground">
              <span>Rolling Sharpe (30d)</span>
              <span className="font-mono font-semibold text-foreground">
                <RollingNumber
                  value={computedCumulativeData.avgSharpe}
                  format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                  duration={320}
                />
              </span>
            </div>
            <div className="h-20 w-full">
              <ComposedChart
                data={heroChartData}
                xDataKey="date"
                height={80}
                className="w-full"
                yDomain={SHARPE_Y_DOMAIN}
                yTicks={SHARPE_Y_TICKS}
              >
                <ComposedChart.XAxis dataKey="date" hide />
                <ComposedChart.YAxis />
                <ComposedChart.ReferenceLine
                  y={0}
                  stroke="rgba(255,255,255,0.2)"
                  strokeDasharray="3 3"
                />
                <ComposedChart.Line
                  dataKey="rollingSharpe"
                  label="Rolling Sharpe"
                  stroke="#00df81"
                  strokeWidth={1.6}
                />
              </ComposedChart>
            </div>
          </div>
        )}
      </Frame.Panel>

      {/* Compact Inline Hero Footer */}
      <Frame.Footer className="flex items-center gap-4 flex-wrap px-3 py-2 text-micro text-muted-foreground">
        <span className="inline-flex items-baseline gap-1">
          <span>Peak</span>
          <strong className="font-mono text-foreground font-semibold">
            <RollingNumber
              value={filteredCumulative.peak}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={380}
            />
          </strong>
        </span>
        <span className="inline-flex items-baseline gap-1">
          <span>Trough</span>
          <strong className="font-mono text-bear font-semibold">
            <RollingNumber
              value={filteredCumulative.trough}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={380}
            />
          </strong>
        </span>
        <span className="inline-flex items-baseline gap-1">
          <span>Expectancy</span>
          <strong className={cn("font-mono font-semibold inline-flex items-baseline", expectancy >= 0 ? "text-bull" : "text-bear")}>
            <RollingNumber
              value={expectancy}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={380}
            />
            /{isVi ? "lệnh" : "trade"}
          </strong>
        </span>
        <span className="inline-flex items-baseline gap-1">
          <span>Max DD</span>
          <strong className="font-mono text-bear font-semibold">
            <RollingNumber
              value={maxDrawdownDollars}
              format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={380}
            />
          </strong>
        </span>
      </Frame.Footer>
    </Frame>
  );
}
