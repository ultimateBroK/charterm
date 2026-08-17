import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  formatConciseEntryZone,
  getContractSize,
  getSymbolPipMultiplier,
  getSymbolLeverage,
  calculateCfdPnlUsd,
  normalizeSymbol,
  normalizeTimeframe,
  calculateCfdLotSize,
  getBacktestSettings,
  saveBacktestSettings,
  getBacktestRecords,
  saveAllBacktestRecords,
  getActiveBacktestCount,
  createBacktestRecord,
  updateBacktestRecord,
  deleteBacktestRecord,
  clearAllBacktestRecords,
  calculateBacktestStats,
  syncBacktestRecordsFromStorage,
  type BacktestRecord,
} from "./backtest";

// ── Minimal browser env polyfill (Map-backed localStorage) ────────────────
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
  return storage;
}

function uninstallBrowserEnv() {
  delete g.window;
  delete g.localStorage;
}

beforeEach(() => {
  installBrowserEnv();
  savedFetch = g.fetch;
  // Default no-op fetch so saveAllBacktestRecords() background PUT resolves.
  g.fetch = async () => ({ ok: true, json: async () => ({}) });
});

afterEach(() => {
  g.fetch = savedFetch;
  uninstallBrowserEnv();
});

describe("formatConciseEntryZone", () => {
  it("extracts a range pattern", () => {
    assert.equal(
      formatConciseEntryZone("Enter around 4081.55 – 4083.69 after retest"),
      "4081.55 – 4083.69",
    );
    assert.equal(formatConciseEntryZone("4081.55 to 4083.69"), "4081.55 – 4083.69");
  });
  it("extracts a single price when no range", () => {
    assert.equal(formatConciseEntryZone("buy limit at 1.0850 only"), "1.0850");
  });
  it("returns empty string for undefined / blank", () => {
    assert.equal(formatConciseEntryZone(undefined), "");
    assert.equal(formatConciseEntryZone("   "), "");
  });
  it("strips parens and truncates long non-numeric text", () => {
    const long =
      "wait for confirmation candle (per the mentor rules) then decide slowly today";
    const out = formatConciseEntryZone(long);
    assert.ok(out.endsWith("..."));
    assert.ok(out.length <= 35);
  });
  it("returns cleaned text when short and non-numeric", () => {
    assert.equal(formatConciseEntryZone("market"), "market");
  });
});

describe("getContractSize", () => {
  it("returns 1 for crypto and indices", () => {
    assert.equal(getContractSize("BTCUSD"), 1);
    assert.equal(getContractSize("ETH/USD"), 1);
    assert.equal(getContractSize("US30"), 1);
    assert.equal(getContractSize("NAS100"), 1);
  });
  it("returns metal / commodity multipliers", () => {
    assert.equal(getContractSize("XAUUSD"), 100);
    assert.equal(getContractSize("GOLD"), 100);
    assert.equal(getContractSize("XAGUSD"), 5000);
    assert.equal(getContractSize("WTIUSD"), 1000);
  });
  it("defaults to 100000 for forex", () => {
    assert.equal(getContractSize("EURUSD"), 100000);
  });
});

describe("getSymbolPipMultiplier", () => {
  it("returns correct multipliers per asset class", () => {
    assert.equal(getSymbolPipMultiplier("BTCUSD"), 1);
    assert.equal(getSymbolPipMultiplier("US30"), 1);
    assert.equal(getSymbolPipMultiplier("XAUUSD"), 10);
    assert.equal(getSymbolPipMultiplier("USDJPY"), 100);
    assert.equal(getSymbolPipMultiplier("EURUSD"), 10000);
  });
});

describe("getSymbolLeverage", () => {
  it("returns 1:10 for commodities & indices", () => {
    const l = getSymbolLeverage("XAUUSD");
    assert.equal(l.leverageRatio, 10);
    assert.equal(l.assetType, "indices_commodities");
    assert.equal(getSymbolLeverage("BTCUSD").leverageRatio, 10);
  });
  it("returns 1:50 for forex", () => {
    const l = getSymbolLeverage("EURUSD");
    assert.equal(l.leverageRatio, 50);
    assert.equal(l.leverageText, "1:50");
    assert.equal(l.assetType, "forex");
  });
});

