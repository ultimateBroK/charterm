import { getMarketFeedHub } from "@/lib/forex/market-feed-hub";
import { normalizeTimeframe, type LiveCandle } from "@/lib/forex/candle-aggregator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") || "XAUUSD").trim().toUpperCase();
  const rawTf = searchParams.get("timeframe") || "m1";
  const timeframe = normalizeTimeframe(rawTf);

  const hub = getMarketFeedHub();
  const encoder = new TextEncoder();

  let unsub: (() => void) | null = null;
  let pingTimer: NodeJS.Timeout | null = null;
  let isClosed = false;

  const stream = new ReadableStream({
    start(controller) {
      const safeEnqueue = (payload: string) => {
        if (isClosed || req.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(payload));
        } catch {
          isClosed = true;
        }
      };

      const cleanup = () => {
        if (isClosed) return;
        isClosed = true;
        clearInterval(pingTimer!);
        pingTimer = null;
        if (unsub) {
          unsub();
          unsub = null;
        }
        try {
          controller.close();
        } catch {}
      };

      req.signal.addEventListener("abort", cleanup);

      // Subscribe to central MarketFeedHub fan-out
      unsub = hub.subscribe(symbol, timeframe, (candle: LiveCandle) => {
        safeEnqueue(`data: ${JSON.stringify(candle)}\n\n`);
      });

      // Dedicated SSE heartbeat ping every 15s to keep proxy/browser connection alive
      pingTimer = setInterval(() => {
        safeEnqueue(`: ping ${Date.now()}\n\n`);
      }, 15000);
    },
    cancel() {
      isClosed = true;
      clearInterval(pingTimer!);
      pingTimer = null;
      if (unsub) {
        unsub();
        unsub = null;
      }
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
