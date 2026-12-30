import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import crypto from "node:crypto";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { clearProprCredentialsCache, saveProprCredentials } from "./runtime-config";
import {
  execCurlFetch,
  isCloudflareHtmlChallenge,
  proprFetch,
  resetProprTransportCache,
} from "./transport";
import { ProprWsHub, resolveWsBridgeCommand } from "./ws-hub";

describe("Propr Cloudflare-resilient transport", () => {
  const origNoProxy = process.env.NO_PROXY;
  const origLowerNoProxy = process.env.no_proxy;
  let servers: Server[] = [];

  beforeEach(() => {
    resetProprTransportCache();
    process.env.NO_PROXY = "127.0.0.1,localhost";
    process.env.no_proxy = "127.0.0.1,localhost";
  });

  afterEach(async () => {
    resetProprTransportCache();
    if (origNoProxy === undefined) delete process.env.NO_PROXY;
    else process.env.NO_PROXY = origNoProxy;
    if (origLowerNoProxy === undefined) delete process.env.no_proxy;
    else process.env.no_proxy = origLowerNoProxy;

    for (const srv of servers) {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
    servers = [];
  });

  test("isCloudflareHtmlChallenge detects Cloudflare 403 HTML but ignores JSON 403", () => {
    const cfHeaders = new Headers({ server: "cloudflare", "content-type": "text/html" });
    expect(
      isCloudflareHtmlChallenge(403, cfHeaders, "<html><head><title>403 Forbidden</title></head></html>"),
    ).toBe(true);

    const apiHeaders = new Headers({ server: "cloudflare", "content-type": "application/json" });
    expect(isCloudflareHtmlChallenge(403, apiHeaders, '{"error":"Forbidden"}')).toBe(false);
    expect(isCloudflareHtmlChallenge(200, cfHeaders, "<html>ok</html>")).toBe(false);
  });

  test("proprFetch delegates directly to fetchImpl when provided", async () => {
    let calledUrl = "";
    const mockFetch: typeof fetch = (async (input) => {
      calledUrl = String(input);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const res = await proprFetch("https://api.propr.xyz/v1/health", {
      headers: { Accept: "application/json" },
      fetchImpl: mockFetch,
    });
    expect(calledUrl).toBe("https://api.propr.xyz/v1/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  test("execCurlFetch preserves headers, status code, and JSON POST body via stdin config", async () => {
    let receivedMethod = "";
    let receivedKey = "";
    let receivedBody = "";

    const srv = createServer((req, res) => {
      receivedMethod = req.method ?? "";
      receivedKey = String(req.headers["x-api-key"] ?? "");
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        receivedBody = Buffer.concat(chunks).toString("utf-8");
        res.writeHead(201, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ accepted: true, echo: JSON.parse(receivedBody) }));
      });
    });
    servers.push(srv);

    await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", () => resolve()));
    const addr = srv.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;

    const payload = JSON.stringify({ symbol: "XAUUSD", note: 'line1\nline2 "quoted"' });
    const res = await execCurlFetch(`http://127.0.0.1:${port}/orders`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-API-Key": "pk_live_secret_test",
      },
      body: payload,
      timeoutMs: 5_000,
    });

    expect(res.status).toBe(201);
    expect(receivedMethod).toBe("POST");
    expect(receivedKey).toBe("pk_live_secret_test");
    expect(receivedBody).toBe(payload);
    expect(await res.json()).toEqual({
      accepted: true,
      echo: { symbol: "XAUUSD", note: 'line1\nline2 "quoted"' },
    });
  });

  test("mutation requests are never replayed after an HTML 403", async () => {
    let calls = 0;
    const srv = createServer((_req, res) => {
      calls++;
      res.writeHead(403, { server: "cloudflare", "content-type": "text/html" });
      res.end("<html><head><title>403 Forbidden</title></head></html>");
    });
    servers.push(srv);
    await new Promise<void>(resolve => srv.listen(0, "127.0.0.1", resolve));
    const address = srv.address();
    if (!address || typeof address === "string") throw new Error("Missing local port");
    for (const method of ["POST", "PUT"]) {
      const response = await proprFetch(`http://127.0.0.1:${address.port}/orders`, { method, headers: {} });
      expect(response.status).toBe(403);
      await response.text();
    }
    expect(calls).toBe(2);
  });

  test("proprFetch falls back to curl on Cloudflare 403 HTML and caches curl preference for host", async () => {
    let requestCount = 0;
    const srv = createServer((req, res) => {
      requestCount++;
      const ua = String(req.headers["user-agent"] ?? "").toLowerCase();
      if (!ua.startsWith("curl/")) {
        res.writeHead(403, {
          server: "cloudflare",
          "content-type": "text/html",
        });
        res.end("<html><head><title>403 Forbidden</title></head><body><h1>403 Forbidden</h1></body></html>");
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ userId: "urn:prp-user:ok" }));
    });
    servers.push(srv);

    await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", () => resolve()));
    const addr = srv.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;

    // First call: native fetch hits 403 -> transparent fallback to curl -> 200
    const res1 = await proprFetch(`http://127.0.0.1:${port}/users/me`, {
      headers: { Accept: "application/json", "X-API-Key": "pk_test" },
    });
    expect(res1.status).toBe(200);
    expect(await res1.json()).toEqual({ userId: "urn:prp-user:ok" });
    expect(requestCount).toBe(2);

    // Second call: host is cached as curl-preferred -> goes straight to curl (only +1 request)
    const res2 = await proprFetch(`http://127.0.0.1:${port}/users/me`, {
      headers: { Accept: "application/json", "X-API-Key": "pk_test" },
    });
    expect(res2.status).toBe(200);
    expect(requestCount).toBe(3);
  });
});

