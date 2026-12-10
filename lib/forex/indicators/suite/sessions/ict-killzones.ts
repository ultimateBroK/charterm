import type { SuiteBar } from "../types";
import { getBarTime } from "../types";

export type AsiaRangeQuantile = "compressed" | "normal" | "expanded";

export type IctKillzone = {
  name: "Asia" | "London" | "NY AM" | "NY PM";
  startTime: number;
  endTime: number;
  high: number;
  low: number;
  range: number;
  /** Causal rolling 20-session Asia range regime: <= Q25 (compressed) vs >= Q75 (expanded). */
  asiaQuantile?: AsiaRangeQuantile;
  /** Causal percentile rank in [0, 100] relative to prior Asia sessions (max 20). */
  asiaPercentile?: number;
};
const nyFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "numeric",
  hour12: false,
});

const DAY_OFFSET_CACHE_MAX = 512;
const dayOffsetCache = new Map<number, number>();

function getNyTotalMinutes(tSec: number): number {
  const epochDay = Math.floor(tSec / 86400);
  let offsetMin = dayOffsetCache.get(epochDay);
  if (offsetMin === undefined) {
    const d = new Date(tSec * 1000);
    const parts = nyFormatter.formatToParts(d);
    let h = 0;
    let m = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]!;
      if (p.type === "hour") h = parseInt(p.value, 10);
      else if (p.type === "minute") m = parseInt(p.value, 10);
    }
    if (h === 24) h = 0;
    const nyMin = h * 60 + m;
    const utcMin = Math.floor((tSec % 86400) / 60);
    let diff = nyMin - utcMin;
    if (diff < -720) diff += 1440;
    if (diff > 720) diff -= 1440;
    offsetMin = diff;
    if (dayOffsetCache.size >= DAY_OFFSET_CACHE_MAX) {
      dayOffsetCache.clear();
    }
    dayOffsetCache.set(epochDay, offsetMin);
  }

  const utcDaySec = tSec % 86400;
  const utcTotalMin = Math.floor(utcDaySec / 60);
  let nyTotalMin = utcTotalMin + offsetMin;
  if (nyTotalMin < 0) nyTotalMin += 1440;
  else if (nyTotalMin >= 1440) nyTotalMin -= 1440;
  return nyTotalMin;
}

/**
 * Port of ICT Killzone Sessions Engine (indicator.pine lines 806-866)
 * Asia (20:00 - 00:00 NY), London (02:00 - 05:00 NY), NY AM (08:30 - 11:00 NY), NY PM (13:30 - 16:00 NY)
 */
export function computeIctKillzones(
  candles: SuiteBar[],
  options?: { maxSessions?: number },
): IctKillzone[] {
  const n = candles.length;
  if (n === 0) return [];

  const sessions: IctKillzone[] = [];
  let curKz: IctKillzone | null = null;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const t = getBarTime(c);
    const totalMin = getNyTotalMinutes(t);
    let activeName: IctKillzone["name"] | null = null;
    // Asia: 20:00 - 00:00 (1200 to 1440 min)
    if (totalMin >= 20 * 60 || totalMin < 0) {
      activeName = "Asia";
    }
    // London: 02:00 - 05:00 (120 to 300 min)
    else if (totalMin >= 2 * 60 && totalMin < 5 * 60) {
      activeName = "London";
    }
    // NY AM: 08:30 - 11:00 (510 to 660 min)
    else if (totalMin >= 8 * 60 + 30 && totalMin < 11 * 60) {
      activeName = "NY AM";
    }
    // NY PM: 13:30 - 16:00 (810 to 960 min)
    else if (totalMin >= 13 * 60 + 30 && totalMin < 16 * 60) {
      activeName = "NY PM";
    }

    if (activeName) {
      if (!curKz || curKz.name !== activeName || t - curKz.endTime > 3600 * 6) {
        if (curKz) sessions.push(curKz);
        curKz = {
          name: activeName,
          startTime: t,
          endTime: t,
          high: c.high,
          low: c.low,
          range: Math.round((c.high - c.low) * 1e5) / 1e5,
        };
      } else {
        curKz.endTime = t;
        curKz.high = Math.max(curKz.high, c.high);
        curKz.low = Math.min(curKz.low, c.low);
        curKz.range = Math.round((curKz.high - curKz.low) * 1e5) / 1e5;
      }
    } else {
      if (curKz) {
        sessions.push(curKz);
        curKz = null;
      }
    }
  }

  if (curKz) sessions.push(curKz);

  // Annotate each Asia session causally against up to 20 preceding Asia sessions (no lookahead)
  const priorAsiaRanges: number[] = [];
  for (const s of sessions) {
    if (s.name !== "Asia") continue;
    if (priorAsiaRanges.length >= 4 && Number.isFinite(s.range) && s.range > 0) {
      const window = priorAsiaRanges.slice(-20);
      let leqCount = 0;
      for (const r of window) {
        if (r <= s.range) leqCount += 1;
      }
      const ratio = leqCount / window.length;
      s.asiaPercentile = Math.round(ratio * 100);
      s.asiaQuantile =
        ratio <= 0.25 ? "compressed" : ratio >= 0.75 ? "expanded" : "normal";
    }
    if (Number.isFinite(s.range) && s.range > 0) {
      priorAsiaRanges.push(s.range);
    }
  }

  const maxSessions = Math.max(1, options?.maxSessions ?? 10);
  return sessions.slice(-maxSessions);
}
