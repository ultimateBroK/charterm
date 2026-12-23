import http from "node:http";
import type { AddressInfo } from "node:net";
import type { Page } from "@playwright/test";

export interface CandleFixture {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MockApiOptions {
  failStream?: boolean;
  calendarStale?: boolean;
  source?: "gate" | "propr" | "mt5";
}

export function makeCandles(
  count: number,
  startSec: number,
  stepSec: number,
  basePrice = 3400,
): CandleFixture[] {
  const out: CandleFixture[] = [];
  let price = basePrice;
  for (let i = 0; i < count; i++) {
    const open = price;
    const delta = ((i % 5) - 2) * 1.4;
    const close = Number((open + delta).toFixed(2));
    out.push({
      time: startSec + i * stepSec,
      open,
      high: Number((Math.max(open, close) + 1.8).toFixed(2)),
      low: Number((Math.min(open, close) - 1.5).toFixed(2)),
      close,
      volume: 100 + i * 3,
    });
    price = close;
  }
  return out;
}

function startLocalSseServer(candles: CandleFixture[], source: "gate" | "propr" | "mt5") {
  const openResponses = new Set<http.ServerResponse>();
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    });
    res.flushHeaders();
    openResponses.add(res);
    req.on("close", () => {
      openResponses.delete(res);
    });

    if (url.pathname === "/api/desk/candle-stream") {
      const last = candles[candles.length - 1]!;
      const payload = {
        symbol: url.searchParams.get("symbol") ?? "XAUUSD",
        timeframe: url.searchParams.get("timeframe") ?? "h1",
        time: last.time,
        open: last.open,
        high: Number((last.high + 0.5).toFixed(2)),
        low: last.low,
        close: Number((last.close + 0.5).toFixed(2)),
        volume: last.volume + 1,
        isClosed: false,
        timestamp: Date.now(),
        source,
      };
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    } else {
      res.write(": keepalive\n\n");
    }
  });
  server.unref();

  const ready = new Promise<string>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve(`http://127.0.0.1:${port}`);
    });
  });

  const close = () => {
    for (const res of openResponses) {
      res.end();
    }
    openResponses.clear();
    server.close();
  };

  return { ready, close };
}

