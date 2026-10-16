import type { Mt5HistoryTrade, Mt5AccountSummary } from "./types";

export type DayTradeData = {
  dateKey: string; // YYYY-MM-DD
  dayNumber: number; // 1..31
  isCurrentMonth: boolean;
  isToday: boolean;
  tradesCount: number;
  netPnl: number;
  pnlPercent: number;
  winsCount: number;
  lossesCount: number;
  breakevenCount: number;
  trades: Mt5HistoryTrade[];
};

export type WeekSummary = {
  weekIndex: number; // 1-indexed (Week 1, Week 2...)
  label: string; // e.g. "Week 1"
  dateRange: string; // e.g. "Oct 12 – Oct 18, 2026"
  netPnl: number;
  pnlPercent: number;
  tradesCount: number;
  days: DayTradeData[];
};

export type CalendarMonthData = {
  year: number;
  month: number; // 0-11
  monthName: string; // e.g. "October 2026"
  weeks: WeekSummary[];
  calendarGrid: (DayTradeData | null)[]; // 7 cols per row, null for leading/trailing empty cells
  totalWins: number;
  totalLosses: number;
  totalBreakeven: number;
  totalTrades: number;
  monthNetPnl: number;
  monthWinRate: number;
  tradingDays: number;
  winningDays: number;
  losingDays: number;
  dayWinRate: number;
};

export type AggregateCalendarStats = {
  bestMonth: {
    label: string;
    dateLabel: string;
    pnl: number;
    tradesCount: number;
    winRate: number;
  } | null;
  worstMonth: {
    label: string;
    dateLabel: string;
    pnl: number;
    tradesCount: number;
    winRate: number;
  } | null;
  bestWeek: {
    label: string;
    dateLabel: string;
    pnl: number;
    tradesCount: number;
    winRate: number;
  } | null;
  worstWeek: {
    label: string;
    dateLabel: string;
    pnl: number;
    tradesCount: number;
    winRate: number;
  } | null;
  winStreak: number;
  lossStreak: number;
  profitableDaysPercent: number;
  winningDaysCount: number;
  totalTradingDays: number;
  avgTradesPerDay: number;
};

export function getTradePnl(trade: Mt5HistoryTrade): number {
  return (trade.profit || 0) + (trade.swap || 0) + (trade.commission || 0);
}

export function parseTradeDate(dateStr?: string | number): Date | null {
  if (!dateStr) return null;
  if (typeof dateStr === "number") {
    return new Date(dateStr < 1e11 ? dateStr * 1000 : dateStr);
  }
  const trimmed = String(dateStr).trim();
  if (!trimmed) return null;

  if (/^\d{9,13}$/.test(trimmed)) {
    const val = Number(trimmed);
    return new Date(val < 1e11 ? val * 1000 : val);
  }

  if (trimmed.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  }

  const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match;
    return new Date(Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss));
  }

  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? null : d;
}

export function toDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const MONTH_NAMES_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

const MONTH_NAMES_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export function formatMonthYear(year: number, month: number): string {
  return `${MONTH_NAMES_FULL[month]} ${year}`;
}

export function formatMonthYearShort(year: number, month: number): string {
  return `${MONTH_NAMES_SHORT[month]} ${year}`;
}

/**
 * Calculates complete calendar data for a given month and year.
 * Weeks are Monday-first (Mon=0, Tue=1, ..., Sun=6).
 */
