import { fetchRealTimeSpotPrice } from "@/lib/forex/series-fetcher";
import { getMt5Positions } from "@/lib/mt5/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get("symbol") || "XAUUSD";

  const encoder = new TextEncoder();
  const cleanSymbol = symbol.trim().toUpperCase();

  const stream = new ReadableStream({
    async start(controller) {
      let isClosed = false;

      const safeEnqueue = (payload: string) => {
        if (isClosed || req.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(payload));
        } catch {
          isClosed = true;
        }
      };

      const getLatestPrice = async () => {
        try {
          const spot = await fetchRealTimeSpotPrice(cleanSymbol);
          if ("price" in spot && typeof spot.price === "number" && Number.isFinite(spot.price)) {
            return spot;
          }
        } catch {
          /* ignore Gate fetch error */
        }

        // Fallback: check MT5 positions if open position exists for this symbol
        try {
          const openPos = getMt5Positions();
          const match = openPos.find(
            (p) => p.symbol.toUpperCase() === cleanSymbol || cleanSymbol.includes(p.symbol.toUpperCase())
          );
          if (match && match.currentPrice > 0) {
            return { price: match.currentPrice, timestamp: Date.now(), source: "mt5" };
          }
        } catch {
          /* ignore */
        }

        return null;
      };

      // Send initial tick immediately
      const initialSpot = await getLatestPrice();
      if (initialSpot) {
        safeEnqueue(`data: ${JSON.stringify(initialSpot)}\n\n`);
      }

      // Continuous live tick interval (3s)
      const interval = setInterval(async () => {
        if (isClosed || req.signal.aborted) return;
        const spot = await getLatestPrice();
        if (spot) {
          safeEnqueue(`data: ${JSON.stringify(spot)}\n\n`);
        } else {
          // Send keepalive comment when no price is available to keep SSE connection alive
          safeEnqueue(`: keepalive\n\n`);
        }
      }, 3000);

      // Dedicated SSE keepalive heartbeat ping every 15s to prevent proxy/browser timeout
      const pingInterval = setInterval(() => {
        if (isClosed || req.signal.aborted) return;
        safeEnqueue(`: ping ${Date.now()}\n\n`);
      }, 15000);

      req.signal.addEventListener("abort", () => {
        isClosed = true;
        clearInterval(interval);
        clearInterval(pingInterval);
        try {
          controller.close();
        } catch {
          /* ignore */
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

