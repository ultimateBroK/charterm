import { buildDeskSmc } from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const opts = parseDeskRequestOptions(req);
    const htfTimeframe = url.searchParams.get("htfTimeframe");

    const data = await buildDeskSmc({
      symbol: opts.symbol,
      timeframe: opts.timeframe,
      htfTimeframe,
      source: opts.source,
      lookbackDays: opts.lookbackDays,
      bypassCache: opts.bypassCache,
    });

    return Response.json(data, {
      headers: {
        "Cache-Control": opts.bypassCache
          ? "no-store, no-cache, must-revalidate"
          : "private, max-age=45",
      },
    });
  } catch (err: any) {
    const message = err instanceof Error ? err.message : "SMC failed";
    return apiError(message, "UPSTREAM", 502);
  }
}
