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

      const now = Date.now();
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
  });
});
