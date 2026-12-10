import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { cacheSet } from "@/lib/forex/cache";
import { marketAnalyzeTool } from "./market-analyze";
import { marketCalendarTool } from "./market-calendar";
import { marketCompareTool } from "./market-compare";
import { marketNewsTool } from "./market-news";
import { marketPlaybookTool } from "./market-playbook";
import { marketScanTool } from "./market-scan";
import { marketSessionTool } from "./market-session";
import { marketSmcTool } from "./market-smc";
import { mapWithConcurrency } from "./shared";

const realFetch = globalThis.fetch;

type Handler = (url: string) => Response | Promise<Response>;

function stubFetch(handler: Handler) {
  globalThis.fetch = (async (input: unknown) =>
    handler(String(input))) as typeof fetch;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

const EXEC_OPTS = { toolCallId: "test", messages: [] } as never;

async function validate(
  tool: { inputSchema: { validate?: (v: unknown) => unknown } },
  value: unknown,
): Promise<{ success: boolean }> {
  const schema = tool.inputSchema;
  assert.equal(typeof schema.validate, "function");
  return (await schema.validate!(value)) as { success: boolean };
}

function makeGateKlines(count = 500, base = 2000, stepSec = 3600) {
  const now = Math.floor(Date.now() / 1000 / 3600) * 3600;
  const list = Array.from({ length: count }, (_, i) => {
    const t = now - (count - 1 - i) * stepSec;
    const drift = i * 0.4;
    const open = base + drift + Math.sin(i / 5) * 3;
    const close = base + drift + Math.sin((i + 1) / 5) * 3;
    const high = Math.max(open, close) + 1.5;
    const low = Math.min(open, close) - 1.5;
    return {
      o: open.toFixed(4),
      c: close.toFixed(4),
      h: high.toFixed(4),
      l: low.toFixed(4),
      t,
    };
  });
  return { data: { list } };
}

function stubGate() {
  stubFetch((url) => {
    if (url.includes("/klines") || url.includes("candlesticks")) {
      return json(makeGateKlines());
    }
    return json({}, 404);
  });
}

function seedCalendar() {
  const soon = new Date(Date.now() + 3 * 24 * 3600_000).toISOString();
  cacheSet(
    "tradingview_calendar_week_v1",
    {
      source: "tradingview",
      fetchedAt: new Date().toISOString(),
      cached: false,
      from: soon,
      to: soon,
      events: [
        {
          title: "Non-Farm Payrolls",
          currency: "USD",
          at: soon,
          impact: "high",
          forecast: "180K",
          previous: "175K",
        },
        {
          title: "ECB Press Conference",
          currency: "EUR",
          at: soon,
          impact: "medium",
        },
      ],
      totalRaw: 2,
    },
    3600_000,
  );
}

function seedNews(key: string) {
  cacheSet(
    key,
    {
      fetchedAt: new Date().toISOString(),
      partitionFilter: "all",
      totalArticles: 1,
      activeSourcesCount: 1,
      failedSourcesCount: 0,
      cached: false,
      articles: [
        {
          title: "Gold pushes higher",
          url: "https://example.test/a",
          source: "Kitco",
          sourceKey: "kitco",
          partition: "analysis",
          category: "technical",
          symbol: "XAUUSD",
          snippet: "snippet",
          fetchedAt: new Date().toISOString(),
        },
      ],
      sourceStatuses: [
        { sourceKey: "kitco", name: "Kitco", partition: "analysis", status: "success" },
      ],
    },
    3600_000,
  );
}

describe("mapWithConcurrency helper", () => {
  it("runs items with bounded concurrency and preserves order", async () => {
    const out = await mapWithConcurrency([1, 2, 3, 4], 2, async (n) => n * 10);
    assert.deepEqual(out, [10, 20, 30, 40]);
  });
});

describe("marketAnalyzeTool (incl. position evaluation)", () => {
  it("accepts a valid input and rejects a bad timeframe", async () => {
    assert.equal(
      (await validate(marketAnalyzeTool, { symbol: "XAUUSD" })).success,
      true,
    );
    assert.equal(
      (await validate(marketAnalyzeTool, { symbol: "XAUUSD", timeframe: "w1" })).success,
      false,
    );
  });

  it("produces full analysis with modules and position evaluation", async () => {
    stubGate();
    const out = (await marketAnalyzeTool.execute!(
      {
        symbol: "XAUUSD",
        timeframe: "h1",
        lookbackDays: 20,
        modules: ["atr", "pivot_fib", "sr", "session", "orderflow", "price_action"],
        intent: "strategy",
        position: { type: "buy", entryPrice: 2000, tp: 2100, sl: 1950 },
      },
      EXEC_OPTS,
    )) as Record<string, unknown>;
    assert.equal(out.symbol, "XAUUSD");
    assert.ok(out.snapshot);
    assert.ok(out.atr);
    assert.ok(out.levels);
    assert.ok(out.htfLevels);
    assert.ok(out.orderFlow);
    assert.ok(out.priceAction);
    assert.ok(out.sessionSummary);
    assert.ok(out.evaluatedPosition);
    assert.ok(String(out.modelBrief).includes("POS_EVAL"));
    assert.ok(String(out.modelBrief).includes("OF[POC="));
  });

  it("supports close chart style with no modules", async () => {
    stubGate();
    const out = (await marketAnalyzeTool.execute!(
      { symbol: "EURUSD", timeframe: "h1", chartStyle: "close" },
      EXEC_OPTS,
    )) as { chart: unknown; modules: string[] };
    assert.equal(out.modules.length, 0);
    assert.ok(out.chart);
  });

  it("returns error for unsupported symbol", async () => {
    stubGate();
    const out = (await marketAnalyzeTool.execute!(
      { symbol: "NOTAREALPAIR" },
      EXEC_OPTS,
    )) as { error?: string; symbol?: string };
    assert.ok(out.error);
    assert.equal(out.symbol, "NOTAREALPAIR");
  });
});

describe("marketCompareTool (performance & correlation)", () => {
  it("requires 2 to 6 symbols", async () => {
    assert.equal(
      (await validate(marketCompareTool, { symbols: ["XAUUSD"] })).success,
      false,
    );
    assert.equal(
      (await validate(marketCompareTool, { symbols: ["XAUUSD", "EURUSD", "GBPUSD"] })).success,
      true,
    );
  });

  it("builds performance chart, correlation matrix, or both", async () => {
    stubGate();
    const both = (await marketCompareTool.execute!(
      { symbols: ["XAUUSD", "EURUSD"], mode: "both", timeframe: "h1", lookbackDays: 10 },
      EXEC_OPTS,
    )) as { kind?: string; chart?: unknown; matrix?: unknown[] };
    assert.equal(both.kind, "market_compare");
    assert.ok(both.chart);
    assert.ok(Array.isArray(both.matrix));
  });
});

describe("marketSessionTool", () => {
  it("returns session + killzone + silver bullet stats", async () => {
    stubGate();
    const out = (await marketSessionTool.execute!(
      { symbol: "XAUUSD", timeframe: "m15", lookbackDays: 3 },
      EXEC_OPTS,
    )) as { kind?: string; silverBullet?: unknown };
    assert.equal(out.kind, "forex_session");
    assert.ok(out.silverBullet);
  });
});

describe("marketSmcTool (structure / full / score)", () => {
  it("analyzes structure mode with HTF bias", async () => {
    stubGate();
    const out = (await marketSmcTool.execute!(
      { symbol: "XAUUSD", mode: "structure", timeframe: "h1", htfTimeframe: "h4", lookbackDays: 14 },
      EXEC_OPTS,
    )) as { kind?: string; mtf?: unknown; htfLevels?: unknown; liquiditySweeps?: unknown; poiRejections?: unknown };
    assert.equal(out.kind, "forex_smc");
    assert.ok(out.mtf);
    assert.ok(out.htfLevels);
    assert.ok(out.liquiditySweeps);
    assert.ok(Array.isArray(out.poiRejections));
  });

  it("executes full top-down mode with deduplicated fetches", async () => {
    stubGate();
    seedCalendar();
    const out = (await marketSmcTool.execute!(
      { symbol: "XAUUSD", mode: "full", timeframe: "h1", calendarScope: "week" },
      EXEC_OPTS,
    )) as { kind?: string; smc?: unknown; session?: unknown };
    assert.equal(out.kind, "forex_full");
    assert.ok(out.smc);
    assert.ok(out.session);
  });

  it("executes score confluence mode", async () => {
    stubGate();
    const out = (await marketSmcTool.execute!(
      { symbol: "EURUSD", mode: "score", timeframe: "m15" },
      EXEC_OPTS,
    )) as { kind?: string; score?: number; signal?: string };
    assert.equal(out.kind, "forex_interpret");
    assert.equal(typeof out.score, "number");
    assert.ok(["buy", "sell", "wait"].includes(out.signal ?? ""));
  });
});

describe("marketCalendarTool & marketNewsTool", () => {
  it("returns calendar events from seeded cache", async () => {
    seedCalendar();
    const out = (await marketCalendarTool.execute!(
      { scope: "upcoming_high" },
      EXEC_OPTS,
    )) as { kind?: string; events?: Array<{ impact: string }> };
    assert.equal(out.kind, "economic_calendar");
    assert.ok((out.events ?? []).every((e) => e.impact === "high"));
  });

  it("returns aggregated news from seeded cache", async () => {
    seedNews("web_analysis_v3:all:all:all:all:none:48:25");
    const out = (await marketNewsTool.execute!({}, EXEC_OPTS)) as {
      kind?: string;
      totalArticles?: number;
    };
    assert.equal(out.kind, "forex_web_analysis");
    assert.equal(out.totalArticles, 1);
  });
});

describe("marketScanTool", () => {
  it("scans targets concurrently and uses proper bias/killzone detection", async () => {
    stubGate();
    const res = await marketScanTool.execute!(
      {
        targets: [
          { symbol: "EURUSD", timeframe: "m15" },
          { symbol: "XAUUSD", timeframe: "m15" },
        ],
        minConfluence: 40,
        sessionCheck: true,
      },
      EXEC_OPTS,
    );
    assert.equal(res.kind, "batch_scan_workflow");
    assert.equal(res.scannedCount, 2);
    assert.equal(res.topSetups.length + res.discarded.length, 2);
  });
});

describe("marketPlaybookTool (evaluate / backtest / signals / orb)", () => {
  it("evaluates Playbook 2026 pipeline for a selected symbol", async () => {
    stubGate();
    seedCalendar();
    const res = (await marketPlaybookTool.execute!(
      { symbol: "XAUUSD", mode: "evaluate", timeframe: "m5", htfTimeframe: "h4" },
      EXEC_OPTS,
    )) as Record<string, unknown>;
    assert.equal(res.kind, "market_playbook");
    assert.equal(res.mode, "evaluate");
    assert.equal(res.symbol, "XAUUSD");
    assert.ok(res.topVerdict);
    assert.ok(res.structure);
    assert.ok(res.setups);
    assert.ok(res.scorecard);
    assert.ok(String(res.modelBrief).includes("PLAYBOOK_EVAL XAUUSD"));
  });

  it("runs quantitative backtest audit for a selected symbol", async () => {
    stubGate();
    const res = (await marketPlaybookTool.execute!(
      { symbol: "EURUSD", mode: "backtest", timeframe: "m15", htfTimeframe: "h4" },
      EXEC_OPTS,
    )) as { kind?: string; mode?: string; audit?: { totalTrades?: number; sqn?: number }; modelBrief?: string };
    assert.equal(res.kind, "market_playbook");
    assert.equal(res.mode, "backtest");
    assert.ok(res.audit);
    assert.equal(typeof res.audit.totalTrades, "number");
    assert.equal(typeof res.audit.sqn, "number");
    assert.ok(String(res.modelBrief).includes("PLAYBOOK_BACKTEST EURUSD"));
  });

  it("lists tracked SQLite signals and validates ORB symbol scope", async () => {
    const sigRes = (await marketPlaybookTool.execute!(
      { symbol: "XAUUSD", mode: "signals" },
      EXEC_OPTS,
    )) as { kind?: string; mode?: string; signals?: unknown[]; stats?: unknown };
    assert.equal(sigRes.kind, "market_playbook");
    assert.equal(sigRes.mode, "signals");
    assert.ok(Array.isArray(sigRes.signals));
    assert.ok(sigRes.stats);

    const unsupportedOrb = (await marketPlaybookTool.execute!(
      { symbol: "EURUSD", mode: "orb" },
      EXEC_OPTS,
    )) as { supported?: boolean; error?: string };
    assert.equal(unsupportedOrb.supported, false);
    assert.ok(unsupportedOrb.error?.includes("XAUUSD"));
  });
});
