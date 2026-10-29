import { describe, expect, it, beforeEach, mock } from "bun:test";
import {
  parseMt5BarTime,
  resolveMt5BrokerSymbol,
  fetchMt5LiveCandle,
  clearMt5SymbolCache,
  clearActiveCandleCache,
  resetMt5ConsecutiveFailures,
  getMt5ConsecutiveFailures,
  callMt5Tool,
} from "./market-stream";

describe("mt5 market-stream", () => {
  beforeEach(() => {
    clearMt5SymbolCache();
    resetMt5ConsecutiveFailures();
    clearActiveCandleCache();
  });

  describe("parseMt5BarTime", () => {
    it("handles seconds timestamp", () => {
      expect(parseMt5BarTime(1700000000)).toBe(1700000000);
      expect(parseMt5BarTime(1700000000, 7200)).toBe(1700000000 - 7200);
    });

    it("handles milliseconds timestamp", () => {
      expect(parseMt5BarTime(1700000000000)).toBe(1700000000);
      expect(parseMt5BarTime(1700000000000, 7200)).toBe(1700000000 - 7200);
    });
    it("handles ISO strings", () => {
      const iso = "2026-04-20T12:00:00.000Z";
      const expected = Math.floor(new Date(iso).getTime() / 1000);
      expect(parseMt5BarTime(iso)).toBe(expected);
    });

    it("handles space-separated datetime strings", () => {
      const dt = "2026-04-20 12:00:00";
      const expected = Math.floor(new Date("2026-04-20T12:00:00Z").getTime() / 1000);
      expect(parseMt5BarTime(dt)).toBe(expected);
    });
  });

  describe("resolveMt5BrokerSymbol", () => {
    it("resolves exact match from market watch symbols", async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = mock(async (url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: { serverInfo: { name: "test" } } }), {
            headers: { "Mcp-Session-Id": "sess-1" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: { content: [{ type: "text", text: JSON.stringify(["EURUSD", "GBPUSD", "XAUUSD"]) }] },
            })
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const symbol = await resolveMt5BrokerSymbol("EURUSD", { endpoint: "http://127.0.0.1:22346/mcp" });
        expect(symbol).toBe("EURUSD");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("resolves suffix match (e.g. EURUSD.x) when base symbol is EURUSD", async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = mock(async (url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-2" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: { content: [{ type: "text", text: JSON.stringify(["EURUSD.x", "GBPUSD.pro", "XAUUSD.x"]) }] },
            })
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const symbol = await resolveMt5BrokerSymbol("EURUSD", { endpoint: "http://127.0.0.1:22346/mcp" });
        expect(symbol).toBe("EURUSD.x");

        // Verify caching: next call should return immediately without calling fetch
        const secondCall = await resolveMt5BrokerSymbol("EURUSD");
        expect(secondCall).toBe("EURUSD.x");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe("fetchMt5LiveCandle", () => {
    it("fetches and extracts the latest live candle from get_chart_history", async () => {
      const originalFetch = globalThis.fetch;
      const openWeekday = new Date("2026-03-25T14:00:00Z");
      const now = openWeekday.getTime();
      const bucketSec = Math.floor(now / 60000) * 60;
      const fakeBars = [
        {
          time: bucketSec,
          open: 2000.5,
          high: 2005.0,
          low: 1999.8,
          close: 2003.2,
          tick_volume: 120,
        },
      ];

      globalThis.fetch = mock(async (url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-candle" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: { content: [{ type: "text", text: JSON.stringify(["XAUUSD.x"]) }] },
            })
          );
        }
        if (body.params?.name === "get_chart_history") {
          return new Response(
            JSON.stringify({
              result: { content: [{ type: "text", text: JSON.stringify(fakeBars) }] },
            })
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const res = await fetchMt5LiveCandle("XAUUSD", "M1", { endpoint: "http://127.0.0.1:22346/mcp", at: openWeekday });
        expect(res).not.toBeNull();
        expect(res?.symbol).toBe("XAUUSD");
        expect(res?.brokerSymbol).toBe("XAUUSD.x");
        expect(res?.price).toBe(2003.2);
        expect(res?.source).toBe("mt5");
        expect(res?.candle.open).toBe(2000.5);
        expect(res?.candle.high).toBe(2005.0);
        expect(res?.candle.low).toBe(1999.8);
        expect(res?.candle.close).toBe(2003.2);
        expect(res?.candle.volume).toBe(120);
        expect(res?.candle.time).toBe(bucketSec);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("optimizes RPC by only calling get_chart_history once within the same minute", async () => {
      const originalFetch = globalThis.fetch;
      const openWeekday = new Date("2026-03-25T14:00:00Z");
      const now = openWeekday.getTime();
      const bucketSec = Math.floor(now / 60000) * 60;
      let chartHistoryCallCount = 0;
      let marketWatchCallCount = 0;

      globalThis.fetch = mock(async (url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-candle-opt" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          marketWatchCallCount++;
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([{ symbol: "EURUSD", bid: 1.1000 + marketWatchCallCount * 0.0001, ask: 1.1002 + marketWatchCallCount * 0.0001 }]),
                  },
                ],
              },
            })
          );
        }
        if (body.params?.name === "get_chart_history") {
          chartHistoryCallCount++;
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([
                      { time: bucketSec, open: 1.1000, high: 1.1005, low: 1.0995, close: 1.1001, tick_volume: 50 },
                    ]),
                  },
                ],
              },
            })
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        // First poll: must call get_chart_history to initialize base bar
        const res1 = await fetchMt5LiveCandle("EURUSD", "M1", { endpoint: "http://127.0.0.1:22346/mcp", at: openWeekday });
        expect(res1).not.toBeNull();
        expect(chartHistoryCallCount).toBe(1);

        // Second poll (same minute): must NOT call get_chart_history again, only marketwatch
        const res2 = await fetchMt5LiveCandle("EURUSD", "M1", { endpoint: "http://127.0.0.1:22346/mcp", at: openWeekday });
        expect(res2).not.toBeNull();
        expect(chartHistoryCallCount).toBe(1); // Still 1!
        expect(marketWatchCallCount).toBeGreaterThanOrEqual(2);

        // Third poll (same minute): still skips get_chart_history
        const res3 = await fetchMt5LiveCandle("EURUSD", "M1", { endpoint: "http://127.0.0.1:22346/mcp", at: openWeekday });
        expect(res3).not.toBeNull();
        expect(chartHistoryCallCount).toBe(1); // Still 1!
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("returns null and tracks consecutive failures on error", async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = mock(async () => {
        throw new Error("Connection refused");
      }) as any;

      try {
        const openWeekday = new Date("2026-03-25T14:00:00Z");
        const res = await fetchMt5LiveCandle("EURUSD", "M1", { endpoint: "http://127.0.0.1:22346/mcp", at: openWeekday });
        expect(res).toBeNull();
        expect(getMt5ConsecutiveFailures()).toBeGreaterThan(0);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("returns null when market is closed (e.g. weekend for XAUUSD)", async () => {
      const saturday = new Date("2026-03-28T12:00:00Z");
      const res = await fetchMt5LiveCandle("XAUUSD", "M1", {
        endpoint: "http://127.0.0.1:22346/mcp",
        at: saturday,
      });
      expect(res).toBeNull();
    });
  });
});
