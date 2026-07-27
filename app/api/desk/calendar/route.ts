import { buildDeskCalendar, parseCalendarScope } from "@/lib/desk";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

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
    const limitRaw = url.searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : undefined;
    const sourceParam = url.searchParams.get("source")?.toLowerCase();
    const source =
      sourceParam === "fxempire" || sourceParam === "forexfactory"
        ? sourceParam
        : undefined;

    const data = await buildDeskCalendar({
      scope,
      currencies,
      limit: Number.isFinite(limit) ? limit : undefined,
      source,
    });
    return Response.json(data, {
      headers: {
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Calendar failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
