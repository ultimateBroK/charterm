import { createFileRoute } from "@tanstack/react-router";
import { TerminalCanvas } from "@/components/panels/terminal-canvas";
import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
  INITIAL_SERIES_LIMIT,
} from "@/lib/desk/defaults";
import { DEFAULT_FOREX_DATA_SOURCE } from "@/lib/forex/data-source";
import { readInitialSeries } from "@/lib/desk/initial-series";
import { loadLabSettings } from "@/lib/lab-settings";

export const Route = createFileRoute("/_desk/")({
  loaderDeps: ({ search }: { search: Record<string, unknown> }) => {
    const rawSym = typeof search.symbol === "string" ? search.symbol.trim() : "";
    const rawTf =
      typeof search.tf === "string"
        ? search.tf.trim()
        : typeof search.timeframe === "string"
          ? search.timeframe.trim()
          : "";
    return {
      symbol: (rawSym || DEFAULT_ANALYZE_SYMBOL).toUpperCase(),
      timeframe: (rawTf || DEFAULT_ANALYZE_TF).toLowerCase(),
    };
  },
  loader: async ({ context: { queryClient }, deps }) => {
    if (typeof window === "undefined") return;
    const source = loadLabSettings().dataSource || DEFAULT_FOREX_DATA_SOURCE;
    const url = `/api/desk/series?symbol=${encodeURIComponent(deps.symbol)}&timeframe=${encodeURIComponent(deps.timeframe)}&source=${source}&limit=${INITIAL_SERIES_LIMIT}`;
    void queryClient
      .prefetchQuery({
        queryKey: [url],
        staleTime: 30_000,
        queryFn: async ({ signal }) => {
          const cold = source === "gate" && !queryClient.getQueryData([url]);
          const res = await fetch(url, {
            signal,
            headers: cold ? { Accept: "application/x-ndjson" } : undefined,
          });
          return readInitialSeries(res, (head) => {
            if (!signal.aborted && !queryClient.getQueryData([url])) {
              // A preview must never count as fresh, complete history on re-entry.
              queryClient.setQueryData([url], head, { updatedAt: 0 });
            }
          });
        },
      })
      .catch(() => {});
  },
  component: TerminalCanvas,
});
