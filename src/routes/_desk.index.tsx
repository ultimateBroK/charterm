import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { TerminalCanvas } from "@/components/panels/terminal-canvas";

const fetchDeskSeriesServer = createServerFn({ method: "GET" }).handler(async () => {
  // Server-only boundary: dynamic import inside handler prevents native node modules (sqlite, sharp) from leaking into client bundle
  const { buildDeskSeries } = await import("@/lib/desk/series");
  return buildDeskSeries({ symbol: "XAUUSD", timeframe: "m15", source: "gate" });
});

export const Route = createFileRoute("/_desk/")({
  loader: async ({ context: { queryClient } }) => {
    const url = "/api/desk/series?symbol=XAUUSD&timeframe=m15&source=gate";
    await queryClient.prefetchQuery({
      queryKey: [url],
      queryFn: () => fetchDeskSeriesServer(),
    });
  },
  component: TerminalCanvas,
});
