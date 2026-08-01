import { fetchGeopoliticalNews, parseGeoRegion } from "@/lib/desk";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const region = parseGeoRegion(url.searchParams.get("region"));
    const sourcesRaw = url.searchParams.get("sources");
    const sources = sourcesRaw
      ? sourcesRaw
          .split(/[,;\s]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      : undefined;
    const keyword = url.searchParams.get("keyword")?.trim() || undefined;
    const limitRaw = url.searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : undefined;
    const bypassCache =
      url.searchParams.get("bypassCache") === "true" ||
      url.searchParams.get("refresh") === "true" ||
      req.headers.get("cache-control")?.includes("no-cache") ||
      false;

    const data = await fetchGeopoliticalNews({
      region,
      sources,
      keyword,
      limit: limit && Number.isFinite(limit) ? limit : undefined,
      bypassCache,
    });

    if ("error" in data) {
      return Response.json({ error: data.error, code: "UPSTREAM" }, { status: 502 });
    }

    return Response.json(data, {
      headers: {
        "Cache-Control": "private, max-age=120",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Geopolitical feed failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