describe("calculateCfdPnlUsd", () => {
  it("computes buy pnl", () => {
    // EURUSD contract 100000, 0.1 lot, +0.001 move
    assert.equal(calculateCfdPnlUsd("EURUSD", 1.1, 1.101, 0.1, "buy"), 10);
  });
  it("computes sell pnl (profit when price drops)", () => {
    assert.equal(calculateCfdPnlUsd("EURUSD", 1.1, 1.099, 0.1, "sell"), 10);
  });
  it("returns 0 when any input missing", () => {
    assert.equal(calculateCfdPnlUsd("EURUSD", 0, 1.1, 0.1, "buy"), 0);
    assert.equal(calculateCfdPnlUsd("EURUSD", 1.1, 1.1, 0, "buy"), 0);
  });
});

describe("normalizeSymbol", () => {
  it("uppercases and strips separators", () => {
    assert.equal(normalizeSymbol("eur/usd"), "EURUSD");
    assert.equal(normalizeSymbol("btc-usd"), "BTCUSD");
  });
  it("trims trailing T from USDT pairs", () => {
    assert.equal(normalizeSymbol("BTCUSDT"), "BTCUSD");
  });
  it("returns empty for falsy", () => {
    assert.equal(normalizeSymbol(""), "");
  });
});

describe("normalizeTimeframe", () => {
  it("maps common aliases", () => {
    assert.equal(normalizeTimeframe(""), "m15");
    assert.equal(normalizeTimeframe("15"), "m15");
    assert.equal(normalizeTimeframe("5m"), "m5");
    assert.equal(normalizeTimeframe("1"), "m1");
    assert.equal(normalizeTimeframe("30m"), "m30");
    assert.equal(normalizeTimeframe("1h"), "h1");
    assert.equal(normalizeTimeframe("2h"), "h2");
    assert.equal(normalizeTimeframe("240"), "h4");
    assert.equal(normalizeTimeframe("1d"), "d1");
  });
  it("passes through unknown values lowercased", () => {
    assert.equal(normalizeTimeframe("W1"), "w1");
  });
});

describe("calculateCfdLotSize", () => {
  it("computes lot size from risk", () => {
    // EURUSD contract 100000, risk 100 USD, sl distance 0.001 → 100/(0.001*100000)=1
    assert.equal(calculateCfdLotSize("EURUSD", 1.1, 1.099, 100), 1);
  });
  it("returns 0.1 default for invalid inputs", () => {
    assert.equal(calculateCfdLotSize("EURUSD", 0, 1.099, 100), 0.1);
    assert.equal(calculateCfdLotSize("EURUSD", 1.1, 1.1, 100), 0.1);
    assert.equal(calculateCfdLotSize("EURUSD", NaN, 1.1, 100), 0.1);
  });
  it("clamps to a max of 50 lots", () => {
    // huge risk, tiny sl distance → clamp
    assert.equal(calculateCfdLotSize("EURUSD", 1.1, 1.09999, 1_000_000), 50);
  });
});

describe("settings storage", () => {
  it("returns defaults when window is undefined (server path)", () => {
    uninstallBrowserEnv();
    const s = getBacktestSettings();
    assert.equal(s.initialBalance, 10000);
    assert.equal(s.entryMode, "touch");
    // saveBacktestSettings is a no-op server-side (should not throw)
    saveBacktestSettings({ initialBalance: 999 });
    installBrowserEnv();
  });
  it("round-trips overrides via localStorage", () => {
    saveBacktestSettings({ initialBalance: 5000, defaultRiskUsd: 50 });
    const s = getBacktestSettings();
    assert.equal(s.initialBalance, 5000);
    assert.equal(s.defaultRiskUsd, 50);
    assert.equal(s.entryMode, "touch"); // untouched default preserved
  });
  it("returns defaults on corrupted JSON", () => {
    g.localStorage.setItem("desk_backtest_settings_v1", "{not json");
    assert.equal(getBacktestSettings().initialBalance, 10000);
  });
});

