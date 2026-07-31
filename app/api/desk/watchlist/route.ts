import {
  buildWatchlist,
  getWatchlistPrefs,
  getDataSourcePrefs,
  parseTimeframe,
  parseWatchlistSymbols,
} from "@/lib/desk";
import { isForexDataSource } from "@/lib/forex/data-source";
import type { ForexDataSource } from "@/lib/forex/data-source";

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
    // NOTE: do NOT treat the presence of the `_t` cache-buster as a bypass —
    // useDeskFetch appends `_t` to EVERY background poll, so keying off it
    // would defeat the server-side series cache on every 60s refresh.
    const bypassCache =
      url.searchParams.get("bypassCache") === "true" ||
      req.headers.get("cache-control")?.includes("no-cache") ||
      false;

    const raw = url.searchParams.get("symbols");
    // Prefer explicit query; else SQLite prefs (fresh each request)
    const prefs = getWatchlistPrefs();
    const symbols = raw
      ? parseWatchlistSymbols(raw)
      : parseWatchlistSymbols(prefs.symbols.join(","));
    const timeframe = parseTimeframe(url.searchParams.get("timeframe"));
    const sourceParam = url.searchParams.get("source");
    const source: ForexDataSource = isForexDataSource(sourceParam)
      ? sourceParam!
      : getDataSourcePrefs().dataSource;
    const data = await buildWatchlist({ symbols, timeframe, source, bypassCache });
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
