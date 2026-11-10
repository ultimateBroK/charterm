import { createFileRoute } from "@tanstack/react-router";

const routeModules: Record<string, () => Promise<any>> = {
  "/api/chat": () => import("@/app/api/chat/route"),
  "/api/models": () => import("@/app/api/models/route"),
  "/api/storage": () => import("@/app/api/storage/route"),
  "/api/desk/calendar": () => import("@/app/api/desk/calendar/route"),
  "/api/desk/session": () => import("@/app/api/desk/session/route"),
  "/api/desk/watchlist": () => import("@/app/api/desk/watchlist/route"),
  "/api/desk/series": () => import("@/app/api/desk/series/route"),
  "/api/desk/smc": () => import("@/app/api/desk/smc/route"),
  "/api/desk/correlation": () => import("@/app/api/desk/correlation/route"),
  "/api/desk/prefs": () => import("@/app/api/desk/prefs/route"),
  "/api/desk/interpret": () => import("@/app/api/desk/interpret/route"),
  "/api/desk/live-ticks": () => import("@/app/api/desk/live-ticks/route"),
  "/api/desk/candle-stream": () => import("@/app/api/desk/candle-stream/route"),
  "/api/desk/mt5-drift": () => import("@/app/api/desk/mt5-drift/route"),
  "/api/desk/cache": () => import("@/app/api/desk/cache/route"),
  "/api/desk/watchdog": () => import("@/app/api/desk/watchdog/route"),
  "/api/desk/smc-quant": () => import("@/app/api/desk/smc-quant/route"),
  "/api/desk/price-action-signal": () =>
    import("@/app/api/desk/price-action-signal/route"),
  "/api/desk/price-action-backtest": () =>
    import("@/app/api/desk/price-action-backtest/route"),
  "/api/desk/model-lab": () =>
    import("@/app/api/desk/model-lab/route"),
  "/api/desk/signals/live": () =>
    import("@/app/api/desk/signals/live/route"),
  "/api/desk/signals/history": () =>
    import("@/app/api/desk/signals/history/route"),
  "/api/desk/signals/dispatch": () =>
    import("@/app/api/desk/signals/dispatch/route"),
  "/api/desk/signals/reconcile": () =>
    import("@/app/api/desk/signals/reconcile/route"),
  "/api/mt5/account": () => import("@/app/api/mt5/account/route"),
  "/api/mt5/price": () => import("@/app/api/mt5/price/route"),
  "/api/mt5/webhook": () => import("@/app/api/mt5/webhook/route"),
  "/api/mt5/config": () => import("@/app/api/mt5/config/route"),
  "/api/mt5/risk-guard": () => import("@/app/api/mt5/risk-guard/route"),
  "/api/mt5/trade-chart": () => import("@/app/api/mt5/trade-chart/route"),
  "/api/telegram/test": () => import("@/app/api/telegram/test/route"),
  "/api/telegram/send-positions": () =>
    import("@/app/api/telegram/send-positions/route"),
  "/api/telegram/send-account-snapshot": () =>
    import("@/app/api/telegram/send-account-snapshot/route"),
  "/api/telegram/send-direct-positions": () =>
    import("@/app/api/telegram/send-direct-positions/route"),
  "/api/telegram/test-chart": () =>
    import("@/app/api/telegram/test-chart/route"),
  "/api/telegram/send-position-charts": () =>
    import("@/app/api/telegram/send-position-charts/route"),
  "/api/telegram/dispatch-signal": () =>
    import("@/app/api/telegram/dispatch-signal/route"),
  "/api/telegram/send-account-growth": () =>
    import("@/app/api/telegram/send-account-growth/route"),
};

const SERVER_WORKER_BOOTED = Symbol.for("chart_lab.server_worker_booted");

