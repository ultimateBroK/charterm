/**
 * instrumentation.ts — runs once when the TanStack Start server boots (Node.js / Bun runtime).
 * Starts the MT5 background worker (MCP polling + Telegram alerts) and periodic memory/DB maintenance
 * at server start so monitoring runs 24/7 even before any browser opens the app.
 */
import { installBenignNetworkPatches } from "./lib/common/benign-network-errors";

// Apply immediately on module load on the server (idempotent — won't double-wrap rsbuild patches)
installBenignNetworkPatches({ label: "instrumentation" });

export async function register() {
  installBenignNetworkPatches({ label: "instrumentation" });
  startServerMaintenanceLoop();
  try {
    const [{ loadRuntimeMcpConfig }, { ensureMt5BackgroundWorkerStarted }] =
      await Promise.all([
        import("./lib/mt5/runtime-config"),
        import("./lib/mt5/background-worker"),
      ]);
    const cfg = loadRuntimeMcpConfig();
    const telegramConfigStr = cfg.telegramConfig ? JSON.stringify(cfg.telegramConfig) : "";
    await ensureMt5BackgroundWorkerStarted(cfg.endpoint, cfg.apiKey, telegramConfigStr);
    console.log("[instrumentation] MT5 background worker started (24/7 monitoring)");
  } catch (e) {
    console.error("[instrumentation] failed to start MT5 background worker:", e);
  }
}

const MAINTENANCE_TIMER_KEY = Symbol.for("charterm.maintenance_timer_started");
type GlobalWithMaintenance = typeof globalThis & { [MAINTENANCE_TIMER_KEY]?: boolean };

function startServerMaintenanceLoop() {
  const g = globalThis as GlobalWithMaintenance;
  if (g[MAINTENANCE_TIMER_KEY]) return;
  g[MAINTENANCE_TIMER_KEY] = true;

  const runMaintenance = async () => {
    try {
      const [
        { pruneExpiredMemoryCache },
        { checkpointMainDb },
        { checkpointCandleDb },
        { pruneDispatchCache },
        { pruneJuliaCache },
      ] = await Promise.all([
        import("./lib/forex/cache"),
        import("./lib/db/sqlite"),
        import("./lib/forex/candle-storage"),
        import("./lib/signals/dispatcher"),
        import("./lib/signals/jev-bridge"),
      ]);

      pruneExpiredMemoryCache();
      checkpointMainDb();
      checkpointCandleDb();
      pruneDispatchCache();
      pruneJuliaCache();

      try {
        // Server-only node:sqlite module; must not be statically imported at top level
        const { evaluatePendingTrades } = await import("./lib/memory/trade-memory");
        await evaluatePendingTrades();
      } catch (evalErr) {
        console.warn("[maintenance] evaluatePendingTrades error:", evalErr);
      }
      const bunObj = (globalThis as unknown as { Bun?: { gc?: (force: boolean) => void } }).Bun;
      if (typeof bunObj?.gc === "function") {
        bunObj.gc(true);
      }
    } catch (err) {
      console.warn("[maintenance] scheduled memory cleanup error:", err);
    }
  };

  const timer = setInterval(() => {
    void runMaintenance();
  }, 5 * 60 * 1000);

  timer.unref?.();
}
