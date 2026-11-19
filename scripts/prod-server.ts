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

    // 1. Try static assets in dist/client
    if (pathname.startsWith("/assets/")) {
      const filePath = path.join(clientDir, pathname);
      const file = Bun.file(filePath);
      if (await file.exists()) {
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

    // 2. Try static public files (manifest.json, favicon, etc.)
    const publicPath = path.join(publicDir, pathname);
    const pubFile = Bun.file(publicPath);
    if (pathname !== "/" && (await pubFile.exists())) {
      return new Response(pubFile);
    }

    // 3. Fallback to SSR / API handler
    // Disable idle timeout on persistent SSE and long-running AI streaming endpoints.
    if (pathname === "/api/desk/candle-stream" || pathname.startsWith("/api/chat")) {
      server.timeout(req, 0);
    }

    return (entry as any).fetch(req);
  },
});
