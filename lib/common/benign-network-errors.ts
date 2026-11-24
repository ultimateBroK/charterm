/**
 * Shared benign client-abort / socket-reset filter & idempotent Node runtime patcher.
 * Deduplicates the identical logic previously copy-pasted across rsbuild.config.ts,
 * instrumentation.ts, and src/routes/api.$.ts, and ensures patches only wrap prototypes once.
 */

const BENIGN_CODES = new Set([
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
  "ERR_STREAM_PREMATURE_CLOSE",
  "ERR_HTTP_REQUEST_TIMEOUT",
]);

const BENIGN_SUBSTRINGS = [
  "aborted",
  "The operation was aborted",
  "premature close",
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
  "ERR_STREAM_PREMATURE_CLOSE",
  "ERR_HTTP_REQUEST_TIMEOUT",
  "abortIncoming",
  "socketOnClose",
];

const BENIGN_STACK_SUBSTRINGS = [
  "abortIncoming",
  "socketOnClose",
  "ECONNRESET",
  "ERR_STREAM_PREMATURE_CLOSE",
];

function includesAny(text: string, needles: readonly string[]): boolean {
  for (let i = 0; i < needles.length; i++) {
    if (text.includes(needles[i]!)) return true;
  }
  return false;
}

export function isBenignNetworkError(err: unknown, seen = new Set<unknown>()): boolean {
  if (!err) return false;
  if (typeof err === "string") {
    return err === "aborted" || includesAny(err, BENIGN_SUBSTRINGS);
  }
  if (typeof err !== "object") return false;
  if (seen.has(err)) return false;
  seen.add(err);

  const e = err as Record<string, unknown>;
  const code = typeof e.code === "string" ? e.code : "";
  const name = typeof e.name === "string" ? e.name : "";
  const message = typeof e.message === "string" ? e.message : "";
  const stack = typeof e.stack === "string" ? e.stack : "";

  if (BENIGN_CODES.has(code) || name === "AbortError") {
    return true;
  }

  if (message === "aborted" || (message.length > 0 && includesAny(message, BENIGN_SUBSTRINGS))) {
    return true;
  }

  if (stack.length > 0 && includesAny(stack, BENIGN_STACK_SUBSTRINGS)) {
    return true;
  }

  if (e.cause && isBenignNetworkError(e.cause, seen)) {
    return true;
  }

  return false;
}

const WARNING_PATCH_KEY = Symbol.for("charterm.node_warning_patch_applied");
const NETWORK_PATCH_KEY = Symbol.for("charterm.network_patches_applied");
const HTTP_NET_PATCH_KEY = Symbol.for("charterm.http_net_patches_applied");

type GlobalPatchStore = typeof globalThis & {
  [WARNING_PATCH_KEY]?: boolean;
  [NETWORK_PATCH_KEY]?: boolean;
  [HTTP_NET_PATCH_KEY]?: boolean;
};

/**
 * Suppresses noisy Node deprecation/experimental warnings (punycode, url.parse,
 * experimental SQLite, and Node 26+ localStorage notice). Idempotent across realms.
 */