export function calculateCalendarMonth(
  history: Mt5HistoryTrade[],
  account: Mt5AccountSummary,
  year: number,
  month: number,
  referenceDate = new Date()
): CalendarMonthData {
  const initialBase = account.initialBalance || account.balance || 100000;

  // Group trades by date key (YYYY-MM-DD)
  const tradesByDate: Record<string, Mt5HistoryTrade[]> = {};
  for (const trade of history || []) {
    const date = parseTradeDate(trade.closeTime || trade.openTime);
    if (!date) continue;
    const key = toDateKey(date);
    if (!tradesByDate[key]) tradesByDate[key] = [];
    tradesByDate[key].push(trade);
  }

  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
  // Monday-first offset: 0 for Mon, 1 for Tue, ..., 6 for Sun
  const leadingEmptyDays = (firstDow + 6) % 7;

  const todayKey = toDateKey(referenceDate);

  const days: DayTradeData[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = String(d).padStart(2, "0");
    const mStr = String(month + 1).padStart(2, "0");
    const key = `${year}-${mStr}-${dStr}`;
    const dayTrades = tradesByDate[key] || [];

    let netPnl = 0;
    let winsCount = 0;
    let lossesCount = 0;
    let breakevenCount = 0;

    for (const t of dayTrades) {
      const pnl = getTradePnl(t);
      netPnl += pnl;
      if (pnl > 0.01) winsCount++;
      else if (pnl < -0.01) lossesCount++;
      else breakevenCount++;
    }

    const pnlPercent = initialBase > 0 ? (netPnl / initialBase) * 100 : 0;

    days.push({
      dateKey: key,
      dayNumber: d,
      isCurrentMonth: true,
      isToday: key === todayKey,
      tradesCount: dayTrades.length,
      netPnl,
      pnlPercent,
      winsCount,
      lossesCount,
      breakevenCount,
      trades: dayTrades,
    });
  }

  // Build grid with leading empty slots
  const calendarGrid: (DayTradeData | null)[] = [];
  for (let i = 0; i < leadingEmptyDays; i++) {
    calendarGrid.push(null);
  }
  for (const day of days) {
    calendarGrid.push(day);
  }
  // Fill trailing empty slots to complete the last week (multiple of 7)
  while (calendarGrid.length % 7 !== 0) {
    calendarGrid.push(null);
  }

  // Group into weeks (rows of 7 days)
  const totalWeeks = Math.ceil(calendarGrid.length / 7);
  const weeks: WeekSummary[] = [];

  for (let w = 0; w < totalWeeks; w++) {
    const rowSlice = calendarGrid.slice(w * 7, (w + 1) * 7);
    const validDays = rowSlice.filter((d): d is DayTradeData => d !== null);

    let weekNetPnl = 0;
    let weekTradesCount = 0;
    let startDayNum = validDays.length > 0 ? validDays[0].dayNumber : 1;
    let endDayNum = validDays.length > 0 ? validDays[validDays.length - 1].dayNumber : 1;

    for (const day of validDays) {
      weekNetPnl += day.netPnl;
      weekTradesCount += day.tradesCount;
    }

    const mShort = MONTH_NAMES_SHORT[month];
    const sStr = String(startDayNum).padStart(2, "0");
    const eStr = String(endDayNum).padStart(2, "0");
    const dateRange = `${mShort} ${sStr} – ${mShort} ${eStr}, ${year}`;
    const pnlPercent = initialBase > 0 ? (weekNetPnl / initialBase) * 100 : 0;

    weeks.push({
      weekIndex: w + 1,
      label: `Week ${w + 1}`,
      dateRange,
      netPnl: weekNetPnl,
      pnlPercent,
      tradesCount: weekTradesCount,
      days: validDays,
    });
  }

  // Aggregates for the month
  let totalWins = 0;
  let totalLosses = 0;
  let totalBreakeven = 0;
  let totalTrades = 0;
  let monthNetPnl = 0;
  let tradingDays = 0;
  let winningDays = 0;
  let losingDays = 0;

  for (const day of days) {
    totalWins += day.winsCount;
    totalLosses += day.lossesCount;
    totalBreakeven += day.breakevenCount;
    totalTrades += day.tradesCount;
    monthNetPnl += day.netPnl;

    if (day.tradesCount > 0) {
      tradingDays++;
      if (day.netPnl > 0.01) {
        winningDays++;
      } else if (day.netPnl < -0.01) {
        losingDays++;
      }
    }
  }

  const monthWinRate = totalTrades > 0 ? (totalWins / totalTrades) * 100 : 0;
  const dayWinRate = tradingDays > 0 ? (winningDays / tradingDays) * 100 : 0;

  return {
    year,
    month,
    monthName: formatMonthYear(year, month),
    weeks,
    calendarGrid,
    totalWins,
    totalLosses,
    totalBreakeven,
    totalTrades,
    monthNetPnl,
    monthWinRate,
    tradingDays,
    winningDays,
    losingDays,
    dayWinRate,
  };
}

/**
 * Calculates global historical aggregate metrics across all trades:
 * Best/Worst Month, Best/Worst Week, Win/Loss Streaks, Profitable Days %, Avg Trades/Day.
 */
