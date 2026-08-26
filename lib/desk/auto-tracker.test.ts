import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  parsePriceRange,
  evaluateTradeOutcome,
  autoTrackPendingSignals,
} from "./auto-tracker";
import {
  createBacktestRecord,
  getBacktestRecords,
  saveAllBacktestRecords,
} from "./backtest";

// ── Browser env polyfill (Map-backed localStorage) ────────────────────────
class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.has(k) ? (this.m.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
}

const g = globalThis as any;
let savedFetch: typeof globalThis.fetch | undefined;

function installBrowserEnv() {
  const storage = new MemoryStorage();
  g.localStorage = storage;
  g.window = {
    localStorage: storage,
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  if (typeof g.CustomEvent === "undefined") {
    g.CustomEvent = class {
      type: string;
      detail: unknown;
      constructor(type: string, opts?: { detail?: unknown }) {
        this.type = type;
        this.detail = opts?.detail;
      }
    };
  }
}

beforeEach(() => {
  installBrowserEnv();
  savedFetch = g.fetch;
  g.fetch = async () => ({ ok: true, json: async () => ({}) });
});

afterEach(() => {
  g.fetch = savedFetch;
  delete g.window;
  delete g.localStorage;
});

const CREATED = "2026-01-01T00:00:00.000Z";
const T = new Date(CREATED).getTime();

function bar(over: Partial<{ timestamp: number; open: number; high: number; low: number; close: number }>) {
  return {
    timestamp: T + 60_000,
    open: 1.1,
    high: 1.1,
    low: 1.1,
    close: 1.1,
    ...over,
  };
}

describe("parsePriceRange", () => {
  it("returns empty object for undefined / no numbers", () => {
    assert.deepEqual(parsePriceRange(undefined), {});
    assert.deepEqual(parsePriceRange("no numbers here"), {});
  });
  it("handles a single number", () => {
    assert.deepEqual(parsePriceRange("1.0850"), {
      min: 1.085,
      max: 1.085,
      avg: 1.085,
    });
  });
  it("handles a range and orders min/max", () => {
    assert.deepEqual(parsePriceRange("1.0855 - 1.0850"), {
      min: 1.085,
      max: 1.0855,
      avg: (1.085 + 1.0855) / 2,
    });
  });

  it("filters non-price numbers (Fib ratios) when a reference is given", () => {
    // Regression: "4380.5 (below OTE 0.705 Fib level)" used to parse
    // min=0.705 / avg≈2190, corrupting the stop loss.
    assert.deepEqual(parsePriceRange("4380.5 (below OTE 0.705 Fib level)", 4380.5), {
      min: 4380.5,
      max: 4380.5,
      avg: 4380.5,
    });
  });

  it("keeps a wide but plausible zone with a reference", () => {
    assert.deepEqual(parsePriceRange("2330 – 2380", 2350), {
      min: 2330,
      max: 2380,
      avg: 2355,
    });
  });

  it("falls back to legacy behavior without a reference", () => {
    assert.deepEqual(parsePriceRange("4380.5 (below OTE 0.705 Fib level)"), {
      min: 0.705,
      max: 4380.5,
      avg: (0.705 + 4380.5) / 2,
    });
  });
});

describe("evaluateTradeOutcome — entry derivation", () => {
  it("uses priceAtSignal in market mode", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        stopLoss: 1.09,
        takeProfit: 1.11,
        entryMode: "market",
      },
      [bar({ high: 1.12, low: 1.1, open: 1.1 })],
    );
    assert.equal(out.entryPrice, 1.1);
    assert.equal(out.status, "win");
  });

  it("uses midpoint of entryZone in midpoint mode", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.2,
        entryZone: "1.1000 - 1.1010",
        stopLoss: 1.09,
        takeProfit: 1.2,
        entryMode: "midpoint",
      },
      [bar({ timestamp: T - 10 * 60_000 })], // before window → pending
    );
    assert.equal(out.entryPrice, Number(((1.1 + 1.101) / 2).toFixed(5)));
    assert.equal(out.status, "pending");
  });

  it("uses entryZone edge in touch mode (buy → max)", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.2,
        entryZone: "1.1000 - 1.1010",
        stopLoss: 1.09,
        takeProfit: 1.2,
        entryMode: "touch",
      },
      [bar({ timestamp: T - 10 * 60_000 })],
    );
    assert.equal(out.entryPrice, 1.101);
  });

  it("ignores candles that closed before signal creation (no lookahead)", () => {
    // A candle 1 minute BEFORE the signal was inside the old 5-min buffer —
    // its final high/low was unknowable at signal time, so it must not trigger.
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.09,
        takeProfit: 1.11,
        entryMode: "touch",
      },
      [bar({ timestamp: T - 60_000, open: 1.1, high: 1.12, low: 1.09, close: 1.11 })],
    );
    assert.equal(out.status, "pending");
    assert.equal(out.isTriggered, false);
  });

  it("derives SL from invalidationText and TP from targets", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        invalidationText: "below 1.0900",
        targets: ["1.1200"],
        entryMode: "market",
      },
      [bar({ timestamp: T - 10 * 60_000 })],
    );
    assert.equal(out.stopLoss, 1.09);
    assert.equal(out.takeProfit, 1.12);
  });

  it("applies default SL/TP distances for XAU when missing", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "XAUUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 2000,
        entryPrice: 2000,
        entryMode: "market",
      },
      [bar({ timestamp: T - 10 * 60_000 })],
    );
    assert.equal(out.stopLoss, 1985); // 2000 - 15
    assert.equal(out.takeProfit, 2030); // 2000 + 30
  });

  it("applies percent-based default SL/TP for crypto (no 0.003 blanket)", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "BTCUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 97000,
        entryPrice: 97000,
        entryMode: "market",
      },
      [bar({ timestamp: T - 10 * 60_000 })],
    );
    assert.equal(out.stopLoss, 96515); // 97000 * 0.995
    assert.equal(out.takeProfit, 97970); // 97000 * 1.01
  });
});

