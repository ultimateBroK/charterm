import { defineConfig, loadEnv } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { pluginTailwindcss } from "@rsbuild/plugin-tailwindcss";
import { tanstackStart } from "@tanstack/react-start/plugin/rsbuild";
import Module from "node:module";
import http from "node:http";
import net from "node:net";
// Patch Rsbuild dev SSR runner: it strips "node:" from resolved external specifiers,
// which breaks "node:sqlite" because Node only exposes SQLite under the "node:" prefix.
const anyModule = Module as any;
const origResolveFilename = anyModule._resolveFilename;
const origLoad = anyModule._load;
if (origResolveFilename && origLoad) {
  anyModule._resolveFilename = function (request: string, ...args: any[]) {
    if (request === "sqlite") return "node:sqlite";
    return origResolveFilename.call(this, request, ...args);
  };
  anyModule._load = function (request: string, ...args: any[]) {
    if (request === "sqlite" || request === "node:sqlite") {
      return origLoad.call(this, "node:sqlite", ...args);
    }
    return origLoad.call(this, request, ...args);
  };
}
// Suppress DEP0040 punycode, DEP0169 url.parse, and experimental warnings (SQLite, Node 26+ localStorage)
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

// Suppress benign client abort socket errors (ECONNRESET / aborted) when browser cancels streaming requests
function isBenignNetworkError(err: unknown, seen = new Set<unknown>()): boolean {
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

  if (e.cause && isBenignNetworkError(e.cause, seen)) {
    return true;
  }

  return false;
}

// Intercept client reset/abort errors directly on Node HTTP/net prototypes and console/stderr
// so that abortIncoming() in node:_http_server and Connect/TanStack Start handlers never leak noisy errors.
const RSBUILD_PATCH_KEY = Symbol.for("charterm.rsbuild_network_patches_applied");
type GlobalWithPatch = typeof globalThis & { [RSBUILD_PATCH_KEY]?: boolean };
const globalPatchStore = globalThis as GlobalWithPatch;