export function calculateCalendarGlobalStats(
  history: Mt5HistoryTrade[]
): AggregateCalendarStats {
  const trades = history || [];

  if (trades.length === 0) {
    return {
      bestMonth: null,
      worstMonth: null,
      bestWeek: null,
      worstWeek: null,
      winStreak: 0,
      lossStreak: 0,
      profitableDaysPercent: 0,
      winningDaysCount: 0,
      totalTradingDays: 0,
      avgTradesPerDay: 0,
    };
  }

  // Group by date (YYYY-MM-DD)
  const tradesByDate: Record<string, { pnl: number; count: number; wins: number }> = {};
  // Group by month (YYYY-MM)
  const tradesByMonth: Record<string, { pnl: number; count: number; wins: number; year: number; month: number }> = {};
  // Group by week (ISO / Monday week key)
  const tradesByWeek: Record<string, { pnl: number; count: number; wins: number; dateLabel: string }> = {};

  for (const t of trades) {
    const d = parseTradeDate(t.closeTime || t.openTime);
    if (!d) continue;

    const pnl = getTradePnl(t);
    const isWin = pnl > 0.01;

    // Date
    const dateKey = toDateKey(d);
    if (!tradesByDate[dateKey]) {
      tradesByDate[dateKey] = { pnl: 0, count: 0, wins: 0 };
    }
    tradesByDate[dateKey].pnl += pnl;
    tradesByDate[dateKey].count += 1;
    if (isWin) tradesByDate[dateKey].wins += 1;

    // Month
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
    if (!tradesByMonth[monthKey]) {
      tradesByMonth[monthKey] = { pnl: 0, count: 0, wins: 0, year: y, month: m };
    }
    tradesByMonth[monthKey].pnl += pnl;
    tradesByMonth[monthKey].count += 1;
    if (isWin) tradesByMonth[monthKey].wins += 1;

    // Week: find Monday of the week
    const dow = d.getUTCDay(); // 0 is Sun, 1 is Mon
    const monDiff = (dow + 6) % 7;
    const monDate = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - monDiff));
    const sunDate = new Date(Date.UTC(monDate.getUTCFullYear(), monDate.getUTCMonth(), monDate.getUTCDate() + 6));

    const weekKey = toDateKey(monDate);
    const mStart = MONTH_NAMES_SHORT[monDate.getUTCMonth()];
    const dStart = String(monDate.getUTCDate()).padStart(2, "0");
    const mEnd = MONTH_NAMES_SHORT[sunDate.getUTCMonth()];
    const dEnd = String(sunDate.getUTCDate()).padStart(2, "0");
    const yEnd = sunDate.getUTCFullYear();
    const dateLabel = mStart === mEnd
      ? `${mStart} ${dStart} – ${mEnd} ${dEnd}, ${yEnd}`
      : `${mStart} ${dStart} – ${mEnd} ${dEnd}, ${yEnd}`;

    if (!tradesByWeek[weekKey]) {
      tradesByWeek[weekKey] = { pnl: 0, count: 0, wins: 0, dateLabel };
    }
    tradesByWeek[weekKey].pnl += pnl;
    tradesByWeek[weekKey].count += 1;
    if (isWin) tradesByWeek[weekKey].wins += 1;
  }

  // Monthly stats
  let bestMonth: AggregateCalendarStats["bestMonth"] = null;
  let worstMonth: AggregateCalendarStats["worstMonth"] = null;

  for (const [key, data] of Object.entries(tradesByMonth)) {
    const winRate = data.count > 0 ? (data.wins / data.count) * 100 : 0;
    const monthObj = {
      label: key,
      dateLabel: formatMonthYearShort(data.year, data.month),
      pnl: data.pnl,
      tradesCount: data.count,
      winRate,
    };

    if (!bestMonth || data.pnl > bestMonth.pnl) {
      bestMonth = monthObj;
    }
    if (!worstMonth || data.pnl < worstMonth.pnl) {
      worstMonth = monthObj;
    }
  }

  // Weekly stats
  let bestWeek: AggregateCalendarStats["bestWeek"] = null;
  let worstWeek: AggregateCalendarStats["worstWeek"] = null;

  for (const [key, data] of Object.entries(tradesByWeek)) {
    const winRate = data.count > 0 ? (data.wins / data.count) * 100 : 0;
    const weekObj = {
      label: key,
      dateLabel: data.dateLabel,
      pnl: data.pnl,
      tradesCount: data.count,
      winRate,
    };

    if (!bestWeek || data.pnl > bestWeek.pnl) {
      bestWeek = weekObj;
    }
    if (!worstWeek || data.pnl < worstWeek.pnl) {
      worstWeek = weekObj;
    }
  }

  // Streaks & Day stats
  const sortedDates = Object.keys(tradesByDate).sort();
  let maxWinStreak = 0;
  let currentWinStreak = 0;
  let maxLossStreak = 0;
  let currentLossStreak = 0;
  let totalTradingDays = sortedDates.length;
  let winningDaysCount = 0;
  let totalTradesCount = 0;

  for (const dateKey of sortedDates) {
    const day = tradesByDate[dateKey];
    totalTradesCount += day.count;

    if (day.pnl > 0.01) {
      winningDaysCount++;
      currentWinStreak++;
      currentLossStreak = 0;
      if (currentWinStreak > maxWinStreak) maxWinStreak = currentWinStreak;
    } else if (day.pnl < -0.01) {
      currentLossStreak++;
      currentWinStreak = 0;
      if (currentLossStreak > maxLossStreak) maxLossStreak = currentLossStreak;
    } else {
      currentWinStreak = 0;
      currentLossStreak = 0;
    }
  }

  const profitableDaysPercent = totalTradingDays > 0 ? (winningDaysCount / totalTradingDays) * 100 : 0;
  const avgTradesPerDay = totalTradingDays > 0 ? totalTradesCount / totalTradingDays : 0;

  return {
    bestMonth,
    worstMonth,
    bestWeek,
    worstWeek,
    winStreak: maxWinStreak,
    lossStreak: maxLossStreak,
    profitableDaysPercent,
    winningDaysCount,
    totalTradingDays,
    avgTradesPerDay,
  };
}
