import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  ICT_MACROS,
  isInWindow,
  utcMinuteOfDay,
  windowMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import {
  isInEtWindow,
  nyMinuteOfDay,
  SILVER_BULLET_WINDOWS,
} from "@/lib/forex/sessions/silver-bullet";
import { minToHhMm, shiftMin } from "@/lib/forex/sessions/window-math";

import type { DeskCalendarEvent } from "./types";

export type CalendarEventSessionClassification = {
  sessions: string[];
  killzone: string | null;
  macro: string | null;
  silverBullet: string | null;
};

export type NewsSurpriseResult = {
  delta: number;
  formattedDelta: string;
  direction: "beat" | "miss" | "inline";
};

export type TimelineNewsPin = {
  id: string;
  utcMin: number;
  leftPct: number;
  highestImpact: "high" | "medium";
  events: DeskCalendarEvent[];
};

export type MinuteSnapshot = {
  utcMin: number;
  utcLabel: string;
  utc7Label: string;
  etLabel: string;
  activeSessions: string[];
  activeKillzones: string[];
  activeMacros: string[];
  activeSilverBullets: string[];
  liquidityPct: number;
  isOverlap: boolean;
  nearbyNews: DeskCalendarEvent[];
};

/**
 * Classify a calendar event timestamp into active Forex sessions, ICT killzone,
 * ICT precision macro, and Silver Bullet window.
 */
export function classifyCalendarEventSession(
  isoAt: string,
): CalendarEventSessionClassification | null {
  const parsed = Date.parse(isoAt);
  if (Number.isNaN(parsed)) return null;

  const d = new Date(parsed);
  const utcMin = utcMinuteOfDay(d);
  const nyMin = nyMinuteOfDay(d);

  const sessions = FOREX_SESSIONS.filter((w) => isInWindow(utcMin, w)).map(
    (w) => w.label,
  );
  const killzone =
    ICT_KILLZONES.find((w) => isInWindow(windowMinuteOfDay(d, w), w))?.label ??
    null;
  const macro =
    ICT_MACROS.find((w) => isInWindow(windowMinuteOfDay(d, w), w))?.label ??
    null;
  const silverBullet =
    SILVER_BULLET_WINDOWS.find((w) =>
      isInEtWindow(nyMin, w.startMinEt, w.endMinEt),
    )?.label ?? null;

  return {
    sessions,
    killzone,
    macro,
    silverBullet,
  };
}

type ParsedMetric = {
  rawValue: number;
  scaledValue: number;
  suffix: "%" | "K" | "M" | "B" | "";
};

function parseMetricWithSuffix(raw?: string): ParsedMetric | null {
  if (!raw?.trim()) return null;
  const cleaned = raw
    .trim()
    .replace(/,/g, "")
    .replace(/\s+/g, "")
    .replace(/^\$/, "");

  const match = /^([+-]?\d+(?:\.\d+)?)([%kmbKMB])?$/.exec(cleaned);
  if (!match) return null;

  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;

  const rawSuffix = match[2] ?? "";
  const upperSuffix = rawSuffix.toUpperCase() as "%" | "K" | "M" | "B" | "";
  const mult =
    upperSuffix === "K"
      ? 1e3
      : upperSuffix === "M"
        ? 1e6
        : upperSuffix === "B"
          ? 1e9
          : 1;

  return {
    rawValue: num,
    scaledValue: num * mult,
    suffix: upperSuffix,
  };
}

function formatScaledDelta(diff: number): { delta: number; formatted: string } {
  const abs = Math.abs(diff);
  let unit: "" | "K" | "M" | "B" = "";
  let div = 1;
  if (abs >= 1e9) {
    unit = "B";
    div = 1e9;
  } else if (abs >= 1e6) {
    unit = "M";
    div = 1e6;
  } else if (abs >= 1e3) {
    unit = "K";
    div = 1e3;
  }
  const delta = Number((diff / div).toFixed(2));
  const prefix = delta > 0 ? "+" : "";
  return {
    delta,
    formatted: `${prefix}${delta}${unit}`,
  };
}

/**
 * Compute numeric surprise delta between Actual and Forecast strings.
 */
