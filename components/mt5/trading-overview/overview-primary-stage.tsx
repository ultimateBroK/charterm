"use client";

import { formatCompactSignedUsd, formatCompactUsdCell, formatUsdAxisTick } from "@charterm/ui/format";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRightIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import type { TradingOverviewData } from "@/lib/mt5/analytics-types";
import { formatCurrency } from "@/lib/mt5/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { BarChart } from "@/components/panelui/bar-chart";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { LineChart } from "@/components/panelui/line-chart";
import { Progress } from "@/components/panelui/progress";
import { Tabs } from "@/components/panelui/tabs";

export type PrimaryStageTab = "equity" | "distribution" | "activity";
type CurveMode = "equity" | "drawdown";
type DistScope = "weekly" | "hourly";
type WeeklyMetric = "count" | "pnl" | "expectancy";
type ActivityScale = "weeks" | "year";

const ACTIVITY_WINDOW_WEEKS = 8;

export interface OverviewPrimaryStageProps {
  account: Mt5AccountSummary;
  risk: RiskGuardCalculation;
  overview: TradingOverviewData;
  isVi: boolean;
  onOpenAnalytics?: (
    lens: "charts" | "calendar" | "performance" | "radars" | "strategy",
  ) => void;
  className?: string;
}


const formatCellPnl = (v: number): string => formatCompactUsdCell(v, "$");

const formatCompactAxisUsd = (v: number): string => formatUsdAxisTick(v, { ticks: 4 });

const formatTooltipUsd = (v: number): string =>
  formatCurrency(v, { showSign: false, currencySymbol: "$" });
const formatSignedTooltipUsd = (v: number): string =>
  formatCurrency(v, { showSign: true, currencySymbol: "$" });
const formatIntegerTick = (v: number): string =>
  Number.isInteger(v) ? String(v) : "";

