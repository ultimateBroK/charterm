// @ts-ignore - Generated at build time by rsbuild build
import entry from "../dist/server/index.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "../instrumentation.js";

// Boot 24/7 MT5 worker
register().catch((err) => console.error("[prod-server] MT5 worker start error:", err));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, "../dist/client");
const publicDir = path.resolve(__dirname, "../public");
const port = Number(process.env.PORT) || 3000;

const COMPRESSIBLE_EXT = /\.(js|mjs|css|svg|json|html|txt|xml|map)$/i;
const COMPRESSIBLE_MIME = /^(text\/|application\/(javascript|json|xml|xhtml\+xml)|image\/svg\+xml)/i;
const MIN_COMPRESS_BYTES = 1024;
const MAX_GZIP_CACHE_ITEMS = 64;

// Bounded LRU cache for gzipped immutable /assets/* payloads (zero repeated CPU cost)
const gzipAssetCache = new Map<string, { body: Uint8Array<ArrayBuffer>; type: string }>();

function safeResolve(baseDir: string, pathname: string): string | null {
  const rel = pathname.replace(/^\/+/, "");
  const resolved = path.resolve(baseDir, rel);
  if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function acceptsGzip(req: Request): boolean {
  const enc = req.headers.get("accept-encoding");
  return typeof enc === "string" && enc.includes("gzip");
}

function putGzipCache(key: string, entryVal: { body: Uint8Array<ArrayBuffer>; type: string }) {
  if (gzipAssetCache.has(key)) gzipAssetCache.delete(key);
  else if (gzipAssetCache.size >= MAX_GZIP_CACHE_ITEMS) {
    const oldest = gzipAssetCache.keys().next().value;
    if (oldest !== undefined) gzipAssetCache.delete(oldest);
  }
  gzipAssetCache.set(key, entryVal);
}

async function compressResponseIfEligible(req: Request, res: Response): Promise<Response> {
  if (!acceptsGzip(req) || req.method === "HEAD") return res;
  if (res.headers.has("content-encoding")) return res;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("text/event-stream") || !COMPRESSIBLE_MIME.test(contentType)) {
    return res;
  }
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength < MIN_COMPRESS_BYTES) {
    return new Response(buf, { status: res.status, statusText: res.statusText, headers: res.headers });
  }
  const gz = Bun.gzipSync(buf, { level: 6 });
  const headers = new Headers(res.headers);
  headers.set("Content-Encoding", "gzip");
  headers.set("Vary", "Accept-Encoding");
  headers.set("Content-Length", String(gz.byteLength));
  return new Response(gz, { status: res.status, statusText: res.statusText, headers });
}

console.log(
  `🚀 TanStack Start production server running at http://0.0.0.0:${port}`
);

Bun.serve({
  port,
  hostname: "0.0.0.0",
  // Default is 10s; 255s is Bun's max finite idle timeout so slow SSR/API/AI calls don't abort early.
  idleTimeout: 255,
  async fetch(req: Request, server) {
    const url = new URL(req.url);
    const pathname = url.pathname;

    // 1. Try static immutable assets in dist/client
    if (pathname.startsWith("/assets/")) {
      const filePath = safeResolve(clientDir, pathname);
      if (!filePath) return new Response("Forbidden", { status: 403 });

      const wantGzip = acceptsGzip(req) && COMPRESSIBLE_EXT.test(pathname);
      if (wantGzip) {
        const cached = gzipAssetCache.get(pathname);
        if (cached) {
          gzipAssetCache.delete(pathname);
          gzipAssetCache.set(pathname, cached);
          return new Response(cached.body, {
            headers: {
              "Content-Type": cached.type,
              "Content-Encoding": "gzip",
              "Vary": "Accept-Encoding",
              "Cache-Control": "public, max-age=31536000, immutable",
            },
          });
        }
      }

      const file = Bun.file(filePath);
      if (await file.exists()) {
        if (wantGzip && file.size >= MIN_COMPRESS_BYTES) {
          const raw = new Uint8Array(await file.arrayBuffer());
          const gz = Bun.gzipSync(raw, { level: 6 });
          const mime = file.type || "application/octet-stream";
          putGzipCache(pathname, { body: gz, type: mime });
          return new Response(gz, {
            headers: {
              "Content-Type": mime,
              "Content-Encoding": "gzip",
              "Vary": "Accept-Encoding",
              "Cache-Control": "public, max-age=31536000, immutable",
            },
          });
        }
        return new Response(file, {
          headers: { "Cache-Control": "public, max-age=31536000, immutable" },
        });
      }
      // A miss means the running bundle and dist/client disagree (e.g. a build
      // rewrote dist under a live server). Falling through to SSR would answer
      // this .js request with HTML, which the browser reports as "Failed to
      // fetch dynamically imported module" — 404 says what actually happened.
      return new Response("Not Found", { status: 404 });
    }

    // 2. Try static public files (manifest.json, favicon, sounds, etc.)
    if (pathname !== "/") {
      const publicPath = safeResolve(publicDir, pathname);
      if (publicPath) {
        const pubFile = Bun.file(publicPath);
        if (await pubFile.exists()) {
          return new Response(pubFile, {
            headers: { "Cache-Control": "public, max-age=86400" },
          });
        }
      }
    }

    // 3. Fallback to SSR / API handler
    // Disable idle timeout on persistent SSE and long-running AI streaming endpoints.
    const isStreamRoute =
      pathname === "/api/desk/candle-stream" ||
      pathname === "/api/mt5/events" ||
      pathname.startsWith("/api/chat");
    if (isStreamRoute) {
      server.timeout(req, 0);
    }

    const res: Response = await (entry as any).fetch(req);
    if (isStreamRoute) {
      return res;
    }
    return compressResponseIfEligible(req, res);
  },
});
