import {
  getSymbolProfile,
  getSymbolMarketStatus,
  getSymbolWeeklySchedule,
  getSymbolUpcomingHolidays,
} from "@/lib/forex/market-schedule";
import { resolveForexSymbol } from "@/lib/forex/instruments";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const rawSymbol = url.searchParams.get("symbol") || "XAUUSD";
    const symbol = resolveForexSymbol(rawSymbol) ?? rawSymbol.toUpperCase();

    const rawTz = url.searchParams.get("tz") || "utc7";
    const tz = (rawTz === "utc" || rawTz === "exchange" || rawTz === "utc7" ? rawTz : "utc7") as
      | "utc7"
      | "utc"
      | "exchange";

    const rawLocale = url.searchParams.get("locale") || "vi";
    const locale = (rawLocale === "en" ? "en" : "vi") as "vi" | "en";

    const now = new Date();
    const profile = getSymbolProfile(symbol);
    const status = getSymbolMarketStatus(symbol, now, locale);
    const weekly = getSymbolWeeklySchedule(symbol, tz, now);
    const holidays = getSymbolUpcomingHolidays(symbol, 6, now);

    return Response.json(
      {
        profile,
        status,
        weekly,
        holidays,
        fetchedAt: now.toISOString(),
      },
      {
        headers: {
          "Cache-Control": "private, max-age=15",
        },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Market schedule failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
