import { describe, expect, it, beforeEach, mock } from "bun:test";
import {
  parseMt5BarTime,
  getMt5TradeServerOffsetSec,
  resetMt5TradeServerOffset,
  resolveMt5BrokerSymbol,
  fetchMt5Klines,
  fetchMt5LiveCandle,
  clearMt5SymbolCache,
  clearActiveCandleCache,
  resetMt5ConsecutiveFailures,
  getMt5ConsecutiveFailures,
  callMt5Tool,
  toMt5Period,
  MT5_PERIOD_MAP,
  MT5_NATIVE_PERIODS,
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

    it("handles MT5 dot-separated datetime strings and explicit timezone offsets", () => {
      const dotDt = "2026.11.16 14:30:00";
      const expectedDot = Math.floor(new Date("2026-11-16T14:30:00Z").getTime() / 1000);
      expect(parseMt5BarTime(dotDt, 7200)).toBe(expectedDot - 7200);

      const offsetDt = "2026-11-16T14:30:00+02:00";
      const expectedOffset = Math.floor(new Date(offsetDt).getTime() / 1000);
      expect(parseMt5BarTime(offsetDt, 7200)).toBe(expectedOffset);
    });
  });
  describe("toMt5Period & MT5_PERIOD_MAP", () => {
    it("maps all 21 native ENUM_TIMEFRAMES from canonical identifiers", () => {
      const expectedMappings: Record<string, string> = {
        m1: "M1",
        m2: "M2",
        m3: "M3",
        m4: "M4",
        m5: "M5",
        m6: "M6",
        m10: "M10",
        m12: "M12",
        m15: "M15",
        m20: "M20",
        m30: "M30",
        h1: "H1",
        h2: "H2",
        h3: "H3",
        h4: "H4",
        h6: "H6",
        h8: "H8",
        h12: "H12",
        d1: "D1",
        w1: "W1",
        mn: "MN1",
      };

      for (const [tf, period] of Object.entries(expectedMappings)) {
        expect(toMt5Period(tf)).toBe(period);
        expect(MT5_PERIOD_MAP[tf]).toBe(period);
        expect(period in MT5_NATIVE_PERIODS).toBe(true);
      }
    });

    it("supports direct uppercase MT5 notation and inverted formats", () => {
      expect(toMt5Period("M1")).toBe("M1");
      expect(toMt5Period("M15")).toBe("M15");
      expect(toMt5Period("H4")).toBe("H4");
      expect(toMt5Period("1m")).toBe("M1");
      expect(toMt5Period("5m")).toBe("M5");
      expect(toMt5Period("1h")).toBe("H1");
      expect(toMt5Period("1d")).toBe("D1");
      expect(toMt5Period("1w")).toBe("W1");
      expect(toMt5Period("mn1")).toBe("MN1");
    });

    it("falls back to M1 for invalid or empty timeframes", () => {
      expect(toMt5Period("")).toBe("M1");
      expect(toMt5Period("unknown")).toBe("M1");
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

    it("handles broker-suffixed input (XAUUSD.x) without mangling to XAUUSDX", async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = mock(async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-suffix" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: { content: [{ type: "text", text: JSON.stringify(["XAUUSD", "EURUSD.x"]) }] },
            })
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const symbol = await resolveMt5BrokerSymbol("XAUUSD.x", { endpoint: "http://127.0.0.1:22346/mcp" });
        expect(symbol).toBe("XAUUSD");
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

    it("emits live candle during holiday_closed when MT5 history contains the current bucket bar", async () => {
      const originalFetch = globalThis.fetch;
      // 2026-11-27T20:00:10Z = 15:00 EST (holiday_closed after 14:45 NY early close)
      const holidayLiveAt = new Date("2026-11-27T20:00:10Z");
      const bucketSec = Math.floor(holidayLiveAt.getTime() / 60000) * 60;

      globalThis.fetch = mock(async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-holiday-live" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([{ symbol: "XAUUSD.x", bid: 3641.5, ask: 3641.9 }]),
                  },
                ],
              },
            }),
          );
        }
        if (body.params?.name === "get_chart_history") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([
                      { time: bucketSec, open: 3640.0, high: 3642.0, low: 3639.5, close: 3641.5, tick_volume: 12 },
                    ]),
                  },
                ],
              },
            }),
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const res = await fetchMt5LiveCandle("XAUUSD", "M1", {
          endpoint: "http://127.0.0.1:22346/mcp",
          at: holidayLiveAt,
        });
        expect(res).not.toBeNull();
        expect(res?.candle.time).toBe(bucketSec);
        expect(res?.candle.close).toBe(3641.5);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("returns null during holiday_closed when MT5 history only has a stale pre-halt bar and bid is static", async () => {
      const originalFetch = globalThis.fetch;
      const holidayHaltAt = new Date("2026-11-27T20:00:10Z");
      const bucketSec = Math.floor(holidayHaltAt.getTime() / 60000) * 60;
      const staleBarSec = bucketSec - 600;

      globalThis.fetch = mock(async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-holiday-stale" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([{ symbol: "XAUUSD.x", bid: 3641.5, ask: 3641.9 }]),
                  },
                ],
              },
            }),
          );
        }
        if (body.params?.name === "get_chart_history") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([
                      { time: staleBarSec, open: 3640.0, high: 3642.0, low: 3639.5, close: 3641.5, tick_volume: 12 },
                    ]),
                  },
                ],
              },
            }),
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const res = await fetchMt5LiveCandle("XAUUSD", "M1", {
          endpoint: "http://127.0.0.1:22346/mcp",
          at: holidayHaltAt,
        });
        expect(res).toBeNull();
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("does not corrupt cached server offset when weekend trade_server_last_known_time is stale", async () => {
      resetMt5TradeServerOffset();
      const originalFetch = globalThis.fetch;
      globalThis.fetch = mock(async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-offset-weekend" },
          });
        }
        if (body.params?.name === "get_time_information") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify({
                      trade_server_last_known_time: "2026-11-13 23:59:00",
                      utc_time: "2026-11-15T12:00:00Z",
                    }),
                  },
                ],
              },
            }),
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const offset = await getMt5TradeServerOffsetSec({ endpoint: "http://127.0.0.1:22346/mcp" });
        expect(offset).toBe(0);
      } finally {
        globalThis.fetch = originalFetch;
        resetMt5TradeServerOffset();
      }
    });

    it("preserves true MT5 M1 candle open/high/low from get_chart_history without stretching wicks to prior close", async () => {
      const originalFetch = globalThis.fetch;
      const openWeekday = new Date("2026-03-25T14:01:10Z");
      const bucketSec = Math.floor(openWeekday.getTime() / 60000) * 60;
      const prevBucketSec = bucketSec - 60;

      globalThis.fetch = mock(async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-anchor-open" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([{ symbol: "XAUUSD.x", bid: 3762.08, ask: 3762.12 }]),
                  },
                ],
              },
            })
          );
        }
        if (body.params?.name === "get_chart_history") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([
                      { time: prevBucketSec, open: 3761.2, high: 3761.4, low: 3760.7, close: 3761.1, tick_volume: 40 },
                      { time: bucketSec, open: 3762.08, high: 3762.08, low: 3761.5, close: 3762.08, tick_volume: 5 },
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
        const res = await fetchMt5LiveCandle("XAUUSD", "M1", {
          endpoint: "http://127.0.0.1:22346/mcp",
          at: openWeekday,
        });
        expect(res).not.toBeNull();
        expect(res?.candle.time).toBe(bucketSec);
        expect(res?.candle.open).toBe(3762.08);
        expect(res?.candle.low).toBe(3761.5);
        expect(res?.candle.high).toBe(3762.08);
        expect(res?.candle.close).toBe(3762.08);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("does not inherit stale prevBaseBar close as fake wick and reconciles open once current baseBar appears", async () => {
      const originalFetch = globalThis.fetch;
      const t0 = new Date("2026-03-25T14:02:00.100Z").getTime();
      const bucketSec = Math.floor(t0 / 60000) * 60;
      const prevBucketSec = bucketSec - 60;
      let hasNewBarInHistory = false;

      globalThis.fetch = mock(async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-reconcile-base" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([{ symbol: "XAUUSD.x", bid: hasNewBarInHistory ? 3765.4 : 3765.2, ask: 3765.6 }]),
                  },
                ],
              },
            }),
          );
        }
        if (body.params?.name === "get_chart_history") {
          const bars = hasNewBarInHistory
            ? [
                { time: prevBucketSec, open: 3760.0, high: 3765.0, low: 3759.8, close: 3764.9, tick_volume: 40 },
                { time: bucketSec, open: 3765.0, high: 3765.5, low: 3764.95, close: 3765.4, tick_volume: 8 },
              ]
            : [
                // Prev bar was cached earlier at 3760.5 close
                { time: prevBucketSec, open: 3760.0, high: 3761.0, low: 3759.8, close: 3760.5, tick_volume: 10 },
              ];
          return new Response(
            JSON.stringify({
              result: { content: [{ type: "text", text: JSON.stringify(bars) }] },
            }),
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        // Poll 1: history only has prev bar (close 3760.5) while live bid is 3765.2
        const res1 = await fetchMt5LiveCandle("XAUUSD", "M1", {
          endpoint: "http://127.0.0.1:22346/mcp",
          at: t0,
        });
        expect(res1?.candle.open).toBe(3765.2);
        expect(res1?.candle.low).toBe(3765.2); // Must NOT stretch down to 3760.5!
        expect(res1?.candle.high).toBe(3765.2);

        // Poll 2 (2.5s later): MT5 history now exposes the authoritative current bucket bar
        hasNewBarInHistory = true;
        const res2 = await fetchMt5LiveCandle("XAUUSD", "M1", {
          endpoint: "http://127.0.0.1:22346/mcp",
          at: t0 + 2500,
        });
        expect(res2?.candle.open).toBe(3765.0);
        expect(res2?.candle.low).toBe(3764.95);
        expect(res2?.candle.high).toBe(3765.5);
        expect(res2?.candle.close).toBe(3765.4);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("uses bid price (not mid) and ignores stale baseBar >1 bucket old so new M5..H1 candles do not draw fake wicks", async () => {
      const originalFetch = globalThis.fetch;
      const openWeekday = new Date("2026-03-25T14:10:05Z");
      const bucketSec = Math.floor(openWeekday.getTime() / 300_000) * 300; // 14:10 M5
      const staleBarSec = bucketSec - 600; // 14:00 M5 (2 bars old, close = 3547.54)

      globalThis.fetch = mock(async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-bid-stale" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([{ symbol: "XAUUSD.x", bid: 3564.82, ask: 3565.50 }]),
                  },
                ],
              },
            }),
          );
        }
        if (body.params?.name === "get_chart_history") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([
                      { time: staleBarSec, open: 3544.8, high: 3553.92, low: 3542.33, close: 3547.54, tick_volume: 100 },
                    ]),
                  },
                ],
              },
            }),
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const res = await fetchMt5LiveCandle("XAUUSD", "M5", {
          endpoint: "http://127.0.0.1:22346/mcp",
          at: openWeekday,
        });
        expect(res).not.toBeNull();
        // Must use bid (3564.82), NOT mid (3565.16), and NOT stretch low down to stale 3547.54
        expect(res?.price).toBe(3564.82);
        expect(res?.candle.time).toBe(bucketSec);
        expect(res?.candle.open).toBe(3564.82);
        expect(res?.candle.high).toBe(3564.82);
        expect(res?.candle.low).toBe(3564.82);
        expect(res?.candle.close).toBe(3564.82);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("shifts get_chart_history datetime_to by broker server offsetSec on beforeTs pagination", async () => {
      resetMt5TradeServerOffset();
      const originalFetch = globalThis.fetch;
      let capturedToIso = "";

      globalThis.fetch = mock(async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-klines-offset" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: {
                content: [{ type: "text", text: JSON.stringify([{ symbol: "XAUUSD.x" }]) }],
              },
            }),
          );
        }
        if (body.params?.name === "get_time_information") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify({
                      server_time: "2026-11-06 07:20:00",
                      utc_time: "2026-11-06T05:20:00Z",
                    }),
                  },
                ],
              },
            }),
          );
        }
        if (body.params?.name === "get_chart_history") {
          capturedToIso = String(body.params.arguments?.datetime_to || "");
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([
                      { time: "2026-11-06 07:10:00", open: 4040, high: 4042, low: 4039, close: 4041, tick_volume: 10 },
                      { time: "2026-11-06 07:15:00", open: 4041, high: 4045, low: 4040, close: 4044, tick_volume: 12 },
                      { time: "2026-11-06 07:20:00", open: 4044, high: 4046, low: 4043, close: 4045, tick_volume: 15 },
                    ]),
                  },
                ],
              },
            }),
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const beforeTs = Date.UTC(2026, 10, 6, 5, 20, 0); // 2026-11-06T05:20:00.000Z
        const bars = await fetchMt5Klines("XAUUSD", "m5", 500, {
          endpoint: "http://127.0.0.1:22346/mcp",
          beforeTs,
        });

        // Must query MT5 in broker time (UTC+2 -> 07:20:00.000Z), and exclude the >= beforeTs bar
        expect(capturedToIso).toBe("2026-11-06T07:20:00.000Z");
        expect(bars.length).toBe(2);
        expect(bars[bars.length - 1]!.timestamp).toBe(Date.UTC(2026, 10, 6, 5, 15, 0));
      } finally {
        globalThis.fetch = originalFetch;
        resetMt5TradeServerOffset();
      }
    });

    it("does not fall back to another symbol's bid/ask when brokerSymbol is absent from Market Watch", async () => {
      const originalFetch = globalThis.fetch;
      clearActiveCandleCache();
      clearMt5SymbolCache();
      const openWeekday = new Date("2026-03-25T14:00:10Z");
      const bucketSec = Math.floor(openWeekday.getTime() / 60000) * 60;

      globalThis.fetch = mock(async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-no-cross-symbol" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          // Returns another symbol (BTCUSD) instead of XAUUSD.x
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([{ symbol: "BTCUSD", bid: 85000, ask: 85050 }]),
                  },
                ],
              },
            }),
          );
        }
        if (body.params?.name === "get_chart_history") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([
                      { time: bucketSec, open: 3678.0, high: 3679.0, low: 3677.5, close: 3678.5, tick_volume: 10 },
                    ]),
                  },
                ],
              },
            }),
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      try {
        const res = await fetchMt5LiveCandle("XAUUSD", "M1", {
          endpoint: "http://127.0.0.1:22346/mcp",
          at: openWeekday,
        });
        expect(res).not.toBeNull();
        // Must use XAUUSD chart history close (3678.5), NOT BTCUSD bid (85000)!
        expect(res?.price).toBe(3678.5);
        expect(res?.candle.close).toBe(3678.5);
        expect(res?.candle.high).toBe(3679.0);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});
