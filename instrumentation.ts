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
    const isBenign = (err: unknown, seen = new Set<unknown>()): boolean => {
      if (!err) return false;
      if (typeof err === "string") {
        return (
          err === "aborted" ||
          err.includes("ECONNRESET") ||
          err.includes("EPIPE") ||
          err.includes("ERR_STREAM_PREMATURE_CLOSE") ||
          err.includes("abortIncoming") ||
          err.includes("aborted")
        );
      }
      if (typeof err !== "object") return false;
      if (seen.has(err)) return false;
      seen.add(err);

      const e = err as Record<string, unknown>;
      const code = typeof e.code === "string" ? e.code : "";
      const name = typeof e.name === "string" ? e.name : "";
      const message = typeof e.message === "string" ? e.message : "";
      if (
        code === "ECONNRESET" ||
        code === "EPIPE" ||
        code === "ERR_STREAM_PREMATURE_CLOSE" ||
        name === "AbortError" ||
        message === "aborted" ||
        message.includes("abortIncoming") ||
        message.includes("aborted") ||
        message.includes("ECONNRESET") ||
        message.includes("EPIPE") ||
        message.includes("ERR_STREAM_PREMATURE_CLOSE")
      ) {
        return true;
      }

      if (e.cause && isBenign(e.cause, seen)) {
        return true;
      }

      return false;
    };

    process.on("uncaughtException", (err: unknown) => {
      if (isBenign(err)) return;
      console.error("[instrumentation uncaughtException]", err);
    });

    process.on("unhandledRejection", (reason: unknown) => {
      if (isBenign(reason)) return;
      console.error("[instrumentation unhandledRejection]", reason);
    });

    const INSTRUMENTATION_PATCH_KEY = Symbol.for("chart_lab.instrumentation_network_patches_applied");
    if (!(globalThis as any)[INSTRUMENTATION_PATCH_KEY]) {
      (globalThis as any)[INSTRUMENTATION_PATCH_KEY] = true;
      // Dynamically patch Node HTTP & net prototypes in Node.js runtime
      Promise.all([import("node:http"), import("node:net")])
        .then(([httpMod, netMod]) => {
          const http = httpMod.default || httpMod;
          const net = netMod.default || netMod;

          if (http?.IncomingMessage?.prototype?.emit) {
            const orig = http.IncomingMessage.prototype.emit;
            http.IncomingMessage.prototype.emit = function (
              type: string,
              ...args: unknown[]
            ) {
              if (type === "error" && isBenign(args[0])) {
                return false;
              }
              try {
                return orig.apply(this, [type, ...args] as [string, ...unknown[]]);
              } catch (thrown) {
                if (isBenign(thrown) || isBenign(args[0])) {
                  return false;
                }
                throw thrown;
              }
            };
          }

          if (http?.ServerResponse?.prototype?.emit) {
            const orig = http.ServerResponse.prototype.emit;
            http.ServerResponse.prototype.emit = function (
              type: string,
              ...args: unknown[]
            ) {
              if (type === "error" && isBenign(args[0])) {
                return false;
              }
              try {
                return orig.apply(this, [type, ...args] as [string, ...unknown[]]);
              } catch (thrown) {
                if (isBenign(thrown) || isBenign(args[0])) {
                  return false;
                }
                throw thrown;
              }
            };
          }

          if (net?.Socket?.prototype?.emit) {
            const orig = net.Socket.prototype.emit;
            net.Socket.prototype.emit = function (
              type: string,
              ...args: unknown[]
            ) {
              if (type === "error" && isBenign(args[0])) {
                return false;
              }
              try {
                return orig.apply(this, [type, ...args] as [string, ...unknown[]]);
              } catch (thrown) {
                if (isBenign(thrown) || isBenign(args[0])) {
                  return false;
                }
                throw thrown;
              }
            };
          }
        })
        .catch(() => {});
    }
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
