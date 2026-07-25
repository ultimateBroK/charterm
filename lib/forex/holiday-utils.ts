/**
 * Weekend & holiday detection for forex trading calendar.
 *
 * Forex markets are closed on weekends (Sat/Sun UTC) and major holidays.
 * Crypto (BTC, ETH) trades 24/7 — holiday detection only applies to
 * traditional forex/metals/indices.
 */

/** Major forex market holidays (US + UK bank holidays) — date-only (UTC) */
const FOREX_HOLIDAYS: ReadonlySet<string> = new Set([
  // US Holidays (CME/NYSE closed)
  "2026-01-01", // New Year's Day
  "2026-01-19", // Martin Luther King Jr. Day
  "2026-02-16", // Presidents' Day
  "2026-04-03", // Good Friday
  "2026-05-25", // Memorial Day
  "2026-06-19", // Juneteenth
  "2026-07-03", // Independence Day (observed)
  "2026-09-07", // Labor Day
  "2026-11-26", // Thanksgiving
  "2026-12-25", // Christmas Day

  // UK Holidays (LSE closed)
  "2026-04-06", // Easter Monday
  "2026-05-04", // Early May Bank Holiday
  "2026-05-25", // Spring Bank Holiday
  "2026-08-31", // Summer Bank Holiday
  "2026-12-28", // Boxing Day (observed)

  // 2027 US
  "2027-01-01", // New Year's Day
  "2027-01-18", // MLK Day
  "2027-02-15", // Presidents' Day
  "2027-03-26", // Good Friday
  "2027-05-31", // Memorial Day
  "2027-06-18", // Juneteenth (observed)
  "2027-07-05", // Independence Day (observed)
  "2027-09-06", // Labor Day
  "2027-11-25", // Thanksgiving
  "2027-12-24", // Christmas (observed)

  // 2027 UK
  "2027-03-29", // Easter Monday
  "2027-05-03", // Early May Bank Holiday
  "2027-05-31", // Spring Bank Holiday
  "2027-08-30", // Summer Bank Holiday
  "2027-12-27", // Christmas (observed)
  "2027-12-28", // Boxing Day
]);

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** True if date falls on Saturday or Sunday (UTC) */
export function isWeekend(date: Date = new Date()): boolean {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

/** True if date is a major forex holiday */
export function isForexHoliday(date: Date = new Date()): boolean {
  return FOREX_HOLIDAYS.has(dateKey(date));
}

/** True if market is closed — weekend OR holiday */
export function isMarketClosed(date: Date = new Date()): boolean {
  return isWeekend(date) || isForexHoliday(date);
}

/** Human-readable reason if market is closed, or null */
export function marketClosedReason(date: Date = new Date()): string | null {
  if (isForexHoliday(date)) {
    const d = dateKey(date);
    return `Holiday (${d})`;
  }
  if (isWeekend(date)) {
    const day = date.getUTCDay();
    return day === 0 ? "Sunday — market closed" : "Saturday — market closed";
  }
  return null;
}
