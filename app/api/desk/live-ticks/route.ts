import { fetchRealTimeSpotPrice } from "@/lib/forex/series-fetcher";
import { getMt5Positions } from "@/lib/mt5/service";


export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get("symbol") || "XAUUSD";

  const encoder = new TextEncoder();
  const cleanSymbol = symbol.trim().toUpperCase();

  let isClosed = false;
  let tickTimeoutId: NodeJS.Timeout | null = null;
  let pingInterval: NodeJS.Timeout | null = null;
  let cleanupFn: (() => void) | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const cleanup = () => {
        if (isClosed) return;
        isClosed = true;
        req.signal.removeEventListener("abort", cleanup);
        if (tickTimeoutId) {
          clearTimeout(tickTimeoutId);
          tickTimeoutId = null;
        }
        if (pingInterval) {
          clearInterval(pingInterval);
          pingInterval = null;
        }
        try {
          controller.close();
        } catch {
          /* ignore */
        }
      };
      cleanupFn = cleanup;
      req.signal.addEventListener("abort", cleanup);

      const safeEnqueue = (payload: string) => {
        if (isClosed || req.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(payload));
        } catch {
          cleanup();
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

      // Self-scheduling tick loop: avoids request pile-up during slow network/RPC responses
      const scheduleNextTick = () => {
        if (isClosed || req.signal.aborted) return;
        tickTimeoutId = setTimeout(async () => {
          if (isClosed || req.signal.aborted) return;
          try {
            const spot = await getLatestPrice();
            if (spot) {
              safeEnqueue(`data: ${JSON.stringify(spot)}\n\n`);
            } else {
              safeEnqueue(`: keepalive\n\n`);
            }
          } finally {
            scheduleNextTick();
          }
        }, 3000);
      };

      // Send initial tick immediately, then begin self-scheduling loop
      const initialSpot = await getLatestPrice();
      if (initialSpot) {
        safeEnqueue(`data: ${JSON.stringify(initialSpot)}\n\n`);
      }
      scheduleNextTick();

      // Dedicated SSE keepalive heartbeat ping every 15s to prevent proxy/browser timeout
      pingInterval = setInterval(() => {
        if (isClosed || req.signal.aborted) return;
        safeEnqueue(`: ping ${Date.now()}\n\n`);
      }, 15000);
    },
    cancel() {
      if (cleanupFn) cleanupFn();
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

