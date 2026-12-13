import assert from "node:assert/strict";
import test, { afterEach, describe } from "node:test";

import { resolveForexSymbol } from "@/lib/forex/instruments";
import { FOREX_DATA_SOURCES, isForexDataSource } from "@/lib/forex/data-source";
import { cacheClearAll } from "@/lib/forex/cache";
import { fetchForexSeries } from "@/lib/forex/series-fetcher";
import { parseTimeframe } from "@/lib/desk/watchlist";
import { convertToModelMessages } from "ai";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
  cacheClearAll();
});

describe("API Integration & Desk Services", () => {
  test("resolveForexSymbol maps aliases correctly", () => {
    assert.equal(resolveForexSymbol("gold"), "XAUUSD");
    assert.equal(resolveForexSymbol("xauusd"), "XAUUSD");
    assert.equal(resolveForexSymbol("eurusd"), "EURUSD");
    assert.equal(resolveForexSymbol("invalid_pair"), null);
  });

  test("isForexDataSource validates supported providers (mt5|gate|propr)", () => {
    for (const src of FOREX_DATA_SOURCES) {
      assert.ok(isForexDataSource(src));
    }
    assert.equal(isForexDataSource("unknown"), false);
  });

  test("fetchForexSeries fetches valid Gate series or handles cached data", async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const mockList = Array.from({ length: 120 }, (_, i) => {
      const t = nowSec - (120 - i) * 3600;
      const base = 2650 + (i % 8) * 1.5;
      return {
        t,
        o: base.toFixed(2),
        h: (base + 3).toFixed(2),
        l: (base - 3).toFixed(2),
        c: (base + 1).toFixed(2),
      };
    });
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ label: "", data: { list: mockList } }))) as typeof fetch;

    const series = await fetchForexSeries({
      symbol: "XAUUSD",
      timeframe: "h1",
      maxChartBars: 10,
      bypassCache: true,
    });
    if ("error" in series) {
      assert.fail(`Expected series data but got error: ${series.error}`);
    } else {
      assert.equal(series.symbol, "XAUUSD");
      assert.equal(series.timeframe, "h1");
      assert.ok(Array.isArray(series.bars));
      assert.ok(series.bars.length > 0);
    }
  });

  test("parseTimeframe correctly parses h2 timeframe", () => {
    assert.equal(parseTimeframe("h2"), "h2");
    assert.equal(parseTimeframe("2h"), "h2");
    assert.equal(parseTimeframe("2"), "h2");
  });

  test("convertToModelMessages handles normalized messages without throwing", async () => {
    const rawMessages = [
      { role: "user", content: "thời tiết Hà Nội hôm nay" },
      { role: "assistant", content: "Nhiệt độ 28°C" },
    ];
    const normalized = rawMessages.map((m, idx) => ({
      id: String(idx),
      role: m.role as "user" | "assistant",
      content: m.content,
      parts: [{ type: "text" as const, text: m.content }],
    }));
    const converted = await convertToModelMessages(
      normalized as unknown as Parameters<typeof convertToModelMessages>[0],
    );
    assert.equal(converted.length, 2);
  });
});
