import {
  getLatestMt5TradeEventSeq,
  getMt5TradeEventsSince,
  subscribeMt5TradeEvents,
  type Mt5TradeEvent,
} from "@/lib/mt5/trade-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawSince = searchParams.get("sinceSeq");
  const parsedSince =
    rawSince !== null && /^\d+$/.test(rawSince.trim())
      ? Number.parseInt(rawSince.trim(), 10)
      : null;

  const encoder = new TextEncoder();
  let unsub: (() => void) | null = null;
  let pingTimer: NodeJS.Timeout | null = null;
  let isClosed = false;
  let cleanupRef: (() => void) | null = null;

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
        } catch {
          // stream already closed
        }
      };
      cleanupRef = cleanup;

      req.signal.addEventListener("abort", cleanup);

      const latestSeq = getLatestMt5TradeEventSeq();
      safeEnqueue(
        `event: hello\ndata: ${JSON.stringify({ latestSeq, timestamp: Date.now() })}\n\n`,
      );

      // Replay missed events only when reconnecting with an explicit sinceSeq cursor
      if (parsedSince !== null && parsedSince < latestSeq) {
        const missed = getMt5TradeEventsSince(parsedSince);
        for (const evt of missed) {
          safeEnqueue(`event: trade\nid: ${evt.seq}\ndata: ${JSON.stringify(evt)}\n\n`);
        }
      }

      unsub = subscribeMt5TradeEvents((evt: Mt5TradeEvent) => {
        safeEnqueue(`event: trade\nid: ${evt.seq}\ndata: ${JSON.stringify(evt)}\n\n`);
      });

      pingTimer = setInterval(() => {
        safeEnqueue(`: ping ${Date.now()}\n\n`);
      }, 20_000);
    },
    cancel() {
      cleanupRef?.();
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
