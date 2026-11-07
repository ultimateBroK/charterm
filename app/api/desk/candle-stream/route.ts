import { getMarketFeedHub } from "@/lib/forex/market-feed-hub";
import { normalizeTimeframe, type LiveCandle } from "@/lib/forex/candle-aggregator";
import { isSymbolMarketClosed } from "@/lib/forex/market-schedule";
import { toUnixMillis } from "@/lib/forex/candle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") || "XAUUSD").trim().toUpperCase();
  const rawTf = searchParams.get("timeframe") || "m1";
  const timeframe = normalizeTimeframe(rawTf);
  const rawSource = searchParams.get("source");
  const preferredSource =
    rawSource === "gate" ? "gate" : rawSource === "mt5" ? "mt5" : rawSource === "auto" ? "auto" : undefined;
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
          cleanup();
        }
      };

      const cleanup = () => {
        if (isClosed) return;
        isClosed = true;
        req.signal.removeEventListener("abort", cleanup);
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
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
      // Subscribe to central MarketFeedHub fan-out with optional source preference
      unsub = hub.subscribe(
        symbol,
        timeframe,
        (candle: LiveCandle) => {
          const candleTimeMs = toUnixMillis(candle.time);
          if (!isSymbolMarketClosed(symbol, candleTimeMs).isClosed) {
            safeEnqueue(`data: ${JSON.stringify(candle)}\n\n`);
          }
        },
        preferredSource
      );

      // Dedicated SSE heartbeat ping every 15s to keep proxy/browser connection alive
      pingTimer = setInterval(() => {
        safeEnqueue(`: ping ${Date.now()}\n\n`);
      }, 15000);
    },
    cancel() {
      isClosed = true;
      req.signal.removeEventListener("abort", () => {});
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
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