export function computeNewsSurprise(
  actual?: string,
  forecast?: string,
): NewsSurpriseResult | null {
  const a = parseMetricWithSuffix(actual);
  const f = parseMetricWithSuffix(forecast);
  if (!a || !f) return null;

  const sameSuffix = a.suffix === f.suffix;
  if (sameSuffix) {
    const delta = Number((a.rawValue - f.rawValue).toFixed(2));
    const direction: NewsSurpriseResult["direction"] =
      delta > 0 ? "beat" : delta < 0 ? "miss" : "inline";
    const prefix = delta > 0 ? "+" : "";
    const normalizedDelta = Object.is(delta, -0) ? 0 : delta;
    return {
      delta: normalizedDelta,
      formattedDelta: `${prefix}${normalizedDelta}${a.suffix}`,
      direction,
    };
  }

  // Fallback when units differ (e.g. 1.1M vs 900K)
  if (a.suffix === "%" || f.suffix === "%") {
    const delta = Number((a.rawValue - f.rawValue).toFixed(2));
    const normalizedDelta = Object.is(delta, -0) ? 0 : delta;
    const direction: NewsSurpriseResult["direction"] =
      normalizedDelta > 0 ? "beat" : normalizedDelta < 0 ? "miss" : "inline";
    const prefix = normalizedDelta > 0 ? "+" : "";
    return {
      delta: normalizedDelta,
      formattedDelta: `${prefix}${normalizedDelta}%`,
      direction,
    };
  }

  const diff = a.scaledValue - f.scaledValue;
  const { delta, formatted } = formatScaledDelta(diff);
  const normalizedDelta = Object.is(delta, -0) ? 0 : delta;
  const direction: NewsSurpriseResult["direction"] =
    normalizedDelta > 0 ? "beat" : normalizedDelta < 0 ? "miss" : "inline";
  return {
    delta: normalizedDelta,
    formattedDelta: formatted,
    direction,
  };
}

function utcDateKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Filter same-UTC-day medium/high events and cluster consecutive releases within 12 minutes.
 */
export function buildTimelineNewsPins(
  events: DeskCalendarEvent[],
  referenceDate: Date,
): TimelineNewsPin[] {
  if (!events.length || Number.isNaN(referenceDate.getTime())) return [];

  const targetDay = utcDateKey(referenceDate);
  const items: Array<{ utcMin: number; event: DeskCalendarEvent }> = [];

  for (const ev of events) {
    if (ev.impact !== "high" && ev.impact !== "medium") continue;
    const ts = Date.parse(ev.at);
    if (Number.isNaN(ts)) continue;
    const d = new Date(ts);
    if (utcDateKey(d) !== targetDay) continue;
    items.push({
      utcMin: utcMinuteOfDay(d),
      event: ev,
    });
  }

  if (!items.length) return [];

  items.sort((a, b) => a.utcMin - b.utcMin);

  const pins: Array<TimelineNewsPin & { lastUtcMin: number }> = [];
  for (const item of items) {
    const prev = pins[pins.length - 1];
    if (prev && item.utcMin - prev.lastUtcMin <= 12) {
      prev.events.push(item.event);
      prev.lastUtcMin = item.utcMin;
      if (item.event.impact === "high") {
        prev.highestImpact = "high";
      }
    } else {
      pins.push({
        id: `pin-${targetDay}-${item.utcMin}-${pins.length}`,
        utcMin: item.utcMin,
        lastUtcMin: item.utcMin,
        leftPct: (item.utcMin / 1440) * 100,
        highestImpact: item.event.impact === "high" ? "high" : "medium",
        events: [item.event],
      });
    }
  }

  return pins.map(({ lastUtcMin: _ignored, ...pin }) => pin);
}

function cyclicDistanceForward(fromMin: number, toMin: number): number {
  return ((toMin - fromMin) % 1440 + 1440) % 1440;
}

