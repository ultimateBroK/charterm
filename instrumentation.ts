/**
 * instrumentation.ts — runs once when the TanStack Start server boots (Node.js runtime).
 * Starts the MT5 background worker (MCP polling + Telegram alerts) at server
 * start so monitoring runs 24/7 even before any browser opens the app. Config
 * comes from .data/mt5-server-config.json (single source of truth).
 *
 * No node:* imports here — everything is read via loadRuntimeMcpConfig(), so the
 * file stays clean for the Edge Runtime bundle (it only ever executes in Node).
 */
const INSTRUMENTATION_PATCH_KEY = Symbol.for("charterm.instrumentation_network_patches_applied");
type GlobalWithInstrumentationPatch = typeof globalThis & { [INSTRUMENTATION_PATCH_KEY]?: boolean };

function isBenign(err: unknown, seen = new Set<unknown>()): boolean {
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

  if (e.cause && isBenign(e.cause, seen)) {
    return true;
  }

  return false;
}

function applyNetworkPatches() {
  if (typeof window !== "undefined") return;
  const store = globalThis as GlobalWithInstrumentationPatch;
  if (store[INSTRUMENTATION_PATCH_KEY]) return;
  store[INSTRUMENTATION_PATCH_KEY] = true;

  if (typeof console !== "undefined") {
    const origConsoleError = console.error;
    console.error = function (...args: unknown[]) {
      if (args.some((arg) => isBenign(arg))) {
        return;
      }
      return origConsoleError.apply(this, args);
    };

    const origConsoleWarn = console.warn;
    console.warn = function (...args: unknown[]) {
      if (args.some((arg) => isBenign(arg))) {
        return;
      }
      return origConsoleWarn.apply(this, args);
    };
  }

  if (
    typeof window === "undefined" &&
    typeof process !== "undefined" &&
    !process.env.LOCALSTORAGE_FILE
  ) {
    try {
      Object.defineProperty(globalThis, "localStorage", {
        value: undefined,
        configurable: true,
        writable: true,
      });
    } catch {
      // Ignore if already restricted
    }
  }

  if (typeof process !== "undefined" && typeof process.emitWarning === "function") {
    const origEmitWarning = process.emitWarning.bind(process);
    process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
      let code: string | undefined;
      if (typeof warning === "object" && warning !== null && "code" in warning) {
        const codeVal = warning.code;
        code = typeof codeVal === "string" ? codeVal : undefined;
      } else if (typeof args[1] === "string" && args[1].startsWith("DEP")) {
        code = args[1];
      } else if (typeof args[0] === "string" && args[0].startsWith("DEP")) {
        code = args[0];
      }
      const msg =
        typeof warning === "string"
          ? warning
          : warning instanceof Error
            ? warning.message
            : "";

      if (
        code === "DEP0040" ||
        code === "DEP0169" ||
        code === "ERR_EXPERIMENTAL_LOCALSTORAGE" ||
        msg.includes("punycode") ||
        msg.includes("url.parse") ||
        msg.includes("localStorage is not available") ||
        msg.includes("--localstorage-file") ||
        msg.includes("SQLite is an experimental feature")
      ) {
        return;
      }
      return (origEmitWarning as (w: unknown, ...a: unknown[]) => void)(warning, ...args);
    }) as typeof process.emitWarning;
  }

  if (typeof process !== "undefined" && process.stderr && typeof process.stderr.write === "function") {
    const origStderrWrite = process.stderr.write.bind(process.stderr);
    process.stderr.write = function (
      chunk: Uint8Array | string,
      encodingOrCb?: BufferEncoding | ((err?: Error | null) => void),
      cb?: (err?: Error | null) => void
    ): boolean {
      const str = typeof chunk === "string" ? chunk : chunk?.toString?.();
      if (typeof str === "string" && isBenign(str)) {
        const callback = typeof encodingOrCb === "function" ? encodingOrCb : cb;
        if (callback) callback();
        return true;
      }
      if (typeof encodingOrCb === "function") {
        return origStderrWrite(chunk, encodingOrCb);
      }
      return origStderrWrite(chunk, encodingOrCb, cb);
    };
  }

  if (typeof process !== "undefined" && process.on) {
    process.on("uncaughtException", (err: unknown) => {
      if (isBenign(err)) return;
      console.error("[instrumentation uncaughtException]", err);
    });

    process.on("unhandledRejection", (reason: unknown) => {
      if (isBenign(reason)) return;
      console.error("[instrumentation unhandledRejection]", reason);
    });
  }

  // Dynamically patch Node HTTP & net prototypes in Node.js runtime
  Promise.all([import("node:http"), import("node:net")])
    .then(([httpMod, netMod]) => {
      const http = httpMod.default || httpMod;
      const net = netMod.default || netMod;

      if (http?.IncomingMessage?.prototype?.destroy) {
        const origDestroy = http.IncomingMessage.prototype.destroy;
        http.IncomingMessage.prototype.destroy = function (this: unknown, error?: Error) {
          if (error && isBenign(error)) {
            try {
              const decorated = error as Error & { status?: number; statusCode?: number };
              decorated.status = 499;
              decorated.statusCode = 499;
            } catch {}
          }
          return origDestroy.call(this, error);
        };
      }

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

// Apply immediately on module load in Node
applyNetworkPatches();

export async function register() {
  applyNetworkPatches();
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
