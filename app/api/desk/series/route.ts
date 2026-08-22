import { buildDeskSeries } from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const opts = parseDeskRequestOptions(req);

    const data = await buildDeskSeries({
      symbol: opts.symbol,
      timeframe: opts.timeframe,
      source: opts.source,
      lookbackDays: opts.lookbackDays,
      bypassCache: opts.bypassCache,
    });

    return Response.json(data, {
      headers: opts.headers,
    });
  } catch (err: any) {
    const message = err instanceof Error ? err.message : "Series failed";
    return apiError(message, "UPSTREAM", 502);
  }
}
