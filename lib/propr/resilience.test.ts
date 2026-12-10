import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { clearProprSnapshotCache, fetchProprSnapshot } from "./account-service";
import { clearProprCredentialsCache, saveProprCredentials } from "./runtime-config";
import {
  getProprStreamHealth,
  resetProprStreamClientForTest,
  subscribeProprStream,
} from "./stream-client";
import { proprFetch, resetProprTransportCache } from "./transport";
import type { ProprWsEvent } from "./types";

describe("Propr connection resilience & deduplication", () => {
  const origEnv = { ...process.env };
  let tmpDir = "";
  let servers: Server[] = [];

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), "charterm-propr-resilience-"));
    process.env.PROPR_CONFIG_PATH = path.join(tmpDir, "propr-server-config.json");
    process.env.NO_PROXY = "127.0.0.1,localhost";
    process.env.no_proxy = "127.0.0.1,localhost";
    clearProprCredentialsCache();
    clearProprSnapshotCache();
    resetProprTransportCache();
    resetProprStreamClientForTest();
  });

  afterEach(async () => {
    resetProprStreamClientForTest();
    clearProprSnapshotCache();
    clearProprCredentialsCache();
    resetProprTransportCache();
    for (const key of ["PROPR_CONFIG_PATH", "NO_PROXY", "no_proxy"]) {
      if (origEnv[key] === undefined) delete process.env[key];
      else process.env[key] = origEnv[key];
    }
    for (const srv of servers) {
      srv.closeAllConnections?.();
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
    servers = [];
    if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
  });

  test("proprFetch retries transient 502 once on GET requests", async () => {
    let hits = 0;
    const srv = createServer((_req, res) => {
      hits++;
      if (hits === 1) {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: "Bad Gateway" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });
    servers.push(srv);

    await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", () => resolve()));
    const addr = srv.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;

    const res = await proprFetch(`http://127.0.0.1:${port}/v1/health`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    expect(res.status).toBe(200);
    expect(hits).toBe(2);
  });

  test("fetchProprSnapshot coalesces concurrent forceRefresh bursts via single-flight and speculatively prefetches on 2nd read", async () => {
    const counts: Record<string, number> = {};
    const srv = createServer((req, res) => {
      const urlPath = (req.url ?? "/").split("?")[0]!;
      counts[urlPath] = (counts[urlPath] ?? 0) + 1;

      const sendJson = (body: unknown) => {
        setTimeout(() => {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(body));
        }, 25);
      };

      if (urlPath === "/v1/health/services") return sendJson({ gateway: "OK" });
      if (urlPath === "/v1/users/me") return sendJson({ userId: "urn:prp-user:1" });
      if (urlPath === "/v1/leverage-limits/effective") {
        return sendJson({ defaults: { crypto: 5 }, overrides: {} });
      }
      if (urlPath === "/v1/book-account-issuances") return sendJson({ data: [] });
      if (urlPath === "/v1/challenge-attempts") {
        return sendJson({
          data: [
            {
              attemptId: "att_1",
              accountId: "acc_1",
              status: "active",
              account: { accountId: "acc_1", balance: "5000", highWaterMark: "5000" },
            },
          ],
        });
      }
      if (urlPath === "/v1/accounts/acc_1/daily-metrics") {
        return sendJson({ date: "2026-12-10", snapshotAt: "2026-12-10T00:00:00Z", startingEquity: "5000", startingBalance: "5000", startingIsolatedPositionMargin: "0" });
      }
      return sendJson({ data: [] });
    });
    servers.push(srv);

    await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", () => resolve()));
    const addr = srv.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;

    saveProprCredentials({
      apiKey: "pk_live_test_singleflight_1234",
      env: "live",
      baseUrl: `http://127.0.0.1:${port}/v1`,
      wsUrl: `ws://127.0.0.1:${port}/ws`,
    });

    const burst = await Promise.all(
      Array.from({ length: 6 }, () => fetchProprSnapshot({ forceRefresh: true })),
    );
    expect(burst).toHaveLength(6);
    for (const snap of burst) {
      expect(snap.selectedAccountId).toBe("acc_1");
      expect(snap.stale).toBe(false);
    }
    expect(counts["/v1/users/me"]).toBe(1);
    expect(counts["/v1/challenge-attempts"]).toBe(1);
    expect(counts["/v1/accounts/acc_1/positions"]).toBe(1);
  });

  test("subscribeProprStream opens only 1 EventSource for multiple subscribers and fans out events", () => {
    const origWindow = (globalThis as { window?: unknown }).window;
    const origEventSource = (globalThis as { EventSource?: unknown }).EventSource;

    const createdUrls: string[] = [];
    let lastMockEs: {
      url: string;
      readyState: number;
      onmessage: ((e: { data: string }) => void) | null;
      onerror: (() => void) | null;
      close: () => void;
    } | null = null;

    class MockEventSource {
      static CLOSED = 2;
      url: string;
      readyState = 1;
      onmessage: ((e: { data: string }) => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(url: string) {
        this.url = url;
        createdUrls.push(url);
        lastMockEs = this;
      }
      close() {
        this.readyState = 2;
      }
    }

    (globalThis as { window?: unknown }).window = {};
    (globalThis as { EventSource?: unknown }).EventSource = MockEventSource;

    try {
      const aEvents: ProprWsEvent[] = [];
      const bEvents: ProprWsEvent[] = [];
      const unsubA = subscribeProprStream((e) => aEvents.push(e));
      const unsubB = subscribeProprStream((e) => bEvents.push(e));

      expect(createdUrls).toEqual(["/api/propr/stream"]);
      expect(getProprStreamHealth().subscriberCount).toBe(2);

      lastMockEs!.onmessage?.({
        data: JSON.stringify({
          type: "mark.updated",
          data: { marks: { hyperliquid: { "xyz:GOLD": "3775.5" } } },
          timestamp: Date.now(),
        }),
      });

      expect(aEvents.some((e) => e.type === "mark.updated")).toBe(true);
      expect(bEvents.some((e) => e.type === "mark.updated")).toBe(true);
      expect(getProprStreamHealth().connected).toBe(true);

      unsubA();
      expect(getProprStreamHealth().subscriberCount).toBe(1);
      unsubB();
      expect(getProprStreamHealth().subscriberCount).toBe(0);
    } finally {
      resetProprStreamClientForTest();
      if (origWindow === undefined) delete (globalThis as { window?: unknown }).window;
      else (globalThis as { window?: unknown }).window = origWindow;
      if (origEventSource === undefined) delete (globalThis as { EventSource?: unknown }).EventSource;
      else (globalThis as { EventSource?: unknown }).EventSource = origEventSource;
    }
  });
});
