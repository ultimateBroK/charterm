import {
  buildDeskCorrelation,
  parseCorrSymbols,
} from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const opts = parseDeskRequestOptions(req);
    const symbols = parseCorrSymbols(url.searchParams.get("symbols"));

    const data = await buildDeskCorrelation({
      symbols,
      timeframe: opts.timeframe,
      source: opts.source,
      lookbackDays: opts.lookbackDays,
      bypassCache: opts.bypassCache,
    });

    return Response.json(data, {
      headers: {
        "Cache-Control": opts.bypassCache
          ? "no-store, no-cache, must-revalidate"
          : "private, max-age=60",
      },
    });
  } catch (err: any) {
    const message = err instanceof Error ? err.message : "Correlation failed";
    return apiError(message, "UPSTREAM", 502);
  }
}