describe("records CRUD", () => {
  it("returns [] server-side and [] when empty", () => {
    assert.deepEqual(getBacktestRecords(), []);
    uninstallBrowserEnv();
    assert.deepEqual(getBacktestRecords(), []);
    installBrowserEnv();
  });

  it("creates a record with derived lot size and ids", () => {
    const rec = createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "high",
      headline: "test",
      priceAtSignal: 1.1,
      decimals: 5,
      stopLoss: 1.099,
      status: "pending",
    });
    assert.ok(rec.id.startsWith("bt_"));
    assert.equal(rec.entryPrice, 1.1);
    assert.ok(rec.lotSize && rec.lotSize > 0);
    assert.equal(getBacktestRecords().length, 1);
    assert.equal(getActiveBacktestCount(), 1);
  });

  it("updates a closed win with exit price → pnl & rr", () => {
    const rec = createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "medium",
      headline: "t",
      priceAtSignal: 1.1,
      decimals: 5,
      entryPrice: 1.1,
      stopLoss: 1.09,
      lotSize: 0.1,
      status: "pending",
    });
    const upd = updateBacktestRecord(rec.id, {
      status: "win",
      exitPrice: 1.11,
    });
    assert.ok(upd);
    assert.equal(upd?.status, "win");
    assert.ok(Math.abs((upd?.pnlPips ?? 0) - 100) < 0.5);
    assert.ok(Math.abs((upd?.pnlUsd ?? 0) - 100) < 0.5);
    assert.ok(Math.abs((upd?.rrRatio ?? 0) - 1) < 0.01);
  });

  it("updates win/loss/breakeven with fallback pnl (no exit price)", () => {
    const base = {
      source: "ai_signal" as const,
      timeframe: "h1",
      confidence: "low" as const,
      headline: "t",
      decimals: 5,
      status: "pending" as const,
    };
    const win = createBacktestRecord({
      ...base,
      symbol: "EURUSD",
      signal: "buy",
      priceAtSignal: 1.1,
      entryPrice: 1.1,
      takeProfit: 1.11,
      lotSize: 0.1,
    });
    const w = updateBacktestRecord(win.id, { status: "win" });
    assert.ok((w?.pnlUsd ?? 0) > 0);

    const loss = createBacktestRecord({
      ...base,
      symbol: "EURUSD",
      signal: "sell",
      priceAtSignal: 1.1,
      entryPrice: 1.1,
      stopLoss: 1.11,
      lotSize: 0.1,
    });
    const l = updateBacktestRecord(loss.id, { status: "loss" });
    assert.ok((l?.pnlUsd ?? 0) < 0);

    const be = createBacktestRecord({
      ...base,
      symbol: "EURUSD",
      signal: "buy",
      priceAtSignal: 1.1,
      riskUsd: 100,
    });
    const b = updateBacktestRecord(be.id, { status: "breakeven" });
    assert.equal(b?.pnlUsd, 0);
  });

  it("win/loss fallback without prices uses riskUsd heuristics", () => {
    const rec = createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "wait",
      confidence: "medium",
      headline: "t",
      priceAtSignal: 0,
      decimals: 5,
      status: "pending",
      riskUsd: 100,
      rrRatio: 3,
    } as any);
    const w = updateBacktestRecord(rec.id, { status: "win", entryPrice: undefined } as any);
    assert.equal(w?.pnlUsd, 300);
  });

  it("returns null when updating a missing id", () => {
    assert.equal(updateBacktestRecord("nope", { status: "win" }), null);
  });

  it("deletes a record and reports success/failure", () => {
    const rec = createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "high",
      headline: "t",
      priceAtSignal: 1.1,
      decimals: 5,
      status: "pending",
    });
    assert.equal(deleteBacktestRecord(rec.id), true);
    assert.equal(deleteBacktestRecord(rec.id), false);
  });

  it("clears all records", () => {
    createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "high",
      headline: "t",
      priceAtSignal: 1.1,
      decimals: 5,
      status: "pending",
    });
    clearAllBacktestRecords();
    assert.deepEqual(getBacktestRecords(), []);
  });
});

describe("getBacktestRecords sanitization", () => {
  it("ignores non-array stored payload", () => {
    g.localStorage.setItem("desk_backtest_records_v1", JSON.stringify({ a: 1 }));
    assert.deepEqual(getBacktestRecords(), []);
  });

  it("repairs legacy corrupted crypto pnlUsd computed with forex contract", () => {
    const bad: BacktestRecord = {
      id: "x1",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      source: "manual",
      symbol: "BTCUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "high",
      headline: "t",
      priceAtSignal: 50000,
      decimals: 2,
      entryPrice: 50000,
      exitPrice: 51000,
      lotSize: 0.01,
      pnlUsd: 100000000, // absurd forex-contract artifact
      status: "win",
    };
    g.localStorage.setItem("desk_backtest_records_v1", JSON.stringify([bad]));
    const recs = getBacktestRecords();
    // recomputed: diff 1000 * contract(1) * lot(0.01) = 10
    assert.ok(Math.abs((recs[0]?.pnlUsd ?? 0) - 10) < 0.01);
  });

  it("resets records with exitDate earlier than createdAt back to pending", () => {
    const rec: BacktestRecord = {
      id: "x2",
      createdAt: "2026-01-02T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "medium",
      headline: "t",
      priceAtSignal: 1.1,
      decimals: 5,
      status: "win",
      exitPrice: 1.11,
      exitDate: "2026-01-01T00:00:00.000Z", // before createdAt
      pnlUsd: 100,
    };
    g.localStorage.setItem("desk_backtest_records_v1", JSON.stringify([rec]));
    const recs = getBacktestRecords();
    assert.equal(recs[0]?.status, "pending");
    assert.equal(recs[0]?.exitPrice, undefined);
    assert.equal(recs[0]?.exitDate, undefined);
  });

  it("returns [] on corrupted JSON", () => {
    g.localStorage.setItem("desk_backtest_records_v1", "not json");
    assert.deepEqual(getBacktestRecords(), []);
  });
});

