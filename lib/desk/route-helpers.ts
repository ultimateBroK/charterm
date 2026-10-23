import { parseAnalyzeSymbol } from "./series";
import { parseTimeframe } from "./watchlist";
import { getDataSourcePrefs } from "./prefs";
import { isForexDataSource, type ForexDataSource } from "@/lib/forex/data-source";

export type DeskRequestOptions = {
  symbol: string;
  timeframe: string;
  lookbackDays?: number;
  beforeTs?: number;
  limit?: number;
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
    url.searchParams.get("tf") ||
      url.searchParams.get("timeframe") ||
      defaults?.defaultTf
  );
  const lookbackRaw = url.searchParams.get("lookbackDays");
  const lookbackNum = lookbackRaw ? Number(lookbackRaw) : undefined;
  const lookbackDays =
    lookbackNum && Number.isFinite(lookbackNum) && lookbackNum > 0
      ? lookbackNum
      : undefined;

  const beforeRaw =
    url.searchParams.get("beforeTs") || url.searchParams.get("before");
  const beforeNum = beforeRaw ? Number(beforeRaw) : undefined;
  const beforeTs =
    beforeNum && Number.isFinite(beforeNum) && beforeNum > 0
      ? beforeNum
      : undefined;

  const limitRaw = url.searchParams.get("limit");
  const limitNum = limitRaw ? Number(limitRaw) : undefined;
  const limit =
    limitNum && Number.isFinite(limitNum) && limitNum > 0
      ? Math.min(limitNum, 5000)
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
    beforeTs,
    limit,
    source,
    bypassCache,
    headers,
  };
}
