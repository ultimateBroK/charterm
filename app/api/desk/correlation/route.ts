import {
  buildDeskCorrelation,
  parseCorrSymbols,
  parseTimeframe,
  getDataSourcePrefs,
} from "@/lib/desk";
import { isForexDataSource } from "@/lib/forex/data-source";
import type { ForexDataSource } from "@/lib/forex/data-source";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbols = parseCorrSymbols(url.searchParams.get("symbols"));
    const timeframe = parseTimeframe(url.searchParams.get("timeframe"));
    const lookbackRaw = url.searchParams.get("lookbackDays");
    const lookbackDays = lookbackRaw ? Number(lookbackRaw) : undefined;

    // NOTE: do NOT treat the presence of the `_t` cache-buster as a bypass —
    // useDeskFetch appends `_t` to EVERY background poll, so keying off it
    // would defeat the server-side correlation cache on every 60s refresh.
    const bypassCache =
      url.searchParams.get("bypassCache") === "true" ||
      req.headers.get("cache-control")?.includes("no-cache") ||
      false;

    const sourceParam = url.searchParams.get("source");
    const source: ForexDataSource = isForexDataSource(sourceParam)
      ? sourceParam!
      : getDataSourcePrefs().dataSource;

    const data = await buildDeskCorrelation({
      symbols,
      timeframe,
      source,
      lookbackDays:
        lookbackDays && Number.isFinite(lookbackDays)
          ? lookbackDays
          : undefined,
      bypassCache,
    });
    return Response.json(data, {
      headers: {
        "Cache-Control": bypassCache
          ? "no-store, no-cache, must-revalidate"
          : "private, max-age=60",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Correlation failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