describe("calculateBacktestStats", () => {
  function rec(over: Partial<BacktestRecord>): BacktestRecord {
    return {
      id: Math.random().toString(36).slice(2),
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "medium",
      headline: "t",
      priceAtSignal: 1.1,
      decimals: 5,
      status: "pending",
      ...over,
    };
  }

  it("aggregates a mixed record set", () => {
    const records: BacktestRecord[] = [
      rec({ status: "win", signal: "buy", confidence: "high", pnlUsd: 200, rrRatio: 2, pnlPips: 20 }),
      rec({ status: "loss", signal: "buy", confidence: "high", pnlUsd: -100, pnlPips: -10 }),
      rec({ status: "win", signal: "sell", confidence: "medium", pnlUsd: 150, rrRatio: 1.5 }),
      rec({ status: "breakeven", signal: "sell", confidence: "low", pnlUsd: 0 }),
      rec({ status: "pending" }),
      rec({ status: "filled" }),
      rec({ status: "canceled" }),
    ];
    const s = calculateBacktestStats(records);
    assert.equal(s.totalTrades, 7);
    assert.equal(s.wins, 2);
    assert.equal(s.losses, 1);
    assert.equal(s.breakevens, 1);
    assert.equal(s.pending, 1);
    assert.equal(s.filled, 1);
    assert.equal(s.canceled, 1);
    assert.equal(s.closedTrades, 4);
    // decider count = wins + losses = 3 → winRate round(2/3*100)=67
    assert.equal(s.winRate, 67);
    assert.equal(s.buyWinRate, 50); // 1 win of 2 buy closed
    assert.equal(s.sellWinRate, 50); // 1 win of 2 sell closed (win + breakeven)
    assert.equal(s.avgRR, 1.75);
    assert.equal(s.totalPips, 10);
    assert.equal(s.portfolio.totalPnlUsd, 250);
    assert.equal(s.portfolio.currentBalance, 10250);
    assert.equal(s.profitTracking.totalWinUsd, 350);
    assert.equal(s.profitTracking.totalLossUsd, 100);
    assert.equal(s.profitTracking.largestWinUsd, 200);
    assert.equal(s.profitTracking.profitFactor, 3.5);
    assert.equal(s.confidenceAccuracy.high.total, 2);
    assert.equal(s.confidenceAccuracy.high.winRate, 50);
  });

  it("uses fallback pnl when pnlUsd is absent", () => {
    const records: BacktestRecord[] = [
      rec({ status: "win", entryPrice: 1.1, takeProfit: 1.11, lotSize: 0.1 }),
      rec({ status: "loss", entryPrice: 1.1, stopLoss: 1.09, lotSize: 0.1 }),
      rec({ status: "win", riskUsd: 100, rrRatio: 2 }), // no prices → riskUsd*rr
    ];
    const s = calculateBacktestStats(records);
    assert.ok(s.profitTracking.totalWinUsd > 0);
    assert.ok(s.profitTracking.totalLossUsd > 0);
  });

  it("computes P(win | score band) with directional score for sells", () => {
    const records: BacktestRecord[] = [
      // buy score 70 → dir 70 (65–79 band), win
      rec({ status: "win", signal: "buy", score: 70 }),
      // buy score 90 → dir 90 (80–100 band), win
      rec({ status: "win", signal: "buy", score: 90 }),
      // sell score 30 → dir 70 (65–79 band), loss
      rec({ status: "loss", signal: "sell", score: 30 }),
      // sell score 10 → dir 90 (80–100 band), win
      rec({ status: "win", signal: "sell", score: 10 }),
      // pending — ignored
      rec({ status: "pending", signal: "buy", score: 85 }),
      // no score snapshot — ignored
      rec({ status: "win", signal: "buy" }),
    ];
    const s = calculateBacktestStats(records);
    const band70 = s.scoreBands.find((b) => b.band === "65–79")!;
    assert.equal(band70.total, 2);
    assert.equal(band70.wins, 1);
    assert.equal(band70.winRate, 50);
    const band90 = s.scoreBands.find((b) => b.band === "80–100")!;
    assert.equal(band90.total, 2);
    assert.equal(band90.wins, 2);
    assert.equal(band90.winRate, 100);
    // all other bands stay empty
    assert.equal(s.scoreBands.find((b) => b.band === "45–54")!.total, 0);
  });

  it("attributes factor correctness across win/loss outcomes", () => {
    const records: BacktestRecord[] = [
      // BUY won: bull factors correct, bear factors wrong
      rec({
        status: "win",
        signal: "buy",
        factors: [
          { id: "MTF", side: "bull", weight: 2, family: "trend" },
          { id: "RSI", side: "bear", weight: 1, family: "momentum" },
          { id: "ATR", side: "neutral", weight: 0.2, family: "volatility" },
        ],
      }),
      // BUY lost: bull factors wrong, bear factors correct
      rec({
        status: "loss",
        signal: "buy",
        factors: [
          { id: "MTF", side: "bull", weight: 2, family: "trend" },
          { id: "RSI", side: "bear", weight: 1, family: "momentum" },
        ],
      }),
      // breakeven — not attributed
      rec({
        status: "breakeven",
        signal: "buy",
        factors: [{ id: "MTF", side: "bull", weight: 2, family: "trend" }],
      }),
    ];
    const s = calculateBacktestStats(records);
    // MTF: 2 attempts (win+loss), correct on win only → 50%
    assert.deepEqual(s.factorAccuracy.MTF, { attempts: 2, correct: 1, winRate: 50 });
    // RSI (opposing): correct on loss only → 50%
    assert.deepEqual(s.factorAccuracy.RSI, { attempts: 2, correct: 1, winRate: 50 });
    // neutral ATR excluded entirely
    assert.equal(s.factorAccuracy.ATR, undefined);
    // family rollup: trend = MTF only; momentum = RSI only
    assert.deepEqual(s.familyAccuracy.trend, { attempts: 2, correct: 1, winRate: 50 });
    assert.deepEqual(s.familyAccuracy.momentum, { attempts: 2, correct: 1, winRate: 50 });
  });

  it("returns zeroed stats for empty input", () => {
    const s = calculateBacktestStats([]);
    assert.equal(s.totalTrades, 0);
    assert.equal(s.winRate, 0);
    assert.equal(s.profitFactor ?? s.profitTracking.profitFactor, 0);
    assert.equal(s.portfolio.currentBalance, 10000);
  });

  it("profitFactor caps at 99.99 when there are wins but no losses", () => {
    const s = calculateBacktestStats([rec({ status: "win", pnlUsd: 100 })]);
    assert.equal(s.profitTracking.profitFactor, 99.99);
  });
});