export function suppressNoisyNodeWarnings(): void {
  if (typeof window !== "undefined" || typeof process === "undefined") return;
  const store = globalThis as GlobalPatchStore;
  if (store[WARNING_PATCH_KEY]) return;
  store[WARNING_PATCH_KEY] = true;

  if (!process.env.LOCALSTORAGE_FILE) {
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

  if (typeof process.emitWarning === "function") {
    const origEmitWarning = process.emitWarning.bind(process);
    process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
      let code: string | undefined;
      if (typeof warning === "object" && warning !== null && "code" in warning) {
        const codeVal = (warning as { code?: unknown }).code;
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
}

function patchEmitPrototype(proto: { emit?: (type: string, ...args: unknown[]) => unknown } | undefined) {
  if (!proto?.emit) return;
  const orig = proto.emit;
  proto.emit = function (this: unknown, type: string, ...args: unknown[]) {
    if (type === "error" && isBenignNetworkError(args[0])) {
      return false;
    }
    try {
      return orig.apply(this, [type, ...args]);
    } catch (thrown) {
      if (isBenignNetworkError(thrown) || isBenignNetworkError(args[0])) {
        return false;
      }
      throw thrown;
    }
  };
}

export function patchHttpNetPrototypes(
  http: {
    IncomingMessage?: { prototype?: { destroy?: (error?: Error) => unknown; emit?: (type: string, ...args: unknown[]) => unknown } };
    ServerResponse?: { prototype?: { emit?: (type: string, ...args: unknown[]) => unknown } };
  },
  net: {
    Socket?: { prototype?: { emit?: (type: string, ...args: unknown[]) => unknown } };
  },
): void {
  const store = globalThis as GlobalPatchStore;
  if (store[HTTP_NET_PATCH_KEY]) return;
  store[HTTP_NET_PATCH_KEY] = true;

  const incomingProto = http?.IncomingMessage?.prototype;
  if (incomingProto?.destroy) {
    const origDestroy = incomingProto.destroy;
    incomingProto.destroy = function (this: unknown, error?: Error) {
      if (error && isBenignNetworkError(error)) {
        try {
          const decorated = error as Error & { status?: number; statusCode?: number };
          decorated.status = 499;
          decorated.statusCode = 499;
        } catch {}
      }
      return origDestroy.call(this, error);
    };
  }

  patchEmitPrototype(incomingProto);
  patchEmitPrototype(http?.ServerResponse?.prototype);
  patchEmitPrototype(net?.Socket?.prototype);
}

/**
 * Installs console, stderr, process error listeners, and optional HTTP/net prototype patches once.
 */
export function installBenignNetworkPatches(options?: {
  http?: Parameters<typeof patchHttpNetPrototypes>[0];
  net?: Parameters<typeof patchHttpNetPrototypes>[1];
  label?: string;
}): void {
  if (typeof window !== "undefined") return;
  suppressNoisyNodeWarnings();

  const store = globalThis as GlobalPatchStore;
  if (!store[NETWORK_PATCH_KEY]) {
    store[NETWORK_PATCH_KEY] = true;

    if (typeof console !== "undefined") {
      const origConsoleError = console.error;
      console.error = function (...args: unknown[]) {
        if (args.some((arg) => isBenignNetworkError(arg))) return;
        return origConsoleError.apply(this, args);
      };

      const origConsoleWarn = console.warn;
      console.warn = function (...args: unknown[]) {
        if (args.some((arg) => isBenignNetworkError(arg))) return;
        return origConsoleWarn.apply(this, args);
      };
    }

    if (typeof process !== "undefined" && process.stderr && typeof process.stderr.write === "function") {
      const origStderrWrite = process.stderr.write.bind(process.stderr);
      process.stderr.write = function (
        chunk: Uint8Array | string,
        encodingOrCb?: BufferEncoding | ((err?: Error | null) => void),
        cb?: (err?: Error | null) => void,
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

    if (typeof process !== "undefined" && typeof process.on === "function") {
      const prefix = options?.label ? `[${options.label}]` : "";
      process.on("uncaughtException", (err: unknown) => {
        if (isBenignNetworkError(err)) return;
        console.error(`${prefix}[UncaughtException]`, err);
      });
      process.on("unhandledRejection", (reason: unknown) => {
        if (isBenignNetworkError(reason)) return;
        console.error(`${prefix}[UnhandledRejection]`, reason);
      });
    }
  }

  if (options?.http && options?.net) {
    patchHttpNetPrototypes(options.http, options.net);
  } else if (!store[HTTP_NET_PATCH_KEY]) {
    Promise.all([import("node:http"), import("node:net")])
      .then(([httpMod, netMod]) => {
        patchHttpNetPrototypes(httpMod.default || httpMod, netMod.default || netMod);
      })
      .catch(() => {});
  }
}
