"use client";

import React, { useState, useMemo } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  AwardIcon,
  ZapIcon,
  FlameIcon,
  PercentIcon,
  PieChartIcon,
} from "lucide-react";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import { formatTradeVolume, isProprAccount } from "@/lib/propr/volume-unit";
import {
  calculateCalendarMonth,
  calculateCalendarGlobalStats,
  getTradePnl,
  parseTradeDate,
  toDateKey,
  type DayTradeData,
} from "@/lib/mt5/calendar-calc";
import { formatCurrency } from "@/lib/mt5/format";
import { formatDateTimeSeparated } from "@/lib/time/display";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { HeatmapChart, buildHeatmapCalendar, type HeatmapCell } from "@/components/panelui/heatmap-chart";
import { Dialog } from "@/components/panelui/dialog";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { cn } from "@/lib/utils";

interface TradingCalendarCardProps {
  isVi?: boolean;
  account: Mt5AccountSummary;
  history: Mt5HistoryTrade[];
  className?: string;
}

function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortWeekRange(dateLabel?: string): string {
  if (!dateLabel) return "—";
  const withoutYear = dateLabel.replace(/,\s*\d{4}$/, "").trim();
  const parts = withoutYear.split(/\s*-\s*/);
  if (parts.length === 2) {
    const startTokens = parts[0]!.trim().split(/\s+/);
    const endTokens = parts[1]!.trim().split(/\s+/);
    if (startTokens.length === 2 && endTokens.length === 2 && startTokens[0] === endTokens[0]) {
      return `${startTokens[0]} ${startTokens[1]}–${endTokens[1]}`;
    }
    return `${parts[0]!.trim()}–${parts[1]!.trim()}`;
  }
  return withoutYear;
}

