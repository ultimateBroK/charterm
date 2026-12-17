import { createFileRoute } from "@tanstack/react-router";
import { TerminalCanvas } from "@/components/panels/terminal-canvas";
import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
  INITIAL_SERIES_LIMIT,
} from "@/lib/desk/defaults";
import { DEFAULT_FOREX_DATA_SOURCE } from "@/lib/forex/data-source";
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
        queryFn: async () => {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        },
      })
      .catch(() => {});
  },
  component: TerminalCanvas,
});