function smoothWindowWeight(
  m: number,
  startMin: number,
  endMin: number,
  rampMin = 20,
): number {
  const duration = cyclicDistanceForward(startMin, endMin);
  if (duration <= 0) return 0;
  const elapsed = cyclicDistanceForward(startMin, m);
  // Outside [0, duration], check pre-open / post-close ramp tail
  if (elapsed > duration) {
    const untilStart = cyclicDistanceForward(m, startMin);
    const sinceEnd = cyclicDistanceForward(endMin, m);
    if (untilStart <= rampMin) {
      const t = 1 - untilStart / rampMin;
      return 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * t));
    }
    if (sinceEnd <= rampMin) {
      const t = 1 - sinceEnd / rampMin;
      return 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * t));
    }
    return 0;
  }
  if (elapsed < rampMin) {
    const t = elapsed / rampMin;
    return 0.5 + 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * t));
  }
  if (duration - elapsed < rampMin) {
    const t = (duration - elapsed) / rampMin;
    return 0.5 + 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * t));
  }
  return 1;
}

/**
 * Relative institutional FX volume density across 24 UTC hours (pure session overlap schedule)
 * with smooth cosine transition ramps at session open/close boundaries.
 */
export function sessionLiquidityAtMinute(utcMin: number): number {
  const m = ((Math.round(utcMin) % 1440) + 1440) % 1440;
  let score = 0.14;
  // Sydney 21:00 - 06:00
  score += 0.14 * smoothWindowWeight(m, 21 * 60, 6 * 60, 20);
  // Tokyo 00:00 - 09:00
  score += 0.22 * smoothWindowWeight(m, 0, 9 * 60, 20);
  // London 07:00 - 16:00
  score += 0.36 * smoothWindowWeight(m, 7 * 60, 16 * 60, 22);
  // New York 13:00 - 22:00
  score += 0.34 * smoothWindowWeight(m, 13 * 60, 22 * 60, 22);
  // Peak London + NY Interbank Overlap 13:00 - 16:00 UTC
  score += 0.22 * smoothWindowWeight(m, 13 * 60, 16 * 60, 18);
  return Math.min(1, score);
}

/**
 * Inspect active ICT state, liquidity density, clocks, and nearby news at any UTC minute of day.
 */
export function inspectMinuteSnapshot(
  utcMin: number,
  baseDate: Date,
  events: DeskCalendarEvent[] = [],
): MinuteSnapshot {
  const clamped = Math.round(Math.min(1439, Math.max(0, utcMin)));
  const safeBase = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;
  const syntheticDate = new Date(
    Date.UTC(
      safeBase.getUTCFullYear(),
      safeBase.getUTCMonth(),
      safeBase.getUTCDate(),
      Math.floor(clamped / 60),
      clamped % 60,
      0,
      0,
    ),
  );

  const nyMin = nyMinuteOfDay(syntheticDate);

  const activeSessions = FOREX_SESSIONS.filter((w) =>
    isInWindow(clamped, w),
  ).map((w) => w.label);
  const activeKillzones = ICT_KILLZONES.filter((w) =>
    isInWindow(windowMinuteOfDay(syntheticDate, w), w),
  ).map((w) => w.label);
  const activeMacros = ICT_MACROS.filter((w) =>
    isInWindow(windowMinuteOfDay(syntheticDate, w), w),
  ).map((w) => w.label);
  const activeSilverBullets = SILVER_BULLET_WINDOWS.filter((w) =>
    isInEtWindow(nyMin, w.startMinEt, w.endMinEt),
  ).map((w) => w.label);

  const targetDay = utcDateKey(syntheticDate);
  const nearbyNews = events.filter((ev) => {
    if (ev.impact !== "high" && ev.impact !== "medium") return false;
    const ts = Date.parse(ev.at);
    if (Number.isNaN(ts)) return false;
    const d = new Date(ts);
    if (utcDateKey(d) !== targetDay) return false;
    return Math.abs(utcMinuteOfDay(d) - clamped) <= 15;
  });

  return {
    utcMin: clamped,
    utcLabel: minToHhMm(clamped),
    utc7Label: minToHhMm(shiftMin(clamped, 7)),
    etLabel: minToHhMm(nyMin),
    activeSessions,
    activeKillzones,
    activeMacros,
    activeSilverBullets,
    liquidityPct: Math.round(sessionLiquidityAtMinute(clamped) * 100),
    isOverlap:
      activeSessions.includes("London") && activeSessions.includes("New York"),
    nearbyNews,
  };
}
