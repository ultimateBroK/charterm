/**
 * News blackout window for auto-dispatch.
 *
 * A signal fired ±N minutes around a high-impact calendar release has no
 * edge — spreads widen and the setup gets run over by the release. The
 * dispatcher skips pairs whose currencies have an event inside the window.
 * Fail-open: no events / calendar error → nothing suppressed.
 */
import { currenciesForSymbol as baseCurrencies } from "@/lib/forex/calendar/map-currency";

export type NewsEventLite = {
  title: string;
  currency: string;
  impact: string; // high | medium | low
  at: string;
};

/** Indices have no base/quote — map them to their dominant currency. */
const INDEX_CURRENCY: Record<string, string> = {
  US30: "USD",
  US500: "USD",
  NAS100: "USD",
  GER40: "EUR",
  DAX: "EUR",
  UK100: "GBP",
  JPN225: "JPY",
  NIKKEI: "JPY",
};

/** Currencies whose news typically moves this symbol (indices included).
 * Works on broker-suffixed symbols (XAUUSD.x) too — the base function's
 * XAUUSD special-case breaks once the suffix is stripped into "XAUUSDX". */
export function currenciesForPair(symbol: string): string[] {
  // Keep digits — index keys contain them (US30, JPN225, NAS100…)
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  // Metals / oil / crypto bases respond primarily to USD events
  if (
    clean.startsWith("XAU") ||
    clean.startsWith("XAG") ||
    clean.startsWith("XTI") ||
    clean.startsWith("XBR") ||
    clean.startsWith("BTC") ||
    clean.startsWith("ETH")
  ) {
    return ["USD"];
  }
  for (const [k, v] of Object.entries(INDEX_CURRENCY)) {
    if (clean.includes(k)) return [v];
  }
  if (clean.length >= 6) return [clean.slice(0, 3), clean.slice(3, 6)];
  return baseCurrencies(symbol);
}

export type NewsSuppression = {
  suppressed: boolean;
  event?: NewsEventLite;
  /** signed minutes from `now` to the event (negative = event already passed) */
  minutesTo?: number;
};

export function isNewsSuppressed(
  events: NewsEventLite[],
  currencies: string[],
  now: number,
  windowMin = 45,
): NewsSuppression {
  const currs = new Set(currencies);
  for (const e of events) {
    if (e.impact !== "high") continue;
    if (!currs.has(e.currency)) continue;
    const t = new Date(e.at).getTime();
    if (isNaN(t)) continue;
    const diffMin = Math.round((t - now) / 60_000);
    if (Math.abs(diffMin) <= windowMin) {
      return { suppressed: true, event: e, minutesTo: diffMin };
    }
  }
  return { suppressed: false };
}
