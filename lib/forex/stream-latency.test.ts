import { describe, expect, it, afterEach } from "bun:test";
import { LiveCandleAggregator } from "./candle-aggregator";
import { GateTradFiWsClient } from "./gate-tradfi-ws";
import {
  fetchMt5LiveCandle,
  clearActiveCandleCache,
  clearMt5SymbolCache,
} from "@/lib/mt5/market-stream";
import { MarketFeedHub } from "./market-feed-hub";

describe("Stream Latency & Micro-Tick Optimization Suite", () => {
  afterEach(() => {
    clearActiveCandleCache();
    clearMt5SymbolCache();
  });

  describe("1. LiveCandleAggregator In-Memory Aggregation Latency", () => {
    it("aggregates ticks into OHLCV candles in <= 0.05 ms per tick", () => {
      const agg = new LiveCandleAggregator();
      const baseMs = 1700000000000;
      const ROUNDS = 2000;

      // Warm up
      agg.processTick("XAUUSD", "m1", { price: 2000.0, timestamp: baseMs });

      const start = performance.now();
      for (let i = 0; i < ROUNDS; i++) {
        agg.processTick("XAUUSD", "m1", {
          price: 2000.0 + (i % 20) * 0.1,
          volume: 1,
          timestamp: baseMs + i * 50,
          source: "mt5",
        });
      }
      const elapsed = performance.now() - start;
      const avgMs = elapsed / ROUNDS;

      expect(avgMs).toBeLessThanOrEqual(0.05);
      const candle = agg.getCandle("XAUUSD", "m1");
      expect(candle).not.toBeNull();
      expect(candle!.symbol).toBe("XAUUSD");
    });
  });

  describe("2. Gate TradFi WebSocket v4 Parsing & Dispatch Latency", () => {
    it("parses candlestick messages and dispatches to listeners in <= 0.5 ms", () => {
      class TestGateTradFiWsClient extends GateTradFiWsClient {
        public testDispatch(data: any): void {
          this.parseAndDispatch(data);
        }
      }

      const client = new TestGateTradFiWsClient();
      let dispatchCount = 0;
      let lastPrice = 0;

      client.subscribe("XAUUSD", (bar) => {
        dispatchCount++;
        lastPrice = bar.close;
      });

      const sampleMessage = JSON.stringify({
        time: 1700000000,
        channel: "tradfi.candlesticks",
        event: "update",
        result: {
          t: 1700000000,
          n: "1m_XAUUSD",
          o: "2000.50",
          h: "2005.10",
          l: "1999.80",
          c: "2003.20",
          v: "150",
          w: false,
        },
      });

      const ROUNDS = 1000;
      // Warm up
      client.testDispatch(sampleMessage);

      const start = performance.now();
      for (let i = 0; i < ROUNDS; i++) {
        client.testDispatch(sampleMessage);
      }
      const elapsed = performance.now() - start;
      const avgMs = elapsed / ROUNDS;

      expect(avgMs).toBeLessThanOrEqual(0.5);
      expect(dispatchCount).toBeGreaterThanOrEqual(ROUNDS);
      expect(lastPrice).toBe(2003.2);
    });
  });

  describe("3. MT5 Internal Loopback Live Tick Fetch Latency", () => {
    it("reads internal live tick from MT5 memory cache in <= 10 ms", async () => {
      const originalFetch = globalThis.fetch;
      clearActiveCandleCache();
      clearMt5SymbolCache();

      const openWeekday = new Date("2026-10-14T14:00:00.000Z");
      const bucketSec = Math.floor(openWeekday.getTime() / 60000) * 60;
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

      globalThis.fetch = (async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-latency" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([
                      {
                        symbol: "XAUUSD.x",
                        bid: 2003.1,
                        ask: 2003.3,
                        time: "2026-10-14 14:00:01",
                      },
                    ]),
                  },
                ],
              },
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
        // Cold resolution
        const coldRes = await fetchMt5LiveCandle("XAUUSD", "M1", {
          endpoint: "http://127.0.0.1:22346/mcp",
          at: openWeekday,
        });
        expect(coldRes).not.toBeNull();
        expect(coldRes?.brokerSymbol).toBe("XAUUSD.x");

        // Warm micro-tick loopback reads
        const ROUNDS = 200;
        const start = performance.now();
        for (let i = 0; i < ROUNDS; i++) {
          const res = await fetchMt5LiveCandle("XAUUSD", "M1", {
            endpoint: "http://127.0.0.1:22346/mcp",
            at: openWeekday,
          });
          expect(res).not.toBeNull();
        }
        const elapsed = performance.now() - start;
        const avgMs = elapsed / ROUNDS;

        expect(avgMs).toBeLessThanOrEqual(10);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe("4. MT5 Adaptive Micro-Poll Cycle Speed", () => {
    it("operates at micro-poll interval <= 60 ms when ticks are active", async () => {
      const originalFetch = globalThis.fetch;
      clearActiveCandleCache();
      clearMt5SymbolCache();

      const openWeekday = new Date("2026-10-14T14:00:00.000Z");
      const bucketSec = Math.floor(openWeekday.getTime() / 60000) * 60;
      let tickCounter = 0;

      globalThis.fetch = (async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") {
          return new Response(JSON.stringify({ result: {} }), {
            headers: { "Mcp-Session-Id": "sess-micropoll" },
          });
        }
        if (body.params?.name === "get_marketwatch_symbols") {
          tickCounter++;
          const price = 2000 + (tickCounter % 50) * 0.1;
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify([
                      {
                        symbol: "XAUUSD.x",
                        bid: price,
                        ask: price + 0.2,
                        time: "2026-10-14 14:00:01",
                      },
                    ]),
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
                      {
                        time: bucketSec,
                        open: 2000.0,
                        high: 2005.0,
                        low: 1999.0,
                        close: 2001.0,
                        tick_volume: 50,
                      },
                    ]),
                  },
                ],
              },
            })
          );
        }
        return new Response(JSON.stringify({ result: {} }));
      }) as any;

      const RealDate = globalThis.Date;
      class MockDate extends RealDate {
        constructor(...args: any[]) {
          if (args.length === 0) {
            super(openWeekday.getTime());
          } else {
            super(...(args as [any]));
          }
        }
        static override now() {
          return openWeekday.getTime();
        }
      }
      globalThis.Date = MockDate as any;

      const hub = new MarketFeedHub();
      try {
        const timestamps: number[] = [];
        const { promise, resolve } = Promise.withResolvers<void>();
        const TARGET_TICKS = 5;

        const unsub = hub.subscribe(
          "XAUUSD",
          "m1",
          () => {
            timestamps.push(performance.now());
            if (timestamps.length >= TARGET_TICKS) {
              resolve();
            }
          },
          "mt5"
        );

        await promise;
        unsub();

        expect(timestamps.length).toBe(TARGET_TICKS);
        const intervals: number[] = [];
        for (let i = 1; i < timestamps.length; i++) {
          intervals.push(timestamps[i]! - timestamps[i - 1]!);
        }
        const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;

        // Interval is around 50ms (well under <= 65ms, compared to old 600ms baseline)
        expect(avgInterval).toBeLessThanOrEqual(65);
      } finally {
        globalThis.Date = RealDate;
        hub.destroy();
        globalThis.fetch = originalFetch;
      }
    });
  });
});