describe("evaluateTradeOutcome — resolution", () => {
  it("returns pending when no candles after signal", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.09,
        takeProfit: 1.11,
      },
      [bar({ timestamp: T - 10 * 60_000 })],
    );
    assert.equal(out.status, "pending");
    assert.equal(out.pnlUsd, 0);
    assert.match(out.summaryText, /Pending Entry/);
  });

  it("resolves a buy loss when SL is hit", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.09,
        takeProfit: 1.13,
        entryMode: "market",
        lotSize: 0.1,
      },
      [bar({ open: 1.1, high: 1.105, low: 1.085 })],
    );
    assert.equal(out.status, "loss");
    assert.equal(out.exitPrice, 1.09);
    assert.match(out.summaryText, /Invalidation Hit/);
    assert.ok((out.pnlUsd ?? 0) < 0);
  });

  it("resolves a buy win when TP is hit (Target Reached)", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.09,
        takeProfit: 1.11,
        entryMode: "market",
      },
      [bar({ open: 1.1, high: 1.12, low: 1.1 })],
    );
    assert.equal(out.status, "win");
    assert.equal(out.exitPrice, 1.11);
    assert.match(out.summaryText, /Target Reached/);
  });

  it("reports a trailing-SL win when SL sits above entry", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.105, // trailing above entry
        takeProfit: 1.2,
        entryMode: "market",
      },
      [bar({ open: 1.11, high: 1.11, low: 1.104 })],
    );
    assert.equal(out.status, "win");
    assert.equal(out.exitPrice, 1.105);
    assert.match(out.summaryText, /Trailing SL Hit in Profit/);
  });

  it("resolves single-candle ambiguity toward the closer level (win)", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.09,
        takeProfit: 1.11,
        entryMode: "market",
      },
      [bar({ open: 1.108, high: 1.12, low: 1.085 })], // open closer to TP
    );
    assert.equal(out.status, "win");
    assert.equal(out.exitPrice, 1.11);
  });

  it("resolves single-candle ambiguity toward the closer level (loss)", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.09,
        takeProfit: 1.11,
        entryMode: "market",
      },
      [bar({ open: 1.092, high: 1.12, low: 1.085 })], // open closer to SL
    );
    assert.equal(out.status, "loss");
    assert.equal(out.exitPrice, 1.09);
  });

  it("marks a position filled while it floats", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.09,
        takeProfit: 1.13,
        entryMode: "market",
      },
      [bar({ open: 1.1, high: 1.105, low: 1.095, close: 1.104 })],
    );
    assert.equal(out.status, "filled");
    assert.match(out.summaryText, /Position Active/);
  });

  it("invalidates an unfilled limit order that breaches SL first", () => {
    // Inverted SL (above entry) so the buy limit is never touched but SL is breached.
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "buy",
        createdAt: CREATED,
        priceAtSignal: 1.2,
        entryPrice: 1.1,
        stopLoss: 1.12,
        takeProfit: 1.3,
        entryMode: "touch",
      },
      [bar({ open: 1.13, high: 1.13, low: 1.105 })],
    );
    assert.equal(out.status, "invalidated");
    assert.equal(out.isTriggered, false);
    assert.match(out.summaryText, /Limit Order Unfilled/);
  });

  it("resolves a sell win when TP is hit", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "sell",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.11,
        takeProfit: 1.09,
        entryMode: "market",
      },
      [bar({ open: 1.1, high: 1.1, low: 1.085 })],
    );
    assert.equal(out.status, "win");
    assert.equal(out.exitPrice, 1.09);
  });

  it("resolves a sell loss when SL is hit", () => {
    const out = evaluateTradeOutcome(
      {
        symbol: "EURUSD",
        signal: "sell",
        createdAt: CREATED,
        priceAtSignal: 1.1,
        entryPrice: 1.1,
        stopLoss: 1.11,
        takeProfit: 1.05,
        entryMode: "market",
      },
      [bar({ open: 1.1, high: 1.12, low: 1.1 })],
    );
    assert.equal(out.status, "loss");
    assert.equal(out.exitPrice, 1.11);
  });
});