export function TradingCalendarCard({ account, history, className, isVi = false }: TradingCalendarCardProps) {
  // Reference today date
  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState<number>(() => now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => now.getMonth()); // 0-indexed
  const [displayMode, setDisplayMode] = useState<"currency" | "percent">("currency");
  const [cadenceWeeks, setCadenceWeeks] = useState<16 | 20 | 26>(20);
  const [cadenceMode, setCadenceMode] = useState<"freq" | "pnl">("freq");
  const [activeHeatmapCell, setActiveHeatmapCell] = useState<HeatmapCell | null>(null);
  const [inspectedDay, setInspectedDay] = useState<DayTradeData | null>(null);
  const [dayDialogOpen, setDayDialogOpen] = useState(false);

  // Currency symbol (default $ for USD/USDC/USDT)
  const normCurrency = (account.currency || "USD").toUpperCase();
  const currencySymbol =
    normCurrency === "USD" || normCurrency === "USDC" || normCurrency === "USDT"
      ? "$"
      : `${normCurrency} `;

  // Calculate monthly calendar data
  const monthData = useMemo(() => {
    return calculateCalendarMonth(history, account, selectedYear, selectedMonth, now);
  }, [history, account, selectedYear, selectedMonth, now]);

  // Calculate global historical stats across all trades
  const globalStats = useMemo(() => {
    return calculateCalendarGlobalStats(history);
  }, [history]);

  // Navigation handlers
  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedYear((y) => y - 1);
      setSelectedMonth(11);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedYear((y) => y + 1);
      setSelectedMonth(0);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    setSelectedYear(now.getFullYear());
    setSelectedMonth(now.getMonth());
  };

  const isCurrentMonthView = selectedYear === now.getFullYear() && selectedMonth === now.getMonth();

  // Helper to format values according to currency vs percent mode
  const formatPnl = (val: number, percentVal: number) => {
    if (displayMode === "percent") {
      const sign = percentVal > 0 ? "+" : percentVal < 0 ? "-" : "";
      return `${sign}${Math.abs(percentVal).toFixed(2)}%`;
    }
    return formatCurrency(val, { showSign: true, currencySymbol });
  };

  const formatMoney = (val: number) => {
    return formatCurrency(val, { showSign: true, currencySymbol });
  };

  const formatCompactCellPnl = (val: number, percentVal: number) => {
    if (displayMode === "percent") {
      const sign = percentVal > 0 ? "+" : percentVal < 0 ? "-" : "";
      return `${sign}${Math.abs(percentVal).toFixed(1)}%`;
    }
    const abs = Math.abs(val);
    const sign = val > 0.005 ? "+" : val < -0.005 ? "-" : "";
    if (abs >= 1000) return `${sign}${currencySymbol}${(abs / 1000).toFixed(1)}k`;
    if (abs >= 100) return `${sign}${currencySymbol}${Math.round(abs)}`;
    return `${sign}${currencySymbol}${abs.toFixed(abs >= 10 ? 0 : 1)}`;
  };

  // Rolling N-week activity strip for PanelUI HeatmapChart
  const activityGrid = useMemo(() => {
    const TOTAL_DAYS = cadenceWeeks * 7;
    const endDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startDay = new Date(
      endDay.getFullYear(),
      endDay.getMonth(),
      endDay.getDate() - (TOTAL_DAYS - 1),
    );

    const tradesByDay = new Map<string, Mt5HistoryTrade[]>();
    for (const tr of history) {
      const dt = parseTradeDate(tr.closeTime || tr.openTime);
      if (!dt) continue;
      const key = toDateKey(dt, 0);
      const list = tradesByDay.get(key) ?? [];
      list.push(tr);
      tradesByDay.set(key, list);
    }

    const baseBalance = account.balance > 0 ? account.balance : 10_000;
    const rawDays: Array<{ date: Date; dateKey: string; dayTrades: Mt5HistoryTrade[]; netPnl: number }> = [];
    const dayPayloadsByKey = new Map<string, DayTradeData>();
    let totalTrades = 0;
    let activeDays = 0;
    let peakDayTrades = 0;

    for (let i = 0; i < TOTAL_DAYS; i++) {
      const d = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + i);
      const dateKey = formatLocalDateKey(d);
      const dayTrades = tradesByDay.get(dateKey) ?? [];
      const count = dayTrades.length;
      totalTrades += count;
      if (count > 0) activeDays++;
      if (count > peakDayTrades) peakDayTrades = count;

      const netPnl = dayTrades.reduce((sum, t) => sum + getTradePnl(t), 0);
      const winsCount = dayTrades.filter((t) => getTradePnl(t) > 0.001).length;
      const lossesCount = dayTrades.filter((t) => getTradePnl(t) < -0.001).length;
      const breakevenCount = count - winsCount - lossesCount;

      rawDays.push({ date: d, dateKey, dayTrades, netPnl });
      dayPayloadsByKey.set(dateKey, {
        dateKey,
        dayNumber: d.getDate(),
        isCurrentMonth: d.getMonth() === selectedMonth && d.getFullYear() === selectedYear,
        isToday: dateKey === formatLocalDateKey(now),
        tradesCount: count,
        netPnl,
        pnlPercent: (netPnl / baseBalance) * 100,
        winsCount,
        lossesCount,
        breakevenCount,
        trades: dayTrades,
      });
    }

    // Derive dynamic P&L magnitude threshold across traded days in window (min $50)
    const absPnls = rawDays
      .filter((item) => item.dayTrades.length > 0)
      .map((item) => Math.abs(item.netPnl))
      .sort((a, b) => a - b);
    const pnlScale =
      absPnls.length > 0
        ? Math.max(50, absPnls[Math.min(absPnls.length - 1, Math.floor(absPnls.length * 0.7))] ?? 50)
        : 50;

    const entries = rawDays.map(({ date, dayTrades, netPnl }) => {
      if (cadenceMode === "freq") {
        return { date, count: dayTrades.length };
      }
      if (dayTrades.length === 0) return { date, count: 0 };
      const tier =
        netPnl <= -pnlScale ? 1 : netPnl < -0.01 ? 2 : netPnl < pnlScale ? 3 : 4;
      return { date, count: tier };
    });

    const columns = buildHeatmapCalendar(entries, {
      start: startDay,
      end: endDay,
      weekStartDay: 1,
    });

    const fmtShort = (dt: Date) =>
      dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const rangeLabel = `${fmtShort(startDay)} – ${fmtShort(endDay)}`;
    return { columns, dayPayloadsByKey, activeDays, totalTrades, peakDayTrades, rangeLabel };
  }, [account.balance, cadenceMode, cadenceWeeks, history, now, selectedMonth, selectedYear]);

  const activePayload = activeHeatmapCell?.date
    ? (activityGrid.dayPayloadsByKey.get(formatLocalDateKey(activeHeatmapCell.date)) ?? null)
    : null;

  // Arc Gauge metrics
  const totalMonthTrades = monthData.totalTrades;
  const winsRatio = totalMonthTrades > 0 ? monthData.totalWins / totalMonthTrades : 0;
  const lossesRatio = totalMonthTrades > 0 ? monthData.totalLosses / totalMonthTrades : 0;
  const beRatio = totalMonthTrades > 0 ? monthData.totalBreakeven / totalMonthTrades : 0;

  // Arc gauge calculation: Semicircle circumference = PI * R (R=96 => ~301.59)
  const arcRadius = 96;
  const arcCircumference = Math.PI * arcRadius;
  const lossStroke = lossesRatio * arcCircumference;
  const winStroke = winsRatio * arcCircumference;
  const beStroke = beRatio * arcCircumference;
  const monthPnlPercent = account.balance > 0 ? (monthData.monthNetPnl / account.balance) * 100 : 0;

  const weekRowCount = Math.max(5, Math.ceil(monthData.calendarGrid.length / 7));

  return (
    <div className={cn("flex flex-col gap-2.5 min-w-0", className)}>
      {/* Top row: 4 Consolidated Bento KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 shrink-0">
        {/* Card 1: Monthly Range (Best / Worst Month) */}
        <Card size="sm" className="rounded-xl p-2 sm:p-2.5 min-w-0 justify-between shadow-none gap-1 sm:gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="hidden sm:flex size-5 rounded-md bg-bull/15 text-bull items-center justify-center shrink-0">
                <AwardIcon className="size-3.5" />
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {isVi ? "Theo tháng" : "Monthly Range"}
              </span>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground shrink-0">
              {globalStats.bestMonth?.dateLabel || "—"}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <span
              className={cn(
                "text-sm sm:text-lg font-semibold font-mono tracking-tight tabular-nums leading-tight whitespace-nowrap",
                globalStats.bestMonth
                  ? globalStats.bestMonth.pnl > 0.01
                    ? "text-bull"
                    : globalStats.bestMonth.pnl < -0.01
                    ? "text-bear"
                    : "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {globalStats.bestMonth ? formatMoney(globalStats.bestMonth.pnl) : `${currencySymbol}0.00`}
            </span>
            <span className="text-[11px] font-mono text-muted-foreground shrink-0 whitespace-nowrap">
              {globalStats.bestMonth
                ? `${globalStats.bestMonth.tradesCount}T · ${globalStats.bestMonth.winRate.toFixed(0)}% W`
                : "0T · 0% W"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span className="whitespace-normal">
              {isVi ? "Thấp nhất" : "Worst"} · {globalStats.worstMonth?.dateLabel || "—"}
            </span>
            <span
              className={cn(
                "font-semibold tabular-nums shrink-0 whitespace-nowrap",
                globalStats.worstMonth && globalStats.worstMonth.pnl < -0.01 ? "text-bear" : "text-foreground/80",
              )}
            >
              {globalStats.worstMonth ? formatMoney(globalStats.worstMonth.pnl) : `${currencySymbol}0.00`}
            </span>
          </div>
        </Card>

        {/* Card 2: Weekly Range (Best / Worst Week) */}
        <Card size="sm" className="rounded-xl p-2 sm:p-2.5 min-w-0 justify-between shadow-none gap-1 sm:gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="hidden sm:flex size-5 rounded-md bg-bull/15 text-bull items-center justify-center shrink-0">
                <ZapIcon className="size-3.5" />
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {isVi ? "Theo tuần" : "Weekly Range"}
              </span>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground shrink-0 whitespace-normal " title={globalStats.bestWeek?.dateLabel}>
              {formatShortWeekRange(globalStats.bestWeek?.dateLabel)}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <span
              className={cn(
                "text-sm sm:text-lg font-semibold font-mono tracking-tight tabular-nums leading-tight whitespace-nowrap",
                globalStats.bestWeek
                  ? globalStats.bestWeek.pnl > 0.01
                    ? "text-bull"
                    : globalStats.bestWeek.pnl < -0.01
                    ? "text-bear"
                    : "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {globalStats.bestWeek ? formatMoney(globalStats.bestWeek.pnl) : `${currencySymbol}0.00`}
            </span>
            <span className="text-[11px] font-mono text-muted-foreground shrink-0 whitespace-nowrap">
              {globalStats.bestWeek
                ? `${globalStats.bestWeek.tradesCount}T · ${globalStats.bestWeek.winRate.toFixed(0)}% W`
                : "0T · 0% W"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span className="whitespace-normal" title={globalStats.worstWeek?.dateLabel}>
              {isVi ? "Thấp nhất" : "Worst"} · {formatShortWeekRange(globalStats.worstWeek?.dateLabel)}
            </span>
            <span
              className={cn(
                "font-semibold tabular-nums shrink-0 whitespace-nowrap",
                globalStats.worstWeek && globalStats.worstWeek.pnl < -0.01 ? "text-bear" : "text-foreground/80",
              )}
            >
              {globalStats.worstWeek ? formatMoney(globalStats.worstWeek.pnl) : `${currencySymbol}0.00`}
            </span>
          </div>
        </Card>

        {/* Card 3: Streak Record (Win & Loss Streaks side-by-side) */}
        <Card size="sm" className="rounded-xl p-2 sm:p-2.5 min-w-0 justify-between shadow-none gap-1 sm:gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="hidden sm:flex size-5 rounded-md bg-primary/15 text-primary items-center justify-center shrink-0">
                <FlameIcon className="size-3.5" />
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {isVi ? "Chuỗi ngày" : "Streak Record"}
              </span>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground shrink-0">
              {isVi ? "Liên tiếp" : "Consecutive days"}
            </span>
          </div>

          <div className="grid grid-cols-2 items-center divide-x divide-border/50">
            <div className="pr-2 flex flex-wrap items-baseline justify-between gap-1">
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">{isVi ? "Lãi" : "Win"}</span>
              <span className="text-sm sm:text-lg font-semibold font-mono tracking-tight tabular-nums text-bull leading-tight whitespace-nowrap">
                {globalStats.winStreak}d
              </span>
            </div>
            <div className="pl-2 flex flex-wrap items-baseline justify-between gap-1">
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">{isVi ? "Lỗ" : "Loss"}</span>
              <span className="text-sm sm:text-lg font-semibold font-mono tracking-tight tabular-nums text-bear leading-tight whitespace-nowrap">
                {globalStats.lossStreak}d
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between text-[11px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span>{isVi ? "Dài nhất" : "Max run"}</span>
            <span className="font-semibold text-foreground/80 whitespace-nowrap">
              {globalStats.winStreak}W / {globalStats.lossStreak}L
            </span>
          </div>
        </Card>

        {/* Card 4: Consistency & Pace (Profitable Days % + Avg Trades/Day) */}
        <Card size="sm" className="rounded-xl p-2 sm:p-2.5 min-w-0 justify-between shadow-none gap-1 sm:gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="hidden sm:flex size-5 rounded-md bg-info/15 text-info items-center justify-center shrink-0">
                <PercentIcon className="size-3.5" />
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {isVi ? "Tần suất" : "Consistency"}
              </span>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground shrink-0">
              {globalStats.totalTradingDays} {isVi ? "ngày" : "days"}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <span className="text-sm sm:text-lg font-semibold font-mono tracking-tight tabular-nums text-foreground leading-tight whitespace-nowrap">
              {globalStats.profitableDaysPercent.toFixed(1)}%
            </span>
            <span className="text-[11px] font-mono text-muted-foreground shrink-0 whitespace-nowrap">
              {globalStats.winningDaysCount}/{globalStats.totalTradingDays}d win
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between text-[11px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span>{isVi ? "Trung bình" : "Daily average"}</span>
            <span className="font-semibold text-foreground/80 whitespace-nowrap">
              {globalStats.avgTradesPerDay.toFixed(1)} {isVi ? "lệnh/ngày" : "trades/d"}
            </span>
          </div>
        </Card>
      </div>

      {/* Main Split: Left Calendar (flex-stretching rows) | Right Distribution + Trading Cadence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch lg:flex-1 lg:min-h-0">
        {/* Left: Main calendar container */}
        <div className={cn("lg:col-span-8 relative overflow-hidden rounded-2xl p-2.5 sm:p-3 flex flex-col gap-2 min-h-0", FROSTED_CARD_SURFACE)}>
          {/* Calendar Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 pb-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="icon-xs"
                onClick={handlePrevMonth}
                className="text-muted-foreground"
                title="Previous Month"
                aria-label={isVi ? "Tháng trước" : "Previous Month"}
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              <h2 className="text-sm sm:text-base font-semibold tracking-tight text-foreground min-w-[130px] text-center select-none">
                {isVi ? `Tháng ${selectedMonth + 1}/${selectedYear}` : monthData.monthName}
              </h2>
              <Button
                variant="outline"
                size="icon-xs"
                onClick={handleNextMonth}
                className="text-muted-foreground"
                title="Next Month"
                aria-label={isVi ? "Tháng sau" : "Next Month"}
              >
                <ChevronRightIcon className="size-4" />
              </Button>

              {!isCurrentMonthView && (
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={handleJumpToToday}
                  className="text-primary font-bold font-mono"
                >
                  Today
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Inline Monthly Net P&L Summary */}
              <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-border-subtle bg-muted/25 px-2.5 py-1 text-[11px] font-mono tabular-nums">
                <span
                  className={cn(
                    "font-bold",
                    monthData.monthNetPnl > 0.01
                      ? "text-bull"
                      : monthData.monthNetPnl < -0.01
                      ? "text-bear"
                      : "text-foreground",
                  )}
                >
                  {formatPnl(monthData.monthNetPnl, monthPnlPercent)}
                </span>
                <span className="text-border-strong">·</span>
                <span className="text-muted-foreground">
                  {monthData.totalTrades}T · {monthData.monthWinRate.toFixed(0)}% WR
                </span>
              </div>

              {/* Currency vs Percent Toggle Pill */}
              <ButtonGroup aria-label="Display unit">
                <Button
                  variant="ghost"
                  size="xs"
                  aria-pressed={displayMode === "currency"}
                  onClick={() => setDisplayMode("currency")}
                  className="h-6 px-2 font-black"
                  title="Display values in Currency ($)"
                >
                  $
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  aria-pressed={displayMode === "percent"}
                  onClick={() => setDisplayMode("percent")}
                  className="h-6 px-2 font-black"
                  title="Display values in Percentage (%)"
                >
                  %
                </Button>
              </ButtonGroup>
            </div>
          </div>

          {/* Weekly Summary Cards Strip (single scrollable row on mobile, 5 bento cols on sm+) */}
          <div className="flex overflow-x-auto scrollbar-none gap-1.5 sm:grid sm:grid-cols-5 shrink-0">
            {monthData.weeks.slice(0, 5).map((w) => {
              const weekAccent =
                w.netPnl > 0.01 ? "bg-bull" : w.netPnl < -0.01 ? "bg-bear" : "bg-border/50";
              return (
                <div
                  key={w.weekIndex}
                  className="relative overflow-hidden bg-muted/20 border border-border-subtle rounded-lg px-2 py-1.5 pt-2 min-w-[104px] shrink-0 sm:min-w-0 transition-colors duration-200 hover:border-primary/40 text-center flex items-center justify-between sm:flex-col sm:justify-center gap-1 sm:gap-0.5 group"
                >
                  <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-[2px]", weekAccent)} />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground select-none whitespace-nowrap">
                    {isVi ? w.label.replace("Week", "Tuần") : w.label}
                  </span>
                  <div
                    className={cn(
                      "text-xs sm:text-sm font-black font-mono tracking-tight tabular-nums whitespace-nowrap",
                      w.netPnl > 0.01
                        ? "text-bull"
                        : w.netPnl < -0.01
                        ? "text-bear"
                        : "text-muted-foreground"
                    )}
                  >
                    <span className="hidden min-[380px]:inline sm:hidden">{formatCompactCellPnl(w.netPnl, w.pnlPercent)}</span>
                    <span className="hidden sm:inline">{formatPnl(w.netPnl, w.pnlPercent)}</span>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground/80 select-none whitespace-nowrap">
                    {w.tradesCount}T
                  </span>
                </div>
              );
            })}
          </div>

          {/* Calendar Table */}
          <div className="flex flex-col gap-1.5 flex-1 min-h-0">
            {/* Day of Week Headers (Monday First) */}
            <div className="grid grid-cols-7 gap-1.5 text-center select-none shrink-0">
              {(isVi ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]).map((dayName) => (
                <div key={dayName} className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">
                  {dayName}
                </div>
              ))}
            </div>

            {/* Days Grid — flex-1 stretches rows evenly across remaining height */}
            <div
              className={cn(
                "grid grid-cols-7 gap-1.5 flex-1 min-h-0",
                weekRowCount >= 6 ? "lg:grid-rows-6" : "lg:grid-rows-5"
              )}
            >
              {monthData.calendarGrid.map((day, idx) => {
                if (!day) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[46px] sm:min-h-[54px] lg:min-h-0 rounded-xl bg-transparent border border-transparent select-none opacity-20"
                    />
                  );
                }

                const hasTrades = day.tradesCount > 0;
                const isLoss = hasTrades && day.netPnl < -0.01;
                const isWin = hasTrades && day.netPnl > 0.01;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    disabled={!hasTrades}
                    aria-label={`${day.dateKey} · ${formatPnl(day.netPnl, day.pnlPercent)} · ${day.tradesCount} ${isVi ? "lệnh" : "trades"}`}
                    onClick={() => {
                      if (hasTrades) {
                        setInspectedDay(day);
                        setDayDialogOpen(true);
                      }
                    }}
                    className={cn(
                      "min-h-[46px] sm:min-h-[54px] lg:min-h-0 p-0.5 sm:p-1.5 rounded-md sm:rounded-xl border transition-[border-color,background-color] duration-150 flex flex-col justify-between relative select-none overflow-hidden",
                      hasTrades ? "cursor-pointer" : "cursor-default",
                      day.isToday && "ring-1 ring-primary/60",
                      isLoss
                        ? "bg-bear/15 border-bear/40 hover:border-bear/70 shadow-xs"
                        : isWin
                        ? "bg-bull/15 border-bull/40 hover:border-bull/70 shadow-xs"
                        : hasTrades
                        ? "bg-muted/30 border-border/60 hover:border-primary/40"
                        : "bg-muted/10 border-border/30 hover:border-border/60 hover:bg-muted/20"
                    )}
                  >
                    {/* Top indicator: Day Number or Today Badge */}
                    <div className="flex items-center justify-between">
                      {day.isToday ? (
                        <span className="size-4.5 sm:size-5 rounded-full bg-primary text-primary-foreground font-black text-[11px] flex items-center justify-center shadow-xs">
                          {day.dayNumber}
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-muted-foreground/80 font-mono leading-none">
                          {String(day.dayNumber).padStart(2, "0")}
                        </span>
                      )}
                    </div>

                    {/* Middle: Net P&L (if traded) */}
                    {hasTrades ? (
                      <div className="text-center my-auto self-center">
                        <div
                          className={cn(
                            "text-[11px] sm:text-sm font-black font-mono tracking-tight tabular-nums leading-tight whitespace-nowrap",
                            isLoss ? "text-bear" : isWin ? "text-bull" : "text-foreground"
                          )}
                        >
                          <span className="hidden min-[380px]:inline sm:hidden">{formatCompactCellPnl(day.netPnl, day.pnlPercent)}</span>
                          <span className="hidden sm:inline">{formatPnl(day.netPnl, day.pnlPercent)}</span>
                        </div>
                        <div className={cn(
                          "text-[11px] font-mono font-medium leading-tight whitespace-nowrap",
                          isLoss ? "text-bear/80" : isWin ? "text-bull/80" : "text-muted-foreground"
                        )}>
                          <span className="sm:hidden">{day.tradesCount}T</span>
                          <span className="hidden sm:inline">
                            {day.tradesCount} {day.tradesCount === 1 ? "Trade" : "Trades"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="h-1.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Cohesive Distribution + Compact Stat Strip + Trading Cadence */}
        <div className="lg:col-span-4 flex flex-col gap-2.5">
          <div className={cn("rounded-2xl p-2.5 sm:p-3 grow shrink-0 flex flex-col justify-between gap-2", FROSTED_CARD_SURFACE)}>
            {/* Top: Section Header */}
            <div className="flex items-center justify-between border-b border-border/75 pb-1.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <PieChartIcon className="size-3.5 text-primary" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Distribution
                </span>
              </div>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/25">
                Day Win {monthData.dayWinRate.toFixed(1)}%
              </span>
            </div>

            {/* Half-circle Arc Gauge — proportional fit */}
            <div className="flex-1 w-full flex flex-col items-center justify-center gap-2">
              <div className="w-full min-h-[96px] max-w-[300px] mx-auto relative flex items-center justify-center">
                <svg
                  viewBox="0 0 240 132"
                  preserveAspectRatio="xMidYMid meet"
                  className="w-full h-full max-h-[148px] overflow-visible"
                >
                  {/* Background Arc (Gray track) */}
                  <path
                    d="M 24 114 A 96 96 0 0 1 216 114"
                    fill="none"
                    stroke="color-mix(in oklab, var(--foreground) 10%, transparent)"
                    strokeWidth="18"
                    strokeLinecap="round"
                  />

                  {/* Red Arc for Losses */}
                  {totalMonthTrades > 0 && lossesRatio > 0 && (
                    <path
                      d="M 24 114 A 96 96 0 0 1 216 114"
                      fill="none"
                      stroke="var(--bear)"
                      strokeWidth="18"
                      strokeDasharray={`${lossStroke} ${arcCircumference}`}
                      strokeDashoffset="0"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Teal/Green Arc for Wins */}
                  {totalMonthTrades > 0 && winsRatio > 0 && (
                    <path
                      d="M 24 114 A 96 96 0 0 1 216 114"
                      fill="none"
                      stroke="var(--bull)"
                      strokeWidth="18"
                      strokeDasharray={`${winStroke} ${arcCircumference}`}
                      strokeDashoffset={`-${lossStroke}`}
                      strokeLinecap={lossesRatio === 0 ? "round" : "butt"}
                    />
                  )}

                  {/* Blue Arc for Breakeven */}
                  {totalMonthTrades > 0 && beRatio > 0 && (
                    <path
                      d="M 24 114 A 96 96 0 0 1 216 114"
                      fill="none"
                      stroke="var(--info)"
                      strokeWidth="18"
                      strokeDasharray={`${beStroke} ${arcCircumference}`}
                      strokeDashoffset={`-${lossStroke + winStroke}`}
                      strokeLinecap="round"
                    />
                  )}
                </svg>

                {/* Centered Monthly Net Readout inside arch */}
                <div className="absolute inset-x-0 bottom-1.5 flex flex-col items-center justify-end pointer-events-none select-none">
                  <span
                    className={cn(
                      "text-lg sm:text-xl font-black font-mono tracking-tight tabular-nums leading-none",
                      monthData.monthNetPnl > 0.01
                        ? "text-bull"
                        : monthData.monthNetPnl < -0.01
                        ? "text-bear"
                        : "text-foreground"
                    )}
                  >
                    {formatPnl(monthData.monthNetPnl, monthPnlPercent)}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground mt-1">
                    {monthData.totalTrades} trades · {monthData.monthWinRate.toFixed(1)}% WR
                  </span>
                </div>
              </div>

              {/* Full-width 3-column Wins / Loss / BE Legend */}
              <div className="grid grid-cols-3 gap-1.5 w-full text-[11px] font-mono select-none shrink-0">
                <div className="flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg bg-bull/10 border border-bull/20 text-bull">
                  <span className="size-1.5 rounded-full bg-bull shrink-0" />
                  <span>Wins</span>
                  <span className="font-bold">{monthData.totalWins}</span>
                </div>
                <div className="flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg bg-bear/10 border border-bear/20 text-bear">
                  <span className="size-1.5 rounded-full bg-bear shrink-0" />
                  <span>Loss</span>
                  <span className="font-bold">{monthData.totalLosses}</span>
                </div>
                <div className="flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg bg-info/10 border border-info/20 text-info">
                  <span className="size-1.5 rounded-full bg-info shrink-0" />
                  <span>BE</span>
                  <span className="font-bold">{monthData.totalBreakeven}</span>
                </div>
              </div>
            </div>

            {/* Bottom: Compact 4-Column Inline Stat Bar */}
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted/25 border border-border/70 p-1.5 text-center shrink-0">
              <div className="flex flex-col items-center justify-center py-0.5">
                <span className="text-[9.5px] uppercase tracking-wider text-muted-foreground font-semibold">Days</span>
                <span className="text-sm font-black font-mono text-foreground tabular-nums leading-tight">
                  {monthData.tradingDays}
                </span>
              </div>
              <div className="flex flex-col items-center justify-center py-0.5">
                <span className="text-[9.5px] uppercase tracking-wider text-muted-foreground font-semibold">Day WR</span>
                <span className="text-sm font-black font-mono text-foreground tabular-nums leading-tight">
                  {monthData.dayWinRate.toFixed(0)}%
                </span>
              </div>
              <div className="flex flex-col items-center justify-center py-0.5">
                <span className="text-[9.5px] uppercase tracking-wider text-bull font-semibold">Win</span>
                <span className="text-sm font-black font-mono text-bull tabular-nums leading-tight">
                  {monthData.winningDays}
                </span>
              </div>
              <div className="flex flex-col items-center justify-center py-0.5">
                <span className="text-[9.5px] uppercase tracking-wider text-bear font-semibold">Loss</span>
                <span className="text-sm font-black font-mono text-bear tabular-nums leading-tight">
                  {monthData.losingDays}
                </span>
              </div>
            </div>
          </div>

          {/* Trading Activity HeatmapChart nested cleanly under Distribution */}
          <Frame variant="band" className="rounded-2xl shrink-0 overflow-visible">
            <Frame.Header className="px-3 py-1.5 flex flex-wrap gap-2 justify-between items-center">
              <Frame.Title className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground min-w-0">
                <span>Cadence</span>
                <ButtonGroup aria-label="Cadence metric" className="h-5 p-0.5 ml-1">
                  {(
                    [
                      { id: "freq", label: "Freq" },
                      { id: "pnl", label: "P&L" },
                    ] as const
                  ).map((mode) => (
                    <Button
                      key={mode.id}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={cadenceMode === mode.id}
                      onClick={() => setCadenceMode(mode.id)}
                      className="h-4 px-1.5 text-[9.5px] font-mono"
                    >
                      {mode.label}
                    </Button>
                  ))}
                </ButtonGroup>
              </Frame.Title>
              <Frame.Action className="flex items-center">
                <ButtonGroup aria-label="Cadence window" className="h-5 p-0.5">
                  {([16, 20, 26] as const).map((w) => (
                    <Button
                      key={w}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={cadenceWeeks === w}
                      onClick={() => {
                        setCadenceWeeks(w);
                        setActiveHeatmapCell(null);
                      }}
                      className="h-4 px-1.5 text-[9.5px] font-mono"
                    >
                      {`${w}W`}
                    </Button>
                  ))}
                </ButtonGroup>
              </Frame.Action>
            </Frame.Header>
            <Frame.Panel className="rounded-xl p-3 overflow-visible flex flex-col gap-1.5">
              <HeatmapChart
                data={activityGrid.columns}
                layout="fill"
                gap={cadenceWeeks >= 26 ? 2 : 3}
                cornerRadius={3}
                weekStartDay={1}
                rows={7}
                color={cadenceMode === "freq" ? "success" : undefined}
                emptyColor="var(--muted)"
                levels={cadenceMode === "freq" ? [1, 2, 4, 6] : [1, 2, 3, 4]}
                levelColors={
                  cadenceMode === "pnl"
                    ? [
                        "var(--muted)",
                        "var(--bear)",
                        "color-mix(in oklab, var(--bear) 48%, transparent)",
                        "color-mix(in oklab, var(--bull) 48%, transparent)",
                        "var(--bull)",
                      ]
                    : undefined
                }
                animationDuration={450}
                inactiveOpacity={0.35}
                onActiveCellChange={setActiveHeatmapCell}
                label={`${cadenceWeeks}-week trading cadence`}
                formatCellLabel={(cell) => {
                  if (!cell.date) return null;
                  const payload = activityGrid.dayPayloadsByKey.get(formatLocalDateKey(cell.date));
                  const dateText = cell.date.toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                  });
                  if (!payload || payload.tradesCount === 0) return `${dateText}, no trades`;
                  return `${dateText}: ${payload.tradesCount} ${payload.tradesCount === 1 ? "trade" : "trades"} (${formatMoney(payload.netPnl)})`;
                }}
              >
                <HeatmapChart.Header
                  className="pb-1.5 items-center"
                  title={
                    activeHeatmapCell?.date
                      ? activeHeatmapCell.date.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : activityGrid.rangeLabel
                  }
                  value={
                    activePayload ? (
                      <span
                        className={cn(
                          "text-base font-black font-mono tabular-nums",
                          activePayload.netPnl > 0.01
                            ? "text-bull"
                            : activePayload.netPnl < -0.01
                              ? "text-bear"
                              : "text-foreground",
                        )}
                      >
                        {activePayload.tradesCount > 0
                          ? formatMoney(activePayload.netPnl)
                          : `${currencySymbol}0.00`}
                      </span>
                    ) : (
                      <span className="text-base font-black font-mono tabular-nums text-foreground">
                        {`${activityGrid.totalTrades} trades`}
                      </span>
                    )
                  }
                  caption={
                    activePayload
                      ? activePayload.tradesCount > 0
                        ? `${activePayload.tradesCount} ${activePayload.tradesCount === 1 ? "trade" : "trades"} · ${activePayload.winsCount}W-${activePayload.lossesCount}L`
                        : "No trades"
                      : `${activityGrid.activeDays} active days · Peak ${activityGrid.peakDayTrades}/d`
                  }
                  legend={!activePayload}
                  lessLabel={cadenceMode === "freq" ? "0" : "Loss"}
                  moreLabel={cadenceMode === "freq" ? "6+" : "Win"}
                >
                  {activePayload && activePayload.tradesCount > 0 ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setInspectedDay(activePayload);
                        setDayDialogOpen(true);
                      }}
                      className="h-6 px-2 text-[10.5px] font-mono shrink-0"
                    >
                      Inspect
                    </Button>
                  ) : null}
                </HeatmapChart.Header>
                <HeatmapChart.YAxis
                  width={24}
                  tickFilter="even"
                  labelFormat="full"
                  className="text-[9.5px] font-mono"
                />
                <HeatmapChart.XAxis className="h-4 text-[9.5px] font-mono" />
                <HeatmapChart.Separator every={4} dashArray="2,3" />
                <HeatmapChart.Cells cornerRadius={3} />
                <HeatmapChart.Tooltip
                  className="z-20 font-mono text-[11px]"
                  formatLabel={(cell) => {
                    if (!cell.date) return "";
                    const payload = activityGrid.dayPayloadsByKey.get(formatLocalDateKey(cell.date));
                    const dateText = cell.date.toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                    });
                    if (!payload || payload.tradesCount === 0) return `${dateText} · No trades`;
                    return `${dateText} · ${payload.tradesCount} ${payload.tradesCount === 1 ? "trade" : "trades"} · ${formatMoney(payload.netPnl)}`;
                  }}
                />
              </HeatmapChart>
            </Frame.Panel>
          </Frame>
        </div>
      </div>

      {/* Day trade details inspection dialog */}
      <Dialog
        open={dayDialogOpen}
        onOpenChange={setDayDialogOpen}
        onOpenChangeComplete={(nextOpen) => {
          if (!nextOpen) setInspectedDay(null);
        }}
      >
        {inspectedDay ? (
          <Dialog.Content variant="plain" className="sm:max-w-lg">
            <Dialog.Header className="gap-3 border-b border-border/40 pb-4 text-left">
              <Dialog.Title className="flex items-center gap-2 text-base sm:text-lg font-semibold tracking-tight text-foreground">
                <CalendarIcon className="size-5 text-primary shrink-0" />
                <span>{isVi ? "Giao dịch" : "Trade details"}{" "}
                  <time className="block sm:inline font-mono text-sm whitespace-nowrap">{inspectedDay.dateKey}</time>
                </span>
              </Dialog.Title>

              {/* Institutional 3-metric KPI Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-muted/30 border border-border/40">
                <div className="flex flex-col max-sm:col-span-2">
                  <span className="text-[11px] font-medium text-muted-foreground">Net P&L</span>
                  <span
                    className={cn(
                      "text-sm sm:text-base font-semibold font-mono tabular-nums",
                      inspectedDay.netPnl > 0.01
                        ? "text-bull"
                        : inspectedDay.netPnl < -0.01
                        ? "text-bear"
                        : "text-foreground"
                    )}
                  >
                    {formatMoney(inspectedDay.netPnl)}
                  </span>
                </div>
                <div className="flex flex-col sm:border-x border-border-subtle sm:px-2.5">
                  <span className="text-[11px] font-medium text-muted-foreground">{isVi ? "Số lệnh" : "Trades"}</span>
                  <span className="text-sm sm:text-base font-semibold font-mono text-foreground tabular-nums">
                    {inspectedDay.tradesCount}
                  </span>
                </div>
                <div className="flex flex-col pl-1">
                  <span className="text-[11px] font-medium text-muted-foreground">{isVi ? "Kết quả" : "Result"}</span>
                  <span className={cn(
                    "text-sm sm:text-base font-semibold font-mono tabular-nums",
                    inspectedDay.winsCount > inspectedDay.lossesCount ? "text-bull" : inspectedDay.lossesCount > 0 ? "text-bear" : "text-foreground"
                  )}>
                    {inspectedDay.winsCount}W - {inspectedDay.lossesCount}L
                  </span>
                </div>
              </div>
            </Dialog.Header>

            <Dialog.Body className="gap-3 pt-4">
              {inspectedDay.trades.map((trade) => {
                const pnl = getTradePnl(trade);
                const isProfit = pnl > 0.01;
                const isLoss = pnl < -0.01;

                // Format numbers cleanly with 2 to 5 decimals without runaway strings
                const fmtPrice = (p: number | undefined) => {
                  if (p === undefined || isNaN(p)) return "—";
                  return Number(p).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 5,
                  });
                };

                return (
                  <div
                    key={trade.ticket}
                    className="min-w-0 p-2 sm:p-3.5 rounded-xl bg-muted/20 border border-border-subtle space-y-2.5 text-xs [overflow-wrap:anywhere]"
                  >
                    {/* Row 1: Badges + Symbol + Lots & Profit */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider shrink-0",
                            trade.type === "BUY"
                              ? "bg-bull/20 text-bull border border-bull/30"
                              : "bg-bear/20 text-bear border border-bear/30"
                          )}
                        >
                          {trade.type}
                        </span>
                        <span className="font-bold text-sm font-mono text-foreground tracking-tight">{trade.symbol}</span>
                        <span className="text-xs font-mono text-muted-foreground">
                          {formatTradeVolume(trade.volume, trade.symbol, isProprAccount(account), "lots")}
                        </span>
                      </div>
                      <div
                        className={cn(
                          "font-semibold font-mono text-base tabular-nums shrink-0",
                          isProfit ? "text-bull" : isLoss ? "text-bear" : "text-foreground"
                        )}
                      >
                        {formatMoney(pnl)}
                      </div>
                    </div>

                    {/* Row 2: Price Execution Grid & Ticket (Never wraps awkwardly) */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-lg bg-muted/30 border border-border/30 text-xs font-mono">
                      <div className="min-w-0">
                        <span className="text-[11px] text-muted-foreground block">{isVi ? "Giá mở" : "Open"}</span>
                        <span className="font-semibold text-foreground/90 tabular-nums block">
                          {fmtPrice(trade.openPrice)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] text-muted-foreground block">{isVi ? "Giá đóng" : "Close"}</span>
                        <span className="font-semibold text-foreground/90 tabular-nums block">
                          {fmtPrice(trade.closePrice)}
                        </span>
                      </div>
                      <div className="col-span-2 sm:col-span-1 text-left sm:text-right min-w-0">
                        <span className="text-[11px] text-muted-foreground block">Ticket</span>
                        <span className="text-muted-foreground/90 font-semibold tabular-nums">
                          #{trade.ticket}
                        </span>
                      </div>
                    </div>

                    {/* Row 3: Timestamps & Fees (if present) */}
                    {(trade.openTime || trade.closeTime || trade.commission !== undefined || trade.swap !== undefined) && (
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground font-mono px-0.5">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          {trade.closeTime ? (
                            <span>Closed: {formatDateTimeSeparated(trade.closeTime, { withSeconds: true })}</span>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          {trade.commission !== undefined && <span>Comm: ${Number(trade.commission || 0).toFixed(2)}</span>}
                          {trade.swap !== undefined && <span>Swap: ${Number(trade.swap || 0).toFixed(2)}</span>}
                          {trade.profit !== undefined && <span>Gross: ${Number(trade.profit || 0).toFixed(2)}</span>}
                        </div>
                      </div>
                    )}

                    {trade.comment && (
                      <div className="text-[11px] text-muted-foreground/80 italic bg-muted/25 px-2.5 py-1 rounded border border-border-subtle">
                        "{trade.comment}"
                      </div>
                    )}
                  </div>
                );
              })}
            </Dialog.Body>
          </Dialog.Content>
        ) : null}
      </Dialog>
    </div>
  );
}
