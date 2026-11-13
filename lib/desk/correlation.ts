import {
  computeCorrelationMatrix,
  correlationModelBrief,
} from "@/lib/forex/correlation";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { resolveForexSymbol, type ForexSymbol } from "@/lib/forex/instruments";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { cacheGet, cacheSet, ttlForTimeframe } from "@/lib/forex/cache";

import { DEFAULT_WATCHLIST, MAX_WATCHLIST } from "./defaults";
import { parseTimeframe } from "./watchlist";

export type DeskCorrelationResponse = {
  kind: "forex_correlation";
  symbols: string[];
  timeframe: string;
  from: string;
  to: string;
  method: "log_return_pearson";
  matrix: Array<Array<number | null>>;
  pairs: Array<{
    a: string;
    b: string;
    pearson: number | null;
    samples: number;
    rolling?: number[];
  }>;
  alignedBars?: number;
  note: string;
  modelBrief: string;
  fetchedAt: string;
};

export function parseCorrSymbols(raw?: string | null): ForexSymbol[] {
  if (!raw?.trim()) {
    // XAUUSD-first default basket
    return DEFAULT_WATCHLIST.slice(0, 4);
  }
  const out: ForexSymbol[] = [];
  for (const p of raw.split(/[,;\s]+/)) {
    const s = resolveForexSymbol(p.trim());
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= Math.min(6, MAX_WATCHLIST)) break;
  }
  return out.length >= 2 ? out : DEFAULT_WATCHLIST.slice(0, 4);
}

export async function buildDeskCorrelation(options?: {
  symbols?: ForexSymbol[];
  timeframe?: ForexTimeframe | string;
  lookbackDays?: number;
  bypassCache?: boolean;
  source?: ForexDataSource;
}): Promise<DeskCorrelationResponse> {
  const symbols = (options?.symbols ?? DEFAULT_WATCHLIST.slice(0, 4)).slice(
    0,
    6,
  );
  if (symbols.length < 2) {
    throw new Error("Need at least 2 symbols for correlation");
  }
  const timeframe = parseTimeframe(
    typeof options?.timeframe === "string"
      ? options.timeframe
      : options?.timeframe,
    "h1",
  );
  const lookbackDays = options?.lookbackDays ?? 30;

  const cKey = `desk_corr:${symbols.join("_")}:${timeframe}:${lookbackDays}`;
  if (!options?.bypassCache) {
    const cached = cacheGet<DeskCorrelationResponse>(cKey);
    if (cached) return cached;
  }

  const results = await Promise.all(
    symbols.map((symbol) =>
      fetchForexSeries({
        symbol,
        timeframe,
        source: options?.source,
        lookbackDays,
        bypassCache: options?.bypassCache,
      }),
    ),
  );

  const ok = results.filter(
    (r): r is Exclude<(typeof results)[number], { error: string }> =>
      !("error" in r),
  );
  const errors = results.filter((r): r is { error: string } => "error" in r);

  if (ok.length < 2) {
    throw new Error(
      errors.map((e) => e.error).join(" · ") ||
        "Need ≥2 valid series for correlation",
    );
  }

  const matrix = computeCorrelationMatrix(
    ok.map((s) => ({ symbol: s.symbol, bars: analysisBarsOf(s) })),
  );
  if ("error" in matrix) throw new Error(matrix.error);

  const dropped = errors.length
    ? ` dropped=${errors.map((e) => e.error).join(";")}`
    : "";

  const res: DeskCorrelationResponse = {
    kind: "forex_correlation",
    symbols: matrix.symbols,
    timeframe,
    from: ok[0]!.from,
    to: ok[0]!.to,
    method: "log_return_pearson",
    matrix: matrix.matrix,
    pairs: matrix.pairs,
    alignedBars: matrix.alignedBars,
    note: matrix.note,
    modelBrief: correlationModelBrief(matrix) + dropped,
    fetchedAt: new Date().toISOString(),
  };

  cacheSet(cKey, res, ttlForTimeframe(timeframe));
  return res;
}
