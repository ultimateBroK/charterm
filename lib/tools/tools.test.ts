import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { cacheSet } from "@/lib/forex/cache";
import { analyzeForexTool, minLookbackDaysForEma } from "./analyze-forex";
import { compareForexTool } from "./compare-forex";
import { economicCalendarTool } from "./economic-calendar";
import { forexCorrelationTool } from "./forex-correlation";
import { forexForecastTool } from "./forex-forecast";
import { forexFullTool } from "./forex-full";
import { forexWebAnalysisTool } from "./forex-news-analysis";
import { forexSessionTool } from "./forex-session";
import { forexSmcTool } from "./forex-smc";
import { getWeatherTool } from "./get-weather";
import { showPlanTool } from "./show-plan";

// ── generic helpers ──────────────────────────────────────────────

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

/** Validate an AI SDK tool inputSchema (zodSchema wrapper). */
async function validate(
  tool: { inputSchema: { validate?: (v: unknown) => unknown } },
  value: unknown,
): Promise<{ success: boolean }> {
  const schema = tool.inputSchema;
  assert.equal(typeof schema.validate, "function");
  return (await schema.validate!(value)) as { success: boolean };
}

// ── canned Gate klines (mimics tradfi/spot klines endpoint) ──────

function makeGateKlines(count = 500, base = 2000, stepSec = 3600) {
  const now = Math.floor(Date.now() / 3600) * 3600;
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

/** fetch stub that serves Gate klines for any /klines request. */
function stubGate() {
  stubFetch((url) => {
    if (url.includes("/klines") || url.includes("candlesticks")) {
      return json(makeGateKlines());
    }
    return json({}, 404);
  });
}

// ── weather canned responses ─────────────────────────────────────

function forecastBody() {
  return {
    timezone: "Asia/Ho_Chi_Minh",
    current: {
      time: "2026-07-31T14:00",
      temperature_2m: 31,
      weather_code: 2,
      wind_speed_10m: 10,
      precipitation: 0,
    },
    daily: {
      time: ["2026-07-31", "2026-08-01", "2026-08-02"],
      weather_code: [2, 61, 0],
      temperature_2m_max: [33, 31, 34],
      temperature_2m_min: [26, 25, 24],
    },
  };
}

// ══════════════════════════════════════════════════════════════════
//  show_plan (pure, no network)
// ══════════════════════════════════════════════════════════════════

describe("showPlanTool", () => {
  it("accepts a valid plan and rejects an empty steps array", async () => {
    assert.equal(
      (
        await validate(showPlanTool, {
          title: "Flow",
          steps: [{ id: "s1", title: "do" }],
        })
      ).success,
      true,
    );
    assert.equal(
      (await validate(showPlanTool, { title: "Flow", steps: [] })).success,
      false,
    );
  });

  it("maps steps, defaults status, and marks show_plan steps completed", async () => {
    const out = (await showPlanTool.execute!(
      {
        title: "Analysis",
        steps: [
          { id: "s1", title: "gather", status: "pending" },
          { id: "s2", title: "plan", tool: "show_plan", status: "pending" },
        ],
      },
      EXEC_OPTS,
    )) as { id: string; steps: Array<{ status: string }> };
    assert.ok(out.id.startsWith("plan-"));
    assert.equal(out.steps[0]!.status, "pending");
    assert.equal(out.steps[1]!.status, "completed");
  });

  it("keeps a provided id and summarizes via toModelOutput", async () => {
    const out = await showPlanTool.execute!(
      { id: "plan-x", title: "T", steps: [{ id: "s1", title: "step one" }] },
      EXEC_OPTS,
    );
    assert.equal((out as { id: string }).id, "plan-x");
    const model = showPlanTool.toModelOutput!({ output: out } as never) as {
      type: string;
      value: string;
    };
    assert.equal(model.type, "text");
    assert.ok(model.value.includes("step one"));
  });

  it("toModelOutput handles a non-object output", () => {
    const model = showPlanTool.toModelOutput!({ output: null } as never) as {
      value: string;
    };
    assert.equal(model.value, "Kế hoạch đã tạo");
  });
});

// ══════════════════════════════════════════════════════════════════
//  get_weather
// ══════════════════════════════════════════════════════════════════

describe("getWeatherTool", () => {
  it("accepts a location and rejects an empty one", async () => {
    assert.equal(
      (await validate(getWeatherTool, { location: "Tokyo" })).success,
      true,
    );
    assert.equal(
      (await validate(getWeatherTool, { location: "" })).success,
      false,
    );
  });

  it("returns a weather widget payload for a known location", async () => {
    stubFetch((url) => {
      if (url.includes("api.open-meteo.com")) return json(forecastBody());
      return json({ results: [] });
    });
    const out = (await getWeatherTool.execute!(
      { location: "Hà Nội" },
      EXEC_OPTS,
    )) as { version?: string; error?: string };
    assert.equal(out.version, "3.1");
  });

  it("returns an error envelope when the place cannot be geocoded", async () => {
    stubFetch(() => json({ results: [] }));
    const out = (await getWeatherTool.execute!(
      { location: "Zzxqmadeup", units: "fahrenheit" },
      EXEC_OPTS,
    )) as { error?: string; location?: string };
    assert.ok(out.error);
    assert.equal(out.location, "Zzxqmadeup");
  });
});

// ══════════════════════════════════════════════════════════════════
//  analyze_forex
// ══════════════════════════════════════════════════════════════════

describe("analyzeForexTool", () => {
  it("accepts a valid input and rejects a bad timeframe", async () => {
    assert.equal(
      (await validate(analyzeForexTool, { symbol: "XAUUSD" })).success,
      true,
    );
    assert.equal(
      (
        await validate(analyzeForexTool, {
          symbol: "XAUUSD",
          timeframe: "w1",
        })
      ).success,
      false,
    );
  });

  it("minLookbackDaysForEma grows with the timeframe", () => {
    assert.equal(minLookbackDaysForEma("m5"), 2);
    assert.equal(minLookbackDaysForEma("h1"), 14);
    assert.equal(minLookbackDaysForEma("d1"), 90);
  });

  it("produces a full analysis with every module + position eval", async () => {
    stubGate();
    const out = (await analyzeForexTool.execute!(
      {
        symbol: "XAUUSD",
        timeframe: "h1",
        lookbackDays: 20,
        modules: ["ema", "pivot_fib", "sr", "classic", "session"],
        intent: "strategy",
        position: { type: "buy", entryPrice: 2000, tp: 2100, sl: 1950 },
      },
      EXEC_OPTS,
    )) as Record<string, unknown>;
    assert.equal(out.symbol, "XAUUSD");
    assert.ok(out.snapshot);
    assert.ok(out.ema);
    assert.ok(out.classic);
    assert.ok(out.levels);
    assert.ok(out.sessionSummary);
    assert.ok(String(out.modelBrief).includes("POS_EVAL"));
  });

  it("supports the close chart style with no modules", async () => {
    stubGate();
    const out = (await analyzeForexTool.execute!(
      { symbol: "EURUSD", timeframe: "h1", chartStyle: "close" },
      EXEC_OPTS,
    )) as { chart: { kind?: string }; modules: string[] };
    assert.equal(out.modules.length, 0);
    assert.ok(out.chart);
  });

  it("returns an error for an unsupported symbol", async () => {
    stubGate();
    const out = (await analyzeForexTool.execute!(
      { symbol: "NOTAREALPAIR" },
      EXEC_OPTS,
    )) as { error?: string; symbol?: string };
    assert.ok(out.error);
    assert.equal(out.symbol, "NOTAREALPAIR");
  });

  it("toModelOutput surfaces tool errors", () => {
    const model = analyzeForexTool.toModelOutput!({
      output: { error: "boom" },
    } as never) as { value: string };
    assert.ok(model.value.includes("boom"));
  });
});

// ══════════════════════════════════════════════════════════════════
//  compare_forex
// ══════════════════════════════════════════════════════════════════

describe("compareForexTool", () => {
  it("requires between 2 and 4 symbols", async () => {
    assert.equal(
      (await validate(compareForexTool, { symbols: ["XAUUSD"] })).success,
      false,
    );
    assert.equal(
      (
        await validate(compareForexTool, {
          symbols: ["XAUUSD", "EURUSD"],
        })
      ).success,
      true,
    );
  });

  it("builds a normalized comparison chart for two symbols", async () => {
    stubGate();
    const out = (await compareForexTool.execute!(
      { symbols: ["XAUUSD", "EURUSD"], timeframe: "h1", lookbackDays: 10 },
      EXEC_OPTS,
    )) as { kind?: string; error?: string; symbols?: string[] };
    assert.equal(out.kind, "compare_forex");
    assert.deepEqual(out.symbols, ["XAUUSD", "EURUSD"]);
  });

  it("errors when fewer than two valid series resolve", async () => {
    stubGate();
    const out = (await compareForexTool.execute!(
      { symbols: ["NOPE1", "NOPE2"] },
      EXEC_OPTS,
    )) as { error?: string };
    assert.ok(out.error);
  });
});

// ══════════════════════════════════════════════════════════════════
//  forex_correlation
// ══════════════════════════════════════════════════════════════════

describe("forexCorrelationTool", () => {
  it("requires between 2 and 6 symbols", async () => {
    assert.equal(
      (await validate(forexCorrelationTool, { symbols: ["XAUUSD"] })).success,
      false,
    );
    assert.equal(
      (
        await validate(forexCorrelationTool, {
          symbols: ["XAUUSD", "EURUSD", "GBPUSD"],
        })
      ).success,
      true,
    );
  });

  it("computes a correlation matrix", async () => {
    stubGate();
    const out = (await forexCorrelationTool.execute!(
      { symbols: ["XAUUSD", "EURUSD"], timeframe: "h1", lookbackDays: 10 },
      EXEC_OPTS,
    )) as { kind?: string; matrix?: unknown[]; error?: string };
    assert.equal(out.kind, "forex_correlation");
    assert.ok(Array.isArray(out.matrix));
  });

  it("errors with fewer than two valid series", async () => {
    stubGate();
    const out = (await forexCorrelationTool.execute!(
      { symbols: ["NOPE1", "NOPE2"] },
      EXEC_OPTS,
    )) as { error?: string };
    assert.ok(out.error);
  });
});

// ══════════════════════════════════════════════════════════════════
//  forex_session
// ══════════════════════════════════════════════════════════════════

describe("forexSessionTool", () => {
  it("accepts a symbol and rejects a missing one", async () => {
    assert.equal(
      (await validate(forexSessionTool, { symbol: "XAUUSD" })).success,
      true,
    );
    assert.equal((await validate(forexSessionTool, {})).success, false);
  });

  it("returns session + killzone + silver bullet stats", async () => {
    stubGate();
    const out = (await forexSessionTool.execute!(
      { symbol: "XAUUSD", timeframe: "m15", lookbackDays: 3 },
      EXEC_OPTS,
    )) as { kind?: string; silverBullet?: unknown; error?: string };
    assert.equal(out.kind, "forex_session");
    assert.ok(out.silverBullet);
  });

  it("can omit the silver bullet windows", async () => {
    stubGate();
    const out = (await forexSessionTool.execute!(
      { symbol: "EURUSD", timeframe: "m15", includeSilverBullet: false },
      EXEC_OPTS,
    )) as { kind?: string; silverBullet?: unknown };
    assert.equal(out.kind, "forex_session");
    assert.equal(out.silverBullet, undefined);
  });

  it("errors for an unsupported symbol", async () => {
    stubGate();
    const out = (await forexSessionTool.execute!(
      { symbol: "NOPE" },
      EXEC_OPTS,
    )) as { error?: string };
    assert.ok(out.error);
  });
});

// ══════════════════════════════════════════════════════════════════
//  forex_smc
// ══════════════════════════════════════════════════════════════════

describe("forexSmcTool", () => {
  it("accepts a symbol and rejects an out-of-range swingLength", async () => {
    assert.equal(
      (await validate(forexSmcTool, { symbol: "XAUUSD" })).success,
      true,
    );
    assert.equal(
      (
        await validate(forexSmcTool, { symbol: "XAUUSD", swingLength: 99 })
      ).success,
      false,
    );
  });

  it("analyzes SMC structure with a higher-timeframe bias", async () => {
    stubGate();
    const out = (await forexSmcTool.execute!(
      { symbol: "XAUUSD", timeframe: "h1", htfTimeframe: "h4", lookbackDays: 14 },
      EXEC_OPTS,
    )) as { kind?: string; mtf?: unknown; error?: string };
    assert.equal(out.kind, "forex_smc");
    assert.ok(out.mtf);
  });

  it("works without a higher timeframe", async () => {
    stubGate();
    const out = (await forexSmcTool.execute!(
      { symbol: "EURUSD", timeframe: "h1" },
      EXEC_OPTS,
    )) as { kind?: string; mtf?: unknown };
    assert.equal(out.kind, "forex_smc");
    assert.equal(out.mtf, undefined);
  });

  it("errors for an unsupported symbol", async () => {
    stubGate();
    const out = (await forexSmcTool.execute!(
      { symbol: "NOPE" },
      EXEC_OPTS,
    )) as { error?: string };
    assert.ok(out.error);
  });
});

// ══════════════════════════════════════════════════════════════════
//  economic_calendar (cache-seeded, no python subprocess)
// ══════════════════════════════════════════════════════════════════

function seedCalendar() {
  const soon = new Date(Date.now() + 3 * 24 * 3600_000).toISOString();
  cacheSet(
    "ff_scrapling_calendar_week_v1",
    {
      source: "forexfactory",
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

describe("economicCalendarTool", () => {
  it("accepts optional filters and rejects a bad impact", async () => {
    assert.equal((await validate(economicCalendarTool, {})).success, true);
    assert.equal(
      (await validate(economicCalendarTool, { minImpact: "nuclear" })).success,
      false,
    );
  });

  it("returns calendar events from the seeded cache", async () => {
    seedCalendar();
    const out = (await economicCalendarTool.execute!(
      { scope: "week", symbol: "EURUSD" },
      EXEC_OPTS,
    )) as { kind?: string; events?: unknown[]; highImpactCount?: number };
    assert.equal(out.kind, "economic_calendar");
    assert.ok(Array.isArray(out.events));
  });

  it("upcoming_high scope keeps only high-impact events", async () => {
    seedCalendar();
    const out = (await economicCalendarTool.execute!(
      { scope: "upcoming_high" },
      EXEC_OPTS,
    )) as { kind?: string; events?: Array<{ impact: string }> };
    assert.equal(out.kind, "economic_calendar");
    assert.ok((out.events ?? []).every((e) => e.impact === "high"));
  });
});

// ══════════════════════════════════════════════════════════════════
//  forex_web_analysis (cache-seeded)
// ══════════════════════════════════════════════════════════════════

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

describe("forexWebAnalysisTool", () => {
  it("accepts empty input and rejects a bad partition", async () => {
    assert.equal((await validate(forexWebAnalysisTool, {})).success, true);
    assert.equal(
      (await validate(forexWebAnalysisTool, { partition: "gossip" })).success,
      false,
    );
  });

  it("returns aggregated news from the seeded cache", async () => {
    seedNews("web_analysis_v3:all:all:all:all:none:48:25");
    const out = (await forexWebAnalysisTool.execute!({}, EXEC_OPTS)) as {
      kind?: string;
      totalArticles?: number;
    };
    assert.equal(out.kind, "forex_web_analysis");
    assert.equal(out.totalArticles, 1);
  });
});

// ══════════════════════════════════════════════════════════════════
//  forex_full (orchestrator, h1 path — fewer sub-fetches)
// ══════════════════════════════════════════════════════════════════

describe("forexFullTool", () => {
  it("accepts a symbol and rejects a bad timeframe", async () => {
    assert.equal(
      (await validate(forexFullTool, { symbol: "XAUUSD" })).success,
      true,
    );
    assert.equal(
      (await validate(forexFullTool, { symbol: "XAUUSD", timeframe: "y1" }))
        .success,
      false,
    );
  });

  it("runs SMC + session + calendar in one call (h1)", async () => {
    stubGate();
    seedCalendar();
    const out = (await forexFullTool.execute!(
      { symbol: "XAUUSD", timeframe: "h1", calendarScope: "week" },
      EXEC_OPTS,
    )) as { kind?: string; smc?: unknown; session?: unknown; error?: string };
    assert.equal(out.kind, "forex_full");
    assert.ok(out.smc);
    assert.ok(out.session);
  });

  it("uses default options when none are supplied", async () => {
    stubGate();
    seedCalendar();
    const out = (await forexFullTool.execute!(
      { symbol: "EURUSD", timeframe: "h1" },
      undefined as never,
    )) as { kind?: string };
    assert.equal(out.kind, "forex_full");
  });
});

// ══════════════════════════════════════════════════════════════════
//  forex_forecast
// ══════════════════════════════════════════════════════════════════

describe("forexForecastTool", () => {
  it("returns instant help guidance for empty or help input without calling API", async () => {
    const outHelp = (await forexForecastTool.execute!(
      { symbol: "" },
      EXEC_OPTS,
    )) as { isHelp?: boolean; helpMessage?: string };
    assert.equal(outHelp.isHelp, true);
    assert.ok(outHelp.helpMessage?.includes("Hướng Dẫn Sử Dụng Forecast"));

    const outHelpParam = (await forexForecastTool.execute!(
      { symbol: "help" },
      EXEC_OPTS,
    )) as { isHelp?: boolean; helpMessage?: string };
    assert.equal(outHelpParam.isHelp, true);
  });

  it("returns error for invalid symbol", async () => {
    const outErr = (await forexForecastTool.execute!(
      { symbol: "INVALID_PAIR_XYZ" },
      EXEC_OPTS,
    )) as { error?: string };
    assert.ok(outErr.error?.includes("không hợp lệ"));
  });

  it("executes forecast and returns DeskForecastResponse envelope on valid symbol with multi-TF combo", async () => {
    stubGate();
    const out = (await forexForecastTool.execute!(
      { symbol: "XAUUSD", timeframe: "h1" },
      EXEC_OPTS,
    )) as {
      kind?: string;
      data?: { symbol: string };
      forecastH1?: { timeframe: string };
      forecastM15?: { timeframe: string };
      forecastM5?: { timeframe: string };
      modelBrief?: string;
    };
    assert.equal(out.kind, "forex_forecast");
    assert.equal(out.data?.symbol, "XAUUSD");
    assert.equal(out.forecastH1?.timeframe, "h1");
    assert.equal(out.forecastM15?.timeframe, "m15");
    assert.equal(out.forecastM5?.timeframe, "m5");
    assert.ok(out.modelBrief?.includes("FORECAST COMBO XAUUSD"));
  });
});
