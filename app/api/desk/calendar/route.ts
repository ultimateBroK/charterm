import { buildDeskCalendar, parseCalendarScope } from "@/lib/desk";
import { clampWeekOffset, normalizeImpact, type CalendarImpact } from "@/lib/forex/calendar";
import { createApiHandler } from "@/lib/api/handler";

export const GET = createApiHandler({
  handler: async (_input, req) => {
    const url = new URL(req.url);
    const scope = parseCalendarScope(url.searchParams.get("scope"));
    const currenciesRaw = url.searchParams.get("currencies");
    const currencies = currenciesRaw
      ? currenciesRaw
          .split(/[,;\s]+/)
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean)
      : undefined;
    const impactRaw = (
      url.searchParams.get("minImpact") || url.searchParams.get("impact")
    )?.toLowerCase();
    let minImpact: CalendarImpact | undefined = undefined;
    if (impactRaw) {
      const normalized = normalizeImpact(impactRaw);
      if (
        normalized === "high" ||
        normalized === "medium" ||
        normalized === "low" ||
        normalized === "holiday"
      ) {
        minImpact = normalized;
      }
    }
    const limitRaw = url.searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : undefined;
    const weekOffsetRaw = url.searchParams.get("weekOffset");
    const weekOffset = weekOffsetRaw != null ? clampWeekOffset(Number(weekOffsetRaw)) : 0;
    const sourceParam = url.searchParams.get("source")?.toLowerCase();
    const source =
      sourceParam === "tradingview" ||
      sourceParam === "biquote" ||
      sourceParam === "fxempire"
        ? sourceParam
        : undefined;
    const refreshParam = url.searchParams.get("refresh")?.toLowerCase();
    const bypassParam = url.searchParams.get("bypassCache")?.toLowerCase();
    const bypassCache =
      refreshParam === "true" ||
      refreshParam === "1" ||
      bypassParam === "true" ||
      bypassParam === "1";

    const data = await buildDeskCalendar({
      scope,
      currencies,
      minImpact,
      limit: Number.isFinite(limit) ? limit : undefined,
      source,
      bypassCache,
      weekOffset,
    });
    return Response.json(data, {
      headers: {
        "Cache-Control": bypassCache
          ? "no-store, no-cache, must-revalidate"
          : "private, max-age=60",
      },
    });
  },
});