export async function installMockApi(page: Page, opts: MockApiOptions = {}) {
  const requests: string[] = [];
  const unmocked: string[] = [];
  const candles = makeCandles(120, 1_760_000_000, 3600);
  const source = opts.source ?? "gate";
  const sseServer = startLocalSseServer(candles, source);
  const sseOrigin = await sseServer.ready;
  page.once("close", sseServer.close);

  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    requests.push(`${route.request().method()} ${url.pathname}${url.search}`);
    const p = url.pathname;

    if (p === "/api/desk/series") {
      const symbol = url.searchParams.get("symbol") ?? "XAUUSD";
      const timeframe = url.searchParams.get("timeframe") ?? url.searchParams.get("tf") ?? "h1";
      const first = candles[0]!;
      const last = candles[candles.length - 1]!;
      const fromIso = new Date(first.time * 1000).toISOString();
      const toIso = new Date(last.time * 1000).toISOString();
      const decimals = symbol === "EURUSD" ? 5 : 2;
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          symbol,
          label: symbol,
          timeframe,
          from: fromIso,
          to: toIso,
          source,
          candles,
          snapshot: {
            kind: "forex_snapshot",
            symbol,
            label: symbol,
            timeframe,
            from: fromIso,
            to: toIso,
            bars: candles.length,
            last: last.close,
            changePct: Number((((last.close - first.open) / first.open) * 100).toFixed(2)),
            rangePct: 1.2,
            volatilityPct: 0.4,
            trend: last.close >= first.open ? "up" : "down",
            decimals,
            cached: false,
          },
          candle: {
            kind: "candle",
            id: `${symbol}-${timeframe}`,
            title: `${symbol} ${timeframe.toUpperCase()}`,
            description: "Fixture candle series",
            data: candles.map((c) => ({
              ...c,
              label: new Date(c.time * 1000).toISOString(),
            })),
          },
          indicators: {
            pivot: null,
            sr: {
              supports: [],
              resistances: [],
              method: "swing",
              swingLength: 5,
              levels: [],
            },
          },
          fetchedAt: new Date().toISOString(),
          freshness: {
            status: opts.failStream ? "FALLBACK" : "LIVE",
            vendorTsMs: Date.now() - 250,
            serverRxMs: Date.now() - 100,
          },
        }),
      });
    }
    if (p === "/api/desk/candle-stream") {
      if (opts.failStream) {
        return route.abort("connectionreset");
      }
      return route.continue({ url: `${sseOrigin}${p}${url.search}` });
    }
    if (p === "/api/desk/signals") {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ signals: [], total: 0 }),
      });
    }
    if (p === "/api/desk/smc") {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          symbol: url.searchParams.get("symbol") ?? "XAUUSD",
          timeframe: url.searchParams.get("timeframe") ?? "h1",
          source,
          ok: true,
          zones: [],
          levels: [],
          events: [],
        }),
      });
    }
    if (p === "/api/desk/session") {
      const now = new Date();
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          nowUtc: now.toISOString(),
          minuteOfDay: now.getUTCHours() * 60 + now.getUTCMinutes(),
          isClosed: false,
          marketStatus: "open",
          closedReason: null,
          sessions: [
            { id: "london", label: "London", kind: "session", startMin: 480, endMin: 1020 },
          ],
          activeSessions: ["london"],
          killzones: [],
          silverBullets: [],
          fetchedAt: now.toISOString(),
        }),
      });
    }
    if (p === "/api/desk/symbols") {
      const reqSource = url.searchParams.get("source") ?? source;
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          source: reqSource,
          total: 2,
          countsByClass: {
            metal: 1,
            forex: 1,
            index: 0,
            commodity: 0,
            equity: 0,
            crypto: 0,
          },
          symbols: [
            {
              symbol: "XAUUSD",
              providerSymbol: "XAUUSD",
              label: "Gold / USD",
              assetClass: "metal",
              decimals: 2,
              source: reqSource,
              marketType: "tradfi",
              hasLiveWs: true,
            },
            {
              symbol: "EURUSD",
              providerSymbol: "EURUSD",
              label: "EUR / USD",
              assetClass: "forex",
              decimals: 5,
              source: reqSource,
              marketType: "tradfi",
              hasLiveWs: true,
            },
          ],
          scannedAt: new Date().toISOString(),
          cached: true,
          fallback: false,
        }),
      });
    }
    if (p === "/api/desk/prefs") {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true, dataSource: source }),
      });
    }
    if (p === "/api/desk/calendar" || p === "/api/forex/calendar") {
      const nowMs = Date.now();
      const now = new Date(nowMs);
      const eventMs = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        12,
        0,
        0,
        0,
      );
      const eventIso = new Date(eventMs).toISOString();
      const scope = url.searchParams.get("scope") ?? "week";
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          stale: Boolean(opts.calendarStale),
          cached: Boolean(opts.calendarStale),
          source: "biquote",
          scope,
          scopeLabel: scope,
          from: new Date(nowMs - 86_400_000).toISOString(),
          to: new Date(nowMs + 6 * 86_400_000).toISOString(),
          highImpactCount: 1,
          fetchedAt: new Date(nowMs).toISOString(),
          events: [
            {
              id: "evt-1",
              title: "US CPI YoY",
              currency: "USD",
              at: eventIso,
              impact: "high",
              timestampMs: eventMs,
              forecast: "2.6%",
              previous: "2.5%",
            },
          ],
        }),
      });
    }
    if (
      p === "/api/desk/news" ||
      p === "/api/mt5/positions" ||
      p === "/api/mt5/history" ||
      p === "/api/mt5/orders"
    ) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [], positions: [], orders: [], trades: [] }),
      });
    }
    if (p === "/api/mt5/events") {
      return route.continue({ url: `${sseOrigin}${p}${url.search}` });
    }
    if (p === "/api/mt5/account" || p === "/api/propr/account" || p === "/api/system/health") {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          connected: false,
          configured: false,
          equity: 10000,
          balance: 10000,
          dailyLossPct: 0,
        }),
      });
    }
    if (p === "/api/propr/config") {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true, configured: false, accounts: [] }),
      });
    }
    if (p === "/api/mt5/risk-guard") {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true, config: null }),
      });
    }
    if (p === "/api/storage") {
      const method = route.request().method();
      if (method === "GET") {
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ value: null }),
        });
      }
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    }
    if (p === "/api/chat") {
      const chunks = [
        { type: "start", messageId: "msg-fixture-1" },
        { type: "start-step" },
        { type: "text-start", id: "txt-fixture-1" },
        { type: "text-delta", id: "txt-fixture-1", delta: "Fixture reply." },
        { type: "text-end", id: "txt-fixture-1" },
        { type: "finish-step" },
        { type: "finish", finishReason: "stop" },
      ];
      return route.fulfill({
        status: 200,
        headers: {
          "x-vercel-ai-ui-message-stream": "v1",
        },
        contentType: "text/event-stream",
        body: `${chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("")}data: [DONE]\n\n`,
      });
    }
    if (p.startsWith("/api/")) {
      unmocked.push(`${route.request().method()} ${p}`);
      return route.abort("blockedbyclient");
    }
    return route.continue();
  });

  return { requests, unmocked, candles, close: sseServer.close };
}
