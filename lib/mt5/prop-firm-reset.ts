import type { Mt5HistoryTrade } from "./types";
import type { RiskFirmId, PropFirmAccountModel } from "./risk-calc-types";

export type PropFirmResetBaseMode =
  | "higher_of_balance_equity"      // Goat & The5ers: max(balance, equity) at reset
  | "starting_balance_minus_fixed_cap" // FTMO & E8: starting balance minus % of initial capital
  | "midnight_balance_minus_fixed_cap"; // Legacy

export type PropFirmResetConfig = {
  firmId: RiskFirmId;
  name: string;
  timezone: string; // IANA timezone e.g. "America/New_York", "Europe/Prague", "Europe/Athens"
  resetHour: number; // 24h format in target timezone
  resetMinute: number;
  baseMode: PropFirmResetBaseMode;
  ruleExplanationVi: string;
  ruleExplanationEn: string;
};

export const PROP_FIRM_RESET_CONFIGS: Record<RiskFirmId, PropFirmResetConfig> = {
  propr: {
    firmId: "propr",
    name: "Propr",
    timezone: "UTC",
    resetHour: 0,
    resetMinute: 0,
    baseMode: "starting_balance_minus_fixed_cap",
    ruleExplanationVi: "Propr: Mốc ngày tính từ Balance lúc 00:00 UTC (07:00 VN). Ngưỡng Daily DD tính theo equity realtime.",
    ruleExplanationEn: "Propr: Daily loss resets at 00:00 UTC from start-of-day balance, monitored continuously against equity.",
  },
  goat: {
    firmId: "goat",
    name: "Goat Funded Trader",
    timezone: "America/New_York",
    resetHour: 17,
    resetMinute: 0,
    baseMode: "higher_of_balance_equity",
    ruleExplanationVi: "Goat: Lấy giá trị cao hơn giữa Balance và Equity lúc 17:00 EST. Ngưỡng DD trừ 5% từ điểm xuất phát ngày.",
    ruleExplanationEn: "Goat: Higher of Balance and Equity at 17:00 EST. Daily DD is subtracted from day starting capital.",
  },
  ftmo: {
    firmId: "ftmo",
    name: "FTMO",
    timezone: "Europe/Prague",
    resetHour: 0,
    resetMinute: 0,
    baseMode: "starting_balance_minus_fixed_cap",
    ruleExplanationVi: "FTMO: Balance lúc 00:00 CE(S)T trừ đi % vốn gốc ban đầu (fixed dollar amount).",
    ruleExplanationEn: "FTMO: Midnight Balance at 00:00 CE(S)T minus fixed cap from initial capital.",
  },
  the5ers: {
    firmId: "the5ers",
    name: "The 5%ers",
    timezone: "Europe/Athens",
    resetHour: 0,
    resetMinute: 0,
    baseMode: "higher_of_balance_equity",
    ruleExplanationVi: "The5ers: Lấy giá trị cao hơn giữa Balance và Equity lúc 00:00 server EET. Ngưỡng DD trừ 5% (hoặc 4%) từ điểm xuất phát ngày.",
    ruleExplanationEn: "The5ers: Higher of Balance and Equity at 00:00 server EET. Daily DD is subtracted from day starting capital.",
  },
  e8: {
    firmId: "e8",
    name: "E8 Markets",
    timezone: "Europe/Athens",
    resetHour: 0,
    resetMinute: 0,
    baseMode: "starting_balance_minus_fixed_cap",
    ruleExplanationVi: "E8 Markets: Balance lúc 00:00 giờ server UTC+3/UTC+2 trừ đi % vốn gốc ban đầu.",
    ruleExplanationEn: "E8 Markets: Midnight Balance at 00:00 server UTC+3/UTC+2 minus fixed cap from initial capital.",
  },
  custom: {
    firmId: "custom",
    name: "Custom",
    timezone: "America/New_York",
    resetHour: 17,
    resetMinute: 0,
    baseMode: "higher_of_balance_equity",
    ruleExplanationVi: "Custom: Chu kỳ reset 17:00 New York.",
    ruleExplanationEn: "Custom: 17:00 New York reset cycle.",
  },
};