function ensureServerWorker() {
  if ((globalThis as Record<string | symbol, unknown>)[SERVER_WORKER_BOOTED] || typeof window !== "undefined") return;
  (globalThis as Record<string | symbol, unknown>)[SERVER_WORKER_BOOTED] = true;
  import("@/instrumentation")
    .then(({ register }) => register?.())
    .catch((err) => console.error("[API Router] MT5 worker boot error:", err));
}
function isBenignApiAbort(err: unknown, seen = new Set<unknown>()): boolean {
  if (!err) return false;
  if (typeof err === "string") {
    return (
      err === "aborted" ||
      err.includes("aborted") ||
      err.includes("The operation was aborted") ||
      err.includes("premature close") ||
      err.includes("ECONNRESET") ||
      err.includes("EPIPE") ||
      err.includes("ETIMEDOUT") ||
      err.includes("ERR_STREAM_PREMATURE_CLOSE") ||
      err.includes("ERR_HTTP_REQUEST_TIMEOUT") ||
      err.includes("abortIncoming") ||
      err.includes("socketOnClose")
    );
  }
  if (typeof err !== "object") return false;
  if (seen.has(err)) return false;
  seen.add(err);

  const e = err as Record<string, unknown>;
  const code = typeof e.code === "string" ? e.code : "";
  const name = typeof e.name === "string" ? e.name : "";
  const message = typeof e.message === "string" ? e.message : "";
  const stack = typeof e.stack === "string" ? e.stack : "";

  if (
    code === "ECONNRESET" ||
    code === "EPIPE" ||
    code === "ETIMEDOUT" ||
    code === "ERR_STREAM_PREMATURE_CLOSE" ||
    code === "ERR_HTTP_REQUEST_TIMEOUT" ||
    name === "AbortError"
  ) {
    return true;
  }

  if (
    message === "aborted" ||
    message.includes("aborted") ||
    message.includes("The operation was aborted") ||
    message.includes("premature close") ||
    message.includes("ECONNRESET") ||
    message.includes("EPIPE") ||
    message.includes("ETIMEDOUT") ||
    message.includes("ERR_STREAM_PREMATURE_CLOSE") ||
    message.includes("ERR_HTTP_REQUEST_TIMEOUT") ||
    message.includes("abortIncoming") ||
    message.includes("socketOnClose")
  ) {
    return true;
  }

  if (
    stack.includes("abortIncoming") ||
    stack.includes("socketOnClose") ||
    stack.includes("ECONNRESET") ||
    stack.includes("ERR_STREAM_PREMATURE_CLOSE")
  ) {
    return true;
  }

  if (e.cause && isBenignApiAbort(e.cause, seen)) {
    return true;
  }

  return false;
}

async function handleApiRequest(request: Request, method: string) {
  if (request.signal?.aborted) {
    return new Response(null, { status: 499 });
  }

  ensureServerWorker();
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/$/, "");
  const loader = routeModules[pathname];

  if (!loader) {
    return new Response(JSON.stringify({ error: `Not found: ${pathname}` }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const mod = await loader();
    const handler = mod[method];
    if (!handler) {
      return new Response(
        JSON.stringify({
          error: `Method ${method} not allowed on ${pathname}`,
        }),
        {
          status: 405,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    if (request.signal?.aborted) {
      return new Response(null, { status: 499 });
    }

    return await handler(request);
  } catch (err: unknown) {
    if (request.signal?.aborted || isBenignApiAbort(err)) {
      return new Response(null, { status: 499 });
    }

    const e = err && typeof err === "object" ? (err as Record<string, unknown>) : null;
    console.error(`[API Router Error] ${method} ${pathname}:`, err);
    return new Response(
      JSON.stringify({ error: typeof e?.message === "string" ? e.message : "Internal Server Error" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      GET: ({ request }: { request: Request }) => handleApiRequest(request, "GET"),
      POST: ({ request }: { request: Request }) => handleApiRequest(request, "POST"),
      PUT: ({ request }: { request: Request }) => handleApiRequest(request, "PUT"),
      DELETE: ({ request }: { request: Request }) =>
        handleApiRequest(request, "DELETE"),
      PATCH: ({ request }: { request: Request }) =>
        handleApiRequest(request, "PATCH"),
    },
  },
});
