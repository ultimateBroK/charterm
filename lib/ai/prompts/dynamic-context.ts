/**
 * Dynamic system-prompt context builder (server-side).
 *
 * Everything that varies per chat request lives here: current date/time in
 * UTC & UTC+7, MT5 server time with DST detection (EET/EEST), market status,
 * live price snapshot, killzone/news lines and the client-supplied system.
 * The static SYSTEM_PROMPT stays untouched in front — prompt caching friendly.
 *
 * Pure function of `now` (plus optional extras) — unit-testable.
 */
import { getMarketStatusInfo } from "@/lib/forex/holiday-utils";

export type DynamicContextExtras = {
  /** Optional live price-action snapshot (from buildLivePriceSnapshot) */
  priceSnapshot?: string;
  /** Optional active killzone line (e.g. "🕐 Killzone đang hoạt động: London KZ") */
  killzonesLine?: string;
  /** Optional high-impact news line (e.g. "⚠️ Tin sắp ra: NFP 19:30 UTC+7") */
  newsLine?: string;
  /** Client-supplied system string appended at the very end */
  clientSystem?: string;
};

/** Last Sunday of a month (0-based month index), UTC. */
function lastSundayOf(year: number, monthIndex: number): Date {
  const d = new Date(Date.UTC(year, monthIndex + 1, 1)); // 1st of next month
  d.setUTCDate(0); // last day of target month
  d.setUTCDate(d.getUTCDate() - d.getUTCDay()); // back to last Sunday
  return d;
}

function fmtParts(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("day")}/${get("month")}/${get("year")}`, time: `${get("hour")}:${get("minute")}` };
}

export function buildDynamicContext(
  now: Date,
  extras: DynamicContextExtras = {},
): string {
  const utc = fmtParts(now, "UTC");
  const utc7 = fmtParts(now, "Asia/Ho_Chi_Minh");

  // MT5 brokers follow EET/EEST: DST (last Sun Mar → last Sun Oct) = UTC+2,
  // non-DST = UTC+3. Detect by calendar, not by host TZ.
  const utcYear = now.getUTCFullYear();
  const dstStart = lastSundayOf(utcYear, 2); // last Sun March
  const dstEnd = lastSundayOf(utcYear, 9); // last Sun October
  const isSummer = now >= dstStart && now < dstEnd;
  const offsetHours = isSummer ? 2 : 3;
  const label = isSummer
    ? "UTC+2 (Mùa hè / DST)"
    : "UTC+3 (Mùa đông / non-DST)";
  const mt5Parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: isSummer ? "Europe/Helsinki" : "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => mt5Parts.find((p) => p.type === t)?.value ?? "";
  const mt5DateStr = `${get("day")}/${get("month")}/${get("year")}`;
  const mt5Time = `${get("hour")}:${get("minute")}`;

  const market = getMarketStatusInfo(now);

  return [
    `Thời điểm hiện tại: ${utc.date} ${utc.time} UTC (${utc7.date} ${utc7.time} UTC+7) [${market.dayOfWeekVN}]. Đơn vị ngày hiển thị chuẩn: DD/MM/YYYY.`,
    `Giờ MT5 server hiện tại: ${mt5DateStr} ${mt5Time} ${label}. Để đổi MT5 → UTC: trừ ${offsetHours}h. Để đổi MT5 → UTC+7: cộng ${7 - offsetHours}h.`,
    market.summaryPromptText,
    extras.killzonesLine,
    extras.newsLine,
    extras.priceSnapshot,
    extras.clientSystem ? `\n\n${extras.clientSystem}` : "",
  ]
    .filter((s) => s != null && s.trim().length > 0)
    .join("\n\n");
}
