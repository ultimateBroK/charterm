import {
  buildDeskForecast,
  parseFitLength,
  parseForecastBars,
  parseForecastSymbol,
} from "@/lib/desk";
import { getDataSourcePrefs } from "@/lib/desk";
import { parseTimeframe } from "@/lib/desk/watchlist";
import { isForexDataSource } from "@/lib/forex/data-source";
import type { ForexDataSource } from "@/lib/forex/data-source";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbol = parseForecastSymbol(url.searchParams.get("symbol"));
    const timeframe = parseTimeframe(url.searchParams.get("timeframe"), "h1");
    const fitLength = parseFitLength(url.searchParams.get("fitLength"));
    const forecastBars = parseForecastBars(
      url.searchParams.get("forecastBars"),
    );
    const autoLength = url.searchParams.get("autoLength") !== "false";

    // NOTE: do NOT treat the presence of the `_t` cache-buster as a bypass —
    // useDeskFetch appends `_t` to EVERY background poll, so keying off it
    // would defeat the server-side forecast cache on every 60s refresh.
    const bypassCache =
      url.searchParams.get("bypassCache") === "true" ||
      req.headers.get("cache-control")?.includes("no-cache") ||
      false;

    const sourceParam = url.searchParams.get("source");
    const source: ForexDataSource = isForexDataSource(sourceParam)
      ? sourceParam!
      : getDataSourcePrefs().dataSource;

    const data = await buildDeskForecast({
      symbol,
      timeframe,
      source,
      bypassCache,
      fitLength,
      forecastBars,
      autoLength,
    });
    return Response.json(data, {
      headers: {
        "Cache-Control": bypassCache
          ? "no-store, no-cache, must-revalidate"
          : "private, max-age=60",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Forecast failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
