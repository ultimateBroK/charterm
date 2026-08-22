import {
  buildDeskForecast,
  parseFitLength,
  parseForecastBars,
  parseForecastSymbol,
} from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const opts = parseDeskRequestOptions(req, { defaultTf: "h1" });
    const symbol = parseForecastSymbol(url.searchParams.get("symbol"));
    const fitLength = parseFitLength(url.searchParams.get("fitLength"));
    const forecastBars = parseForecastBars(
      url.searchParams.get("forecastBars"),
    );
    const autoLength = url.searchParams.get("autoLength") !== "false";

    const data = await buildDeskForecast({
      symbol,
      timeframe: opts.timeframe,
      source: opts.source,
      bypassCache: opts.bypassCache,
      fitLength,
      forecastBars,
      autoLength,
    });

    return Response.json(data, {
      headers: {
        "Cache-Control": opts.bypassCache
          ? "no-store, no-cache, must-revalidate"
          : "private, max-age=60",
      },
    });
  } catch (err: any) {
    const message = err instanceof Error ? err.message : "Forecast failed";
    return apiError(message, "UPSTREAM", 502);
  }
}
