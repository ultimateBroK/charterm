import { buildDeskSeries, parseAnalyzeSymbol, parseTimeframe } from "@/lib/desk";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbol = parseAnalyzeSymbol(url.searchParams.get("symbol"));
    const timeframe = parseTimeframe(url.searchParams.get("timeframe"));
    const lookbackRaw = url.searchParams.get("lookbackDays");
    const lookbackDays = lookbackRaw ? Number(lookbackRaw) : undefined;

    const data = await buildDeskSeries({
      symbol,
      timeframe,
      lookbackDays:
        lookbackDays && Number.isFinite(lookbackDays)
          ? lookbackDays
          : undefined,
    });
    return Response.json(data, {
      headers: {
        "Cache-Control": "private, max-age=30",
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
