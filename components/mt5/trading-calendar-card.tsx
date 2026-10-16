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
  type DayTradeData,
} from "@/lib/mt5/calendar-calc";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TradingCalendarCardProps {
  account: Mt5AccountSummary;
  history: Mt5HistoryTrade[];
}

export function TradingCalendarCard({ account, history }: TradingCalendarCardProps) {
  // Reference today date
  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState<number>(() => now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => now.getMonth()); // 0-indexed
  const [displayMode, setDisplayMode] = useState<"currency" | "percent">("currency");
  const [inspectedDay, setInspectedDay] = useState<DayTradeData | null>(null);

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
    const sign = val > 0 ? "+" : val < 0 ? "-" : "";
    return `${sign}${currencySymbol}${Math.abs(val).toFixed(2)}`;
  };

  const formatMoney = (val: number) => {
    const sign = val > 0 ? "+" : val < 0 ? "-" : "";
    return `${sign}${currencySymbol}${Math.abs(val).toFixed(2)}`;
  };

  // Arc Gauge metrics
  const totalMonthTrades = monthData.totalTrades;
  const winsRatio = totalMonthTrades > 0 ? monthData.totalWins / totalMonthTrades : 0;
  const lossesRatio = totalMonthTrades > 0 ? monthData.totalLosses / totalMonthTrades : 0;
  const beRatio = totalMonthTrades > 0 ? monthData.totalBreakeven / totalMonthTrades : 0;

  // Arc gauge calculation: Semicircle circumference = PI * R (R=72 => ~226.19)
  const arcRadius = 72;
  const arcCircumference = Math.PI * arcRadius;
  const lossStroke = lossesRatio * arcCircumference;
  const winStroke = winsRatio * arcCircumference;
  const beStroke = beRatio * arcCircumference;

  return (
    <div className="space-y-4">
      {/* ─────────────────────────────────────────────────────────────────────────────
          TOP ROW: 8 KPI BENTO CARDS (SYNCHRONIZED WITH ACCOUNT SUMMARY CARDS)
      ───────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Best Month */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-bull/15 text-bull flex items-center justify-center shrink-0">
                <AwardIcon className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Best Month
              </span>
            </div>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0">
              {globalStats.bestMonth?.dateLabel || "—"}
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div
              className={cn(
                "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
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
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
            <span>
              {globalStats.bestMonth ? `${globalStats.bestMonth.tradesCount} trades` : "0 trades"}
            </span>
            <span className="font-semibold text-foreground/80">
              {globalStats.bestMonth ? `${globalStats.bestMonth.winRate.toFixed(1)}% win` : "0.0% win"}
            </span>
          </div>
        </div>

        {/* Card 2: Worst Month */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-bear/15 text-bear flex items-center justify-center shrink-0">
                <TrendingDownIcon className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Worst Month
              </span>
            </div>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0">
              {globalStats.worstMonth?.dateLabel || "—"}
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div
              className={cn(
                "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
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
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
            <span>
              {globalStats.worstMonth ? `${globalStats.worstMonth.tradesCount} trades` : "0 trades"}
            </span>
            <span className="font-semibold text-foreground/80">
              {globalStats.worstMonth ? `${globalStats.worstMonth.winRate.toFixed(1)}% win` : "0.0% win"}
            </span>
          </div>
        </div>

        {/* Card 3: Best Week */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-bull/15 text-bull flex items-center justify-center shrink-0">
                <ZapIcon className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Best Week
              </span>
            </div>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0 truncate max-w-[120px]" title={globalStats.bestWeek?.dateLabel}>
              {globalStats.bestWeek?.dateLabel || "—"}
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div
              className={cn(
                "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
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
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
            <span>
              {globalStats.bestWeek ? `${globalStats.bestWeek.tradesCount} trades` : "0 trades"}
            </span>
            <span className="font-semibold text-foreground/80">
              {globalStats.bestWeek ? `${globalStats.bestWeek.winRate.toFixed(1)}% win` : "0.0% win"}
            </span>
          </div>
        </div>

        {/* Card 4: Worst Week */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-bear/15 text-bear flex items-center justify-center shrink-0">
                <TrendingDownIcon className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Worst Week
              </span>
            </div>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0 truncate max-w-[120px]" title={globalStats.worstWeek?.dateLabel}>
              {globalStats.worstWeek?.dateLabel || "—"}
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div
              className={cn(
                "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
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
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
            <span>
              {globalStats.worstWeek ? `${globalStats.worstWeek.tradesCount} trades` : "0 trades"}
            </span>
            <span className="font-semibold text-foreground/80">
              {globalStats.worstWeek ? `${globalStats.worstWeek.winRate.toFixed(1)}% win` : "0.0% win"}
            </span>
          </div>
        </div>

        {/* Card 5: Win Streak */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <FlameIcon className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Win Streak
              </span>
            </div>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0">
              Record
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums text-foreground">
              {globalStats.winStreak} <span className="text-sm font-bold text-muted-foreground">days</span>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground">
            <span>Consecutive Wins</span>
            <span className="font-mono text-primary font-bold">{globalStats.winStreak} d</span>
          </div>
        </div>

        {/* Card 6: Loss Streak */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0">
                <ShieldAlertIcon className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Loss Streak
              </span>
            </div>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0">
              Max Drawdown
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums text-foreground">
              {globalStats.lossStreak} <span className="text-sm font-bold text-muted-foreground">days</span>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground">
            <span>Consecutive Losses</span>
            <span className="font-mono text-bear font-bold">{globalStats.lossStreak} d</span>
          </div>
        </div>

        {/* Card 7: Profitable Days */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <PercentIcon className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Profitable Days
              </span>
            </div>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0">
              Ratio
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums text-foreground">
              {globalStats.profitableDaysPercent.toFixed(1)}%
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
            <span>Profitable</span>
            <span className="font-bold text-foreground/80">
              {globalStats.winningDaysCount} of {globalStats.totalTradingDays} days
            </span>
          </div>
        </div>

        {/* Card 8: Avg Trades/Day */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-info/15 text-info flex items-center justify-center shrink-0">
                <ActivityIcon className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Avg Trades/Day
              </span>
            </div>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0">
              Frequency
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums text-foreground">
              {globalStats.avgTradesPerDay.toFixed(1)}
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
            <span>Trading History</span>
            <span className="font-bold text-foreground/80">
              {globalStats.totalTradingDays} days
            </span>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────────
          MAIN CALENDAR CONTAINER (TRUE AMOLED BLACK + LIQUID GLASS)
      ───────────────────────────────────────────────────────────────────────────── */}
      <div className="glass-surface border border-border/40 relative overflow-hidden rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        {/* Calendar Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <button
              onClick={handlePrevMonth}
              className="size-8 rounded-lg bg-white/[0.03] hover:bg-primary/20 hover:text-primary hover:border-primary/40 text-muted-foreground flex items-center justify-center transition-all cursor-pointer border border-white/10 shadow-xs"
              title="Previous Month"
              aria-label="Previous Month"
            >
              <ChevronLeftIcon className="size-4" />
            </button>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-foreground uppercase min-w-[140px] select-none">
              {monthData.monthName}
            </h2>
            <button
              onClick={handleNextMonth}
              className="size-8 rounded-lg bg-white/[0.03] hover:bg-primary/20 hover:text-primary hover:border-primary/40 text-muted-foreground flex items-center justify-center transition-all cursor-pointer border border-white/10 shadow-xs"
              title="Next Month"
              aria-label="Next Month"
            >
              <ChevronRightIcon className="size-4" />
            </button>

            {!isCurrentMonthView && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleJumpToToday}
                className="h-7 text-xs px-2.5 rounded-lg border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary cursor-pointer font-bold font-mono"
              >
                Today
              </Button>
            )}
          </div>

          {/* Currency vs Percent Toggle Pill */}
          <div className="flex items-center p-1 rounded-xl bg-white/[0.03] border border-white/10 shadow-inner gap-1">
            <button
              onClick={() => setDisplayMode("currency")}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer select-none",
                displayMode === "currency"
                  ? "bg-primary text-primary-foreground shadow-md"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5"
              )}
              title="Display values in Currency ($)"
            >
              $
            </button>
            <button
              onClick={() => setDisplayMode("percent")}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer select-none",
                displayMode === "percent"
                  ? "bg-primary text-primary-foreground shadow-md"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5"
              )}
              title="Display values in Percentage (%)"
            >
              %
            </button>
          </div>
        </div>

        {/* Weekly Summary Cards Strip (5 Bento Columns) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-2.5">
          {monthData.weeks.slice(0, 5).map((w) => (
            <div
              key={w.weekIndex}
              className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-2.5 sm:p-3 transition-all duration-200 hover:border-primary/40 text-center flex flex-col justify-between group"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground select-none">
                {w.label}
              </span>
              <div
                className={cn(
                  "my-1 text-sm sm:text-base font-black font-mono tracking-tight tabular-nums",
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
                {w.tradesCount} Trades
              </span>
            </div>
          ))}
        </div>

        {/* Main Grid: Left Calendar Cells (72%) | Right Arc Gauge + Stats Panel (28%) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          {/* Left: Calendar Table */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-2">
            {/* Day of Week Headers (Monday First) */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center select-none pb-0.5">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((dayName) => (
                <div key={dayName} className="text-xs font-bold uppercase tracking-wider text-muted-foreground/80">
                  {dayName}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {monthData.calendarGrid.map((day, idx) => {
                if (!day) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[58px] sm:min-h-[72px] rounded-xl bg-transparent border border-transparent select-none opacity-20"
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
                      if (hasTrades) setInspectedDay(day);
                    }}
                    className={cn(
                      "min-h-[58px] sm:min-h-[72px] p-2 rounded-xl border transition-all duration-200 flex flex-col justify-between relative select-none",
                      hasTrades ? "cursor-pointer" : "cursor-default",
                      isLoss
                        ? "bg-bear/15 border-bear/40 hover:border-bear/70 shadow-xs hover:shadow-bear/15 hover:shadow-lg"
                        : isWin
                        ? "bg-bull/15 border-bull/40 hover:border-bull/70 shadow-xs hover:shadow-bull/15 hover:shadow-lg"
                        : hasTrades
                        ? "bg-white/[0.04] border-white/20 hover:border-primary/40"
                        : "bg-white/[0.015] border-white/[0.05] hover:border-white/20 hover:bg-white/[0.03]"
                    )}
                  >
                    {/* Top indicator: Day Number or Today Badge */}
                    <div className="flex items-center justify-between">
                      {day.isToday ? (
                        <span className="size-5 sm:size-6 rounded-full bg-primary text-primary-foreground font-black text-[11px] sm:text-xs flex items-center justify-center shadow-md shadow-primary/30">
                          {day.dayNumber}
                        </span>
                      ) : (
                        <span className="text-[11px] sm:text-xs font-bold text-muted-foreground/80 font-mono">
                          {String(day.dayNumber).padStart(2, "0")}
                        </span>
                      )}
                    </div>

                    {/* Middle: Net P&L (if traded) */}
                    {hasTrades ? (
                      <div className="text-center my-auto py-0.5">
                        <div
                          className={cn(
                            "text-xs sm:text-sm font-black font-mono tracking-tight tabular-nums",
                            isLoss ? "text-bear" : isWin ? "text-bull" : "text-foreground"
                          )}
                        >
                          {formatPnl(day.netPnl, day.pnlPercent)}
                        </div>
                        <div className={cn(
                          "text-[10px] sm:text-[11px] font-mono font-medium",
                          isLoss ? "text-bear/80" : isWin ? "text-bull/80" : "text-muted-foreground"
                        )}>
                          {day.tradesCount} {day.tradesCount === 1 ? "Trade" : "Trades"}
                        </div>
                      </div>
                    ) : (
                      <div className="h-4" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Cohesive Distribution & 2x2 Stats Panel */}
          <div className="lg:col-span-4 xl:col-span-3 bg-white/[0.015] border border-white/[0.06] rounded-2xl p-4 flex flex-col justify-between space-y-4">
            {/* Top: Section Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2">
                <PieChartIcon className="size-4 text-primary" />
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Distribution
                </span>
              </div>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/25">
                Win {monthData.dayWinRate.toFixed(1)}%
              </span>
            </div>

            {/* Half-circle Arc Gauge */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="w-full max-w-[200px] mx-auto relative">
                <svg viewBox="0 0 180 100" className="w-full overflow-visible">
                  {/* Background Arc (Gray track) */}
                  <path
                    d="M 18 90 A 72 72 0 0 1 162 90"
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="16"
                    strokeLinecap="round"
                  />

                  {/* Red Arc for Losses */}
                  {totalMonthTrades > 0 && lossesRatio > 0 && (
                    <path
                      d="M 18 90 A 72 72 0 0 1 162 90"
                      fill="none"
                      stroke="var(--bear)"
                      strokeWidth="16"
                      strokeDasharray={`${lossStroke} ${arcCircumference}`}
                      strokeDashoffset="0"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Teal/Green Arc for Wins */}
                  {totalMonthTrades > 0 && winsRatio > 0 && (
                    <path
                      d="M 18 90 A 72 72 0 0 1 162 90"
                      fill="none"
                      stroke="var(--bull)"
                      strokeWidth="16"
                      strokeDasharray={`${winStroke} ${arcCircumference}`}
                      strokeDashoffset={`-${lossStroke}`}
                      strokeLinecap={lossesRatio === 0 ? "round" : "butt"}
                    />
                  )}

                  {/* Blue Arc for Breakeven */}
                  {totalMonthTrades > 0 && beRatio > 0 && (
                    <path
                      d="M 18 90 A 72 72 0 0 1 162 90"
                      fill="none"
                      stroke="var(--info)"
                      strokeWidth="16"
                      strokeDasharray={`${beStroke} ${arcCircumference}`}
                      strokeDashoffset={`-${lossStroke + winStroke}`}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
              </div>

              {/* Legend with Color Dots */}
              <div className="flex items-center justify-center gap-3 text-xs font-mono mt-3 select-none">
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-bull/10 border border-bull/20 text-bull">
                  <span className="size-2 rounded-full bg-bull" />
                  <span>Wins</span>
                  <span className="font-bold">{monthData.totalWins}</span>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-bear/10 border border-bear/20 text-bear">
                  <span className="size-2 rounded-full bg-bear" />
                  <span>Loss</span>
                  <span className="font-bold">{monthData.totalLosses}</span>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-info/10 border border-info/20 text-info">
                  <span className="size-2 rounded-full bg-info" />
                  <span>BE</span>
                  <span className="font-bold">{monthData.totalBreakeven}</span>
                </div>
              </div>
            </div>

            {/* Bottom: 2x2 Bento Stats Summary Grid */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
              <div className="p-2.5 sm:p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col justify-between">
                <span className="text-[11px] text-muted-foreground font-bold uppercase tracking-wider">Trading Days</span>
                <span className="text-lg sm:text-xl font-black font-mono text-foreground mt-0.5">
                  {monthData.tradingDays}
                </span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col justify-between">
                <span className="text-[11px] text-muted-foreground font-bold uppercase tracking-wider">Win Rate</span>
                <span className="text-lg sm:text-xl font-black font-mono text-foreground mt-0.5">
                  {monthData.dayWinRate.toFixed(1)}%
                </span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col justify-between">
                <span className="text-[11px] text-bull font-bold uppercase tracking-wider">Winning Days</span>
                <span className="text-lg sm:text-xl font-black font-mono text-bull mt-0.5">
                  {monthData.winningDays}
                </span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col justify-between">
                <span className="text-[11px] text-bear font-bold uppercase tracking-wider">Losing Days</span>
                <span className="text-lg sm:text-xl font-black font-mono text-bear mt-0.5">
                  {monthData.losingDays}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Small subtle watermark diamond emblem in bottom right corner */}
        <div className="absolute bottom-2.5 right-3 opacity-25 hover:opacity-70 transition-opacity pointer-events-none">
          <ShieldIcon className="size-4 text-primary" />
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────────
          DAY TRADE DETAILS INSPECTION DIALOG (FIXED OVERLAP & CLEAN AMOLED LAYOUT)
      ───────────────────────────────────────────────────────────────────────────── */}
      {inspectedDay && (
        <Dialog open={Boolean(inspectedDay)} onOpenChange={() => setInspectedDay(null)}>
          <DialogContent className="max-w-md sm:max-w-lg bg-black/95 border border-white/15 backdrop-blur-2xl text-foreground p-5 sm:p-6 shadow-2xl">
            {/* Header with pr-12 clearance for top-right close 'X' button */}
            <DialogHeader className="pr-12 space-y-3 text-left">
              <DialogTitle className="flex items-center gap-2 text-base sm:text-lg font-black tracking-tight text-foreground">
                <CalendarIcon className="size-5 text-primary shrink-0" />
                <span>Trade Details · {inspectedDay.dateKey}</span>
              </DialogTitle>

              {/* Institutional 3-metric KPI Banner */}
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Net P&L</span>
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
                <div className="flex flex-col border-x border-white/10 px-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Trades</span>
                  <span className="text-sm sm:text-base font-black font-mono text-foreground tabular-nums">
                    {inspectedDay.tradesCount}
                  </span>
                </div>
                <div className="flex flex-col pl-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Result</span>
                  <span className={cn(
                    "text-sm sm:text-base font-black font-mono tabular-nums",
                    inspectedDay.winsCount > inspectedDay.lossesCount ? "text-bull" : inspectedDay.lossesCount > 0 ? "text-bear" : "text-foreground"
                  )}>
                    {inspectedDay.winsCount}W - {inspectedDay.lossesCount}L
                  </span>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1 pt-1">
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
                    className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:border-primary/40 transition-all space-y-2.5 text-xs"
                  >
                    {/* Row 1: Badges + Symbol + Lots & Profit */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider shrink-0",
                            trade.type === "BUY"
                              ? "bg-bull/20 text-bull border border-bull/30"
                              : "bg-bear/20 text-bear border border-bear/30"
                          )}
                        >
                          {trade.type}
                        </span>
                        <span className="font-bold text-sm font-mono text-foreground tracking-tight">{trade.symbol}</span>
                        <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-muted-foreground border border-white/5 shrink-0">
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
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-lg bg-black/60 border border-white/5 text-xs font-mono">
                      <div className="min-w-0">
                        <span className="text-[10px] text-muted-foreground/70 uppercase tracking-wider block">Open</span>
                        <span className="font-semibold text-foreground/90 tabular-nums truncate block">
                          {fmtPrice(trade.openPrice)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-muted-foreground/70 uppercase tracking-wider block">Close</span>
                        <span className="font-semibold text-foreground/90 tabular-nums truncate block">
                          {fmtPrice(trade.closePrice)}
                        </span>
                      </div>
                      <div className="col-span-2 sm:col-span-1 text-left sm:text-right min-w-0">
                        <span className="text-[10px] text-muted-foreground/70 uppercase tracking-wider block">Ticket</span>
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
                      <div className="text-[11px] text-muted-foreground/80 italic bg-white/[0.03] px-2.5 py-1 rounded border border-white/5">
                        "{trade.comment}"
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
