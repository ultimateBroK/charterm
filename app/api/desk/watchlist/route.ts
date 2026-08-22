import {
  buildWatchlist,
  getWatchlistPrefs,
  parseWatchlistSymbols,
} from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";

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
    const opts = parseDeskRequestOptions(req);

    const raw = url.searchParams.get("symbols");
    const prefs = getWatchlistPrefs();
    const symbols = raw
      ? parseWatchlistSymbols(raw)
      : parseWatchlistSymbols(prefs.symbols.join(","));

    const data = await buildWatchlist({
      symbols,
      timeframe: opts.timeframe as any,
      source: opts.source,
      bypassCache: opts.bypassCache,
    });

    return Response.json(
      {
        ...data,
        source: raw ? "query" : "prefs",
        prefsUpdatedAt: prefs.updatedAt,
      },
      { headers: NO_STORE }
    );
  } catch (err: any) {
    const message = err instanceof Error ? err.message : "Watchlist failed";
    return apiError(message, "UPSTREAM", 502, undefined, { headers: NO_STORE });
  }
}