describe("ProprWsHub libcurl bridge fallback", () => {
  const origEnv = { ...process.env };
  let tmpDir = "";
  let srv: Server | null = null;
  const openSockets = new Set<{ destroy: () => void }>();

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), "charterm-propr-ws-"));
    process.env.PROPR_CONFIG_PATH = path.join(tmpDir, "propr-server-config.json");
    process.env.NO_PROXY = "127.0.0.1,localhost";
    process.env.no_proxy = "127.0.0.1,localhost";
    clearProprCredentialsCache();
  });

  afterEach(async () => {
    clearProprCredentialsCache();
    for (const key of ["PROPR_CONFIG_PATH", "NO_PROXY", "no_proxy"]) {
      if (origEnv[key] === undefined) delete process.env[key];
      else process.env[key] = origEnv[key];
    }
    for (const sock of openSockets) {
      try {
        sock.destroy();
      } catch {
        // ignore socket destroy error
      }
    }
    openSockets.clear();
    if (srv) {
      srv.closeAllConnections?.();
      await new Promise<void>((resolve) => srv!.close(() => resolve()));
      srv = null;
    }
    if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
  });

  test("resolveWsBridgeCommand resolves native Rust charterm_ws_bridge binary or null", () => {
    const cmd = resolveWsBridgeCommand();
    expect(cmd).not.toBeNull();
    expect(cmd?.kind).toBe("rust");

    const emptyDir = mkdtempSync(path.join(os.tmpdir(), "charterm-ws-empty-"));
    try {
      expect(resolveWsBridgeCommand(emptyDir)).toBeNull();
    } finally {
      rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  test("falls back to charterm_ws_bridge libcurl bridge when native WS upgrade gets 403", async () => {
    srv = createServer();
    srv.on("upgrade", (req, socket) => {
      openSockets.add(socket);
      socket.once("close", () => openSockets.delete(socket));
      const ua = String(req.headers["user-agent"] ?? "").toLowerCase();
      if (!ua.startsWith("curl/")) {
        socket.write("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n");
        socket.destroy();
        return;
      }

      const key = String(req.headers["sec-websocket-key"] ?? "");
      const accept = crypto
        .createHash("sha1")
        .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
        .digest("base64");
      socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
      );
      const msg = Buffer.from(
        JSON.stringify({
          type: "mark.updated",
          data: { marks: { hyperliquid: { "xyz:GOLD": 2950.5 } }, timestamp: Date.now() },
          timestamp: Date.now(),
        }),
      );
      const header =
        msg.length < 126
          ? Buffer.from([0x81, msg.length])
          : Buffer.from([0x81, 126, (msg.length >> 8) & 0xff, msg.length & 0xff]);
      socket.write(Buffer.concat([header, msg]));
    });

    await new Promise<void>((resolve) => srv!.listen(0, "127.0.0.1", () => resolve()));
    const addr = srv.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;

    saveProprCredentials({
      apiKey: "pk_live_test_ws_bridge_1234",
      builderCode: "builder_test_ws_bridge",
      env: "live",
      baseUrl: `http://127.0.0.1:${port}`,
      wsUrl: `ws://127.0.0.1:${port}/ws`,
    });

    const hub = new ProprWsHub();
    const receivedEvents: string[] = [];

    const markReceived = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timed out waiting for bridge mark")), 6_000);
      const unsub = hub.subscribe((evt) => {
        receivedEvents.push(evt.type);
        if (evt.type === "mark.updated" && hub.getLatestMarks()["xyz:GOLD"] === 2950.5) {
          clearTimeout(timer);
          unsub();
          resolve();
        }
      });
    });

    await markReceived;
    hub.resetConnection();
    expect(receivedEvents).toContain("mark.updated");
    expect(hub.getLatestMarks()).toEqual({});
  });
});
