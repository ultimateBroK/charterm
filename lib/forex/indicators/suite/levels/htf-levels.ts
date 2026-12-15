import type { SuiteBar } from "../types";
import { getBarTime, getVnDayId, getVnWeekId } from "../types";

export type HtfLevels = {
  pdh?: number;
  pdl?: number;
  d2High?: number;
  d2Low?: number;
  pwh?: number;
  pwl?: number;
};

export type HtfLevelsOptions = {
  /** Canonical Daily (D1) bars so PDH/PDL, 2D H/L, and PWH/PWL stay identical across M1..H4. */
  htfBars?: SuiteBar[];
};

function bucketDayAndWeek(
  bars: SuiteBar[],
  maxDayId?: number,
  maxWeekId?: number,
) {
  type Bucket = { key: number; high: number; low: number };
  const days = new Map<number, Bucket>();
  const weeks = new Map<number, Bucket>();

  for (let i = 0; i < bars.length; i++) {
    const c = bars[i]!;
    const t = getBarTime(c);
    const dayKey = getVnDayId(t);
    const weekKey = getVnWeekId(t);

    if (maxDayId === undefined || dayKey <= maxDayId) {
      const d = days.get(dayKey);
      if (!d) days.set(dayKey, { key: dayKey, high: c.high, low: c.low });
      else {
        d.high = Math.max(d.high, c.high);
        d.low = Math.min(d.low, c.low);
      }
    }

    if (maxWeekId === undefined || weekKey <= maxWeekId) {
      const w = weeks.get(weekKey);
      if (!w) weeks.set(weekKey, { key: weekKey, high: c.high, low: c.low });
      else {
        w.high = Math.max(w.high, c.high);
        w.low = Math.min(w.low, c.low);
      }
    }
  }

  return {
    sortedDays: [...days.values()].sort((a, b) => a.key - b.key),
    sortedWeeks: [...weeks.values()].sort((a, b) => a.key - b.key),
  };
}

/**
 * Port of Higher Timeframe Key Levels (indicator.pine lines 767-804)
 * PDH/PDL (Previous Day High/Low), 2D High/Low, PWH/PWL (Previous Week High/Low)
 */
export function computeHtfLevels(
  candles: SuiteBar[],
  options?: HtfLevelsOptions,
): HtfLevels {
  const n = candles.length;
  if (n === 0) return {};

  const lastBarTime = getBarTime(candles[n - 1]!);
  const curDayKey = getVnDayId(lastBarTime);
  const curWeekKey = getVnWeekId(lastBarTime);

  const sourceBars =
    options?.htfBars && options.htfBars.length > 0 ? options.htfBars : candles;

  const { sortedDays, sortedWeeks } = bucketDayAndWeek(
    sourceBars,
    curDayKey,
    curWeekKey,
  );

  const completedDays = sortedDays.filter((d) => d.key < curDayKey);
  const completedWeeks = sortedWeeks.filter((w) => w.key < curWeekKey);

  const prevDay =
    completedDays.length > 0
      ? completedDays[completedDays.length - 1]
      : sortedDays[sortedDays.length - 1];
  const twoDayAgo =
    completedDays.length > 1 ? completedDays[completedDays.length - 2] : undefined;
  const prevWeek =
    completedWeeks.length > 0
      ? completedWeeks[completedWeeks.length - 1]
      : undefined;

  return {
    pdh: prevDay ? Number(prevDay.high.toFixed(5)) : undefined,
    pdl: prevDay ? Number(prevDay.low.toFixed(5)) : undefined,
    d2High: twoDayAgo ? Number(twoDayAgo.high.toFixed(5)) : undefined,
    d2Low: twoDayAgo ? Number(twoDayAgo.low.toFixed(5)) : undefined,
    pwh: prevWeek ? Number(prevWeek.high.toFixed(5)) : undefined,
    pwl: prevWeek ? Number(prevWeek.low.toFixed(5)) : undefined,
  };
}
