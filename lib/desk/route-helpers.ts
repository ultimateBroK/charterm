import { parseAnalyzeSymbol } from "./series";
import { parseTimeframe } from "./watchlist";
import { getDataSourcePrefs } from "./prefs";
import { isForexDataSource, type ForexDataSource } from "@/lib/forex/data-source";

export type DeskRequestOptions = {
  symbol: string;
  timeframe: string;
  lookbackDays?: number;
  source: ForexDataSource;
  bypassCache: boolean;
  headers: Record<string, string>;
};

/**
 * Common query parameter & header extraction helper for Desk API routes.
 */
export function parseDeskRequestOptions(
  req: Request,
  defaults?: { defaultTf?: string; defaultSymbol?: string }
): DeskRequestOptions {
  const url = new URL(req.url);
  const symbol = parseAnalyzeSymbol(
    url.searchParams.get("symbol") || defaults?.defaultSymbol
  );
  const timeframe = parseTimeframe(
    url.searchParams.get("timeframe") ||
      url.searchParams.get("tf") ||
      defaults?.defaultTf
  );
  const lookbackRaw = url.searchParams.get("lookbackDays");
  const lookbackNum = lookbackRaw ? Number(lookbackRaw) : undefined;
  const lookbackDays =
    lookbackNum && Number.isFinite(lookbackNum) && lookbackNum > 0
      ? lookbackNum
      : undefined;

  const bypassCache =
    url.searchParams.get("bypassCache") === "true" ||
    req.headers.get("cache-control")?.includes("no-cache") ||
    false;

  const sourceParam = url.searchParams.get("source");
  const source: ForexDataSource = isForexDataSource(sourceParam)
    ? (sourceParam as ForexDataSource)
    : getDataSourcePrefs().dataSource;

  const headers: Record<string, string> = {
    "Cache-Control": bypassCache
      ? "no-store, no-cache, must-revalidate"
      : "private, max-age=30",
  };

  return {
    symbol,
    timeframe,
    lookbackDays,
    source,
    bypassCache,
    headers,
  };
}
