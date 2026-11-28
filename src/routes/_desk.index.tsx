import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { TerminalCanvas } from "@/components/panels/terminal-canvas";
import { DEFAULT_ANALYZE_SYMBOL, DEFAULT_ANALYZE_TF } from "@/lib/desk/defaults";
import { DEFAULT_FOREX_DATA_SOURCE } from "@/lib/forex/data-source";

type DeskSeriesInput = {
  symbol: string;
  timeframe: string;
};

const fetchDeskSeriesServer = createServerFn({ method: "GET" })
  .validator((input: DeskSeriesInput) => input)
  .handler(async ({ data }) => {
    // Server-only boundary: dynamic import inside handler prevents native node modules (sqlite, sharp) from leaking into client bundle
    const { buildDeskSeries } = await import("@/lib/desk/series");
    return buildDeskSeries({
      symbol: data.symbol,
      timeframe: data.timeframe,
      source: DEFAULT_FOREX_DATA_SOURCE,
    });
  });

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
    const url = `/api/desk/series?symbol=${deps.symbol}&timeframe=${deps.timeframe}&source=${DEFAULT_FOREX_DATA_SOURCE}`;
    await queryClient
      .query({
        queryKey: [url],
        queryFn: () => fetchDeskSeriesServer({ data: deps }),
      })
      .catch(() => {});
  },
  component: TerminalCanvas,
});
