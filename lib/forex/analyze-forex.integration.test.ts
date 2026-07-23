/**
 * Integration tests that catch server/client boundary bugs and payload shape
 * regressions for analyze_forex / candle charts.
 *
 * Run: pnpm exec tsx --test lib/forex/analyze-forex.integration.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";

import { barsToCandleData, candleYDomain } from "./candle";
import { seriesToCandleChart, seriesToCloseChart } from "./to-chart";
import { fetchForexSeries } from "./dukascopy";
import { analyzeForexTool } from "../tools/analyze-forex";
import { z } from "zod";

/** Detect Next.js client directive at top of file (not comments later). */
function hasClientDirective(source: string): boolean {
  const head = source.split("\n").slice(0, 5).join("\n");
  return /^\s*["']use client["']\s*;?/m.test(head);
}

const CandleChartSchema = z.object({
  kind: z.literal("candle"),
  id: z.string(),
  title: z.string(),
  description: z.string(),
  data: z
    .array(
      z.object({
        t: z.string(),
        open: z.number(),
        high: z.number(),
        low: z.number(),
        close: z.number(),
        isUp: z.boolean(),
      }),
    )
    .min(1),
});

describe("client boundary guards", () => {
  it("candle helpers are server-safe (no client directive)", () => {
    const candlePath = path.join(process.cwd(), "lib/forex/candle.ts");
    const toChartPath = path.join(process.cwd(), "lib/forex/to-chart.ts");
    const toolPath = path.join(process.cwd(), "lib/tools/analyze-forex.ts");

    assert.equal(hasClientDirective(readFileSync(candlePath, "utf8")), false);
    assert.equal(hasClientDirective(readFileSync(toChartPath, "utf8")), false);
    assert.equal(hasClientDirective(readFileSync(toolPath, "utf8")), false);

    const toChart = readFileSync(toChartPath, "utf8");
    assert.equal(
      /from ["']@\/components\/charts\//.test(toChart),
      false,
      "to-chart.ts must not import from client chart components",
    );
    assert.match(toChart, /from ["']\.\/candle["']/);

    // Tool may import Zod schemas under components/tool-ui/*/schema (server-safe),
    // but must not import React client components (candlestick-chart, *.tsx widgets).
    const toolSrc = readFileSync(toolPath, "utf8");
    assert.equal(
      /from ["']@\/components\/charts\//.test(toolSrc),
      false,
    );
    assert.equal(
      /from ["']@\/components\/tool-ui\/[^"']+\/(?!schema)[^"']+["']/.test(
        toolSrc,
      ),
      false,
      "tool must not import tool-ui React components, only schema modules",
    );
  });
});

describe("barsToCandleData + domain", () => {
  it("maps OHLC and isUp correctly", () => {
    const data = barsToCandleData(
      [
        { timestamp: 1, open: 10, high: 12, low: 9, close: 11 },
        { timestamp: 2, open: 11, high: 11.5, low: 8, close: 8.5 },
      ],
      (ts) => `t${ts}`,
    );
    assert.equal(data.length, 2);
    assert.equal(data[0]!.isUp, true);
    assert.equal(data[1]!.isUp, false);
    assert.equal(data[0]!.t, "t1");
  });

  it("Y domain does not force zero for high-priced assets (XAUUSD-like)", () => {
    const data = barsToCandleData(
      [
        { timestamp: 1, open: 4000, high: 4050, low: 3980, close: 4020 },
        { timestamp: 2, open: 4020, high: 4100, low: 4010, close: 4080 },
      ],
      () => "x",
    );
    const [min, max] = candleYDomain(data);
    // Must not start near 0 — that caused the flat chart bug
    assert.ok(min > 3000, `expected min>3000, got ${min}`);
    assert.ok(max > 4050, `expected max>4050, got ${max}`);
    assert.ok(min < 3980);
    assert.ok(max > 4100);
  });
});

describe("seriesToCandleChart payload", () => {
  it("produces schema-valid candle payload from a synthetic series", () => {
    const series = {
      symbol: "XAUUSD" as const,
      label: "Gold / USD",
      instrument: "xauusd",
      timeframe: "h1" as const,
      from: "2026-07-11T00:00:00.000Z",
      to: "2026-07-18T00:00:00.000Z",
      bars: Array.from({ length: 20 }, (_, i) => ({
        timestamp: Date.UTC(2026, 6, 11) + i * 3600_000,
        open: 4000 + i,
        high: 4010 + i,
        low: 3990 + i,
        close: 4005 + i,
      })),
      analysisBars: 20,
      analysis: {
        last: 4024,
        open: 4000,
        high: 4029,
        low: 3990,
        change: 24,
        changePct: 0.6,
        range: 39,
        rangePct: 0.98,
        sma: 4012,
        volatilityPct: 0.2,
        trend: "up" as const,
        bars: 20,
      },
    };

    const chart = seriesToCandleChart(series);
    const parsed = CandleChartSchema.safeParse(chart);
    assert.equal(parsed.success, true, JSON.stringify(parsed.error?.issues));
    assert.equal(chart.kind, "candle");
    assert.equal(chart.data.length, 20);

    // Line chart domain check
    const line = seriesToCloseChart(series);
    assert.equal(line.type, "line");
    assert.ok(line.yDomain);
    assert.ok(line.yDomain![0] > 3000);
  });
});

describe("analyze_forex tool execute (live Dukascopy)", () => {
  it("returns candle+stats payload that passes Zod (no throw)", async () => {
    const tool = analyzeForexTool as unknown as {
      execute: (input: unknown, opts: unknown) => Promise<unknown>;
    };
    const result = await tool.execute(
      {
        symbol: "XAUUSD",
        timeframe: "h1",
        lookbackDays: 3,
        chartStyle: "candle",
      },
      { toolCallId: "test", messages: [] },
    );

    assert.ok(result && typeof result === "object");
    assert.equal("error" in result, false, JSON.stringify(result));

    const r = result as {
      chart: unknown;
      stats: unknown;
      analysis: { last: number };
    };

    const candle = CandleChartSchema.safeParse(r.chart);
    assert.equal(
      candle.success,
      true,
      `candle schema: ${JSON.stringify(candle.error?.issues)}`,
    );

    const snap = (r as { snapshot?: { kind?: string; from?: string } })
      .snapshot;
    assert.equal(snap?.kind, "forex_snapshot");

    assert.ok(r.analysis.last > 0);
    const data = candle.data!.data;
    const [ymin, ymax] = candleYDomain(data);
    assert.ok(ymin > 1000, `gold ymin should be >> 0, got ${ymin}`);
    assert.ok(ymax > ymin);
  });

  it("respects fromDate for M15 range", async () => {
    const to = new Date();
    const from = new Date(to.getTime() - 5 * 24 * 60 * 60 * 1000);
    const fromDate = from.toISOString().slice(0, 10);
    const r = await fetchForexSeries({
      symbol: "XAUUSD",
      timeframe: "m15",
      fromDate,
    });
    if ("error" in r && r.error.includes("429")) {
      return;
    }
    assert.equal("error" in r, false, JSON.stringify(r));
    if (!("error" in r)) {
      // from should be on/after requested date (within a day)
      assert.ok(r.from.slice(0, 10) >= fromDate || r.from.startsWith(fromDate.slice(0, 7)));
      assert.equal(r.timeframe, "m15");
      assert.ok(r.analysisBars > 0);
    }
  });

  it("fetchForexSeries supports majors without client-boundary errors", async () => {
    for (const symbol of ["EURUSD", "USDJPY", "DXY"] as const) {
      await new Promise((r) => setTimeout(r, 1000));
      const r = await fetchForexSeries({
        symbol,
        timeframe: "h1",
        lookbackDays: 2,
      });
      if ("error" in r && r.error.includes("429")) {
        // Live third-party CDN rate-limit during rapid test execution
        continue;
      }
      assert.equal("error" in r, false, `${symbol}: ${JSON.stringify(r)}`);
      if (!("error" in r)) {
        assert.ok(r.bars.length > 0, symbol);
        const chart = seriesToCandleChart(r);
        assert.equal(chart.kind, "candle");
        assert.ok(chart.data.length > 0);
      }
    }
  });
});