export type PropFirmResetInfo = {
  firmId: RiskFirmId;
  timezone: string;
  resetHour: number;
  resetMinute: number;
  lastResetTime: string; // ISO string (UTC)
  nextResetTime: string; // ISO string (UTC)
  timeUntilResetMs: number;
  countdownFormatted: string; // e.g. "4h 23m"
  resetTimeFormatted: string; // e.g. "17:00 EST (05:00 VN)" or "17:00 EDT (04:00 VN)"
  resetTimeLocalFormatted: string; // e.g. "05:00 GMT+7" or "04:00 GMT+7"
  isDstActive: boolean;
  timezoneLabel: string; // e.g. "EDT", "EST", "CEST", "CET", "UTC+3"
  ruleExplanationVi: string;
  ruleExplanationEn: string;
};

export type ZonedDateParts = {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
};

/**
 * Extract date/time parts in a given IANA timezone.
 */
export function getZonedParts(date: Date, timeZone: string): ZonedDateParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );

  return {
    year: parseInt(parts.year, 10),
    month: parseInt(parts.month, 10),
    day: parseInt(parts.day, 10),
    hour: parseInt(parts.hour, 10),
    minute: parseInt(parts.minute, 10),
    second: parseInt(parts.second, 10),
  };
}

/**
 * Convert local year/month/day/hour/minute/second in timeZone into exact UTC milliseconds.
 */
export function zonedDateTimeToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string
): number {
  let utcEstimate = Date.UTC(year, month - 1, day, hour, minute, second);
  const zoned = getZonedParts(new Date(utcEstimate), timeZone);
  const zonedMs = Date.UTC(
    zoned.year,
    zoned.month - 1,
    zoned.day,
    zoned.hour,
    zoned.minute,
    zoned.second
  );
  const offsetMs = zonedMs - utcEstimate;
  let candidate = utcEstimate - offsetMs;

  for (let i = 0; i < 3; i++) {
    const verifyZoned = getZonedParts(new Date(candidate), timeZone);
    const verifyZonedMs = Date.UTC(
      verifyZoned.year,
      verifyZoned.month - 1,
      verifyZoned.day,
      verifyZoned.hour,
      verifyZoned.minute,
      verifyZoned.second
    );
    const verifyTargetMs = Date.UTC(year, month - 1, day, hour, minute, second);
    const diff = verifyTargetMs - verifyZonedMs;
    if (diff === 0) break;
    candidate += diff;
  }
  return candidate;
}

/**
 * Returns the timezone offset in minutes for a given date in timeZone.
 */
export function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const parts = getZonedParts(date, timeZone);
  const localMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return Math.round((localMs - date.getTime()) / 60000);
}

/**
 * Determine if Daylight Saving Time (DST) is active for the given date in timeZone.
 */
export function isDst(date: Date, timeZone: string): boolean {
  const year = date.getUTCFullYear();
  const janOffset = getTimeZoneOffsetMinutes(new Date(Date.UTC(year, 0, 15)), timeZone);
  const julOffset = getTimeZoneOffsetMinutes(new Date(Date.UTC(year, 6, 15)), timeZone);
  const currentOffset = getTimeZoneOffsetMinutes(date, timeZone);
  const minOffset = Math.min(janOffset, julOffset);
  const maxOffset = Math.max(janOffset, julOffset);
  if (minOffset === maxOffset) return false;
  return currentOffset === maxOffset;
}

/**
 * Parse any trade timestamp (string, number, or Date) into a valid UTC Date object.
 *
 * MT5 broker server time runs on standard MetaQuotes Forex time (EET/EEST = America/New_York + 7h)
 * and returns datetime strings without timezone info (e.g. "2026-10-28T23:00:06" or "2026.10.28 23:00:06").
 * For bare local datetime strings, subtracting 7 hours yields the exact local datetime in America/New_York,
 * which is then converted into exact UTC milliseconds via zonedDateTimeToUtcMs.
 */
