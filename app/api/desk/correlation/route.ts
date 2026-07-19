import {
  buildDeskCorrelation,
  parseCorrSymbols,
  parseTimeframe,
} from "@/lib/desk";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbols = parseCorrSymbols(url.searchParams.get("symbols"));
    const timeframe = parseTimeframe(url.searchParams.get("timeframe"));
    const lookbackRaw = url.searchParams.get("lookbackDays");
    const lookbackDays = lookbackRaw ? Number(lookbackRaw) : undefined;

    const data = await buildDeskCorrelation({
      symbols,
      timeframe,
      lookbackDays:
        lookbackDays && Number.isFinite(lookbackDays)
          ? lookbackDays
          : undefined,
    });
    return Response.json(data, {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Correlation failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
