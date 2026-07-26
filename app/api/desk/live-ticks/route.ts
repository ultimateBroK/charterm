import { fetchRealTimeSpotPrice } from "@/lib/forex/series-fetcher";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get("symbol") || "XAUUSD";

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      // Send initial tick immediately
      try {
        const initialSpot = await fetchRealTimeSpotPrice(symbol);
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(initialSpot)}\n\n`),
        );
      } catch {
        /* ignore initial fetch error */
      }

      const interval = setInterval(async () => {
        try {
          const spot = await fetchRealTimeSpotPrice(symbol);
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(spot)}\n\n`),
          );
        } catch {
          /* ignore ticker polling error */
        }
      }, 3000);

      req.signal.addEventListener("abort", () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