export function parseTradeDate(
  tradeTime?: string | number | Date | null,
  serverOffsetHours?: number
): Date | null {
  if (tradeTime == null) return null;
  if (tradeTime instanceof Date) {
    return isNaN(tradeTime.getTime()) ? null : tradeTime;
  }
  if (typeof tradeTime === "number") {
    if (isNaN(tradeTime) || tradeTime <= 0) return null;
    return new Date(tradeTime < 1e11 ? tradeTime * 1000 : tradeTime);
  }
  const trimmed = String(tradeTime).trim();
  if (!trimmed) return null;

  if (/^\d{9,13}$/.test(trimmed)) {
    const val = Number(trimmed);
    return new Date(val < 1e11 ? val * 1000 : val);
  }

  if (/[zZ]$/.test(trimmed) || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  }

  const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match;
    const rawServerMs = Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss);
    if (typeof serverOffsetHours === "number" && Number.isFinite(serverOffsetHours)) {
      return new Date(rawServerMs - serverOffsetHours * 3600 * 1000);
    }
    // MT5 broker server time runs on standard MetaQuotes Forex time (EET/EEST = America/New_York + 7h).
    // Subtracting 7 hours yields the exact local date/time in America/New_York.
    const nyDate = new Date(rawServerMs - 7 * 3600 * 1000);
    const nyMs = zonedDateTimeToUtcMs(
      nyDate.getUTCFullYear(),
      nyDate.getUTCMonth() + 1,
      nyDate.getUTCDate(),
      nyDate.getUTCHours(),
      nyDate.getUTCMinutes(),
      nyDate.getUTCSeconds(),
      "America/New_York"
    );
    return new Date(nyMs);
  }

  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Computes exact last reset time, next reset time, countdown, and localization for a prop firm.
 */
export function getPropFirmResetTimes(
  firm: RiskFirmId,
  model?: PropFirmAccountModel,
  now: Date = new Date()
): PropFirmResetInfo {
  const config = PROP_FIRM_RESET_CONFIGS[firm] || PROP_FIRM_RESET_CONFIGS.goat;
  const { timezone, resetHour, resetMinute } = config;

  const nowMs = now.getTime();
  const parts = getZonedParts(now, timezone);

  const todayResetMs = zonedDateTimeToUtcMs(
    parts.year,
    parts.month,
    parts.day,
    resetHour,
    resetMinute,
    0,
    timezone
  );

  let lastResetMs: number;
  let nextResetMs: number;

  if (nowMs >= todayResetMs) {
    lastResetMs = todayResetMs;
    const tomorrow = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1, 12, 0, 0));
    const nextParts = getZonedParts(tomorrow, timezone);
    nextResetMs = zonedDateTimeToUtcMs(
      nextParts.year,
      nextParts.month,
      nextParts.day,
      resetHour,
      resetMinute,
      0,
      timezone
    );
  } else {
    nextResetMs = todayResetMs;
    const yesterday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day - 1, 12, 0, 0));
    const prevParts = getZonedParts(yesterday, timezone);
    lastResetMs = zonedDateTimeToUtcMs(
      prevParts.year,
      prevParts.month,
      prevParts.day,
      resetHour,
      resetMinute,
      0,
      timezone
    );
  }

  const timeUntilResetMs = Math.max(0, nextResetMs - nowMs);
  const totalMinutes = Math.floor(timeUntilResetMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const countdownFormatted = `${hours}h ${minutes}m`;

  const dst = isDst(now, timezone);

  let tzLabel = "";
  if (firm === "propr") {
    tzLabel = "UTC";
  } else if (firm === "goat" || firm === "custom") {
    tzLabel = dst ? "EDT" : "EST";
  } else if (firm === "ftmo") {
    tzLabel = dst ? "CEST" : "CET";
  } else if (firm === "the5ers") {
    tzLabel = dst ? "EEST" : "EET";
  } else if (firm === "e8") {
    tzLabel = dst ? "UTC+3" : "UTC+2";
  }

  const vnParts = getZonedParts(new Date(nextResetMs), "Asia/Ho_Chi_Minh");
  const vnTimeStr = `${String(vnParts.hour).padStart(2, "0")}:${String(vnParts.minute).padStart(2, "0")}`;
  const resetTimeLocalFormatted = `${vnTimeStr} GMT+7`;

  const hhmm = `${String(resetHour).padStart(2, "0")}:${String(resetMinute).padStart(2, "0")}`;
  let resetTimeFormatted = "";
  if (firm === "propr") {
    resetTimeFormatted = `${hhmm} UTC (${vnTimeStr} VN)`;
  } else if (firm === "goat" || firm === "custom") {
    resetTimeFormatted = `${hhmm} ${tzLabel} (${vnTimeStr} VN)`;
  } else if (firm === "ftmo") {
    resetTimeFormatted = `${hhmm} ${tzLabel} (${vnTimeStr} VN)`;
  } else if (firm === "the5ers" || firm === "e8") {
    resetTimeFormatted = `${hhmm} server ${tzLabel} (${vnTimeStr} VN)`;
  }

  return {
    firmId: firm,
    timezone,
    resetHour,
    resetMinute,
    lastResetTime: new Date(lastResetMs).toISOString(),
    nextResetTime: new Date(nextResetMs).toISOString(),
    timeUntilResetMs,
    countdownFormatted,
    resetTimeFormatted,
    resetTimeLocalFormatted,
    isDstActive: dst,
    timezoneLabel: tzLabel,
    ruleExplanationVi: config.ruleExplanationVi,
    ruleExplanationEn: config.ruleExplanationEn,
  };
}

