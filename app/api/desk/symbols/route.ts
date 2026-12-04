import { parseForexDataSource } from "@/lib/forex/data-source";
import { getDataSourcePrefs } from "@/lib/desk/prefs";
import { getSourceSymbolCatalog } from "@/lib/forex/source-catalog";
import { apiError } from "@/lib/api/response";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const rawSource = url.searchParams.get("source");
    const source = rawSource
      ? parseForexDataSource(rawSource)
      : getDataSourcePrefs().dataSource;
    const forceRefresh =
      url.searchParams.get("refresh") === "true" ||
      url.searchParams.get("refresh") === "1";

    const catalog = await getSourceSymbolCatalog(source, { forceRefresh });
    return Response.json(catalog, {
      headers: {
        "Cache-Control": forceRefresh
          ? "no-store, no-cache, must-revalidate"
          : "private, max-age=120",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to scan symbols";
    return apiError(message, "UPSTREAM", 502);
  }
}