describe("syncBacktestRecordsFromStorage", () => {
  it("returns [] server-side", async () => {
    uninstallBrowserEnv();
    assert.deepEqual(await syncBacktestRecordsFromStorage(), []);
    installBrowserEnv();
  });

  it("adopts remote records when they are at least as many as local", async () => {
    const remote = [
      {
        id: "r1",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        source: "manual",
        symbol: "EURUSD",
        timeframe: "h1",
        signal: "buy",
        confidence: "high",
        headline: "remote",
        priceAtSignal: 1.1,
        decimals: 5,
        status: "pending",
      },
    ];
    g.fetch = async () => ({
      ok: true,
      json: async () => ({ value: JSON.stringify(remote) }),
    });
    const out = await syncBacktestRecordsFromStorage();
    assert.equal(out.length, 1);
    assert.equal(out[0]?.headline, "remote");
  });

  it("falls back to local records on non-ok response", async () => {
    createBacktestRecord({
      source: "manual",
      symbol: "EURUSD",
      timeframe: "h1",
      signal: "buy",
      confidence: "high",
      headline: "local",
      priceAtSignal: 1.1,
      decimals: 5,
      status: "pending",
    });
    g.fetch = async () => ({ ok: false, json: async () => ({}) });
    const out = await syncBacktestRecordsFromStorage();
    assert.equal(out.length, 1);
    assert.equal(out[0]?.headline, "local");
  });

  it("falls back to local records when fetch throws", async () => {
    g.fetch = async () => {
      throw new Error("network down");
    };
    const out = await syncBacktestRecordsFromStorage();
    assert.ok(Array.isArray(out));
  });
});