/**
 * Converts a trade timestamp into the prop firm's trading day cycle date (YYYY-MM-DD).
 * For Goat (17:00 EST/EDT reset), trades closed after 17:00 fall into the next calendar day cycle.
 * For midnight reset firms (FTMO, The5ers, E8), trades belong to the local date in the server timezone.
 */
export function getTradingDayKey(
  tradeTime: string | number | Date,
  firm: RiskFirmId,
  _model?: PropFirmAccountModel
): string {
  const d = parseTradeDate(tradeTime);
  if (!d) return "";
  const config = PROP_FIRM_RESET_CONFIGS[firm] || PROP_FIRM_RESET_CONFIGS.goat;
  const { timezone, resetHour, resetMinute } = config;
  const parts = getZonedParts(d, timezone);

  if (resetHour === 0 && resetMinute === 0) {
    const y = parts.year;
    const m = String(parts.month).padStart(2, "0");
    const day = String(parts.day).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  const tradeMinutes = parts.hour * 60 + parts.minute;
  const resetMinutes = resetHour * 60 + resetMinute;

  if (tradeMinutes >= resetMinutes) {
    const tomorrow = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1, 12, 0, 0));
    const nextParts = getZonedParts(tomorrow, timezone);
    const y = nextParts.year;
    const m = String(nextParts.month).padStart(2, "0");
    const day = String(nextParts.day).padStart(2, "0");
    return `${y}-${m}-${day}`;
  } else {
    const y = parts.year;
    const m = String(parts.month).padStart(2, "0");
    const day = String(parts.day).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
}

/**
 * Filters closed trades in MT5 history that closed on or after the last reset timestamp.
 * Sums profit + swap + commission to get the total realized PnL today.
 */
export function calculateClosedPnlSinceReset(
  history: Mt5HistoryTrade[] = [],
  lastResetMs: number
): {
  closedPnl: number;
  tradesCount: number;
  tradeTickets: number[];
} {
  let closedPnl = 0;
  let tradesCount = 0;
  const tradeTickets: number[] = [];

  for (const trade of history) {
    const closeDate = parseTradeDate(trade.closeTime);
    if (!closeDate) continue;
    const closeMs = closeDate.getTime();
    if (closeMs >= lastResetMs) {
      const pnl =
        (Number(trade.profit) || 0) +
        (Number(trade.swap) || 0) +
        (Number(trade.commission) || 0);
      closedPnl += pnl;
      tradesCount += 1;
      if (trade.ticket != null) {
        tradeTickets.push(Number(trade.ticket));
      }
    }
  }

  return {
    closedPnl: Number(closedPnl.toFixed(2)),
    tradesCount,
    tradeTickets,
  };
}