const formatUtcDateKey = (date: Date): string => {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const EQUITY_LABELS_EN = { equity: "Equity" } as const;
const EQUITY_LABELS_VI = { equity: "Vốn" } as const;
const DD_LABELS = { drawdown: "Drawdown" } as const;
const WEEKLY_COUNT_LABELS_EN = { wins: "Wins", losses: "Losses" } as const;
const WEEKLY_COUNT_LABELS_VI = { wins: "Thắng", losses: "Thua" } as const;
const WEEKLY_PNL_LABELS = { posPnl: "Net Profit", negPnl: "Net Loss" } as const;
const WEEKLY_EXP_LABELS = { posPnl: "Positive Exp.", negPnl: "Negative Exp." } as const;
const HOURLY_LABELS_EN = { posPnl: "Hourly Profit", negPnl: "Hourly Loss" } as const;
const HOURLY_LABELS_VI = { posPnl: "Lãi giờ", negPnl: "Lỗ giờ" } as const;

type ActivityCell = {
  key: string;
  dayNum: number;
  dateLabel: string;
  pnl: number;
  hasActivity: boolean;
  isFuture: boolean;
  level: 0 | 1 | 2 | 3 | 4;
};

type ActivityWeek = {
  weekKey: string;
  headerLabel: string;
  netPnl: number;
  hasActivity: boolean;
  days: ActivityCell[];
};

type ActivityMonth = {
  monthIndex: number; // 0..11
  label: string;
  netPnl: number;
  activeDays: number;
  winDays: number;
  lossDays: number;
  level: 0 | 1 | 2 | 3 | 4;
  lastDayMs: number | null;
};

function getProfitTileClass(level: 1 | 2 | 3 | 4): string {
  switch (level) {
    case 4:
      return "bg-[color-mix(in_oklab,var(--success)_34%,var(--background))] border-[color-mix(in_oklab,var(--success)_58%,var(--border))] hover:border-[var(--success)]";
    case 3:
      return "bg-[color-mix(in_oklab,var(--success)_24%,var(--background))] border-[color-mix(in_oklab,var(--success)_44%,var(--border))] hover:border-[var(--success)]";
    case 2:
      return "bg-[color-mix(in_oklab,var(--success)_15%,var(--background))] border-[color-mix(in_oklab,var(--success)_32%,var(--border))] hover:border-[var(--success)]";
    default:
      return "bg-[color-mix(in_oklab,var(--success)_9%,var(--background))] border-[color-mix(in_oklab,var(--success)_22%,var(--border))] hover:border-[var(--success)]";
  }
}

function getLossTileClass(level: 1 | 2 | 3 | 4): string {
  switch (level) {
    case 4:
      return "bg-[color-mix(in_oklab,var(--destructive)_34%,var(--background))] border-[color-mix(in_oklab,var(--destructive)_58%,var(--border))] hover:border-[var(--destructive)]";
    case 3:
      return "bg-[color-mix(in_oklab,var(--destructive)_24%,var(--background))] border-[color-mix(in_oklab,var(--destructive)_44%,var(--border))] hover:border-[var(--destructive)]";
    case 2:
      return "bg-[color-mix(in_oklab,var(--destructive)_15%,var(--background))] border-[color-mix(in_oklab,var(--destructive)_32%,var(--border))] hover:border-[var(--destructive)]";
    default:
      return "bg-[color-mix(in_oklab,var(--destructive)_9%,var(--background))] border-[color-mix(in_oklab,var(--destructive)_22%,var(--border))] hover:border-[var(--destructive)]";
  }
}

export function OverviewPrimaryStage({
  account,
  risk,
  overview,
  isVi,
  onOpenAnalytics,
  className,
}: OverviewPrimaryStageProps) {
  const [stageTab, setStageTab] = useState<PrimaryStageTab>("equity");
  const [curveMode, setCurveMode] = useState<CurveMode>("equity");
  const [distScope, setDistScope] = useState<DistScope>("weekly");
  const [weeklyMetric, setWeeklyMetric] = useState<WeeklyMetric>("count");
  const [activityScale, setActivityScale] = useState<ActivityScale>("weeks");
  const [weekPageOffset, setWeekPageOffset] = useState<number>(0);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  // Measure actual flex-1 chart slot height so LineChart/BarChart fill the stage without dead space
  const chartBoxRef = useRef<HTMLDivElement>(null);
  const [chartHeight, setChartHeight] = useState<number>(320);

  useEffect(() => {
    const el = chartBoxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const sync = () => {
      const h = Math.floor(el.getBoundingClientRect().height);
      if (h >= 180) {
        setChartHeight((prev) => (Math.abs(prev - h) >= 2 ? h : prev));
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [stageTab, distScope]);

  const startingCapital = useMemo(() => {
    const raw =
      account.initialBalance ||
      risk.accountStartingCapital ||
      (Number(account.balance) || 0) - (overview.netPnL || 0);
    return Number.isFinite(raw) && raw > 0 ? Number(raw.toFixed(2)) : 10_000;
  }, [account.initialBalance, account.balance, risk.accountStartingCapital, overview.netPnL]);

  const targetEquity = useMemo(() => {
    const targetAmt = risk.profitTarget?.targetAmount ?? 0;
    return targetAmt > 0 ? Number((startingCapital + targetAmt).toFixed(2)) : null;
  }, [risk.profitTarget?.targetAmount, startingCapital]);

  const quant = overview.quantMetrics;
  const currentDdUsd = quant?.currentDrawdownUsd ?? 0;
  const maxDdUsd = quant?.maxDrawdownUsd ?? 0;
  const maxDdPct = quant?.maxDrawdownPct ?? 0;
  const sqnVal = quant?.sqn ?? 0;
  const sharpeVal = quant?.sharpe ?? 0;
  const avgWin = overview.pnlStats?.avgWinningTrade ?? 0;
  const avgLoss = Math.abs(overview.pnlStats?.avgLosingTrade ?? 0);
  const payoffRatio = avgLoss > 0 ? avgWin / avgLoss : overview.avgRealizedRR ?? 0;

  // Signature-stabilized Equity/DD series so 0.5s live polls never reset chart hover state
  const rawEquitySeries = useMemo(() => {
    const pts = overview.cumulativePnl?.points ?? [];
    if (pts.length > 1) {
      let runningPeak = 0;
      return pts.map((pt, idx) => {
        const cum = Number(pt.cumulativePnl) || 0;
        if (cum > runningPeak) runningPeak = cum;
        const dd = Math.min(0, cum - runningPeak);
        return {
          label: pt.date || `#${idx + 1}`,
          equity: Number((startingCapital + cum).toFixed(2)),
          drawdown: Number(dd.toFixed(2)),
        };
      });
    }
    const currentEq = Number(account.equity) || startingCapital;
    return [
      { label: isVi ? "Đầu kỳ" : "Open", equity: startingCapital, drawdown: 0 },
      { label: isVi ? "Hiện tại" : "Now", equity: currentEq, drawdown: Math.min(0, currentDdUsd) },
    ];
  }, [overview.cumulativePnl?.points, startingCapital, account.equity, currentDdUsd, isVi]);

  const equitySig = useMemo(() => JSON.stringify(rawEquitySeries), [rawEquitySeries]);
  const equityCacheRef = useRef<{ sig: string; value: typeof rawEquitySeries } | null>(null);
  const equitySeries = useMemo(() => {
    if (equityCacheRef.current?.sig === equitySig) {
      return equityCacheRef.current.value;
    }
    equityCacheRef.current = { sig: equitySig, value: rawEquitySeries };
    return rawEquitySeries;
  }, [equitySig, rawEquitySeries]);

  const isNetPos = (Number(account.equity) || startingCapital) >= startingCapital;

  const equityAxisSpan = useMemo(() => {
    const vals = equitySeries.map((pt) => pt.equity).filter(Number.isFinite);
    vals.push(startingCapital);
    if (targetEquity !== null) vals.push(targetEquity);
    if (vals.length === 0) return 0;
    return Math.max(...vals) - Math.min(...vals);
  }, [equitySeries, startingCapital, targetEquity]);

  const drawdownAxisSpan = useMemo(() => {
    const vals = equitySeries.map((pt) => pt.drawdown).filter(Number.isFinite);
    if (vals.length === 0) return 0;
    return Math.max(0, ...vals) - Math.min(0, ...vals);
  }, [equitySeries]);

  const formatEquityAxisUsd = (v: number) =>
    formatUsdAxisTick(v, { span: equityAxisSpan, ticks: 4 });
  const formatDrawdownAxisUsd = (v: number) =>
    formatUsdAxisTick(v, { span: drawdownAxisSpan, ticks: 4 });

  // Signature-stabilized Weekly & Hourly series
  const rawWeeklyRows = useMemo(() => {
    const all = overview.weeklyDistribution ?? [];
    const hasWeekend = all.some(
      (r) => (r.day === "Sunday" || r.day === "Saturday") && r.wins + r.losses + r.be > 0,
    );
    const active = hasWeekend
      ? all
      : all.filter((r) => r.day !== "Sunday" && r.day !== "Saturday");
    return active.map((row) => {
      const trades = row.trades ?? row.wins + row.losses + row.be;
      const pnl = Number(row.pnl) || 0;
      const exp = row.expectancy ?? (trades > 0 ? pnl / trades : 0);
      const metricVal = weeklyMetric === "pnl" ? pnl : exp;
      return {
        day: row.day.slice(0, 3),
        wins: row.wins,
        losses: row.losses,
        posPnl: metricVal > 0 ? Number(metricVal.toFixed(2)) : 0,
        negPnl: metricVal < 0 ? Number(metricVal.toFixed(2)) : 0,
        pnl,
        trades,
        winRate: row.winRate ?? (trades > 0 ? (row.wins / trades) * 100 : 0),
      };
    });
  }, [overview.weeklyDistribution, weeklyMetric]);

  const weeklySig = useMemo(() => JSON.stringify(rawWeeklyRows), [rawWeeklyRows]);
  const weeklyCacheRef = useRef<{ sig: string; value: typeof rawWeeklyRows } | null>(null);
  const weeklyRows = useMemo(() => {
    if (weeklyCacheRef.current?.sig === weeklySig) {
      return weeklyCacheRef.current.value;
    }
    weeklyCacheRef.current = { sig: weeklySig, value: rawWeeklyRows };
    return rawWeeklyRows;
  }, [weeklySig, rawWeeklyRows]);

  const weeklyExtremes = useMemo(() => {
    const traded = weeklyRows.filter((r) => r.trades > 0);
    if (!traded.length) return { best: null, worst: null };
    const sorted = [...traded].sort((a, b) => b.pnl - a.pnl);
    const best = sorted[0] && sorted[0].pnl > 0 ? sorted[0] : null;
    const last = sorted[sorted.length - 1];
    const worst = traded.length > 1 && last && last.pnl < 0 ? last : null;
    return { best, worst };
  }, [weeklyRows]);

  const rawHourlyRows = useMemo(() => {
    const raw = overview.hourlyEdge ?? [];
    if (raw.length === 0) {
      return Array.from({ length: 24 }, (_, hour) => ({
        hourLabel: `${String(hour).padStart(2, "0")}h`,
        posPnl: 0,
        negPnl: 0,
        netPnl: 0,
        trades: 0,
      }));
    }
    return raw.map((h) => ({
      hourLabel: `${String(h.hour).padStart(2, "0")}h`,
      posPnl: h.netPnl > 0 ? Number(h.netPnl.toFixed(2)) : 0,
      negPnl: h.netPnl < 0 ? Number(h.netPnl.toFixed(2)) : 0,
      netPnl: h.netPnl,
      trades: h.trades,
    }));
  }, [overview.hourlyEdge]);

  const hourlySig = useMemo(() => JSON.stringify(rawHourlyRows), [rawHourlyRows]);
  const hourlyCacheRef = useRef<{ sig: string; value: typeof rawHourlyRows } | null>(null);
  const hourlyRows = useMemo(() => {
    if (hourlyCacheRef.current?.sig === hourlySig) {
      return hourlyCacheRef.current.value;
    }
    hourlyCacheRef.current = { sig: hourlySig, value: rawHourlyRows };
    return rawHourlyRows;
  }, [hourlySig, rawHourlyRows]);

  const hourlyExtremes = useMemo(() => {
    const active = hourlyRows.filter((h) => h.trades > 0);
    if (!active.length) return { best: null, worst: null };
    const sorted = [...active].sort((a, b) => b.netPnl - a.netPnl);
    const best = sorted[0] && sorted[0].netPnl > 0 ? sorted[0] : null;
    const last = sorted[sorted.length - 1];
    const worst = active.length > 1 && last && last.netPnl < 0 ? last : null;
    return { best, worst };
  }, [hourlyRows]);

  // Shared parsed daily map & global time bounds for both 8W paginated matrix and 12M Yearly view
  const activityIndex = useMemo(() => {
    const points = overview.dailyPnl?.points ?? [];
    const byKey = new Map<string, { pnl: number; label: string; ts: number }>();
    let earliestMs = Infinity;
    let latestMs = 0;
    let hasWeekendTrades = false;

    for (const pt of points) {
      const key = pt.fullDate;
      if (key && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
        const dUtc = new Date(`${key}T00:00:00Z`);
        const ts = typeof pt.ts === "number" && pt.ts > 0 ? pt.ts : dUtc.getTime();
        byKey.set(key, { pnl: Number(pt.pnl) || 0, label: pt.date, ts });
        const dow = dUtc.getUTCDay();
        if (dow === 0 || dow === 6) hasWeekendTrades = true;
        if (dUtc.getTime() < earliestMs) earliestMs = dUtc.getTime();
        if (dUtc.getTime() > latestMs) latestMs = dUtc.getTime();
      }
    }

    const nowShifted = new Date(Date.now() + 7 * 3600_000);
    nowShifted.setUTCHours(0, 0, 0, 0);
    const anchor = latestMs > 0 ? new Date(latestMs) : nowShifted;
    anchor.setUTCHours(0, 0, 0, 0);

    const anchorMon = new Date(anchor);
    anchorMon.setUTCDate(anchor.getUTCDate() - ((anchor.getUTCDay() + 6) % 7));

    let totalWeeks = ACTIVITY_WINDOW_WEEKS;
    let minYear = anchor.getUTCFullYear();
    const maxYear = anchor.getUTCFullYear();

    if (earliestMs < Infinity && latestMs >= earliestMs) {
      const firstDate = new Date(earliestMs);
      firstDate.setUTCHours(0, 0, 0, 0);
      minYear = firstDate.getUTCFullYear();
      const firstMon = new Date(firstDate);
      firstMon.setUTCDate(firstDate.getUTCDate() - ((firstDate.getUTCDay() + 6) % 7));
      const diffWeeks =
        Math.round((anchorMon.getTime() - firstMon.getTime()) / (7 * 86_400_000)) + 1;
      totalWeeks = Math.max(ACTIVITY_WINDOW_WEEKS, diffWeeks);
    }

    const maxPageOffset = Math.max(
      0,
      Math.ceil(totalWeeks / ACTIVITY_WINDOW_WEEKS) - 1,
    );

    const maxAbsDailyPnl = Math.max(
      1,
      ...points.map((pt) => Math.abs(Number(pt.pnl) || 0)),
    );

    return {
      byKey,
      anchor,
      anchorMon,
      hasWeekendTrades,
      totalWeeks,
      maxPageOffset,
      minYear,
      maxYear,
      maxAbsDailyPnl,
      totalActiveDays: byKey.size,
    };
  }, [overview.dailyPnl?.points]);

  const clampedWeekPage = Math.min(weekPageOffset, activityIndex.maxPageOffset);
  const activeYear =
    selectedYear !== null &&
    selectedYear >= activityIndex.minYear &&
    selectedYear <= activityIndex.maxYear
      ? selectedYear
      : activityIndex.maxYear;

  // Institutional 8-Week Paginated Daily P&L Calendar Matrix (Mon–Fri, or Mon–Sun if weekend trades)
  const activityMatrix = useMemo(() => {
    const { byKey, anchor, anchorMon, hasWeekendTrades, maxAbsDailyPnl } = activityIndex;
    const windowEndMon = new Date(anchorMon);
    windowEndMon.setUTCDate(anchorMon.getUTCDate() - clampedWeekPage * ACTIVITY_WINDOW_WEEKS * 7);
    const startMon = new Date(windowEndMon);
    startMon.setUTCDate(windowEndMon.getUTCDate() - (ACTIVITY_WINDOW_WEEKS - 1) * 7);

    const rowCount = hasWeekendTrades ? 7 : 5;
    const weeks: ActivityWeek[] = [];
    const allCells: ActivityCell[] = [];
    let bestDay: { dateLabel: string; pnl: number } | null = null;
    let worstDay: { dateLabel: string; pnl: number } | null = null;
    let winDays = 0;
    let lossDays = 0;
    let windowActiveDays = 0;
    let lastMonth = -1;

    for (let w = 0; w < ACTIVITY_WINDOW_WEEKS; w++) {
      const weekStart = new Date(startMon);
      weekStart.setUTCDate(startMon.getUTCDate() + w * 7);
      const month = weekStart.getUTCMonth();
      const dayOfMonth = weekStart.getUTCDate();
      const monthShort = weekStart.toLocaleDateString(isVi ? "vi-VN" : "en-US", {
        month: "short",
        timeZone: "UTC",
      });
      const headerLabel =
        w === 0 || month !== lastMonth ? isVi ? `${dayOfMonth}/${month + 1}` : `${monthShort} ${dayOfMonth}` : `${dayOfMonth}`;
      lastMonth = month;

      const days: ActivityCell[] = [];
      let weekNet = 0;
      let weekHasActivity = false;

      for (let r = 0; r < rowCount; r++) {
        const d = new Date(weekStart);
        d.setUTCDate(weekStart.getUTCDate() + r);
        const key = formatUtcDateKey(d);
        const entry = byKey.get(key);
        const isFuture = d.getTime() > anchor.getTime();
        const dateLabel = d.toLocaleDateString(isVi ? "vi-VN" : "en-US", {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        });

        if (!entry) {
          const cell: ActivityCell = {
            key,
            dayNum: d.getUTCDate(),
            dateLabel,
            pnl: 0,
            hasActivity: false,
            isFuture,
            level: 0,
          };
          days.push(cell);
          allCells.push(cell);
          continue;
        }

        weekHasActivity = true;
        windowActiveDays++;
        weekNet += entry.pnl;
        if (entry.pnl > 0.005) winDays++;
        else if (entry.pnl < -0.005) lossDays++;

        if (!bestDay || entry.pnl > bestDay.pnl) {
          bestDay = { dateLabel, pnl: entry.pnl };
        }
        if (!worstDay || entry.pnl < worstDay.pnl) {
          worstDay = { dateLabel, pnl: entry.pnl };
        }

        const ratio = Math.abs(entry.pnl) / maxAbsDailyPnl;
        const level: 1 | 2 | 3 | 4 =
          ratio >= 0.7 ? 4 : ratio >= 0.4 ? 3 : ratio >= 0.15 ? 2 : 1;

        const cell: ActivityCell = {
          key,
          dayNum: d.getUTCDate(),
          dateLabel,
          pnl: entry.pnl,
          hasActivity: true,
          isFuture: false,
          level,
        };
        days.push(cell);
        allCells.push(cell);
      }

      weeks.push({
        weekKey: formatUtcDateKey(weekStart),
        headerLabel,
        netPnl: Number(weekNet.toFixed(2)),
        hasActivity: weekHasActivity,
        days,
      });
    }

    const rangeStartLabel = startMon.toLocaleDateString(isVi ? "vi-VN" : "en-US", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
    const rangeEndDate = new Date(windowEndMon);
    rangeEndDate.setUTCDate(windowEndMon.getUTCDate() + (rowCount - 1));
    const rangeEndLabel = rangeEndDate.toLocaleDateString(isVi ? "vi-VN" : "en-US", {
      day: "numeric",
      month: "short",
      year: startMon.getUTCFullYear() !== rangeEndDate.getUTCFullYear() ? "2-digit" : undefined,
      timeZone: "UTC",
    });

    const lastActive =
      [...allCells].reverse().find((c) => c.hasActivity) ?? allCells[allCells.length - 1];
    const weekdayLabels = hasWeekendTrades
      ? isVi
        ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : isVi
        ? ["T2", "T3", "T4", "T5", "T6"]
        : ["Mon", "Tue", "Wed", "Thu", "Fri"];

    return {
      weeks,
      allCells,
      rowCount,
      weekdayLabels,
      rangeLabel: `${rangeStartLabel} – ${rangeEndLabel}`,
      defaultSelectedKey: lastActive?.key ?? null,
      activeDays: windowActiveDays,
      winDays,
      lossDays,
      bestDay: bestDay && bestDay.pnl > 0 ? bestDay : null,
      worstDay: worstDay && worstDay.pnl < 0 ? worstDay : null,
    };
  }, [activityIndex, clampedWeekPage, isVi]);

  // 12-Month Yearly Matrix (Jan–Dec) for long-term traders (multi-month / multi-year overview)
  const yearlyMatrix = useMemo(() => {
    const { byKey } = activityIndex;
    const monthsRaw = Array.from({ length: 12 }, (_, mIdx) => {
      const refDate = new Date(Date.UTC(activeYear, mIdx, 1));
      const label = refDate.toLocaleDateString(isVi ? "vi-VN" : "en-US", {
        month: "short",
        timeZone: "UTC",
      });
      return {
        monthIndex: mIdx,
        label,
        netPnl: 0,
        activeDays: 0,
        winDays: 0,
        lossDays: 0,
        lastDayMs: null as number | null,
      };
    });

    for (const [key, entry] of byKey.entries()) {
      const year = Number(key.slice(0, 4));
      if (year !== activeYear) continue;
      const mIdx = Number(key.slice(5, 7)) - 1;
      const bucket = monthsRaw[mIdx];
      if (!bucket) continue;
      bucket.netPnl += entry.pnl;
      bucket.activeDays++;
      if (entry.pnl > 0.005) bucket.winDays++;
      else if (entry.pnl < -0.005) bucket.lossDays++;
      const dayMs = new Date(`${key}T00:00:00Z`).getTime();
      if (bucket.lastDayMs === null || dayMs > bucket.lastDayMs) {
        bucket.lastDayMs = dayMs;
      }
    }

    const maxAbsMonth = Math.max(1, ...monthsRaw.map((m) => Math.abs(m.netPnl)));
    let yearNet = 0;
    let activeMonths = 0;
    let greenMonths = 0;
    let bestMonth: ActivityMonth | null = null;
    let worstMonth: ActivityMonth | null = null;

    const months: ActivityMonth[] = monthsRaw.map((m) => {
      const netPnl = Number(m.netPnl.toFixed(2));
      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (m.activeDays > 0) {
        activeMonths++;
        yearNet += netPnl;
        if (netPnl > 0.005) greenMonths++;
        const ratio = Math.abs(netPnl) / maxAbsMonth;
        level = ratio >= 0.7 ? 4 : ratio >= 0.4 ? 3 : ratio >= 0.15 ? 2 : 1;
      }
      const item: ActivityMonth = { ...m, netPnl, level };
      if (m.activeDays > 0) {
        if (!bestMonth || item.netPnl > bestMonth.netPnl) bestMonth = item;
        if (!worstMonth || item.netPnl < worstMonth.netPnl) worstMonth = item;
      }
      return item;
    });

    return {
      months,
      yearNet: Number(yearNet.toFixed(2)),
      activeMonths,
      greenMonths,
      bestMonth: bestMonth && (bestMonth as ActivityMonth).netPnl > 0 ? (bestMonth as ActivityMonth) : null,
      worstMonth: worstMonth && (worstMonth as ActivityMonth).netPnl < 0 ? (worstMonth as ActivityMonth) : null,
    };
  }, [activityIndex, activeYear, isVi]);

  const handleDrillToMonth = (month: ActivityMonth) => {
    if (month.lastDayMs === null) return;
    const d = new Date(month.lastDayMs);
    const mon = new Date(d);
    mon.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const weeksBehind = Math.max(
      0,
      Math.round((activityIndex.anchorMon.getTime() - mon.getTime()) / (7 * 86_400_000)),
    );
    const targetPage = Math.min(
      activityIndex.maxPageOffset,
      Math.floor(weeksBehind / ACTIVITY_WINDOW_WEEKS),
    );
    setWeekPageOffset(targetPage);
    setSelectedDayKey(formatUtcDateKey(d));
    setActivityScale("weeks");
  };

  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const activeDayCell = useMemo(() => {
    const key = selectedDayKey ?? activityMatrix.defaultSelectedKey;
    return activityMatrix.allCells.find((c) => c.key === key) ?? null;
  }, [selectedDayKey, activityMatrix]);

  const greenDayPct =
    activityMatrix.activeDays > 0
      ? (activityMatrix.winDays / activityMatrix.activeDays) * 100
      : 0;
  const redDayPct =
    activityMatrix.activeDays > 0
      ? (activityMatrix.lossDays / activityMatrix.activeDays) * 100
      : 0;

  return (
    <Frame
      variant="band"
      className={cn("min-w-0 flex flex-col lg:h-full lg:min-h-0", className)}
    >
      <Frame.Header className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 max-w-full">
          <Tabs
            variant="segmented"
            value={stageTab}
            onValueChange={(v) => setStageTab(v as PrimaryStageTab)}
            className="min-w-0 max-w-full"
          >
            <Tabs.List
              aria-label={isVi ? "Biểu đồ chính" : "Primary analytics stage"}
              className="max-w-full overflow-x-auto scrollbar-none"
            >
              <Tabs.Trigger value="equity" className="h-9 sm:h-7 px-1.5 sm:px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                {isVi ? <><span className="sm:hidden">Vốn & DD</span><span className="hidden sm:inline">Đường Vốn & DD</span></> : "Equity & DD"}
              </Tabs.Trigger>
              <Tabs.Trigger value="distribution" className="h-9 sm:h-7 px-1.5 sm:px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                {isVi ? "Tuần & Giờ" : "Weekly & Hourly"}
              </Tabs.Trigger>
              <Tabs.Trigger value="activity" className="h-9 sm:h-7 px-1.5 sm:px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                {isVi ? "Hoạt động" : "Activity"}
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs>
        </div>

        <Frame.Action className="flex max-w-full items-center gap-1.5 flex-wrap">
          {stageTab === "equity" && (
            <Tabs
              variant="segmented"
              value={curveMode}
              onValueChange={(value) => setCurveMode(value as CurveMode)}
            >
              <Tabs.List aria-label={isVi ? "Chế độ đường vốn" : "Curve mode"}>
                <Tabs.Trigger value="equity" className="h-9 sm:h-7 px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                  Equity
                </Tabs.Trigger>
                <Tabs.Trigger value="drawdown" className="h-9 sm:h-7 px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                  Drawdown
                </Tabs.Trigger>
              </Tabs.List>
            </Tabs>
          )}

          {stageTab === "distribution" && (
            <>
              <Tabs
                variant="segmented"
                value={distScope}
                onValueChange={(value) => setDistScope(value as DistScope)}
              >
                <Tabs.List aria-label={isVi ? "Phạm vi phân bổ" : "Distribution scope"}>
                  <Tabs.Trigger value="weekly" className="h-9 sm:h-7 px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                    {isVi ? "Theo ngày" : "Weekly"}
                  </Tabs.Trigger>
                  <Tabs.Trigger value="hourly" className="h-9 sm:h-7 px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                    24h (UTC+7)
                  </Tabs.Trigger>
                </Tabs.List>
              </Tabs>

              {distScope === "weekly" && (
                <Tabs
                  variant="segmented"
                  value={weeklyMetric}
                  onValueChange={(value) => setWeeklyMetric(value as WeeklyMetric)}
                >
                  <Tabs.List aria-label={isVi ? "Chỉ số theo ngày" : "Weekly metric"}>
                    <Tabs.Trigger value="count" className="h-9 sm:h-7 px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                      {isVi ? "Số lệnh" : "Count"}
                    </Tabs.Trigger>
                    <Tabs.Trigger value="pnl" className="h-9 sm:h-7 px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                      Net $
                    </Tabs.Trigger>
                    <Tabs.Trigger value="expectancy" className="h-9 sm:h-7 px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                      Exp.
                    </Tabs.Trigger>
                  </Tabs.List>
                </Tabs>
              )}
            </>
          )}

          {stageTab === "activity" && (
            <>
              <Tabs
                variant="segmented"
                value={activityScale}
                onValueChange={(value) => setActivityScale(value as ActivityScale)}
              >
                <Tabs.List aria-label={isVi ? "Khung thời gian lịch" : "Activity scale"}>
                  <Tabs.Trigger value="weeks" className="h-9 sm:h-7 px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                    {isVi ? "8 tuần" : "8W"}
                  </Tabs.Trigger>
                  <Tabs.Trigger value="year" className="h-9 sm:h-7 px-2.5 text-micro sm:text-xs shrink-0 whitespace-nowrap">
                    {isVi ? "Năm" : "Year"}
                  </Tabs.Trigger>
                </Tabs.List>
              </Tabs>

              {onOpenAnalytics && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => onOpenAnalytics("calendar")}
                  className="h-6 px-2 text-micro text-muted-foreground hover:not-disabled:text-foreground gap-1"
                >
                  <span>{isVi ? "Lịch đầy đủ" : "Full calendar"}</span>
                  <ArrowUpRightIcon className="size-3" />
                </Button>
              )}
            </>
          )}
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="p-3.5 sm:p-4 flex-1 min-h-0 flex flex-col justify-between gap-3">
        {stageTab === "equity" && (
          <>
            <div ref={chartBoxRef} className="relative flex-1 min-h-[260px] w-full">
              <div className="absolute inset-0 flex items-center">
              {curveMode === "equity" ? (
                <LineChart
                  data={equitySeries}
                  xDataKey="label"
                  height={chartHeight}
                  curve="monotone"
                  label={isVi ? "Đường vốn tài khoản" : "Account equity curve"}
                  className="w-full"
                >
                  <LineChart.Grid rows={4} />
                  <LineChart.Area
                    dataKey="equity"
                    color={isNetPos ? "success" : "destructive"}
                    opacity={0.18}
                  />
                  <LineChart.Line
                    dataKey="equity"
                    color={isNetPos ? "success" : "destructive"}
                    strokeWidth={2}
                  />
                  <LineChart.ReferenceLine
                    y={startingCapital}
                    color="muted-foreground"
                    dashArray="3 4"
                  />
                  {targetEquity !== null && (
                    <LineChart.ReferenceLine
                      y={targetEquity}
                      color="success"
                      dashArray="2 4"
                      label={isVi ? "Mục tiêu" : "Target"}
                    />
                  )}
                  <LineChart.XAxis ticks={6} />
                  <LineChart.YAxis ticks={4} format={formatEquityAxisUsd} />
                  <LineChart.Tooltip
                    labels={isVi ? EQUITY_LABELS_VI : EQUITY_LABELS_EN}
                    formatValue={formatTooltipUsd}
                  />
                </LineChart>
              ) : (
                <LineChart
                  data={equitySeries}
                  xDataKey="label"
                  height={chartHeight}
                  curve="monotone"
                  label={isVi ? "Đường sụt giảm vốn" : "Underwater drawdown curve"}
                  className="w-full"
                >
                  <LineChart.Grid rows={4} />
                  <LineChart.Area
                    dataKey="drawdown"
                    color="destructive"
                    opacity={0.22}
                  />
                  <LineChart.Line
                    dataKey="drawdown"
                    color="destructive"
                    strokeWidth={2}
                  />
                  <LineChart.ReferenceLine
                    y={0}
                    color="muted-foreground"
                    dashArray="2 3"
                  />
                  <LineChart.XAxis ticks={6} />
                  <LineChart.YAxis ticks={4} format={formatDrawdownAxisUsd} />
                  <LineChart.Tooltip
                    labels={DD_LABELS}
                    formatValue={formatTooltipUsd}
                  />
                </LineChart>
              )}
              </div>
            </div>

            {/* Quiet 4-item inline telemetry strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-border/50 dark:border-white/[0.07] pt-2.5 text-caption tabular-nums shrink-0">
              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Đỉnh P&L" : "Peak P&L"}
                </div>
                <div className="font-mono font-semibold text-foreground mt-0.5">
                  {formatCompactSignedUsd(Math.max(0, overview.cumulativePnl?.peak ?? 0), 2)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Sụt giảm tối đa" : "Max Drawdown"}
                </div>
                <div
                  className={cn(
                    "font-mono font-semibold mt-0.5",
                    maxDdUsd < -0.01 ? "text-bear" : "text-foreground",
                  )}
                >
                  {maxDdUsd < -0.01
                    ? `${formatCurrency(maxDdUsd, { roundWhole: true, currencySymbol: "$" })} (-${Math.abs(maxDdPct).toFixed(1)}%)`
                    : "$0 (0.0%)"}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Tỷ lệ Payoff" : "Payoff Ratio"}
                </div>
                <div className="font-mono font-semibold text-foreground mt-0.5">
                  {payoffRatio.toFixed(2)}:1
                  <span className="text-micro font-normal text-muted-foreground block sm:inline sm:ml-1.5">
                    ({formatCurrency(avgWin, { roundWhole: true, currencySymbol: "$" })}/{formatCurrency(avgLoss, { roundWhole: true, currencySymbol: "$" })})
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Chất lượng hệ thống" : "System Quality"}
                </div>
                <div className="font-mono font-semibold text-foreground mt-0.5">
                  SQN {sqnVal.toFixed(2)}
                  <span className="text-micro font-normal text-muted-foreground block sm:inline sm:ml-1.5">
                    Sharpe {sharpeVal.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}

        {stageTab === "distribution" && distScope === "weekly" && (
          <>
            <div ref={chartBoxRef} className="relative flex-1 min-h-[260px] w-full">
              <div className="absolute inset-0 flex items-center">
              {weeklyMetric === "count" ? (
                <BarChart
                  data={weeklyRows}
                  xDataKey="day"
                  height={chartHeight}
                  barGap={0.22}
                  barWidth={42}
                  label={isVi ? "Phân bổ thắng thua theo ngày" : "Weekly win and loss distribution"}
                  className="w-full"
                >
                  <BarChart.Grid rows={4} />
                  <BarChart.Bar dataKey="wins" color="success" />
                  <BarChart.Bar dataKey="losses" color="destructive" />
                  <BarChart.XAxis />
                  <BarChart.YAxis ticks={4} format={formatIntegerTick} />
                  <BarChart.Tooltip
                    labels={isVi ? WEEKLY_COUNT_LABELS_VI : WEEKLY_COUNT_LABELS_EN}
                  />
                </BarChart>
              ) : (
                <BarChart
                  data={weeklyRows}
                  xDataKey="day"
                  stacked
                  height={chartHeight}
                  barGap={0.22}
                  barWidth={48}
                  label={
                    weeklyMetric === "pnl"
                      ? isVi
                        ? "Lợi nhuận ròng theo thứ"
                        : "Weekly net P&L"
                      : isVi
                        ? "Kỳ vọng theo thứ"
                        : "Weekly expectancy"
                  }
                  className="w-full"
                >
                  <BarChart.Grid rows={4} />
                  <BarChart.Bar dataKey="posPnl" color="success" />
                  <BarChart.Bar dataKey="negPnl" color="destructive" />
                  <BarChart.XAxis />
                  <BarChart.YAxis ticks={4} format={formatCompactAxisUsd} />
                  <BarChart.Tooltip
                    labels={weeklyMetric === "pnl" ? WEEKLY_PNL_LABELS : WEEKLY_EXP_LABELS}
                    formatValue={formatSignedTooltipUsd}
                  />
                </BarChart>
              )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2.5 text-caption tabular-nums shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                {weeklyExtremes.best && (
                  <Badge variant="success" size="sm" className="font-mono">
                    {isVi ? "Tốt nhất" : "Best"} {weeklyExtremes.best.day} (
                    {formatCompactSignedUsd(weeklyExtremes.best.pnl, 2)},{" "}
                    {weeklyExtremes.best.winRate.toFixed(0)}% WR)
                  </Badge>
                )}
                {weeklyExtremes.worst && (
                  <Badge variant="destructive" size="sm" className="font-mono">
                    {isVi ? "Kém nhất" : "Worst"} {weeklyExtremes.worst.day} (
                    {formatCompactSignedUsd(weeklyExtremes.worst.pnl, 2)})
                  </Badge>
                )}
              </div>
              <span className="text-micro font-mono text-muted-foreground">
                {overview.winsCount}W / {overview.lossesCount}L
              </span>
            </div>
          </>
        )}

        {stageTab === "distribution" && distScope === "hourly" && (
          <>
            <div ref={chartBoxRef} className="relative flex-1 min-h-[260px] w-full">
              <div className="absolute inset-0 flex items-center">
              <BarChart
                data={hourlyRows}
                xDataKey="hourLabel"
                stacked
                height={chartHeight}
                barGap={0.18}
                label={isVi ? "Hiệu suất 24 giờ (UTC+7)" : "24h hourly edge (UTC+7)"}
                className="w-full"
              >
                <BarChart.Grid rows={4} />
                <BarChart.Bar dataKey="posPnl" color="success" />
                <BarChart.Bar dataKey="negPnl" color="destructive" />
                <BarChart.XAxis ticks={8} />
                <BarChart.YAxis ticks={4} format={formatCompactAxisUsd} />
                <BarChart.Tooltip
                  labels={isVi ? HOURLY_LABELS_VI : HOURLY_LABELS_EN}
                  formatValue={formatSignedTooltipUsd}
                />
              </BarChart>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2.5 text-caption tabular-nums shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                {hourlyExtremes.best && (
                  <Badge variant="success" size="sm" className="font-mono">
                    Best {hourlyExtremes.best.hourLabel} (
                    {formatCompactSignedUsd(hourlyExtremes.best.netPnl, 2)})
                  </Badge>
                )}
                {hourlyExtremes.worst && (
                  <Badge variant="destructive" size="sm" className="font-mono">
                    Worst {hourlyExtremes.worst.hourLabel} (
                    {formatCompactSignedUsd(hourlyExtremes.worst.netPnl, 2)})
                  </Badge>
                )}
              </div>
              <span className="text-micro font-mono text-muted-foreground">
                07h Asia, 14h London, 20h NY (UTC+7)
              </span>
            </div>
          </>
        )}

        {stageTab === "activity" && activityScale === "weeks" && (
          <div className="flex flex-col flex-1 justify-between gap-3 min-h-0">
            {/* Top summary, 8-week history pager & diverging P&L legend */}
            <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="inline-flex items-center gap-1 font-mono text-micro text-muted-foreground">
                  {activityIndex.maxPageOffset > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={clampedWeekPage >= activityIndex.maxPageOffset}
                      onClick={() =>
                        setWeekPageOffset((p) => Math.min(activityIndex.maxPageOffset, p + 1))
                      }
                      aria-label={isVi ? "8 tuần trước" : "Previous 8 weeks"}
                      className="size-6"
                    >
                      <ChevronLeftIcon className="size-3.5" />
                    </Button>
                  )}
                  <span className="text-foreground font-semibold tabular-nums">
                    {activityMatrix.rangeLabel}
                  </span>
                  {activityIndex.maxPageOffset > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={clampedWeekPage <= 0}
                      onClick={() => setWeekPageOffset((p) => Math.max(0, p - 1))}
                      aria-label={isVi ? "8 tuần sau" : "Next 8 weeks"}
                      className="size-6"
                    >
                      <ChevronRightIcon className="size-3.5" />
                    </Button>
                  )}
                </div>

                <span className="text-caption text-muted-foreground font-mono tabular-nums">
                  {activityMatrix.activeDays}d (
                  <span className="text-bull">{activityMatrix.winDays}W</span>/
                  <span className="text-bear">{activityMatrix.lossDays}L</span>)
                </span>

                <div className="hidden sm:block w-20">
                  <Progress
                    size="xs"
                    aria-label={isVi ? "Tỷ lệ ngày lãi lỗ" : "Green vs red days"}
                    segments={
                      activityMatrix.activeDays > 0
                        ? [
                            { value: greenDayPct, color: "success" },
                            { value: redDayPct, color: "destructive" },
                          ]
                        : [{ value: 100, color: "muted" }]
                    }
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-micro text-muted-foreground font-mono">
                <span>{isVi ? "Lỗ" : "Loss"}</span>
                <span className="size-3 rounded-sm border bg-[color-mix(in_oklab,var(--destructive)_34%,var(--background))] border-[color-mix(in_oklab,var(--destructive)_58%,var(--border))]" />
                <span className="size-3 rounded-sm border bg-[color-mix(in_oklab,var(--destructive)_15%,var(--background))] border-[color-mix(in_oklab,var(--destructive)_32%,var(--border))]" />
                <span className="size-3 rounded-sm border border-border/50 dark:border-white/[0.07] bg-muted/25 dark:bg-white/[0.025]" />
                <span className="size-3 rounded-sm border bg-[color-mix(in_oklab,var(--success)_15%,var(--background))] border-[color-mix(in_oklab,var(--success)_32%,var(--border))]" />
                <span className="size-3 rounded-sm border bg-[color-mix(in_oklab,var(--success)_34%,var(--background))] border-[color-mix(in_oklab,var(--success)_58%,var(--border))]" />
                <span>{isVi ? "Lãi" : "Profit"}</span>
              </div>
            </div>

            {/* Institutional Mon–Fri Daily P&L Calendar Heatmap Matrix */}
            <div className="flex-1 min-h-0 flex flex-col overflow-x-auto p-0.5">
              <div className="min-w-[540px] flex-1 min-h-0 flex flex-col gap-1.5">
                {/* Week column headers */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-8 shrink-0" />
                  <div
                    className="grid flex-1 gap-1.5"
                    style={{
                      gridTemplateColumns: `repeat(${activityMatrix.weeks.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {activityMatrix.weeks.map((week) => (
                      <div
                        key={week.weekKey}
                        className="text-center font-mono text-micro text-muted-foreground truncate"
                      >
                        {week.headerLabel}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Weekday rows (Mon-Fri, or Mon-Sun if weekend trades exist) */}
                <div className="flex-1 min-h-0 flex flex-col gap-1.5">
                  {activityMatrix.weekdayLabels.map((dayLabel, rowIdx) => (
                    <div key={dayLabel} className="flex flex-1 min-h-[48px] items-stretch gap-2">
                      <div className="w-8 shrink-0 flex items-center font-mono text-micro text-muted-foreground">
                        {dayLabel}
                      </div>
                      <div
                        className="grid flex-1 gap-1.5"
                        style={{
                          gridTemplateColumns: `repeat(${activityMatrix.weeks.length}, minmax(0, 1fr))`,
                        }}
                      >
                        {activityMatrix.weeks.map((week) => {
                          const cell = week.days[rowIdx];
                          if (!cell) return null;
                          const isSelected = activeDayCell?.key === cell.key;
                          const isPos = cell.hasActivity && cell.pnl > 0.005;
                          const isNeg = cell.hasActivity && cell.pnl < -0.005;

                          const tileClass = cell.isFuture
                            ? "border-transparent bg-transparent opacity-20 cursor-default"
                            : !cell.hasActivity
                              ? "border-border/35 dark:border-white/[0.055] bg-muted/15 dark:bg-white/[0.018] hover:bg-muted/30 dark:hover:bg-white/[0.04] text-muted-foreground/45"
                              : isPos
                                ? getProfitTileClass(cell.level as 1 | 2 | 3 | 4)
                                : isNeg
                                  ? getLossTileClass(cell.level as 1 | 2 | 3 | 4)
                                  : "border-border/60 dark:border-white/[0.08] bg-muted/30 dark:bg-white/[0.03]";

                          return (
                            <button
                              key={cell.key}
                              type="button"
                              disabled={cell.isFuture}
                              aria-pressed={isSelected}
                              aria-label={
                                cell.hasActivity
                                  ? `${cell.dateLabel}: ${formatCompactSignedUsd(cell.pnl, 2)}`
                                  : `${cell.dateLabel}: ${isVi ? "Không có lệnh" : "No trades"}`
                              }
                              onClick={() => setSelectedDayKey(cell.key)}
                              className={cn(
                                "h-full min-h-[48px] rounded-lg border px-2 py-1.5 flex flex-col justify-between text-left transition-colors outline-none",
                                "focus-visible:ring-2 focus-visible:ring-ring",
                                tileClass,
                                isSelected && "ring-1 ring-foreground border-foreground/80",
                              )}
                            >
                              <span className="font-mono text-micro leading-none text-muted-foreground/75">
                                {cell.dayNum}
                              </span>
                              <span
                                className={cn(
                                  "font-mono text-caption font-semibold leading-none truncate self-end tabular-nums",
                                  isPos
                                    ? "text-bull"
                                    : isNeg
                                      ? "text-bear"
                                      : "text-muted-foreground/75",
                                )}
                              >
                                {cell.hasActivity ? formatCellPnl(cell.pnl) : "-"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Weekly Net Subtotal Strip */}
                <div className="flex items-center gap-2 pt-1.5 border-t border-border/50 shrink-0">
                  <div className="w-8 shrink-0 font-mono text-micro uppercase text-muted-foreground">
                    Net
                  </div>
                  <div
                    className="grid flex-1 gap-1.5"
                    style={{
                      gridTemplateColumns: `repeat(${activityMatrix.weeks.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {activityMatrix.weeks.map((week) => (
                      <div
                        key={week.weekKey}
                        className={cn(
                          "text-center font-mono text-micro font-semibold tabular-nums truncate",
                          !week.hasActivity
                            ? "text-muted-foreground/75"
                            : week.netPnl > 0.005
                              ? "text-bull"
                              : week.netPnl < -0.005
                                ? "text-bear"
                                : "text-muted-foreground",
                        )}
                      >
                        {week.hasActivity ? formatCellPnl(week.netPnl) : "—"}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Quiet 4-item inline telemetry strip matching Equity & DD */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-border/50 pt-2.5 text-caption tabular-nums shrink-0">
              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {activeDayCell
                    ? `${isVi ? "Đang chọn" : "Selected"}: ${activeDayCell.dateLabel}`
                    : isVi
                      ? "Ngày đang chọn"
                      : "Selected Day"}
                </div>
                <div
                  className={cn(
                    "font-mono font-semibold mt-0.5",
                    activeDayCell?.hasActivity
                      ? activeDayCell.pnl > 0.005
                        ? "text-bull"
                        : activeDayCell.pnl < -0.005
                          ? "text-bear"
                          : "text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {activeDayCell?.hasActivity
                    ? formatCompactSignedUsd(activeDayCell.pnl, 2)
                    : isVi
                      ? "Không có lệnh"
                      : "No trades"}
                </div>
              </div>

              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Ngày thắng" : "Green Days"}
                </div>
                <div className="font-mono font-semibold text-foreground mt-0.5">
                  {activityMatrix.winDays}/{activityMatrix.activeDays}
                  <span className="text-micro font-normal text-muted-foreground block sm:inline sm:ml-1.5">
                    ({greenDayPct.toFixed(0)}%)
                  </span>
                </div>
              </div>

              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Ngày tốt nhất" : "Best Day"}
                </div>
                <div className="font-mono font-semibold text-bull mt-0.5 truncate">
                  {activityMatrix.bestDay
                    ? `${formatCompactSignedUsd(activityMatrix.bestDay.pnl, 2)}`
                    : "—"}
                  {activityMatrix.bestDay && (
                    <span className="text-micro font-normal text-muted-foreground block sm:inline sm:ml-1.5">
                      {activityMatrix.bestDay.dateLabel}
                    </span>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Ngày tệ nhất" : "Worst Day"}
                </div>
                <div className="font-mono font-semibold text-bear mt-0.5 truncate">
                  {activityMatrix.worstDay
                    ? `${formatCompactSignedUsd(activityMatrix.worstDay.pnl, 2)}`
                    : "—"}
                  {activityMatrix.worstDay && (
                    <span className="text-micro font-normal text-muted-foreground block sm:inline sm:ml-1.5">
                      {activityMatrix.worstDay.dateLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {stageTab === "activity" && activityScale === "year" && (
          <div className="flex flex-col flex-1 justify-between gap-3 min-h-0">
            {/* Year pager & legend */}
            <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-1 font-mono text-caption">
                  {activityIndex.minYear < activityIndex.maxYear && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={activeYear <= activityIndex.minYear}
                      onClick={() => setSelectedYear(activeYear - 1)}
                      aria-label={isVi ? "Năm trước" : "Previous year"}
                      className="size-6"
                    >
                      <ChevronLeftIcon className="size-3.5" />
                    </Button>
                  )}
                  <span className="font-semibold text-foreground tabular-nums">{activeYear}</span>
                  {activityIndex.minYear < activityIndex.maxYear && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={activeYear >= activityIndex.maxYear}
                      onClick={() => setSelectedYear(activeYear + 1)}
                      aria-label={isVi ? "Năm sau" : "Next year"}
                      className="size-6"
                    >
                      <ChevronRightIcon className="size-3.5" />
                    </Button>
                  )}
                </div>
                <span className="text-micro font-mono text-muted-foreground">
                  {isVi ? "Bấm tháng để xem chi tiết tuần" : "Click a month to drill into 8W view"}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-micro text-muted-foreground font-mono">
                <span>{isVi ? "Lỗ" : "Loss"}</span>
                <span className="size-3 rounded-sm border bg-[color-mix(in_oklab,var(--destructive)_34%,var(--background))] border-[color-mix(in_oklab,var(--destructive)_58%,var(--border))]" />
                <span className="size-3 rounded-sm border bg-[color-mix(in_oklab,var(--destructive)_15%,var(--background))] border-[color-mix(in_oklab,var(--destructive)_32%,var(--border))]" />
                <span className="size-3 rounded-sm border border-border/50 dark:border-white/[0.07] bg-muted/25 dark:bg-white/[0.025]" />
                <span className="size-3 rounded-sm border bg-[color-mix(in_oklab,var(--success)_15%,var(--background))] border-[color-mix(in_oklab,var(--success)_32%,var(--border))]" />
                <span className="size-3 rounded-sm border bg-[color-mix(in_oklab,var(--success)_34%,var(--background))] border-[color-mix(in_oklab,var(--success)_58%,var(--border))]" />
                <span>{isVi ? "Lãi" : "Profit"}</span>
              </div>
            </div>

            {/* 4×3 Full-height 12-month P&L Grid */}
            <div className="flex-1 min-h-[260px] grid grid-cols-3 sm:grid-cols-4 grid-rows-4 sm:grid-rows-3 gap-2">
              {yearlyMatrix.months.map((m) => {
                const isPos = m.activeDays > 0 && m.netPnl > 0.005;
                const isNeg = m.activeDays > 0 && m.netPnl < -0.005;
                const winPct = m.activeDays > 0 ? Math.round((m.winDays / m.activeDays) * 100) : 0;
                const tileClass =
                  m.activeDays === 0
                    ? "border-border/35 dark:border-white/[0.055] bg-muted/15 dark:bg-white/[0.018] text-muted-foreground/45 cursor-default"
                    : isPos
                      ? getProfitTileClass(m.level as 1 | 2 | 3 | 4)
                      : isNeg
                        ? getLossTileClass(m.level as 1 | 2 | 3 | 4)
                        : "border-border/60 dark:border-white/[0.08] bg-muted/30 dark:bg-white/[0.03]";

                return (
                  <button
                    key={m.monthIndex}
                    type="button"
                    disabled={m.activeDays === 0}
                    onClick={() => handleDrillToMonth(m)}
                    className={cn(
                      "h-full rounded-xl border px-3 py-2.5 flex flex-col justify-between text-left transition-colors outline-none",
                      "focus-visible:ring-2 focus-visible:ring-ring",
                      tileClass,
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-caption font-semibold text-foreground/85">
                        {m.label}
                      </span>
                      <span className="font-mono text-micro text-muted-foreground tabular-nums">
                        {m.activeDays > 0 ? `${m.activeDays}d` : "—"}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-1 font-mono tabular-nums">
                      <span
                        className={cn(
                          "text-sm font-semibold leading-none",
                          isPos
                            ? "text-bull"
                            : isNeg
                              ? "text-bear"
                              : "text-muted-foreground/45",
                        )}
                      >
                        {m.activeDays > 0 ? formatCellPnl(m.netPnl) : "—"}
                      </span>
                      {m.activeDays > 0 && (
                        <span className="text-micro text-muted-foreground">
                          {winPct}% W
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Yearly 4-column telemetry footer */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-border/50 pt-2.5 text-caption tabular-nums shrink-0">
              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? `Tổng năm ${activeYear}` : `${activeYear} Net`}
                </div>
                <div
                  className={cn(
                    "font-mono font-semibold mt-0.5",
                    yearlyMatrix.yearNet > 0.005
                      ? "text-bull"
                      : yearlyMatrix.yearNet < -0.005
                        ? "text-bear"
                        : "text-foreground",
                  )}
                >
                  {yearlyMatrix.activeMonths > 0 ? formatCompactSignedUsd(yearlyMatrix.yearNet, 2) : "—"}
                </div>
              </div>

              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Tháng lãi" : "Green Months"}
                </div>
                <div className="font-mono font-semibold text-foreground mt-0.5">
                  {yearlyMatrix.greenMonths}/{yearlyMatrix.activeMonths}
                </div>
              </div>

              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Tháng tốt nhất" : "Best Month"}
                </div>
                <div className="font-mono font-semibold text-bull mt-0.5 truncate">
                  {yearlyMatrix.bestMonth ? formatCompactSignedUsd(yearlyMatrix.bestMonth.netPnl, 2) : "—"}
                  {yearlyMatrix.bestMonth && (
                    <span className="text-micro font-normal text-muted-foreground block sm:inline sm:ml-1.5">
                      {yearlyMatrix.bestMonth.label}
                    </span>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Tháng tệ nhất" : "Worst Month"}
                </div>
                <div className="font-mono font-semibold text-bear mt-0.5 truncate">
                  {yearlyMatrix.worstMonth ? formatCompactSignedUsd(yearlyMatrix.worstMonth.netPnl, 2) : "—"}
                  {yearlyMatrix.worstMonth && (
                    <span className="text-micro font-normal text-muted-foreground block sm:inline sm:ml-1.5">
                      {yearlyMatrix.worstMonth.label}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Frame.Panel>
    </Frame>
  );
}
