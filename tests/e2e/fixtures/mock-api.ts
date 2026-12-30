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
  slowChatStream?: boolean;
  chatReplyPrefix?: string;
  riskGuardConfig?: Record<string, unknown> | null;
  mt5Enabled?: boolean;
  mt5Account?: Record<string, unknown> | null;
}

interface LocalServerController {
  candles: CandleFixture[];
  source: "gate" | "propr" | "mt5";
  isSlowChat: () => boolean;
  getChatReplyPrefix: () => string;
  onChatRequest: () => number;
  onChatAborted: () => void;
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

function startLocalSseServer(controller: LocalServerController) {
  const { candles, source } = controller;
  const openResponses = new Set<http.ServerResponse>();
  const openTimers = new Set<NodeJS.Timeout>();
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Expose-Headers": "x-vercel-ai-ui-message-stream",
    };

    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }

    if (url.pathname === "/api/chat") {
      req.on("data", () => {});
      req.on("end", () => {
        const reqIndex = controller.onChatRequest();
        const prefix = controller.getChatReplyPrefix();
        const slow = controller.isSlowChat();
        const messageId = `msg-fixture-${reqIndex}`;
        const textId = `txt-fixture-${reqIndex}`;
        let finished = false;
        let timer: NodeJS.Timeout | null = null;

        res.writeHead(200, {
          ...corsHeaders,
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          "x-vercel-ai-ui-message-stream": "v1",
        });
        res.flushHeaders();
        openResponses.add(res);

        const cleanup = () => {
          if (timer) {
            clearInterval(timer);
            openTimers.delete(timer);
            timer = null;
          }
          openResponses.delete(res);
        };

        res.on("close", () => {
          if (!finished && !res.writableEnded) {
            controller.onChatAborted();
          }
          cleanup();
        });

        const writeChunk = (chunk: Record<string, unknown>) => {
          if (!res.writableEnded && !res.destroyed) {
            res.write(`data: ${JSON.stringify(chunk)}\n\n`);
          }
        };

        if (!slow) {
          const chunks = [
            { type: "start", messageId },
            { type: "start-step" },
            { type: "text-start", id: textId },
            { type: "text-delta", id: textId, delta: `${prefix}Fixture reply.` },
            { type: "text-end", id: textId },
            { type: "finish-step" },
            { type: "finish", finishReason: "stop" },
          ];
          for (const chunk of chunks) {
            writeChunk(chunk);
          }
          res.write("data: [DONE]\n\n");
          finished = true;
          cleanup();
          res.end();
          return;
        }

        writeChunk({ type: "start", messageId });
        writeChunk({ type: "start-step" });
        writeChunk({ type: "text-start", id: textId });
        writeChunk({ type: "text-delta", id: textId, delta: `${prefix}Streaming chunk 1` });

        let part = 2;
        timer = setInterval(() => {
          if (res.writableEnded || res.destroyed) {
            cleanup();
            return;
          }
          if (part <= 15) {
            writeChunk({ type: "text-delta", id: textId, delta: `, chunk ${part}` });
            part += 1;
            return;
          }
          writeChunk({ type: "text-end", id: textId });
          writeChunk({ type: "finish-step" });
          writeChunk({ type: "finish", finishReason: "stop" });
          res.write("data: [DONE]\n\n");
          finished = true;
          cleanup();
          res.end();
        }, 400);
        timer.unref();
        openTimers.add(timer);
      });
      return;
    }

    res.writeHead(200, {
      ...corsHeaders,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.flushHeaders();
    openResponses.add(res);
    req.on("close", () => {
      openResponses.delete(res);
    });

    if (url.pathname === "/api/desk/candle-stream") {
      const now = Date.now();
      const freshnessPayload = {
        status: "LIVE",
        vendorTsMs: now - 250,
        serverRxMs: now - 100,
        ageMs: 250,
        ageBasis: "vendor_ts",
      };
      res.write(`event: freshness\ndata: ${JSON.stringify(freshnessPayload)}\n\n`);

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
        timestamp: now,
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
    for (const timer of openTimers) {
      clearInterval(timer);
    }
    openTimers.clear();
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
  let failStream = Boolean(opts.failStream);
  let slowChatStream = Boolean(opts.slowChatStream);
  let chatReplyPrefix = opts.chatReplyPrefix ?? "";
  let riskGuardConfig: Record<string, unknown> | null = opts.riskGuardConfig ?? null;
  let mt5Account: Record<string, unknown> | null = opts.mt5Account ?? null;
  let chatRequestCount = 0;
  let chatAbortedCount = 0;

  const sseServer = startLocalSseServer({
    candles,
    source,
    isSlowChat: () => slowChatStream,
    getChatReplyPrefix: () => chatReplyPrefix,
    onChatRequest: () => {
      chatRequestCount += 1;
      return chatRequestCount;
    },
    onChatAborted: () => {
      chatAbortedCount += 1;
    },
  });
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
            status: failStream ? "FALLBACK" : "LIVE",
            vendorTsMs: Date.now() - 250,
            serverRxMs: Date.now() - 100,
            ageMs: 250,
            ageBasis: "vendor_ts",
          },
        }),
      });
    }
    if (p === "/api/desk/candle-stream") {
      if (failStream) {
        return route.abort("connectionreset");
      }
      return route.continue({ url: `${sseOrigin}${p}${url.search}` });
    }
    if (p === "/api/desk/signals" || p.startsWith("/api/desk/signals/")) {
      const sampleScorecard = JSON.stringify({
        totalScore: 9,
        maxPossibleScore: 9,
        grade: "A",
        direction: "buy",
        htfBias: "bullish",
        executable: true,
        suggestedRiskPct: 0.5,
        actionEn: "Execute",
        actionVi: "Vào lệnh",
        items: [
          {
            id: "htf_bias",
            name: "HTF Bias",
            nameVi: "Xu hướng HTF",
            maxScore: 2,
            score: 2,
            reason: "Bullish H4",
            reasonVi: "H4 tăng",
          },
          {
            id: "killzone",
            name: "Killzone",
            nameVi: "Killzone",
            maxScore: 1,
            score: 0,
            reason: "Outside NY AM",
            reasonVi: "Ngoài NY AM",
          },
        ],
      });
      const sampleSignal = {
        id: "sig_e2e_1",
        source: "shadow",
        symbol: "XAUUSD",
        timeframe: "m5",
        htfTimeframe: "h1",
        stance: "buy",
        setup: "liquidity_sweep_reversal",
        setupNameVi: "Đảo chiều quét thanh khoản",
        setupNameEn: "Liquidity Sweep Reversal",
        executionModel: "confirmation",
        confirmedBarTime: 1_797_249_300_000,
        entryPrice: 3420.0,
        entryMin: 3419.5,
        entryMax: 3420.5,
        stopLoss: 3415.0,
        activeStopLoss: 3415.0,
        takeProfit1: 3434.0,
        takeProfit2: 3440.0,
        rrRatio: 2.8,
        scoreTotal: 9,
        scoreGrade: "A",
        scorecardJson: sampleScorecard,
        status: "confirmed",
        invalidationReason: "Break below 3414.5",
        signalSource: "gate",
        executionSource: "shadow",
        simulatedFillPrice: 3420.1,
        actualFillPrice: null,
        mt5Ticket: null,
        snapshotJson: null,
        notesVi: [],
        createdAt: "2026-12-23T09:00:00.000Z",
        evaluatedAt: null,
      };

      if (p.startsWith("/api/desk/signals/")) {
        const reqId = decodeURIComponent(p.slice("/api/desk/signals/".length));
        if (reqId !== sampleSignal.id) {
          return route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({ success: false, error: "Signal not found" }),
          });
        }
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            signal: sampleSignal,
            events: [
              {
                id: "ev_e2e_1",
                signalId: sampleSignal.id,
                fromStatus: "watching",
                toStatus: "confirmed",
                reason: "displacement_close",
                barTimeMs: 1_797_249_300_000,
                source: "gate",
                createdAtMs: 1_797_249_305_000,
              },
            ],
          }),
        });
      }

      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          signals: [sampleSignal],
          stats: {
            setupBreakdown: [
              {
                setup: "liquidity_sweep_reversal",
                closedCount: 12,
                winRatePct: 58.0,
                expectancyR: 1.15,
              },
            ],
          },
          executionSplit: {
            liveLinkedCount: 0,
            shadowOnlyCount: 1,
            avgLiveSlippagePoints: null,
            liveWinRate: null,
            shadowWinRate: 58.0,
          },
        }),
      });
    }
    if (p === "/api/desk/structure") {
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
        body: JSON.stringify({ ok: true, dataSource: source, mt5Enabled: opts.mt5Enabled ?? Boolean(mt5Account) }),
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
    if (p === "/api/mt5/account") {
      if (mt5Account) {
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            ok: true,
            connected: true,
            configured: true,
            source: "mt5-mcp",
            account: mt5Account,
            positions: [],
            history: [],
          }),
        });
      }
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
    if (p === "/api/propr/account" || p === "/api/system/health") {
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
        body: JSON.stringify({ ok: true, config: riskGuardConfig }),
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
      return route.continue({ url: `${sseOrigin}${p}${url.search}` });
    }
    if (p.startsWith("/api/")) {
      unmocked.push(`${route.request().method()} ${p}`);
      return route.abort("blockedbyclient");
    }
    return route.continue();
  });

  return {
    requests,
    unmocked,
    candles,
    setFailStream(value: boolean) {
      failStream = value;
    },
    setSlowChatStream(value: boolean) {
      slowChatStream = value;
    },
    setChatReplyPrefix(value: string) {
      chatReplyPrefix = value;
    },
    setRiskGuardConfig(config: Record<string, unknown> | null) {
      riskGuardConfig = config;
    },
    setMt5Account(account: Record<string, unknown> | null) {
      mt5Account = account;
    },
    getChatStats() {
      return { requests: chatRequestCount, aborted: chatAbortedCount };
    },
    close: sseServer.close,
  };
}
