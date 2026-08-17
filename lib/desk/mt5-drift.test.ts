import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  computeMt5Drift,
  parseMt5Time,
  type Mt5HistoryTrade,
} from "./mt5-drift";
import type { BacktestRecord } from "./backtest";

const CREATED = "2026-08-17T10:00:00.000Z";
const CREATED_MS = new Date(CREATED).getTime();

function record(over: Partial<BacktestRecord>): BacktestRecord {
  return {
    id: `bt_${Math.random().toString(36).slice(2)}`,
    createdAt: CREATED,
    updatedAt: CREATED,
    source: "ai_signal",
    symbol: "XAUUSD",
    timeframe: "m15",
    signal: "buy",
    confidence: "high",
    headline: "t",
    priceAtSignal: 4100,
    decimals: 2,
    entryPrice: 4095,
    status: "win",
    ...over,
  };
}

function trade(over: Partial<Mt5HistoryTrade>): Mt5HistoryTrade {
  return {
    ticket: 1,
    symbol: "XAUUSD",
    type: "BUY",
    volume: 0.1,
    openPrice: 4096,
    closePrice: 4120,
    profit: 240,
    swap: 0,
    commission: 0,
    openTime: new Date(CREATED_MS + 60 * 60_000).toISOString(),
    closeTime: new Date(CREATED_MS + 5 * 3600_000).toISOString(),
    ...over,
  };
}

describe("parseMt5Time", () => {
  it("parses ISO strings directly", () => {
    assert.equal(parseMt5Time("2026-08-17T11:00:00.000Z"), CREATED_MS + 3600_000);
  });

  it("parses MT5 server-local dotted format (treated as UTC, best effort)", () => {
    const t = parseMt5Time("2026.08.17 11:00:00");
    assert.equal(t, Date.parse("2026-08-17T11:00:00Z"));
  });
});

describe("computeMt5Drift", () => {
  it("matches a single trade in the window and reports drift + agreement", () => {
    const records = [record({})];
    const history = [
      trade({ openPrice: 4096, profit: 240 }), // signal win vs trade profit + → agreed
    ];
    const r = computeMt5Drift(records, history);
    assert.equal(r.totalSignals, 1);
    assert.equal(r.matched, 1);
    assert.equal(r.ambiguous, 0);
    assert.equal(r.unmatched, 0);
    assert.equal(r.outcomeAgreementRate, 100);
    // drift = |4096 - 4095| / 4096 ≈ 0.024%
    assert.ok(r.avgEntryDriftPct > 0 && r.avgEntryDriftPct < 0.1);
    const m = r.matches[0]!;
    assert.equal(m.outcomeAgreed, true);
    assert.equal(m.symbol, "XAUUSD");
  });

  it("counts disagreement when the real trade lost but the signal won", () => {
    const records = [record({})];
    const history = [trade({ profit: -120 })];
    const r = computeMt5Drift(records, history);
    assert.equal(r.matched, 1);
    assert.equal(r.outcomeAgreementRate, 0);
    assert.equal(r.matches[0]!.outcomeAgreed, false);
  });

  it("treats broker-suffixed trade symbols as the same pair", () => {
    const records = [record({})];
    const history = [trade({ symbol: "XAUUSD.x", openPrice: 4095.5 })];
    const r = computeMt5Drift(records, history);
    assert.equal(r.matched, 1);
  });

  it("marks ambiguous when two trades sit in the window", () => {
    const records = [record({})];
    const history = [
      trade({ ticket: 1, openTime: new Date(CREATED_MS + 30 * 60_000).toISOString() }),
      trade({ ticket: 2, openTime: new Date(CREATED_MS + 2 * 3600_000).toISOString() }),
    ];
    const r = computeMt5Drift(records, history);
    assert.equal(r.ambiguous, 1);
    assert.equal(r.matched, 0);
  });

  it("does not match trades outside the window or with different symbols", () => {
    const records = [record({})];
    const history = [
      trade({ symbol: "EURUSD", openTime: new Date(CREATED_MS + 3600_000).toISOString() }),
      trade({ openTime: new Date(CREATED_MS + 30 * 3600_000).toISOString() }), // 30h later — outside 12h
      trade({ openTime: undefined }), // no openTime
    ];
    const r = computeMt5Drift(records, history);
    assert.equal(r.matched, 0);
    assert.equal(r.unmatched, 1);
  });

  it("ignores non-AI and open records", () => {
    const records = [
      record({}), // valid: closed ai_signal
      record({ source: "manual", status: "win" }),
      record({ status: "pending" }),
      record({ status: "filled" }),
    ];
    const r = computeMt5Drift(records, [trade({})]);
    assert.equal(r.totalSignals, 1); // only the closed ai_signal counts
    assert.equal(r.matched, 1);
  });
});
