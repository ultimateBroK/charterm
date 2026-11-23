import type { Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { parseDateMs } from "@/lib/desk/behavioral-bias-engine";
import { toDateKey } from "@/lib/mt5/calendar-calc";

/** Vietnam display timezone offset (Asia/Ho_Chi_Minh = fixed UTC+7, no DST). */
export const JOURNAL_DISPLAY_OFFSET_HOURS = 7;

/**
 * Formats an MT5 trade timestamp (broker server time, ISO UTC, or epoch) into HH:mm in UTC+7.
 */
export function formatJournalShortTime(
  tsStr: string | undefined,
  serverOffsetHours?: number,
  displayOffsetHours = JOURNAL_DISPLAY_OFFSET_HOURS
): string {
  if (!tsStr) return "—";
  const ms = parseDateMs(tsStr, serverOffsetHours);
  if (!ms) return tsStr.slice(11, 16) || "—";
  const d = new Date(ms + displayOffsetHours * 3600 * 1000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Returns the primary timestamp string for a trade (closeTime for closed trades, openTime for open).
 */
export function getJournalTradeTimeStr(trade: Mt5HistoryTrade | Mt5Position): string | undefined {
  return ("closeTime" in trade && trade.closeTime) ? trade.closeTime : trade.openTime;
}

/**
 * Computes YYYY-MM-DD date key in UTC+7 so day headers and calendar cells match displayed row times.
 */
export function getJournalTradeDateKey(
  trade: Mt5HistoryTrade | Mt5Position,
  serverOffsetHours?: number,
  displayOffsetHours = JOURNAL_DISPLAY_OFFSET_HOURS
): string {
  const tsStr = getJournalTradeTimeStr(trade);
  const ms = parseDateMs(tsStr, serverOffsetHours);
  if (!ms) return "unknown";
  return toDateKey(new Date(ms), displayOffsetHours);
}

/**
 * Formats a YYYY-MM-DD date key into a compact weekday + DD/MM label.
 */
export function formatJournalDayGroupLabel(dateKey: string, isVi: boolean): string {
  if (dateKey === "unknown") return isVi ? "Chưa rõ ngày" : "Unknown date";
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayNamesVi = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  const dayNamesEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const wd = dt.getUTCDay();
  const dd = String(d).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return `${isVi ? dayNamesVi[wd] : dayNamesEn[wd]} ${dd}/${mm}`;
}
