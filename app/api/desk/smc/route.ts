import { buildDeskSmc } from "@/lib/desk";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const data = await buildDeskSmc({
      symbol: url.searchParams.get("symbol") ?? undefined,
      timeframe: url.searchParams.get("timeframe") ?? undefined,
      htfTimeframe: url.searchParams.get("htfTimeframe"),
      lookbackDays: (() => {
        const n = Number(url.searchParams.get("lookbackDays"));
        return Number.isFinite(n) ? n : undefined;
      })(),
    });
    return Response.json(data, {
      headers: { "Cache-Control": "private, max-age=45" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "SMC failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
