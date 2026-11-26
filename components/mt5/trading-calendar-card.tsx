"use client";

import React, { useState, useMemo } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  AwardIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  ZapIcon,
  FlameIcon,
  PercentIcon,
  ActivityIcon,
  ShieldAlertIcon,
  ShieldIcon,
  CheckCircle2Icon,
  PieChartIcon,
} from "lucide-react";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import {
  calculateCalendarMonth,
  calculateCalendarGlobalStats,
  getTradePnl,
  parseTradeDate,
  toDateKey,
  type DayTradeData,
} from "@/lib/mt5/calendar-calc";
import { formatCurrency } from "@/lib/mt5/format";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { DayGrid, type DayCell, type DayLevel } from "@/components/panelui/day-grid";
import { Dialog } from "@/components/panelui/dialog";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { cn } from "@/lib/utils";

interface TradingCalendarCardProps {
  account: Mt5AccountSummary;
  history: Mt5HistoryTrade[];
  className?: string;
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

export function TradingCalendarCard({ account, history, className }: TradingCalendarCardProps) {
  // Reference today date
  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState<number>(() => now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => now.getMonth()); // 0-indexed
  const [displayMode, setDisplayMode] = useState<"currency" | "percent">("currency");
  const [inspectedDay, setInspectedDay] = useState<DayTradeData | null>(null);
  const [dayDialogOpen, setDayDialogOpen] = useState(false);

  // Currency symbol (default $)
  const currencySymbol = account.currency === "USD" ? "$" : account.currency ? `${account.currency} ` : "$";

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

  // 16-week (112 days) rolling activity strip for PanelUI DayGrid
  const activityGrid = useMemo(() => {
    const TOTAL_DAYS = 112;
    const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const startDate = new Date(endDate);
    startDate.setUTCDate(endDate.getUTCDate() - (TOTAL_DAYS - 1));
    // Monday-first weekday offset (0 = Mon .. 6 = Sun)
    const offset = (startDate.getUTCDay() + 6) % 7;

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
    const cells: DayCell[] = [];
    const dayPayloads: DayTradeData[] = [];

    for (let i = 0; i < TOTAL_DAYS; i++) {
      const d = new Date(startDate);
      d.setUTCDate(startDate.getUTCDate() + i);
      const dateKey = toDateKey(d, 0);
      const dayTrades = tradesByDay.get(dateKey) ?? [];
      const count = dayTrades.length;
      const netPnl = dayTrades.reduce((sum, t) => sum + getTradePnl(t), 0);
      const winsCount = dayTrades.filter((t) => getTradePnl(t) > 0.001).length;
      const lossesCount = dayTrades.filter((t) => getTradePnl(t) < -0.001).length;
      const breakevenCount = count - winsCount - lossesCount;
      const level: DayLevel =
        count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
      const dateLabel = d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      });

      cells.push({
        level,
        label:
          count === 0
            ? `${dateLabel}, no trades`
            : `${dateLabel}, ${count} trade${count === 1 ? "" : "s"} (${formatCurrency(netPnl, { showSign: true, currencySymbol })})`,
      });
      dayPayloads.push({
        dateKey,
        dayNumber: d.getUTCDate(),
        isCurrentMonth: d.getUTCMonth() === selectedMonth && d.getUTCFullYear() === selectedYear,
        isToday: dateKey === toDateKey(now, 0),
        tradesCount: count,
        netPnl,
        pnlPercent: (netPnl / baseBalance) * 100,
        winsCount,
        lossesCount,
        breakevenCount,
        trades: dayTrades,
      });
    }

    const activeDays = dayPayloads.filter((d) => d.tradesCount > 0).length;
    return { cells, dayPayloads, offset, activeDays };
  }, [account.balance, currencySymbol, history, now, selectedMonth, selectedYear]);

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
    <div className={cn("flex flex-col gap-2 min-w-0", className)}>
      {/* Top row: 8 compact KPI micro-cards in 1 ribbon on xl: */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 xl:grid-cols-8 shrink-0">
        {/* Card 1: Best Month */}
        <Card size="sm" className="rounded-xl p-2 transition-colors hover:border-primary/40 justify-between shadow-none gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-4.5 rounded bg-bull/15 text-bull flex items-center justify-center shrink-0">
                <AwardIcon className="size-3" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                Best Mo
              </span>
            </div>
            <span className="text-[9px] font-mono text-muted-foreground shrink-0">
              {globalStats.bestMonth?.dateLabel || "—"}
            </span>
          </div>

          <div
            className={cn(
              "text-base sm:text-lg font-black font-mono tracking-tight tabular-nums leading-tight",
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
          </div>

          <div className="flex items-center justify-between text-[10px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span>
              {globalStats.bestMonth ? `${globalStats.bestMonth.tradesCount}T` : "0T"}
            </span>
            <span className="font-semibold text-foreground/80">
              {globalStats.bestMonth ? `${globalStats.bestMonth.winRate.toFixed(0)}% W` : "0% W"}
            </span>
          </div>
        </Card>

        {/* Card 2: Worst Month */}
        <Card size="sm" className="rounded-xl p-2 transition-colors hover:border-primary/40 justify-between shadow-none gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-4.5 rounded bg-bear/15 text-bear flex items-center justify-center shrink-0">
                <TrendingDownIcon className="size-3" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                Worst Mo
              </span>
            </div>
            <span className="text-[9px] font-mono text-muted-foreground shrink-0">
              {globalStats.worstMonth?.dateLabel || "—"}
            </span>
          </div>

          <div
            className={cn(
              "text-base sm:text-lg font-black font-mono tracking-tight tabular-nums leading-tight",
              globalStats.worstMonth
                ? globalStats.worstMonth.pnl > 0.01
                  ? "text-bull"
                  : globalStats.worstMonth.pnl < -0.01
                  ? "text-bear"
                  : "text-foreground"
                : "text-muted-foreground"
            )}
          >
            {globalStats.worstMonth ? formatMoney(globalStats.worstMonth.pnl) : `${currencySymbol}0.00`}
          </div>

          <div className="flex items-center justify-between text-[10px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span>
              {globalStats.worstMonth ? `${globalStats.worstMonth.tradesCount}T` : "0T"}
            </span>
            <span className="font-semibold text-foreground/80">
              {globalStats.worstMonth ? `${globalStats.worstMonth.winRate.toFixed(0)}% W` : "0% W"}
            </span>
          </div>
        </Card>

        {/* Card 3: Best Week */}
        <Card size="sm" className="rounded-xl p-2 transition-colors hover:border-primary/40 justify-between shadow-none gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-4.5 rounded bg-bull/15 text-bull flex items-center justify-center shrink-0">
                <ZapIcon className="size-3" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                Best Wk
              </span>
            </div>
            <span className="text-[9px] font-mono text-muted-foreground shrink-0 truncate max-w-[96px]" title={globalStats.bestWeek?.dateLabel}>
              {formatShortWeekRange(globalStats.bestWeek?.dateLabel)}
            </span>
          </div>

          <div
            className={cn(
              "text-base sm:text-lg font-black font-mono tracking-tight tabular-nums leading-tight",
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
          </div>

          <div className="flex items-center justify-between text-[10px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span>
              {globalStats.bestWeek ? `${globalStats.bestWeek.tradesCount}T` : "0T"}
            </span>
            <span className="font-semibold text-foreground/80">
              {globalStats.bestWeek ? `${globalStats.bestWeek.winRate.toFixed(0)}% W` : "0% W"}
            </span>
          </div>
        </Card>

        {/* Card 4: Worst Week */}
        <Card size="sm" className="rounded-xl p-2 transition-colors hover:border-primary/40 justify-between shadow-none gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-4.5 rounded bg-bear/15 text-bear flex items-center justify-center shrink-0">
                <TrendingDownIcon className="size-3" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                Worst Wk
              </span>
            </div>
            <span className="text-[9px] font-mono text-muted-foreground shrink-0 truncate max-w-[96px]" title={globalStats.worstWeek?.dateLabel}>
              {formatShortWeekRange(globalStats.worstWeek?.dateLabel)}
            </span>
          </div>

          <div
            className={cn(
              "text-base sm:text-lg font-black font-mono tracking-tight tabular-nums leading-tight",
              globalStats.worstWeek
                ? globalStats.worstWeek.pnl > 0.01
                  ? "text-bull"
                  : globalStats.worstWeek.pnl < -0.01
                  ? "text-bear"
                  : "text-foreground"
                : "text-muted-foreground"
            )}
          >
            {globalStats.worstWeek ? formatMoney(globalStats.worstWeek.pnl) : `${currencySymbol}0.00`}
          </div>

          <div className="flex items-center justify-between text-[10px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span>
              {globalStats.worstWeek ? `${globalStats.worstWeek.tradesCount}T` : "0T"}
            </span>
            <span className="font-semibold text-foreground/80">
              {globalStats.worstWeek ? `${globalStats.worstWeek.winRate.toFixed(0)}% W` : "0% W"}
            </span>
          </div>
        </Card>

        {/* Card 5: Win Streak */}
        <Card size="sm" className="rounded-xl p-2 transition-colors hover:border-primary/40 justify-between shadow-none gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-4.5 rounded bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <FlameIcon className="size-3" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                Win Strk
              </span>
            </div>
            <span className="text-[9px] font-mono text-muted-foreground shrink-0">
              Record
            </span>
          </div>

          <div className="text-base sm:text-lg font-black font-mono tracking-tight tabular-nums text-foreground leading-tight">
            {globalStats.winStreak} <span className="text-[11px] font-bold text-muted-foreground">days</span>
          </div>

          <div className="flex items-center justify-between text-[10px] border-t border-border/40 pt-1 text-muted-foreground">
            <span>Consec.</span>
            <span className="font-mono text-primary font-bold">{globalStats.winStreak} d</span>
          </div>
        </Card>

        {/* Card 6: Loss Streak */}
        <Card size="sm" className="rounded-xl p-2 transition-colors hover:border-primary/40 justify-between shadow-none gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-4.5 rounded bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0">
                <ShieldAlertIcon className="size-3" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                Loss Strk
              </span>
            </div>
            <span className="text-[9px] font-mono text-muted-foreground shrink-0">
              Max DD
            </span>
          </div>

          <div className="text-base sm:text-lg font-black font-mono tracking-tight tabular-nums text-foreground leading-tight">
            {globalStats.lossStreak} <span className="text-[11px] font-bold text-muted-foreground">days</span>
          </div>

          <div className="flex items-center justify-between text-[10px] border-t border-border/40 pt-1 text-muted-foreground">
            <span>Consec.</span>
            <span className="font-mono text-bear font-bold">{globalStats.lossStreak} d</span>
          </div>
        </Card>

        {/* Card 7: Profitable Days */}
        <Card size="sm" className="rounded-xl p-2 transition-colors hover:border-primary/40 justify-between shadow-none gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-4.5 rounded bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <PercentIcon className="size-3" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                Profit Days
              </span>
            </div>
            <span className="text-[9px] font-mono text-muted-foreground shrink-0">
              Ratio
            </span>
          </div>

          <div className="text-base sm:text-lg font-black font-mono tracking-tight tabular-nums text-foreground leading-tight">
            {globalStats.profitableDaysPercent.toFixed(1)}%
          </div>

          <div className="flex items-center justify-between text-[10px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span>Days</span>
            <span className="font-bold text-foreground/80">
              {globalStats.winningDaysCount}/{globalStats.totalTradingDays}d
            </span>
          </div>
        </Card>

        {/* Card 8: Avg Trades/Day */}
        <Card size="sm" className="rounded-xl p-2 transition-colors hover:border-primary/40 justify-between shadow-none gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-4.5 rounded bg-info/15 text-info flex items-center justify-center shrink-0">
                <ActivityIcon className="size-3" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                Trades/Day
              </span>
            </div>
            <span className="text-[9px] font-mono text-muted-foreground shrink-0">
              Freq
            </span>
          </div>

          <div className="text-base sm:text-lg font-black font-mono tracking-tight tabular-nums text-foreground leading-tight">
            {globalStats.avgTradesPerDay.toFixed(1)}
          </div>

          <div className="flex items-center justify-between text-[10px] border-t border-border/40 pt-1 text-muted-foreground font-mono">
            <span>History</span>
            <span className="font-bold text-foreground/80">
              {globalStats.totalTradingDays}d
            </span>
          </div>
        </Card>
      </div>

      {/* Main Split: Left Calendar (flex-stretching rows) | Right Distribution + 16-week Trading Cadence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch lg:flex-1 lg:min-h-0">
        {/* Left: Main calendar container */}
        <div className="lg:col-span-8 xl:col-span-9 bg-card border border-border relative overflow-hidden rounded-2xl p-2.5 sm:p-3 shadow-xs flex flex-col gap-2 min-h-0">
          {/* Calendar Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 pb-2 shrink-0">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon-xs"
                onClick={handlePrevMonth}
                className="text-muted-foreground"
                title="Previous Month"
                aria-label="Previous Month"
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              <h2 className="text-sm sm:text-base font-black tracking-tight text-foreground uppercase min-w-[130px] text-center select-none">
                {monthData.monthName}
              </h2>
              <Button
                variant="outline"
                size="icon-xs"
                onClick={handleNextMonth}
                className="text-muted-foreground"
                title="Next Month"
                aria-label="Next Month"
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

          {/* Weekly Summary Cards Strip (5 Bento Columns) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 shrink-0">
            {monthData.weeks.slice(0, 5).map((w) => (
              <div
                key={w.weekIndex}
                className="bg-muted/20 border border-border-subtle rounded-lg px-2 py-1.5 transition-all duration-200 hover:border-primary/40 text-center flex items-center justify-between sm:flex-col sm:justify-center gap-0.5 group"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground select-none">
                  {w.label}
                </span>
                <div
                  className={cn(
                    "text-xs sm:text-sm font-black font-mono tracking-tight tabular-nums",
                    w.netPnl > 0.01
                      ? "text-bull"
                      : w.netPnl < -0.01
                      ? "text-bear"
                      : "text-muted-foreground"
                  )}
                >
                  {formatPnl(w.netPnl, w.pnlPercent)}
                </div>
                <span className="text-[10px] font-mono text-muted-foreground/80 select-none">
                  {w.tradesCount}T
                </span>
              </div>
            ))}
          </div>

          {/* Calendar Table */}
          <div className="flex flex-col gap-1.5 flex-1 min-h-0">
            {/* Day of Week Headers (Monday First) */}
            <div className="grid grid-cols-7 gap-1.5 text-center select-none shrink-0">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((dayName) => (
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
                      className="min-h-[54px] lg:min-h-0 rounded-xl bg-transparent border border-transparent select-none opacity-20"
                    />
                  );
                }

                const hasTrades = day.tradesCount > 0;
                const isLoss = hasTrades && day.netPnl < -0.01;
                const isWin = hasTrades && day.netPnl > 0.01;

                return (
                  <div
                    key={day.dateKey}
                    onClick={() => {
                      if (hasTrades) {
                        setInspectedDay(day);
                        setDayDialogOpen(true);
                      }
                    }}
                    className={cn(
                      "min-h-[54px] lg:min-h-0 p-1.5 rounded-xl border transition-all duration-200 flex flex-col justify-between relative select-none",
                      hasTrades ? "cursor-pointer" : "cursor-default",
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
                        <span className="size-5 rounded-full bg-primary text-primary-foreground font-black text-[11px] flex items-center justify-center shadow-xs">
                          {day.dayNumber}
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-muted-foreground/80 font-mono">
                          {String(day.dayNumber).padStart(2, "0")}
                        </span>
                      )}
                    </div>

                    {/* Middle: Net P&L (if traded) */}
                    {hasTrades ? (
                      <div className="text-center my-auto">
                        <div
                          className={cn(
                            "text-xs sm:text-sm font-black font-mono tracking-tight tabular-nums leading-tight",
                            isLoss ? "text-bear" : isWin ? "text-bull" : "text-foreground"
                          )}
                        >
                          {formatPnl(day.netPnl, day.pnlPercent)}
                        </div>
                        <div className={cn(
                          "text-[10px] font-mono font-medium leading-tight",
                          isLoss ? "text-bear/80" : isWin ? "text-bull/80" : "text-muted-foreground"
                        )}>
                          {day.tradesCount} {day.tradesCount === 1 ? "Trade" : "Trades"}
                        </div>
                      </div>
                    ) : (
                      <div className="h-2" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Small subtle watermark diamond emblem in bottom right corner */}
          <div className="absolute bottom-2 right-2.5 opacity-25 hover:opacity-70 transition-opacity pointer-events-none">
            <ShieldIcon className="size-3.5 text-primary" />
          </div>
        </div>

        {/* Right: Cohesive Distribution + 2x2 Stats + 16-week Trading Cadence */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-2 min-h-0">
          <div className="bg-card/60 border border-border rounded-2xl p-2.5 sm:p-3 flex-1 min-h-0 flex flex-col justify-between gap-2">
            {/* Top: Section Header */}
            <div className="flex items-center justify-between border-b border-border/75 pb-1.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <PieChartIcon className="size-3.5 text-primary" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Distribution
                </span>
              </div>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/25">
                Win {monthData.dayWinRate.toFixed(1)}%
              </span>
            </div>

            {/* Half-circle Arc Gauge — stretches to fill Distribution panel */}
            <div className="flex-1 min-h-[120px] w-full flex flex-col items-center justify-center gap-2">
              <div className="w-full flex-1 min-h-[100px] max-w-[320px] mx-auto relative flex items-center justify-center">
                <svg
                  viewBox="0 0 240 132"
                  preserveAspectRatio="xMidYMid meet"
                  className="w-full h-full max-h-[190px] overflow-visible"
                >
                  {/* Background Arc (Gray track) */}
                  <path
                    d="M 24 114 A 96 96 0 0 1 216 114"
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.08)"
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

            {/* Bottom: 2x2 Bento Stats Summary Grid */}
            <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-border/75 shrink-0">
              <div className="p-2 rounded-lg bg-muted/25 border border-border/80 flex flex-col justify-between">
                <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Trading Days</span>
                <span className="text-base sm:text-lg font-black font-mono text-foreground leading-tight">
                  {monthData.tradingDays}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-muted/25 border border-border/80 flex flex-col justify-between">
                <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Win Rate</span>
                <span className="text-base sm:text-lg font-black font-mono text-foreground leading-tight">
                  {monthData.dayWinRate.toFixed(1)}%
                </span>
              </div>

              <div className="p-2 rounded-lg bg-muted/25 border border-border/80 flex flex-col justify-between">
                <span className="text-[10px] text-bull font-bold uppercase tracking-wider">Winning Days</span>
                <span className="text-base sm:text-lg font-black font-mono text-bull leading-tight">
                  {monthData.winningDays}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-muted/25 border border-border/80 flex flex-col justify-between">
                <span className="text-[10px] text-bear font-bold uppercase tracking-wider">Losing Days</span>
                <span className="text-base sm:text-lg font-black font-mono text-bear leading-tight">
                  {monthData.losingDays}
                </span>
              </div>
            </div>
          </div>

          {/* 16-week Trading Activity DayGrid nested cleanly under Distribution */}
          <Frame variant="band" className="rounded-2xl shrink-0">
            <Frame.Header className="px-3 py-1.5">
              <Frame.Title className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
                Cadence · 16W ({activityGrid.activeDays}d)
              </Frame.Title>
              <Frame.Action className="flex items-center gap-2">
                <DayGrid.Legend color="success" less="0" more="6+" />
              </Frame.Action>
            </Frame.Header>
            <Frame.Panel className="rounded-xl p-2.5 overflow-hidden">
              <div className="flex items-center gap-1.5 w-full min-w-0">
                <DayGrid.Weekdays className="text-[9px] shrink-0" />
                <DayGrid
                  cells={activityGrid.cells}
                  rows={7}
                  offset={activityGrid.offset}
                  color="success"
                  label="16-week trading activity"
                  onValueChange={(idx) => {
                    const payload = activityGrid.dayPayloads[idx];
                    if (payload && payload.tradesCount > 0) {
                      setInspectedDay(payload);
                      setDayDialogOpen(true);
                    }
                  }}
                  className="flex-1 min-w-0 gap-[3px]"
                />
              </div>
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
              <Dialog.Title className="flex items-center gap-2 text-base sm:text-lg font-black tracking-tight text-foreground">
                <CalendarIcon className="size-5 text-primary shrink-0" />
                <span>Trade Details · {inspectedDay.dateKey}</span>
              </Dialog.Title>

              {/* Institutional 3-metric KPI Banner */}
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-muted/30 border border-border/40">
                <div className="flex flex-col">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Net P&L</span>
                  <span
                    className={cn(
                      "text-sm sm:text-base font-black font-mono tabular-nums",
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
                <div className="flex flex-col border-x border-border-subtle px-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Trades</span>
                  <span className="text-sm sm:text-base font-black font-mono text-foreground tabular-nums">
                    {inspectedDay.tradesCount}
                  </span>
                </div>
                <div className="flex flex-col pl-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Result</span>
                  <span className={cn(
                    "text-sm sm:text-base font-black font-mono tabular-nums",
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
                    className="p-3.5 rounded-xl bg-muted/20 border border-border-subtle hover:border-primary/40 transition-all space-y-2.5 text-xs"
                  >
                    {/* Row 1: Badges + Symbol + Lots & Profit */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded text-[11px] font-black uppercase tracking-wider shrink-0",
                            trade.type === "BUY"
                              ? "bg-bull/20 text-bull border border-bull/30"
                              : "bg-bear/20 text-bear border border-bear/30"
                          )}
                        >
                          {trade.type}
                        </span>
                        <span className="font-bold text-sm font-mono text-foreground tracking-tight">{trade.symbol}</span>
                        <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-muted/40 text-muted-foreground border border-border-subtle shrink-0">
                          {trade.volume.toFixed(2)} lots
                        </span>
                      </div>
                      <div
                        className={cn(
                          "font-black font-mono text-base tabular-nums shrink-0",
                          isProfit ? "text-bull" : isLoss ? "text-bear" : "text-foreground"
                        )}
                      >
                        {formatMoney(pnl)}
                      </div>
                    </div>

                    {/* Row 2: Price Execution Grid & Ticket (Never wraps awkwardly) */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-lg bg-muted/30 border border-border/30 text-xs font-mono">
                      <div className="min-w-0">
                        <span className="text-[11px] text-muted-foreground/70 uppercase tracking-wider block">Open</span>
                        <span className="font-semibold text-foreground/90 tabular-nums truncate block">
                          {fmtPrice(trade.openPrice)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] text-muted-foreground/70 uppercase tracking-wider block">Close</span>
                        <span className="font-semibold text-foreground/90 tabular-nums truncate block">
                          {fmtPrice(trade.closePrice)}
                        </span>
                      </div>
                      <div className="col-span-2 sm:col-span-1 text-left sm:text-right min-w-0">
                        <span className="text-[11px] text-muted-foreground/70 uppercase tracking-wider block">Ticket</span>
                        <span className="text-muted-foreground/90 font-semibold tabular-nums">
                          #{trade.ticket}
                        </span>
                      </div>
                    </div>

                    {/* Row 3: Timestamps & Fees (if present) */}
                    {(trade.openTime || trade.closeTime || trade.commission !== undefined || trade.swap !== undefined) && (
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground/70 font-mono px-0.5">
                        <div className="flex items-center gap-1.5 text-muted-foreground/60">
                          {trade.closeTime ? (
                            <span>Closed: {new Date(trade.closeTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-2.5 ml-auto">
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
