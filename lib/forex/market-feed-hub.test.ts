import { describe, expect, it, mock, beforeEach, afterEach } from "bun:test";
import { MarketFeedHub, TokenBucketLimiter } from "./market-feed-hub";
import type { LiveCandle } from "./candle-aggregator";

describe("market-feed-hub", () => {
  let hub: MarketFeedHub;

  beforeEach(() => {
    hub = new MarketFeedHub();
  });

  afterEach(() => {
    hub.destroy();
  });

  describe("TokenBucketLimiter", () => {
    it("allows immediate acquisition up to capacity, then throttles", async () => {
      const limiter = new TokenBucketLimiter(2, 4); // capacity 2, 4 refill/sec
      const start = Date.now();

      await limiter.acquire(); // instant
      await limiter.acquire(); // instant
      const elapsedImmediate = Date.now() - start;
      expect(elapsedImmediate).toBeLessThan(100);

      // Third acquire must wait for refill (~250ms)
      await limiter.acquire();
      const elapsedThrottled = Date.now() - start;
      expect(elapsedThrottled).toBeGreaterThanOrEqual(150);
    });
  });

  describe("MarketFeedHub routing and subscriptions", () => {
    it("routes crypto symbols directly to gate-ws", async () => {
      let receivedCandle: LiveCandle | null = null;
      const unsub = hub.subscribe("BTCUSD", "m1", (c) => {
        receivedCandle = c;
      });

      expect(hub.getActiveSource("BTCUSD")).toBe("gate-ws");
      expect(hub.getSubscriberCount("BTCUSD")).toBe(1);

      // Simulate incoming M1 bar for BTCUSD
      hub.handleIncomingM1Bar("BTCUSD", {
        time: 1700000000,
        open: 50000,
        high: 50100,
        low: 49950,
        close: 50050,
        volume: 10,
        source: "gate-ws",
      });

      expect(receivedCandle).not.toBeNull();
      expect(receivedCandle!.symbol).toBe("BTCUSD");
      expect(receivedCandle!.close).toBe(50050);
      expect(receivedCandle!.source).toBe("gate-ws");

      unsub();
      expect(hub.getSubscriberCount("BTCUSD")).toBe(0);
    });

    it("shares a single active source between multiple subscribers (fan-out)", () => {
      const candles1: LiveCandle[] = [];
      const candles2: LiveCandle[] = [];

      const unsub1 = hub.subscribe("ETHUSD", "m1", (c) => candles1.push(c));
      const unsub2 = hub.subscribe("ETHUSD", "m1", (c) => candles2.push(c));

      expect(hub.getSubscriberCount("ETHUSD")).toBe(2);

      hub.handleIncomingM1Bar("ETHUSD", {
        time: 1700000000,
        open: 3000,
        high: 3020,
        low: 2990,
        close: 3010,
        volume: 5,
        source: "gate-ws",
      });

      expect(candles1.length).toBe(1);
      expect(candles2.length).toBe(1);
      expect(candles1[0]!.close).toBe(3010);
      expect(candles2[0]!.close).toBe(3010);

      unsub1();
      expect(hub.getSubscriberCount("ETHUSD")).toBe(1);

      unsub2();
      expect(hub.getSubscriberCount("ETHUSD")).toBe(0);
    });

    it("aggregates incoming ticks and emits candle updates to listeners", () => {
      const updates: LiveCandle[] = [];
      const unsub = hub.subscribe("XAUUSD", "m1", (c) => updates.push(c));

      // Use a weekday timestamp (Wednesday 14:00 UTC) so market is open
      const now = new Date("2026-10-14T14:00:00.000Z").getTime();
      hub.handleIncomingTick("XAUUSD", {
        symbol: "XAUUSD",
        price: 2400.5,
        timestamp: now,
        source: "gate",
      });

      expect(updates.length).toBeGreaterThan(0);
      const latest = updates[updates.length - 1]!;
      expect(latest.symbol).toBe("XAUUSD");
      expect(latest.close).toBe(2400.5);

      unsub();
    });

    it("routes FX/Metals to gate-tradfi-ws when preferredSource is gate", async () => {
      let receivedCandle: LiveCandle | null = null;
      const unsub = hub.subscribe("XAUUSD", "m1", (c) => {
        receivedCandle = c;
      }, "gate");

      expect(hub.getActiveSource("XAUUSD")).toBe("gate-tradfi-ws");

      // Simulate incoming M1 bar from Gate TradFi WS
      hub.handleIncomingM1Bar("XAUUSD", {
        time: Math.floor(new Date("2026-10-14T14:00:00.000Z").getTime() / 1000),
        open: 4080.0,
        high: 4085.0,
        low: 4079.0,
        close: 4084.5,
        volume: 50,
        source: "gate-tradfi-ws",
        isClosed: true,
      });

      expect(receivedCandle).not.toBeNull();
      expect(receivedCandle!.symbol).toBe("XAUUSD");
      expect(receivedCandle!.close).toBe(4084.5);
      expect(receivedCandle!.source).toBe("gate-tradfi-ws");
      expect(receivedCandle!.isClosed).toBe(true);

      unsub();
      expect(hub.getSubscriberCount("XAUUSD")).toBe(0);
    });

    it("emits incoming M1 bars during holiday_closed but drops them during weekend_closed", () => {
      const updates: LiveCandle[] = [];
      const unsub = hub.subscribe("XAUUSD", "m1", (c) => updates.push(c), "gate");

      // 2026-11-27T20:00:00Z = 15:00 EST (holiday_closed) -> accepted when proven live
      const holidaySec = Math.floor(new Date("2026-11-27T20:00:00.000Z").getTime() / 1000);
      hub.handleIncomingM1Bar("XAUUSD", {
        time: holidaySec,
        open: 3640,
        high: 3643,
        low: 3639,
        close: 3642,
        volume: 10,
        source: "mt5",
      });
      expect(updates.length).toBe(1);
      expect(updates[0]!.time).toBe(holidaySec);

      // 2026-03-28T12:00:00Z = Saturday (weekend_closed) -> dropped
      const weekendSec = Math.floor(new Date("2026-03-28T12:00:00.000Z").getTime() / 1000);
      hub.handleIncomingM1Bar("XAUUSD", {
        time: weekendSec,
        open: 3642,
        high: 3642,
        low: 3642,
        close: 3642,
        volume: 1,
        source: "mt5",
      });
      expect(updates.length).toBe(1);

      unsub();
    });

    it("rejects sudden >2.5% TradFi outlier M1 bars and ticks while allowing normal moves and >15m session gaps", () => {
      const updates: LiveCandle[] = [];
      const unsub = hub.subscribe("XAUUSD", "m5", (c) => updates.push(c), "gate");
      const baseSec = Math.floor(Date.parse("2026-11-27T09:30:00.000Z") / 1000);

      // Seed valid XAUUSD price at 3678.56
      hub.handleIncomingM1Bar("XAUUSD", {
        time: baseSec,
        open: 3678.5,
        high: 3679.2,
        low: 3678.1,
        close: 3678.56,
        volume: 10,
        source: "mt5",
      });
      expect(updates).toHaveLength(1);

      // Corrupt spike M1 bar dropping ~3% to 3568.24 in the next minute -> must be dropped
      hub.handleIncomingM1Bar("XAUUSD", {
        time: baseSec + 60,
        open: 3678.56,
        high: 3680.46,
        low: 3568.24,
        close: 3568.24,
        volume: 10,
        source: "mt5",
      });
      expect(updates).toHaveLength(1);
      expect(hub.getAggregator().getCandle("XAUUSD", "m5")?.close).toBe(3678.56);

      // Corrupt outlier tick dropping ~3% -> must be dropped
      hub.handleIncomingTick("XAUUSD", {
        symbol: "XAUUSD",
        price: 3568.24,
        timestamp: (baseSec + 90) * 1000,
        source: "gate",
      });
      expect(updates).toHaveLength(1);

      // Legitimate 0.2% move -> accepted
      hub.handleIncomingTick("XAUUSD", {
        symbol: "XAUUSD",
        price: 3672.1,
        timestamp: (baseSec + 120) * 1000,
        source: "gate",
      });
      expect(updates).toHaveLength(2);
      expect(hub.getAggregator().getCandle("XAUUSD", "m5")?.close).toBe(3672.1);

      // >15m gap (e.g. 2h break) with >2.5% move -> allowed (emits closed previous M5 + new M5)
      hub.handleIncomingM1Bar("XAUUSD", {
        time: baseSec + 2 * 3600,
        open: 3570,
        high: 3572,
        low: 3568,
        close: 3569,
        volume: 15,
        source: "mt5",
      });
      expect(updates.length).toBeGreaterThanOrEqual(3);
      expect(hub.getAggregator().getCandle("XAUUSD", "m5")?.close).toBe(3569);

      unsub();
    });
  });
});
