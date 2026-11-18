import type { SuiteBar } from "../types";
import { getBarTime, getVnDayKey, getVnWeekKey } from "../types";

export type HtfLevels = {
  pdh?: number;
  pdl?: number;
  d2High?: number;
  d2Low?: number;
  pwh?: number;
  pwl?: number;
};

/**
 * Port of Higher Timeframe Key Levels (indicator.pine lines 767-804)
 * PDH/PDL (Previous Day High/Low), 2D High/Low, PWH/PWL (Previous Week High/Low)
 */
export function computeHtfLevels(candles: SuiteBar[]): HtfLevels {
  const n = candles.length;
  if (n === 0) return {};

  type DayBucket = { key: string; high: number; low: number };
  type WeekBucket = { key: string; high: number; low: number };

  const days: DayBucket[] = [];
  const weeks: WeekBucket[] = [];

  let curDay: DayBucket | null = null;
  let curWeek: WeekBucket | null = null;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const t = getBarTime(c);
    const dayKey = getVnDayKey(t);
    const weekKey = getVnWeekKey(t);

    if (!curDay || curDay.key !== dayKey) {
      if (curDay) days.push(curDay);
      curDay = { key: dayKey, high: c.high, low: c.low };
    } else {
      curDay.high = Math.max(curDay.high, c.high);
      curDay.low = Math.min(curDay.low, c.low);
    }

    if (!curWeek || curWeek.key !== weekKey) {
      if (curWeek) weeks.push(curWeek);
      curWeek = { key: weekKey, high: c.high, low: c.low };
    } else {
      curWeek.high = Math.max(curWeek.high, c.high);
      curWeek.low = Math.min(curWeek.low, c.low);
    }
  }

  const prevDay = days.length > 0 ? days[days.length - 1] : curDay;
  const twoDayAgo = days.length > 1 ? days[days.length - 2] : prevDay;
  const prevWeek = weeks.length > 0 ? weeks[weeks.length - 1] : curWeek;

  return {
    pdh: prevDay ? Number(prevDay.high.toFixed(5)) : undefined,
    pdl: prevDay ? Number(prevDay.low.toFixed(5)) : undefined,
    d2High: twoDayAgo ? Number(twoDayAgo.high.toFixed(5)) : undefined,
    d2Low: twoDayAgo ? Number(twoDayAgo.low.toFixed(5)) : undefined,
    pwh: prevWeek ? Number(prevWeek.high.toFixed(5)) : undefined,
    pwl: prevWeek ? Number(prevWeek.low.toFixed(5)) : undefined,
  };
}
