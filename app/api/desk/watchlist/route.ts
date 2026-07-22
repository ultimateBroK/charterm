import {
  buildWatchlist,
  getWatchlistPrefs,
  parseTimeframe,
  parseWatchlistSymbols,
} from "@/lib/desk";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const runtime = "nodejs";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
};

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const bypassCache =
      url.searchParams.get("bypassCache") === "true" ||
      url.searchParams.has("_t") ||
      req.headers.get("cache-control")?.includes("no-cache") ||
      false;

    const raw = url.searchParams.get("symbols");
    // Prefer explicit query; else SQLite prefs (fresh each request)
    const prefs = getWatchlistPrefs();
    const symbols = raw
      ? parseWatchlistSymbols(raw)
      : parseWatchlistSymbols(prefs.symbols.join(","));
    const timeframe = parseTimeframe(url.searchParams.get("timeframe"));
    const data = await buildWatchlist({ symbols, timeframe, bypassCache });
    return Response.json(
      {
        ...data,
        // Help client verify which pref source was used
        source: raw ? "query" : "prefs",
        prefsUpdatedAt: prefs.updatedAt,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Watchlist failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502, headers: NO_STORE },
    );
  }
}
