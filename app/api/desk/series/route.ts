import { buildDeskSeries, parseAnalyzeSymbol, parseTimeframe, getDataSourcePrefs } from "@/lib/desk";
import { isForexDataSource } from "@/lib/forex/data-source";
import type { ForexDataSource } from "@/lib/forex/data-source";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbol = parseAnalyzeSymbol(url.searchParams.get("symbol"));
    const timeframe = parseTimeframe(
      url.searchParams.get("timeframe") || url.searchParams.get("tf"),
    );
    const lookbackRaw = url.searchParams.get("lookbackDays");
    const lookbackDays = lookbackRaw ? Number(lookbackRaw) : undefined;

    const bypassCache =
      url.searchParams.get("bypassCache") === "true" ||
      req.headers.get("cache-control")?.includes("no-cache") ||
      false;

    const sourceParam = url.searchParams.get("source");
    const source: ForexDataSource = isForexDataSource(sourceParam)
      ? sourceParam!
      : getDataSourcePrefs().dataSource;

    const data = await buildDeskSeries({
      symbol,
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
          : "private, max-age=30",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Series failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