if (!globalPatchStore[RSBUILD_PATCH_KEY]) {
  globalPatchStore[RSBUILD_PATCH_KEY] = true;

  // Annotate aborted requests with 499 (Client Closed Request) so TanStack Start
  // resolveErrorStatus recognizes it as client abort and skips console.error(error)
  if (http?.IncomingMessage?.prototype?.destroy) {
    const origIncomingDestroy = http.IncomingMessage.prototype.destroy;
    http.IncomingMessage.prototype.destroy = function (this: http.IncomingMessage, error?: Error) {
      if (error && isBenignNetworkError(error)) {
        try {
          const decorated = error as Error & { status?: number; statusCode?: number };
          decorated.status = 499;
          decorated.statusCode = 499;
        } catch {}
      }
      return origIncomingDestroy.call(this, error);
    };
  }

  // Intercept console.error and console.warn to suppress benign socket abort noise
  const origConsoleError = console.error;
  console.error = function (...args: unknown[]) {
    if (args.some((arg) => isBenignNetworkError(arg))) {
      return;
    }
    return origConsoleError.apply(this, args);
  };

  const origConsoleWarn = console.warn;
  console.warn = function (...args: unknown[]) {
    if (args.some((arg) => isBenignNetworkError(arg))) {
      return;
    }
    return origConsoleWarn.apply(this, args);
  };

  // Contingency guard: intercept raw process.stderr.write from Connect finalhandler or low-level loggers
  if (typeof process !== "undefined" && process.stderr && typeof process.stderr.write === "function") {
    const origStderrWrite = process.stderr.write.bind(process.stderr);
    process.stderr.write = function (
      chunk: Uint8Array | string,
      encodingOrCb?: BufferEncoding | ((err?: Error | null) => void),
      cb?: (err?: Error | null) => void
    ): boolean {
      const str = typeof chunk === "string" ? chunk : chunk?.toString?.();
      if (typeof str === "string" && isBenignNetworkError(str)) {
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

  const origIncomingEmit = http.IncomingMessage.prototype.emit;
  http.IncomingMessage.prototype.emit = function (this: http.IncomingMessage, type: string, ...args: unknown[]) {
    if (type === "error" && isBenignNetworkError(args[0])) {
      return false;
    }
    try {
      return origIncomingEmit.apply(this, [type, ...args] as [string, ...unknown[]]);
    } catch (thrown) {
      if (isBenignNetworkError(thrown) || isBenignNetworkError(args[0])) {
        return false;
      }
      throw thrown;
    }
  };

  const origResponseEmit = http.ServerResponse.prototype.emit;
  http.ServerResponse.prototype.emit = function (this: http.ServerResponse, type: string, ...args: unknown[]) {
    if (type === "error" && isBenignNetworkError(args[0])) {
      return false;
    }
    try {
      return origResponseEmit.apply(this, [type, ...args] as [string, ...unknown[]]);
    } catch (thrown) {
      if (isBenignNetworkError(thrown) || isBenignNetworkError(args[0])) {
        return false;
      }
      throw thrown;
    }
  };

  const origSocketEmit = net.Socket.prototype.emit;
  net.Socket.prototype.emit = function (this: net.Socket, type: string, ...args: unknown[]) {
    if (type === "error" && isBenignNetworkError(args[0])) {
      return false;
    }
    try {
      return origSocketEmit.apply(this, [type, ...args] as [string, ...unknown[]]);
    } catch (thrown) {
      if (isBenignNetworkError(thrown) || isBenignNetworkError(args[0])) {
        return false;
      }
      throw thrown;
    }
  };

  process.on("uncaughtException", (err: unknown) => {
    if (isBenignNetworkError(err)) return;
    console.error("[UncaughtException]", err);
  });

  process.on("unhandledRejection", (reason: unknown) => {
    if (isBenignNetworkError(reason)) return;
    console.error("[UnhandledRejection]", reason);
  });
}


const { parsed: envFile } = loadEnv({ prefixes: ["NEXT_PUBLIC_"] });
const env = { ...process.env, ...envFile };
const isLowMem = process.env.RSBUILD_LOW_MEM === "1";

export default defineConfig({
  plugins: [
    pluginReact(),
    pluginTailwindcss(),
    tanstackStart(),
  ],
  source: {
    define: {
      "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV || "development"),
      "process.env.NEXT_PUBLIC_DESK_AURORA": JSON.stringify(env?.NEXT_PUBLIC_DESK_AURORA ?? ""),
      "process.env.NEXT_PUBLIC_DEEPSEEK_MODEL": JSON.stringify(env?.NEXT_PUBLIC_DEEPSEEK_MODEL ?? "deepseek-flash"),
      "process.env.NEXT_PUBLIC_BRAND_ID": JSON.stringify(env?.NEXT_PUBLIC_BRAND_ID ?? "charterm"),
    },
  },
  splitChunks: {
    cacheGroups: {
      libCharts: {
        name: "lib-charts",
        test: /[\\/]node_modules[\\/](recharts|d3-[^\\/]+)[\\/]/,
        priority: 20,
        chunks: "all",
      },
      libFlow: {
        name: "lib-flow",
        test: /[\\/]node_modules[\\/](@xyflow\/react|@dagrejs\/dagre)[\\/]/,
        priority: 20,
        chunks: "all",
      },
      libAssistant: {
        name: "lib-assistant",
        test: /[\\/]node_modules[\\/](@assistant-ui|@ai-sdk|streamdown|sugar-high)[\\/]/,
        priority: 20,
        chunks: "all",
      },
      libReactCore: {
        name: "lib-react-core",
        test: /[\\/]node_modules[\\/](react|react-dom|@tanstack)[\\/]/,
        priority: 20,
        chunks: "all",
      },
    },
  },
  performance: {
    removeConsole: process.env.NODE_ENV === "production" ? ["log"] : false,
  },
  output: {
    sourceMap: {
      js:
        !isLowMem && process.env.NODE_ENV === "development"
          ? "cheap-module-source-map"
          : false,
      css: !isLowMem && process.env.NODE_ENV === "development",
    },
    legalComments: "none",
  },
  tools: {
    rspack: {
      ignoreWarnings: [/supports-color/],
      watchOptions: {
        ignored: [
          "**/.git/**",
          "**/node_modules/**",
          "**/data/**",
          "**/.pixi/**",
          "**/target/**",
          "**/.codegraph/**",
          "**/.cache/**",
          "**/dist/**",
          "**/docs/**",
          "**/.tanstack/**",
        ],
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    setup: ({ server }) => {

      // Attach early middleware to silence aborted/reset streams on incoming requests & responses
      server.middlewares.use((req, res, next) => {
        req.on("error", (err: unknown) => {
          if (isBenignNetworkError(err)) return;
        });
        res.on("error", (err: unknown) => {
          if (isBenignNetworkError(err)) return;
        });
        if (req.socket && !(req.socket as any).__benignPatched) {
          (req.socket as any).__benignPatched = true;
          req.socket.on("error", (err: unknown) => {
            if (isBenignNetworkError(err)) return;
          });
        }
        next();
      });

      // Early Connect error-handling middleware
      server.middlewares.use((err: unknown, req: http.IncomingMessage, res: http.ServerResponse, next: (err?: unknown) => void) => {
        if (isBenignNetworkError(err)) {
          if (!res.headersSent && !res.writableEnded) {
            res.destroy();
          }
          return;
        }
        next(err);
      });

      if (server?.httpServer) {
        server.httpServer.on("clientError", (err: unknown, socket) => {
          if (isBenignNetworkError(err) || !socket.writable) {
            return socket.destroy();
          }
          socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
        });
      }

      // Post-setup callback: runs after built-in middlewares and SSR handler to catch any unhandled aborts
      return () => {
        server.middlewares.use((err: unknown, req: http.IncomingMessage, res: http.ServerResponse, next: (err?: unknown) => void) => {
          if (isBenignNetworkError(err)) {
            if (!res.headersSent && !res.writableEnded) {
              res.destroy();
            }
            return;
          }
          next(err);
        });
      };
    },
  },
});
