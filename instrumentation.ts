/**
 * instrumentation.ts — runs once when the TanStack Start server boots (Node.js runtime).
 * Starts the MT5 background worker (MCP polling + Telegram alerts) at server
 * start so monitoring runs 24/7 even before any browser opens the app. Config
 * comes from .data/mt5-server-config.json (single source of truth).
 *
 * No node:* imports here — everything is read via loadRuntimeMcpConfig(), so the
 * file stays clean for the Edge Runtime bundle (it only ever executes in Node).
 */
export async function register() {
  if (typeof window !== "undefined") return;
  if (typeof process !== "undefined" && process.on) {
    process.on("uncaughtException", (err: any) => {
      if (
        err?.code === "ECONNRESET" ||
        err?.message === "aborted" ||
        err?.name === "AbortError" ||
        err?.code === "EPIPE" ||
        err?.code === "ERR_STREAM_PREMATURE_CLOSE" ||
        (typeof err?.message === "string" && (err.message.includes("abortIncoming") || err.message.includes("aborted")))
      ) {
        return;
      }
      console.error("[instrumentation uncaughtException]", err);
    });
  }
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
