import { createFileRoute } from "@tanstack/react-router";
import { isBenignNetworkError } from "@/lib/common/benign-network-errors";

const routeModules: Record<string, () => Promise<any>> = {
  "/api/chat": () => import("@/app/api/chat/route"),
  "/api/models": () => import("@/app/api/models/route"),
  "/api/storage": () => import("@/app/api/storage/route"),
  "/api/audio/tts": () => import("@/app/api/audio/tts/route"),
  "/api/desk/calendar": () => import("@/app/api/desk/calendar/route"),
  "/api/desk/session": () => import("@/app/api/desk/session/route"),
  "/api/desk/watchlist": () => import("@/app/api/desk/watchlist/route"),
  "/api/desk/series": () => import("@/app/api/desk/series/route"),
  "/api/desk/market-schedule": () =>
    import("@/app/api/desk/market-schedule/route"),
  "/api/desk/smc": () => import("@/app/api/desk/smc/route"),
  "/api/desk/correlation": () => import("@/app/api/desk/correlation/route"),
  "/api/desk/prefs": () => import("@/app/api/desk/prefs/route"),
  "/api/desk/symbols": () => import("@/app/api/desk/symbols/route"),
  "/api/desk/interpret": () => import("@/app/api/desk/interpret/route"),
  "/api/desk/candle-stream": () => import("@/app/api/desk/candle-stream/route"),
  "/api/desk/cache": () => import("@/app/api/desk/cache/route"),
  "/api/desk/smc-quant": () => import("@/app/api/desk/smc-quant/route"),
  "/api/desk/price-action-signal": () =>
    import("@/app/api/desk/price-action-signal/route"),
  "/api/desk/price-action-backtest": () =>
    import("@/app/api/desk/price-action-backtest/route"),
  "/api/desk/playbook": () => import("@/app/api/desk/playbook/route"),
  "/api/desk/playbook/signals": () =>
    import("@/app/api/desk/playbook/signals/route"),
  "/api/desk/algo/backtest": () => import("@/app/api/desk/algo/backtest/route"),
  "/api/desk/algo/discover": () => import("@/app/api/desk/algo/discover/route"),
  "/api/desk/algo/ai-generate": () => import("@/app/api/desk/algo/ai-generate/route"),
  "/api/desk/algo/strategies": () => import("@/app/api/desk/algo/strategies/route"),
  "/api/desk/algo/export": () => import("@/app/api/desk/algo/export/route"),
  "/api/mt5/account": () => import("@/app/api/mt5/account/route"),
  "/api/mt5/events": () => import("@/app/api/mt5/events/route"),
  "/api/mt5/price": () => import("@/app/api/mt5/price/route"),
  "/api/mt5/webhook": () => import("@/app/api/mt5/webhook/route"),
  "/api/mt5/config": () => import("@/app/api/mt5/config/route"),
  "/api/mt5/risk-guard": () => import("@/app/api/mt5/risk-guard/route"),
  "/api/mt5/shadow-counterfactuals": () =>
    import("@/app/api/mt5/shadow-counterfactuals/route"),
  "/api/mt5/trade-chart": () => import("@/app/api/mt5/trade-chart/route"),
  "/api/mt5/strategy-fingerprint": () =>
    import("@/app/api/mt5/strategy-fingerprint/route"),
  "/api/gate/account": () => import("@/app/api/gate/account/route"),
  "/api/gate/config": () => import("@/app/api/gate/config/route"),
  "/api/gate/history": () => import("@/app/api/gate/history/route"),
  "/api/gate/telegram-report": () =>
    import("@/app/api/gate/telegram-report/route"),
  "/api/propr/config": () => import("@/app/api/propr/config/route"),
  "/api/propr/account": () => import("@/app/api/propr/account/route"),
  "/api/propr/stream": () => import("@/app/api/propr/stream/route"),
  "/api/propr/orders": () => import("@/app/api/propr/orders/route"),
  "/api/propr/margin-config": () => import("@/app/api/propr/margin-config/route"),
  "/api/telegram/test": () => import("@/app/api/telegram/test/route"),
  "/api/telegram/send-positions": () =>
    import("@/app/api/telegram/send-positions/route"),
  "/api/telegram/send-direct-positions": () =>
    import("@/app/api/telegram/send-direct-positions/route"),
  "/api/telegram/test-chart": () =>
    import("@/app/api/telegram/test-chart/route"),
  "/api/telegram/send-position-charts": () =>
    import("@/app/api/telegram/send-position-charts/route"),
  "/api/telegram/send-account-growth": () =>
    import("@/app/api/telegram/send-account-growth/route"),
};

const SERVER_WORKER_BOOTED = Symbol.for("charterm.server_worker_booted");

function ensureServerWorker() {
  if ((globalThis as Record<string | symbol, unknown>)[SERVER_WORKER_BOOTED] || typeof window !== "undefined") return;
  (globalThis as Record<string | symbol, unknown>)[SERVER_WORKER_BOOTED] = true;
  import("@/instrumentation")
    .then(({ register }) => register?.())
    .catch((err) => console.error("[API Router] MT5 worker boot error:", err));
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
    if (request.signal?.aborted || isBenignNetworkError(err)) {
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