describe("autoTrackPendingSignals", () => {
  it("evaluates pending records, updates wins, and reports progress", async () => {
    const rec = createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "high",
      headline: "auto",
      priceAtSignal: 1.1,
      decimals: 5,
      entryPrice: 1.1,
      stopLoss: 1.09,
      takeProfit: 1.11,
      entryMode: "market",
      status: "pending",
    });

    const now = Date.now();
    g.fetch = async () => ({
      ok: true,
      json: async () => ({
        candle: {
          data: [
            { time: Math.floor((now + 60_000) / 1000), open: 1.1, high: 1.12, low: 1.1, close: 1.11 },
          ],
        },
      }),
    });

    const progressCalls: number[] = [];
    const res = await autoTrackPendingSignals(
      getBacktestRecords(),
      undefined,
      (p) => progressCalls.push(p.processed),
    );
    assert.equal(res.wins, 1);
    assert.equal(res.updatedCount, 1);
    assert.ok(progressCalls.length >= 1);

    const stored = getBacktestRecords().find((r) => r.id === rec.id);
    assert.equal(stored?.status, "win");
  });

  it("counts errors when no bars are returned", async () => {
    createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "high",
      headline: "auto2",
      priceAtSignal: 1.1,
      decimals: 5,
      entryPrice: 1.1,
      stopLoss: 1.09,
      takeProfit: 1.11,
      status: "pending",
    });
    g.fetch = async () => ({ ok: true, json: async () => ({ bars: [] }) });
    const res = await autoTrackPendingSignals(getBacktestRecords());
    assert.equal(res.updatedCount, 0);
    assert.equal(res.wins, 0);
    assert.equal(res.losses, 0);
  });

  it("ignores records that are not pending/filled", async () => {
    const res = await autoTrackPendingSignals([
      {
        id: "closed1",
        createdAt: CREATED,
        updatedAt: CREATED,
        source: "manual",
        symbol: "EURUSD",
        timeframe: "h1",
        signal: "buy",
        confidence: "high",
        headline: "done",
        priceAtSignal: 1.1,
        decimals: 5,
        status: "win",
      },
    ]);
    assert.deepEqual(res, { updatedCount: 0, wins: 0, losses: 0 });
  });

  it("expires pending signals older than the timeframe TTL (no fetch)", async () => {
    saveAllBacktestRecords([]);
    let seriesFetchCalled = false;
    g.fetch = async (url: string | URL) => {
      if (String(url).includes("/api/desk/series")) {
        seriesFetchCalled = true;
      }
      return { ok: true, json: async () => ({ candle: { data: [] } }) };
    };

    createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1", // TTL 24h
      signal: "buy",
      confidence: "medium",
      headline: "expired",
      priceAtSignal: 1.1,
      decimals: 5,
      entryPrice: 1.1,
      stopLoss: 1.09,
      takeProfit: 1.11,
      status: "pending",
      createdAt: new Date(Date.now() - 25 * 3600_000).toISOString(),
    });

    const res = await autoTrackPendingSignals(getBacktestRecords());
    assert.equal(res.updatedCount, 1);
    assert.equal(seriesFetchCalled, false);

    const stored = getBacktestRecords().find((r) => r.headline === "expired");
    assert.equal(stored?.status, "canceled");
    assert.match(stored?.notes || "", /Hết hạn tín hiệu/);
  });

  it("keeps pending signals within TTL alive for evaluation", async () => {
    createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1", // TTL 24h — created now, well within
      signal: "buy",
      confidence: "medium",
      headline: "fresh",
      priceAtSignal: 1.1,
      decimals: 5,
      entryPrice: 1.1,
      stopLoss: 1.09,
      takeProfit: 1.11,
      status: "pending",
    });

    const res = await autoTrackPendingSignals(getBacktestRecords());
    const stored = getBacktestRecords().find((r) => r.headline === "fresh");
    assert.equal(stored?.status, "pending");
    assert.equal(res.wins + res.losses, 0); // no bars in mock → not resolved
  });

  it("does NOT expire filled (open) records regardless of age", async () => {
    g.fetch = async () => ({ ok: true, json: async () => ({ bars: [] }) });

    createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "medium",
      headline: "open-position",
      priceAtSignal: 1.1,
      decimals: 5,
      entryPrice: 1.1,
      stopLoss: 1.09,
      takeProfit: 1.11,
      status: "filled",
      createdAt: new Date(Date.now() - 72 * 3600_000).toISOString(),
    });

    await autoTrackPendingSignals(getBacktestRecords());
    const stored = getBacktestRecords().find((r) => r.headline === "open-position");
    assert.equal(stored?.status, "filled");
  });
});
