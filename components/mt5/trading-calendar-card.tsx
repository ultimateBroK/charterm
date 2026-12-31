"use client";

import React, { useState, useMemo } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  PieChartIcon,
  ArrowRightIcon,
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
import { formatCompactUsdCell } from "@charterm/ui/format";
import { formatCurrency } from "@/lib/mt5/format";
import { useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";
import { formatDateTimeSeparated } from "@/lib/time/display";
import { useDisplayTimezone } from "@/lib/time/use-display-timezone";
import { Card } from "@/components/panelui/card";
import { HeatmapChart, buildHeatmapCalendar, type HeatmapCell } from "@/components/panelui/heatmap-chart";
import { Dialog } from "@/components/panelui/dialog";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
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
  const tz = useDisplayTimezone();
  const sharedMt5 = useOptionalPortfolioMt5Data();
  const serverOffsetHours = sharedMt5?.serverOffsetHours;
  // Reference today date (aligned to selected display timezone)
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

  // Calculate monthly calendar data (follows global display timezone from Settings)
  const monthData = useMemo(() => {
    return calculateCalendarMonth(history, account, selectedYear, selectedMonth, now, {
      timeZoneOffsetHours: tz.offsetHours,
      serverOffsetHours,
    });
  }, [history, account, selectedYear, selectedMonth, now, tz.offsetHours, serverOffsetHours]);

  // Calculate global historical stats across all trades (aligned to display timezone)
  const globalStats = useMemo(() => {
    return calculateCalendarGlobalStats(history, {
      timeZoneOffsetHours: tz.offsetHours,
      serverOffsetHours,
    });
  }, [history, tz.offsetHours, serverOffsetHours]);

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

  // Format values by currency or percent mode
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
    return formatCompactUsdCell(val, currencySymbol);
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
      const dt = parseTradeDate(tr.closeTime || tr.openTime, serverOffsetHours);
      if (!dt) continue;
      const key = toDateKey(dt, tz.offsetHours);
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
        isToday: dateKey === toDateKey(now, tz.offsetHours),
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
    <div className={cn("flex flex-col gap-2 min-w-0 lg:overflow-hidden", className)}>
      {/* Top row: 4 Pure AMOLED KPI Cards (1-col mobile, 2-col tablet, 4-col desktop — zero truncation) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 shrink-0">
        {/* Card 1: Monthly Range */}
        <Card
          size="sm"
          className="rounded-2xl border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black backdrop-blur-none shadow-none p-2.5 min-w-0 justify-between gap-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isVi ? "Tháng tốt nhất" : "Monthly Range"}
            </span>
            <span className="text-micro font-mono text-muted-foreground shrink-0">
              {globalStats.bestMonth?.dateLabel || "—"}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span
              className={cn(
                "text-base sm:text-lg font-semibold font-mono tracking-tight tabular-nums leading-tight whitespace-nowrap",
                globalStats.bestMonth
                  ? globalStats.bestMonth.pnl > 0.01
                    ? "text-bull"
                    : globalStats.bestMonth.pnl < -0.01
                      ? "text-bear"
                      : "text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {globalStats.bestMonth
                ? formatMoney(globalStats.bestMonth.pnl)
                : `${currencySymbol}0.00`}
            </span>
            <span className="text-micro font-mono text-muted-foreground shrink-0 whitespace-nowrap">
              {globalStats.bestMonth
                ? isVi
                  ? `${globalStats.bestMonth.tradesCount} lệnh · ${globalStats.bestMonth.winRate.toFixed(0)}% thắng`
                  : `${globalStats.bestMonth.tradesCount} trades · ${globalStats.bestMonth.winRate.toFixed(0)}% win`
                : isVi
                  ? "0 lệnh · 0% thắng"
                  : "0 trades · 0% win"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-micro border-t border-foreground/[0.08] dark:border-white/[0.09] pt-1 text-muted-foreground font-mono">
            <span className="truncate">
              {isVi ? "Thấp nhất:" : "Lowest:"} {globalStats.worstMonth?.dateLabel || "—"}
            </span>
            <span
              className={cn(
                "font-semibold tabular-nums shrink-0 whitespace-nowrap",
                globalStats.worstMonth && globalStats.worstMonth.pnl < -0.01
                  ? "text-bear"
                  : "text-foreground/85",
              )}
            >
              {globalStats.worstMonth
                ? formatMoney(globalStats.worstMonth.pnl)
                : `${currencySymbol}0.00`}
            </span>
          </div>
        </Card>

        {/* Card 2: Weekly Range */}
        <Card
          size="sm"
          className="rounded-2xl border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black backdrop-blur-none shadow-none p-2.5 min-w-0 justify-between gap-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isVi ? "Tuần tốt nhất" : "Weekly Range"}
            </span>
            <span
              className="text-micro font-mono text-muted-foreground shrink-0 whitespace-nowrap"
              title={globalStats.bestWeek?.dateLabel}
            >
              {formatShortWeekRange(globalStats.bestWeek?.dateLabel)}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span
              className={cn(
                "text-base sm:text-lg font-semibold font-mono tracking-tight tabular-nums leading-tight whitespace-nowrap",
                globalStats.bestWeek
                  ? globalStats.bestWeek.pnl > 0.01
                    ? "text-bull"
                    : globalStats.bestWeek.pnl < -0.01
                      ? "text-bear"
                      : "text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {globalStats.bestWeek
                ? formatMoney(globalStats.bestWeek.pnl)
                : `${currencySymbol}0.00`}
            </span>
            <span className="text-micro font-mono text-muted-foreground shrink-0 whitespace-nowrap">
              {globalStats.bestWeek
                ? isVi
                  ? `${globalStats.bestWeek.tradesCount} lệnh · ${globalStats.bestWeek.winRate.toFixed(0)}% thắng`
                  : `${globalStats.bestWeek.tradesCount} trades · ${globalStats.bestWeek.winRate.toFixed(0)}% win`
                : isVi
                  ? "0 lệnh · 0% thắng"
                  : "0 trades · 0% win"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-micro border-t border-foreground/[0.08] dark:border-white/[0.09] pt-1 text-muted-foreground font-mono">
            <span className="truncate" title={globalStats.worstWeek?.dateLabel}>
              {isVi ? "Thấp nhất:" : "Lowest:"} {formatShortWeekRange(globalStats.worstWeek?.dateLabel)}
            </span>
            <span
              className={cn(
                "font-semibold tabular-nums shrink-0 whitespace-nowrap",
                globalStats.worstWeek && globalStats.worstWeek.pnl < -0.01
                  ? "text-bear"
                  : "text-foreground/85",
              )}
            >
              {globalStats.worstWeek
                ? formatMoney(globalStats.worstWeek.pnl)
                : `${currencySymbol}0.00`}
            </span>
          </div>
        </Card>

        {/* Card 3: Streak Record */}
        <Card
          size="sm"
          className="rounded-2xl border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black backdrop-blur-none shadow-none p-2.5 min-w-0 justify-between gap-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isVi ? "Chuỗi ngày" : "Streak Record"}
            </span>
            <span className="text-micro font-mono text-muted-foreground shrink-0">
              {isVi ? "Liên tiếp" : "Consecutive"}
            </span>
          </div>

          <div className="grid grid-cols-2 items-baseline divide-x divide-foreground/[0.08] dark:divide-white/[0.10]">
            <div className="pr-2.5 flex items-baseline justify-between gap-1">
              <span className="text-micro text-muted-foreground">
                {isVi ? "Thắng" : "Winning"}
              </span>
              <span className="text-base sm:text-lg font-semibold font-mono tracking-tight tabular-nums text-bull leading-tight whitespace-nowrap">
                {globalStats.winStreak} {isVi ? "ngày" : globalStats.winStreak === 1 ? "day" : "days"}
              </span>
            </div>
            <div className="pl-2.5 flex items-baseline justify-between gap-1">
              <span className="text-micro text-muted-foreground">
                {isVi ? "Thua" : "Losing"}
              </span>
              <span className="text-base sm:text-lg font-semibold font-mono tracking-tight tabular-nums text-bear leading-tight whitespace-nowrap">
                {globalStats.lossStreak} {isVi ? "ngày" : globalStats.lossStreak === 1 ? "day" : "days"}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-micro border-t border-foreground/[0.08] dark:border-white/[0.09] pt-1 text-muted-foreground font-mono">
            <span>{isVi ? "Kỷ lục dài nhất" : "Longest run"}</span>
            <span className="font-semibold text-foreground/85 whitespace-nowrap">
              {isVi
                ? `${globalStats.winStreak} thắng · ${globalStats.lossStreak} thua`
                : `${globalStats.winStreak} winning · ${globalStats.lossStreak} losing`}
            </span>
          </div>
        </Card>

        {/* Card 4: Consistency */}
        <Card
          size="sm"
          className="rounded-2xl border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black backdrop-blur-none shadow-none p-2.5 min-w-0 justify-between gap-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isVi ? "Tính ổn định" : "Consistency"}
            </span>
            <span className="text-micro font-mono text-muted-foreground shrink-0">
              {globalStats.totalTradingDays}{" "}
              {isVi ? "ngày giao dịch" : globalStats.totalTradingDays === 1 ? "active day" : "active days"}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span className="text-base sm:text-lg font-semibold font-mono tracking-tight tabular-nums text-foreground leading-tight whitespace-nowrap">
              {globalStats.profitableDaysPercent.toFixed(1)}%
            </span>
            <span className="text-micro font-mono text-muted-foreground shrink-0 whitespace-nowrap">
              {isVi
                ? `${globalStats.winningDaysCount}/${globalStats.totalTradingDays} ngày thắng`
                : `${globalStats.winningDaysCount} of ${globalStats.totalTradingDays} winning days`}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-micro border-t border-foreground/[0.08] dark:border-white/[0.09] pt-1 text-muted-foreground font-mono">
            <span>{isVi ? "Trung bình ngày" : "Daily average"}</span>
            <span className="font-semibold text-foreground/85 whitespace-nowrap">
              {globalStats.avgTradesPerDay.toFixed(1)}{" "}
              {isVi ? "lệnh/ngày" : "trades/day"}
            </span>
          </div>
        </Card>
      </div>

      {/* Main Split: Left Calendar | Right Distribution + Cadence (zero vertical scroll on desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch lg:flex-1 lg:min-h-0">
        {/* Left: Main calendar container */}
        <div className="lg:col-span-8 relative overflow-hidden rounded-2xl border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black p-2.5 sm:p-3 flex flex-col gap-2 min-h-0">
          {/* Calendar Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-foreground/[0.08] dark:border-white/[0.10] pb-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <div className="inline-flex items-center gap-1 rounded-full border border-foreground/[0.14] dark:border-white/[0.16] bg-foreground/[0.03] dark:bg-white/[0.04] p-0.5">
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={handlePrevMonth}
                  className="size-6 rounded-full text-muted-foreground hover:text-foreground hover:bg-foreground/[0.07] dark:hover:bg-white/[0.08]"
                  title={isVi ? "Tháng trước" : "Previous month"}
                  aria-label={isVi ? "Tháng trước" : "Previous Month"}
                >
                  <ChevronLeftIcon className="size-3.5" />
                </Button>
                <h2 className="text-sm font-semibold tracking-tight text-foreground min-w-[126px] text-center select-none px-1">
                  {isVi ? `Tháng ${selectedMonth + 1}/${selectedYear}` : monthData.monthName}
                </h2>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={handleNextMonth}
                  className="size-6 rounded-full text-muted-foreground hover:text-foreground hover:bg-foreground/[0.07] dark:hover:bg-white/[0.08]"
                  title={isVi ? "Tháng sau" : "Next month"}
                  aria-label={isVi ? "Tháng sau" : "Next Month"}
                >
                  <ChevronRightIcon className="size-3.5" />
                </Button>
              </div>

              {!isCurrentMonthView && (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={handleJumpToToday}
                  className="h-7 rounded-full border-foreground/[0.14] dark:border-white/[0.16] bg-foreground/[0.04] dark:bg-white/[0.05] text-foreground font-medium"
                >
                  {isVi ? "Hôm nay" : "Today"}
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Inline Monthly Net P&L Summary */}
              <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.03] dark:bg-white/[0.04] px-3 py-1 text-micro font-mono tabular-nums">
                <span
                  className={cn(
                    "font-semibold",
                    monthData.monthNetPnl > 0.01
                      ? "text-bull"
                      : monthData.monthNetPnl < -0.01
                        ? "text-bear"
                        : "text-foreground",
                  )}
                >
                  {formatPnl(monthData.monthNetPnl, monthPnlPercent)}
                </span>
                <span className="h-3 w-px bg-foreground/[0.12] dark:bg-white/[0.14]" />
                <span className="text-muted-foreground">
                  {monthData.totalTrades}{" "}
                  {isVi ? "lệnh" : monthData.totalTrades === 1 ? "trade" : "trades"}
                </span>
                <span className="h-3 w-px bg-foreground/[0.12] dark:bg-white/[0.14]" />
                <span className="text-muted-foreground">
                  {monthData.monthWinRate.toFixed(0)}% {isVi ? "tỉ lệ thắng" : "win rate"}
                </span>
              </div>

              {/* Currency vs Percent Toggle Pill */}
              <ButtonGroup aria-label="Display unit" className="rounded-full p-0.5 border border-foreground/[0.14] dark:border-white/[0.16] bg-foreground/[0.03] dark:bg-white/[0.04]">
                <Button
                  variant="ghost"
                  size="xs"
                  aria-pressed={displayMode === "currency"}
                  onClick={() => setDisplayMode("currency")}
                  className="h-6 rounded-full px-2.5 font-semibold aria-pressed:bg-foreground aria-pressed:text-background"
                  title="Display values in Dollars ($)"
                >
                  $
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  aria-pressed={displayMode === "percent"}
                  onClick={() => setDisplayMode("percent")}
                  className="h-6 rounded-full px-2.5 font-semibold aria-pressed:bg-foreground aria-pressed:text-background"
                  title="Display values in Percent (%)"
                >
                  %
                </Button>
              </ButtonGroup>
            </div>
          </div>

          {/* Weekly Summary Cards Strip (pure AMOLED even 1px border, NO top colored stripe) */}
          <div className="flex overflow-x-auto scrollbar-none gap-1.5 sm:grid sm:grid-cols-5 shrink-0">
            {monthData.weeks.slice(0, 5).map((w) => {
              const dotClass =
                w.netPnl > 0.01
                  ? "bg-bull"
                  : w.netPnl < -0.01
                    ? "bg-bear"
                    : "bg-foreground/25";
              return (
                <div
                  key={w.weekIndex}
                  className="rounded-xl border border-foreground/[0.12] dark:border-white/[0.12] bg-muted/20 dark:bg-white/[0.025] px-2.5 py-1.5 min-w-[112px] shrink-0 sm:min-w-0 transition-colors duration-150 hover:border-foreground/[0.22] dark:hover:border-white/[0.24] flex flex-col justify-center gap-0.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-micro font-medium text-muted-foreground select-none whitespace-nowrap">
                      <span className={cn("size-1.5 rounded-full shrink-0", dotClass)} />
                      {isVi ? w.label.replace("Week", "Tuần") : w.label}
                    </span>
                    <span className="text-micro font-mono text-muted-foreground/80 select-none whitespace-nowrap">
                      {w.tradesCount}{" "}
                      {isVi ? "lệnh" : w.tradesCount === 1 ? "trade" : "trades"}
                    </span>
                  </div>
                  <div
                    className={cn(
                      "text-xs sm:text-[13px] font-semibold font-mono tracking-tight tabular-nums whitespace-nowrap",
                      w.netPnl > 0.01
                        ? "text-bull"
                        : w.netPnl < -0.01
                          ? "text-bear"
                          : "text-muted-foreground",
                    )}
                  >
                    <span className="hidden min-[380px]:inline sm:hidden">
                      {formatCompactCellPnl(w.netPnl, w.pnlPercent)}
                    </span>
                    <span className="hidden sm:inline">{formatPnl(w.netPnl, w.pnlPercent)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Calendar Grid */}
          <div className="flex flex-col gap-1.5 flex-1 min-h-0">
            {/* Day of Week Headers (Monday First, full names on desktop) */}
            <div className="grid grid-cols-7 gap-1.5 text-center select-none shrink-0">
              {(isVi
                ? [
                    { short: "T2", full: "Thứ 2" },
                    { short: "T3", full: "Thứ 3" },
                    { short: "T4", full: "Thứ 4" },
                    { short: "T5", full: "Thứ 5" },
                    { short: "T6", full: "Thứ 6" },
                    { short: "T7", full: "Thứ 7" },
                    { short: "CN", full: "Chủ nhật" },
                  ]
                : [
                    { short: "Mon", full: "Monday" },
                    { short: "Tue", full: "Tuesday" },
                    { short: "Wed", full: "Wednesday" },
                    { short: "Thu", full: "Thursday" },
                    { short: "Fri", full: "Friday" },
                    { short: "Sat", full: "Saturday" },
                    { short: "Sun", full: "Sunday" },
                  ]
              ).map((dayName) => (
                <div key={dayName.short} className="text-micro font-medium text-muted-foreground/80">
                  <span className="xl:hidden">{dayName.short}</span>
                  <span className="hidden xl:inline">{dayName.full}</span>
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div
              className={cn(
                "grid grid-cols-7 gap-1.5 flex-1 min-h-0",
                weekRowCount >= 6 ? "lg:grid-rows-6" : "lg:grid-rows-5",
              )}
            >
              {monthData.calendarGrid.map((day, idx) => {
                if (!day) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[46px] sm:min-h-[54px] lg:min-h-0 rounded-xl bg-transparent border border-transparent select-none"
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
                    aria-label={`${day.dateKey}, ${formatPnl(day.netPnl, day.pnlPercent)}, ${day.tradesCount} ${isVi ? "lệnh" : "trades"}`}
                    onClick={() => {
                      if (hasTrades) {
                        setInspectedDay(day);
                        setDayDialogOpen(true);
                      }
                    }}
                    className={cn(
                      "min-h-[46px] sm:min-h-[54px] lg:min-h-0 p-1 sm:p-2 rounded-lg sm:rounded-xl border transition-colors duration-150 flex flex-col justify-between relative select-none overflow-hidden text-left",
                      hasTrades ? "cursor-pointer" : "cursor-default",
                      day.isToday && "ring-1 ring-inset ring-foreground/65 dark:ring-white/75",
                      isLoss
                        ? "bg-bear/[0.08] border-bear/25 hover:border-bear/55 dark:bg-[#140608] dark:border-bear/25 dark:hover:border-bear/60"
                        : isWin
                          ? "bg-bull/[0.08] border-bull/25 hover:border-bull/55 dark:bg-[#04110b] dark:border-bull/25 dark:hover:border-bull/60"
                          : hasTrades
                            ? "bg-warn/[0.06] border-dashed border-warn/30 hover:border-warn/60 dark:bg-[#140e04]"
                            : "bg-muted/[0.08] border-foreground/[0.07] dark:bg-black dark:border-white/[0.08]",
                    )}
                  >
                    {/* Top indicator: Day Number or Monochrome Today Badge */}
                    <div className="flex items-center justify-between gap-1 w-full">
                      {day.isToday ? (
                        <span className="size-4.5 sm:size-5 rounded-full bg-foreground text-background font-semibold font-mono text-micro flex items-center justify-center leading-none">
                          {day.dayNumber}
                        </span>
                      ) : (
                        <span
                          className={cn(
                            "text-micro font-mono leading-none",
                            hasTrades ? "font-medium text-foreground/70" : "text-muted-foreground/55",
                          )}
                        >
                          {String(day.dayNumber).padStart(2, "0")}
                        </span>
                      )}
                      {hasTrades && (
                        <span
                          className={cn(
                            "size-1.5 rounded-full shrink-0",
                            isWin ? "bg-bull" : isLoss ? "bg-bear" : "bg-warn",
                          )}
                        />
                      )}
                    </div>

                    {/* Bottom: Net P&L + trade count */}
                    {hasTrades ? (
                      <div className="mt-auto">
                        <div
                          className={cn(
                            "text-micro sm:text-[13px] font-semibold font-mono tracking-tight tabular-nums leading-tight whitespace-nowrap",
                            isLoss ? "text-bear" : isWin ? "text-bull" : "text-foreground",
                          )}
                        >
                          <span className="hidden min-[380px]:inline sm:hidden">
                            {formatCompactCellPnl(day.netPnl, day.pnlPercent)}
                          </span>
                          <span className="hidden sm:inline">
                            {formatPnl(day.netPnl, day.pnlPercent)}
                          </span>
                        </div>
                        <div className="text-micro font-mono text-muted-foreground leading-tight whitespace-nowrap mt-0.5">
                          <span className="sm:hidden">{day.tradesCount}</span>
                          <span className="hidden sm:inline">
                            {day.tradesCount}{" "}
                            {isVi ? "lệnh" : day.tradesCount === 1 ? "trade" : "trades"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="h-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Balanced AMOLED Distribution (flex-1) + snug Cadence (shrink-0, zero dead space) */}
        <div className="lg:col-span-4 flex flex-col gap-2 min-h-0">
          {/* Distribution Card */}
          <div className="rounded-2xl border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black p-3 flex flex-col justify-between gap-2 lg:flex-1 lg:min-h-0">
            <div className="flex items-center justify-between border-b border-foreground/[0.08] dark:border-white/[0.10] pb-1.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <PieChartIcon className="size-3.5 text-muted-foreground" />
                <span className="text-xs font-semibold text-foreground">
                  {isVi ? "Phân bổ kết quả" : "Distribution"}
                </span>
              </div>
              <span className="inline-flex items-center rounded-full border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.04] dark:bg-white/[0.05] px-2 py-0.5 text-micro font-mono font-medium text-foreground/90">
                {isVi ? "Ngày thắng" : "Day Win"} {monthData.dayWinRate.toFixed(1)}%
              </span>
            </div>

            {/* Fluid Half-circle Arc Gauge (scales with card height, subtitle cleanly below — zero overlap) */}
            <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-1.5 py-1">
              <div className="flex-1 min-h-[92px] max-h-[220px] w-full max-w-[360px] mx-auto relative flex items-center justify-center">
                <svg
                  viewBox="0 0 240 124"
                  preserveAspectRatio="xMidYMid meet"
                  className="w-full h-full overflow-visible"
                >
                  <path
                    d="M 24 112 A 96 96 0 0 1 216 112"
                    fill="none"
                    stroke="color-mix(in oklab, var(--foreground) 10%, transparent)"
                    strokeWidth="18"
                    strokeLinecap="butt"
                  />
                  {totalMonthTrades > 0 && lossesRatio > 0 && (
                    <path
                      d="M 24 112 A 96 96 0 0 1 216 112"
                      fill="none"
                      stroke="var(--bear)"
                      strokeWidth="18"
                      strokeDasharray={`${Math.max(0, lossStroke - (winsRatio > 0 || beRatio > 0 ? 2 : 0))} ${arcCircumference}`}
                      strokeDashoffset="0"
                      strokeLinecap="butt"
                    />
                  )}
                  {totalMonthTrades > 0 && winsRatio > 0 && (
                    <path
                      d="M 24 112 A 96 96 0 0 1 216 112"
                      fill="none"
                      stroke="var(--bull)"
                      strokeWidth="18"
                      strokeDasharray={`${Math.max(0, winStroke - (beRatio > 0 ? 2 : 0))} ${arcCircumference}`}
                      strokeDashoffset={`-${lossStroke}`}
                      strokeLinecap="butt"
                    />
                  )}
                  {totalMonthTrades > 0 && beRatio > 0 && (
                    <path
                      d="M 24 112 A 96 96 0 0 1 216 112"
                      fill="none"
                      stroke="var(--info)"
                      strokeWidth="18"
                      strokeDasharray={`${beStroke} ${arcCircumference}`}
                      strokeDashoffset={`-${lossStroke + winStroke}`}
                      strokeLinecap="butt"
                    />
                  )}
                </svg>

                <div className="absolute inset-x-0 bottom-[10%] flex flex-col items-center justify-end pointer-events-none select-none">
                  <span
                    className={cn(
                      "text-xl xl:text-2xl font-semibold font-mono tracking-tight tabular-nums leading-none",
                      monthData.monthNetPnl > 0.01
                        ? "text-bull"
                        : monthData.monthNetPnl < -0.01
                          ? "text-bear"
                          : "text-foreground",
                    )}
                  >
                    {formatPnl(monthData.monthNetPnl, monthPnlPercent)}
                  </span>
                </div>
              </div>
              <span className="shrink-0 text-micro font-mono text-muted-foreground whitespace-nowrap">
                {monthData.totalTrades}{" "}
                {isVi ? "lệnh" : monthData.totalTrades === 1 ? "trade" : "trades"} ·{" "}
                {monthData.monthWinRate.toFixed(1)}% {isVi ? "tỉ lệ thắng" : "win rate"}
              </span>
            </div>

            {/* 3 Separate AMOLED Trade Outcome Mini-Cards */}
            <div className="grid grid-cols-3 gap-1.5 text-micro font-mono select-none shrink-0">
              <div className="flex items-center justify-between gap-1 rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/20 dark:bg-white/[0.025] px-2 py-1.5">
                <span className="inline-flex items-center gap-1 font-sans text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-bull shrink-0" />
                  {isVi ? "Thắng" : "Wins"}
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {monthData.totalWins}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/20 dark:bg-white/[0.025] px-2 py-1.5">
                <span className="inline-flex items-center gap-1 font-sans text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-bear shrink-0" />
                  {isVi ? "Thua" : "Losses"}
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {monthData.totalLosses}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/20 dark:bg-white/[0.025] px-2 py-1.5">
                <span className="inline-flex items-center gap-1 font-sans text-muted-foreground truncate">
                  <span className="size-1.5 rounded-full bg-info shrink-0" />
                  {isVi ? "Hòa" : "Breakeven"}
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {monthData.totalBreakeven}
                </span>
              </div>
            </div>

            {/* 4 Separate AMOLED Day Stat Mini-Cards (zero abbreviations) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 shrink-0">
              <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/20 dark:bg-white/[0.025] px-2 py-1.5 text-center">
                <span className="block text-micro text-muted-foreground leading-tight">
                  {isVi ? "Ngày" : "Days"}
                </span>
                <span className="mt-0.5 block text-sm font-semibold font-mono text-foreground tabular-nums leading-tight">
                  {monthData.tradingDays}
                </span>
              </div>
              <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/20 dark:bg-white/[0.025] px-2 py-1.5 text-center">
                <span className="block text-micro text-muted-foreground leading-tight whitespace-nowrap">
                  {isVi ? "Tỉ lệ ngày" : "Day Win Rate"}
                </span>
                <span className="mt-0.5 block text-sm font-semibold font-mono text-foreground tabular-nums leading-tight">
                  {monthData.dayWinRate.toFixed(1)}%
                </span>
              </div>
              <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/20 dark:bg-white/[0.025] px-2 py-1.5 text-center">
                <span className="block text-micro text-muted-foreground leading-tight">
                  {isVi ? "Ngày thắng" : "Winning"}
                </span>
                <span className="mt-0.5 block text-sm font-semibold font-mono text-bull tabular-nums leading-tight">
                  {monthData.winningDays}
                </span>
              </div>
              <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/20 dark:bg-white/[0.025] px-2 py-1.5 text-center">
                <span className="block text-micro text-muted-foreground leading-tight">
                  {isVi ? "Ngày thua" : "Losing"}
                </span>
                <span className="mt-0.5 block text-sm font-semibold font-mono text-bear tabular-nums leading-tight">
                  {monthData.losingDays}
                </span>
              </div>
            </div>
          </div>

          {/* Trading Activity HeatmapChart (snugly hugs grid, zero empty bottom space) */}
          <div className="rounded-2xl border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black p-2.5 sm:p-3 flex flex-col gap-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-foreground/[0.08] dark:border-white/[0.10] pb-1.5 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-foreground">
                  {isVi ? "Nhịp độ" : "Cadence"}
                </span>
                <ButtonGroup
                  aria-label="Cadence metric"
                  className="rounded-full p-0.5 border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.03] dark:bg-white/[0.04]"
                >
                  {(
                    [
                      { id: "freq", label: isVi ? "Tần suất" : "Frequency" },
                      { id: "pnl", label: isVi ? "Lãi/Lỗ" : "Profit" },
                    ] as const
                  ).map((mode) => (
                    <Button
                      key={mode.id}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={cadenceMode === mode.id}
                      onClick={() => setCadenceMode(mode.id)}
                      className="h-5 rounded-full px-2 text-micro font-medium aria-pressed:bg-foreground aria-pressed:text-background"
                    >
                      {mode.label}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-micro text-muted-foreground hidden sm:inline">
                  {isVi ? "Tuần" : "Weeks"}
                </span>
                <ButtonGroup
                  aria-label="Cadence window"
                  className="rounded-full p-0.5 border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.03] dark:bg-white/[0.04]"
                >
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
                      className="h-5 rounded-full px-2 text-micro font-mono aria-pressed:bg-foreground aria-pressed:text-background"
                      title={`${w} weeks`}
                    >
                      {w}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>
            </div>

            <div className="flex flex-col justify-start">
              <HeatmapChart
                data={activityGrid.columns}
                layout="fill"
                gap={cadenceWeeks >= 26 ? 2 : 3}
                cornerRadius={3}
                weekStartDay={1}
                rows={7}
                color={cadenceMode === "freq" ? "success" : undefined}
                emptyColor="color-mix(in oklab, var(--foreground) 7%, transparent)"
                levels={cadenceMode === "freq" ? [1, 2, 4, 6] : [1, 2, 3, 4]}
                levelColors={
                  cadenceMode === "pnl"
                    ? [
                        "color-mix(in oklab, var(--foreground) 7%, transparent)",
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
                  className="pb-0.5 items-center gap-1"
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
                          "text-sm font-semibold font-mono tabular-nums",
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
                      <span className="text-sm font-semibold font-mono tabular-nums text-foreground">
                        {`${activityGrid.totalTrades} ${isVi ? "lệnh" : "trades"}`}
                      </span>
                    )
                  }
                  caption={
                    activePayload
                      ? activePayload.tradesCount > 0
                        ? isVi
                          ? `${activePayload.tradesCount} lệnh (${activePayload.winsCount} thắng · ${activePayload.lossesCount} thua)`
                          : `${activePayload.tradesCount} ${activePayload.tradesCount === 1 ? "trade" : "trades"} (${activePayload.winsCount} winning · ${activePayload.lossesCount} losing)`
                        : isVi
                          ? "Không có lệnh"
                          : "No trades"
                      : isVi
                        ? `${activityGrid.activeDays} ngày, tối đa ${activityGrid.peakDayTrades} lệnh/ngày`
                        : `${activityGrid.activeDays} active days, peak ${activityGrid.peakDayTrades} trades/day`
                  }
                  legend={!activePayload}
                  lessLabel={cadenceMode === "freq" ? "0" : isVi ? "Lỗ" : "Loss"}
                  moreLabel={cadenceMode === "freq" ? "6+" : isVi ? "Lãi" : "Win"}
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
                      className="h-6 px-2 text-micro font-mono shrink-0"
                    >
                      {isVi ? "Xem" : "Inspect"}
                    </Button>
                  ) : null}
                </HeatmapChart.Header>
                <HeatmapChart.YAxis
                  width={26}
                  tickFilter="even"
                  labelFormat="full"
                  className="text-micro font-mono"
                />
                <HeatmapChart.XAxis className="h-3.5 text-micro font-mono" />
                <HeatmapChart.Separator every={4} dashArray="2,3" />
                <HeatmapChart.Cells cornerRadius={2} />
                <HeatmapChart.Tooltip
                  className="z-20 font-mono text-micro"
                  formatLabel={(cell) => {
                    if (!cell.date) return "";
                    const payload = activityGrid.dayPayloadsByKey.get(formatLocalDateKey(cell.date));
                    const dateText = cell.date.toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                    });
                    if (!payload || payload.tradesCount === 0) return `${dateText}, no trades`;
                    return `${dateText}: ${payload.tradesCount} ${payload.tradesCount === 1 ? "trade" : "trades"} (${formatMoney(payload.netPnl)})`;
                  }}
                />
              </HeatmapChart>
            </div>
          </div>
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
        {inspectedDay ? (() => {
          const isPropr = isProprAccount(account, sharedMt5?.activeProvider);
          const venueLabel = isPropr
            ? "Propr"
            : account.broker?.trim() || "Account";

          return (
            <Dialog.Content
              variant="plain"
              className="rounded-2xl border border-foreground/[0.16] dark:border-white/[0.16] bg-card/96 dark:bg-black/95 backdrop-blur-xl shadow-none sm:max-w-[560px]"
            >
              <Dialog.Header className="gap-3 border-b border-foreground/[0.10] dark:border-white/[0.10] px-5 pt-4 pb-4 pe-14 text-left">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
                  <Dialog.Title className="text-[15px] font-semibold leading-5 tracking-tight text-foreground">
                    {isVi ? "Chi tiết giao dịch" : "Trade details"}
                  </Dialog.Title>
                  <time className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                    {inspectedDay.dateKey}
                  </time>
                  <span className="inline-flex items-center rounded-md border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.04] dark:bg-white/[0.05] px-2 py-0.5 text-micro font-medium text-muted-foreground shrink-0">
                    {venueLabel}
                  </span>
                </div>

                {/* 3 Separate AMOLED KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="rounded-xl border border-foreground/[0.12] dark:border-white/[0.14] bg-card dark:bg-black px-3 py-2.5 min-w-0">
                    <span className="block text-micro text-muted-foreground">
                      {isVi ? "Lãi/Lỗ ròng" : "Net P&L"}
                    </span>
                    <span
                      className={cn(
                        "mt-1 block text-sm sm:text-[15px] font-semibold font-mono tabular-nums whitespace-nowrap",
                        inspectedDay.netPnl > 0.01
                          ? "text-bull"
                          : inspectedDay.netPnl < -0.01
                            ? "text-bear"
                            : "text-foreground",
                      )}
                    >
                      {formatMoney(inspectedDay.netPnl)}
                    </span>
                  </div>
                  <div className="rounded-xl border border-foreground/[0.12] dark:border-white/[0.14] bg-card dark:bg-black px-3 py-2.5 min-w-0">
                    <span className="block text-micro text-muted-foreground">
                      {isVi ? "Số lệnh" : "Total trades"}
                    </span>
                    <span className="mt-1 block text-sm sm:text-[15px] font-semibold font-mono text-foreground tabular-nums">
                      {inspectedDay.tradesCount}
                    </span>
                  </div>
                  <div className="col-span-2 sm:col-span-1 rounded-xl border border-foreground/[0.12] dark:border-white/[0.14] bg-card dark:bg-black px-3 py-2.5 min-w-0">
                    <span className="block text-micro text-muted-foreground">
                      {isVi ? "Kết quả" : "Result"}
                    </span>
                    <span className="mt-1 block text-sm font-semibold font-mono tabular-nums whitespace-nowrap text-foreground">
                      <span className={inspectedDay.winsCount > 0 ? "text-bull" : "text-muted-foreground"}>
                        {inspectedDay.winsCount} {isVi ? "Thắng" : "Win"}
                      </span>
                      <span className="mx-1.5 text-muted-foreground/50">·</span>
                      <span className={inspectedDay.lossesCount > 0 ? "text-bear" : "text-muted-foreground"}>
                        {inspectedDay.lossesCount} {isVi ? "Thua" : "Loss"}
                      </span>
                    </span>
                  </div>
                </div>
              </Dialog.Header>

              <Dialog.Body className="px-5 py-4 gap-3">
                {inspectedDay.trades.map((trade, idx) => {
                  const pnl = getTradePnl(trade);
                  const isProfit = pnl > 0.01;
                  const isLoss = pnl < -0.01;
                  const isBuy = trade.type === "BUY";

                  const fmtPrice = (p: number | undefined) => {
                    if (p === undefined || Number.isNaN(p)) return "—";
                    return Number(p).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 5,
                    });
                  };

                  const ptsDiff =
                    typeof trade.openPrice === "number" &&
                    typeof trade.closePrice === "number" &&
                    !Number.isNaN(trade.openPrice) &&
                    !Number.isNaN(trade.closePrice)
                      ? isBuy
                        ? trade.closePrice - trade.openPrice
                        : trade.openPrice - trade.closePrice
                      : null;
                  const ptsDecimals =
                    Math.max(trade.openPrice || 0, trade.closePrice || 0) >= 50 ? 2 : 5;
                  const hasBreakdown =
                    trade.profit !== undefined ||
                    trade.commission !== undefined ||
                    trade.swap !== undefined;

                  return (
                    <div
                      key={`${trade.ticket}-${trade.closeTime ?? ""}-${idx}`}
                      className="min-w-0 rounded-xl border border-foreground/[0.12] dark:border-white/[0.14] bg-card dark:bg-black p-4 space-y-3 text-xs [overflow-wrap:anywhere]"
                    >
                      {/* Row 1: Identity + Net P&L */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.04] dark:bg-white/[0.05] px-2 py-0.5 text-micro font-mono font-semibold text-foreground shrink-0">
                              <span
                                className={cn(
                                  "size-1.5 rounded-full shrink-0",
                                  isBuy ? "bg-bull" : "bg-bear",
                                )}
                              />
                              {trade.type}
                            </span>
                            <span className="font-semibold text-sm font-mono text-foreground tracking-tight">
                              {trade.symbol}
                            </span>
                            <span className="text-xs font-mono text-muted-foreground tabular-nums">
                              {formatTradeVolume(trade.volume, trade.symbol, isPropr, "lots")}
                            </span>
                          </div>
                          <div className="text-micro font-mono text-muted-foreground tabular-nums">
                            #{trade.ticket}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="block text-micro text-muted-foreground">
                            {isVi ? "Lãi/Lỗ ròng" : "Net P&L"}
                          </span>
                          <div
                            className={cn(
                              "mt-0.5 font-semibold font-mono text-base tabular-nums tracking-tight leading-tight",
                              isProfit ? "text-bull" : isLoss ? "text-bear" : "text-foreground",
                            )}
                          >
                            {formatMoney(pnl)}
                          </div>
                        </div>
                      </div>

                      {/* Row 2: Separate Execution Cards (Entry / Exit / Price move) */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                        <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5 min-w-0">
                          <span className="block font-sans text-micro text-muted-foreground">
                            {isVi ? "Giá mở" : "Entry price"}
                          </span>
                          <span className="mt-1 block text-[13px] font-semibold text-foreground tabular-nums">
                            {fmtPrice(trade.openPrice)}
                          </span>
                        </div>
                        <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5 min-w-0">
                          <span className="block font-sans text-micro text-muted-foreground">
                            {isVi ? "Giá đóng" : "Exit price"}
                          </span>
                          <span className="mt-1 block text-[13px] font-semibold text-foreground tabular-nums">
                            {fmtPrice(trade.closePrice)}
                          </span>
                        </div>
                        <div className="col-span-2 sm:col-span-1 rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5 min-w-0">
                          <span className="block font-sans text-micro text-muted-foreground">
                            {isVi ? "Biến động" : "Price move"}
                          </span>
                          <span
                            className={cn(
                              "mt-1 inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums whitespace-nowrap",
                              ptsDiff != null && ptsDiff > 0
                                ? "text-bull"
                                : ptsDiff != null && ptsDiff < 0
                                  ? "text-bear"
                                  : "text-muted-foreground",
                            )}
                          >
                            {ptsDiff != null ? (
                              <>
                                <ArrowRightIcon className="size-3 shrink-0 opacity-60" />
                                {`${ptsDiff >= 0 ? "+" : ""}${ptsDiff.toFixed(ptsDecimals)} ${isVi ? "điểm" : "points"}`}
                              </>
                            ) : (
                              "—"
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Row 3: Separate Profit & Fee Breakdown Cards */}
                      {hasBreakdown && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                          {trade.profit !== undefined && (
                            <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                              <span className="block font-sans text-micro text-muted-foreground">
                                {isVi ? "Lãi/Lỗ gộp" : "Gross P&L"}
                              </span>
                              <span
                                className={cn(
                                  "mt-1 block text-xs font-semibold tabular-nums",
                                  Number(trade.profit || 0) > 0.005
                                    ? "text-bull"
                                    : Number(trade.profit || 0) < -0.005
                                      ? "text-bear"
                                      : "text-foreground",
                                )}
                              >
                                {formatMoney(Number(trade.profit || 0))}
                              </span>
                            </div>
                          )}
                          {trade.commission !== undefined && (
                            <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                              <span className="block font-sans text-micro text-muted-foreground">
                                {isVi ? "Phí giao dịch" : "Commission"}
                              </span>
                              <span className="mt-1 block text-xs font-semibold text-foreground/90 tabular-nums">
                                {formatMoney(Number(trade.commission || 0))}
                              </span>
                            </div>
                          )}
                          {trade.swap !== undefined && (
                            <div className="col-span-2 sm:col-span-1 rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                              <span className="block font-sans text-micro text-muted-foreground">
                                {isVi ? "Phí qua đêm" : "Swap fee"}
                              </span>
                              <span className="mt-1 block text-xs font-semibold text-foreground/90 tabular-nums">
                                {formatMoney(Number(trade.swap || 0))}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Row 4: Timing Card(s) */}
                      {(trade.openTime || trade.closeTime) && (
                        <div
                          className={cn(
                            "grid gap-2 font-mono",
                            trade.openTime && trade.closeTime
                              ? "grid-cols-1 sm:grid-cols-2"
                              : "grid-cols-1",
                          )}
                        >
                          {trade.openTime && (
                            <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                              <span className="block font-sans text-micro text-muted-foreground">
                                {isVi ? "Mở lệnh lúc" : "Opened at"}
                              </span>
                              <span className="mt-1 block text-xs font-medium text-foreground/90 tabular-nums">
                                {formatDateTimeSeparated(trade.openTime, {
                                  withSeconds: true,
                                  timeZone: tz.iana,
                                })}{" "}
                                <span className="text-muted-foreground">{tz.label}</span>
                              </span>
                            </div>
                          )}
                          {trade.closeTime && (
                            <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                              <span className="block font-sans text-micro text-muted-foreground">
                                {isVi ? "Đóng lệnh lúc" : "Closed at"}
                              </span>
                              <span className="mt-1 block text-xs font-medium text-foreground/90 tabular-nums">
                                {formatDateTimeSeparated(trade.closeTime, {
                                  withSeconds: true,
                                  timeZone: tz.iana,
                                })}{" "}
                                <span className="text-muted-foreground">{tz.label}</span>
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Row 5: Note Card */}
                      {trade.comment && (
                        <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                          <span className="block font-sans text-micro text-muted-foreground">
                            {isVi ? "Ghi chú" : "Note"}
                          </span>
                          <p className="mt-1 text-xs text-foreground/85 leading-relaxed [overflow-wrap:anywhere]">
                            {trade.comment}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </Dialog.Body>
            </Dialog.Content>
          );
        })() : null}
      </Dialog>
    </div>
  );
}
