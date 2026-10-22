import { buildDeskCalendar, parseCalendarScope } from "@/lib/desk";
import { apiError } from "@/lib/api/response";
import { normalizeImpact, type CalendarImpact } from "@/lib/forex/calendar";

export async function GET(req: Request) {
  try {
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
    const sourceParam = url.searchParams.get("source")?.toLowerCase();
    const source =
      sourceParam === "fxempire" || sourceParam === "forexfactory"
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
    });
    return Response.json(data, {
      headers: {
        "Cache-Control": bypassCache
          ? "no-store, no-cache, must-revalidate"
          : "private, max-age=60",
      },
    });
  } catch (err: any) {
    const message = err instanceof Error ? err.message : "Calendar failed";
    return apiError(message, "UPSTREAM", 502);
  }
}
