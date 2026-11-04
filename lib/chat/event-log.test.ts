import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import {
  SessionEventStore,
  type CommitteeVerdictEvent,
  type SpecialistAnalysisEvent,
} from "./event-log";
import type { TradingCandle } from "@/components/charts/trading-chart";

describe("DeepSeek Harness Session Event Log", () => {
  let store: SessionEventStore;

  beforeEach(() => {
    store = new SessionEventStore();
    store.clear();
  });

  it("appends structured session events with millisecond timestamps and unique IDs", () => {
    const turnStart = store.append({
      sessionId: "sess-1",
      type: "turn/start",
      turnIndex: 1,
      userPrompt: "Phân tích EURUSD khung M15",
    });

    assert.ok(turnStart.id.startsWith("evt_"));
    assert.ok(turnStart.timestamp > 0);
    assert.equal(turnStart.turnIndex, 1);
    assert.equal(turnStart.userPrompt, "Phân tích EURUSD khung M15");

    const specialistEvt = store.append<SpecialistAnalysisEvent>({
      sessionId: "sess-1",
      type: "specialist/analysis",
      role: "smc",
      bias: "BULLISH",
      summary: "Bullish Order Block at 1.0850",
    });

    assert.equal(specialistEvt.role, "smc");
    assert.equal(specialistEvt.bias, "BULLISH");

    const verdictEvt = store.append<CommitteeVerdictEvent>({
      sessionId: "sess-1",
      type: "committee/verdict",
      symbol: "EURUSD",
      timeframe: "M15",
      verdict: "BUY",
      confluenceScore: 85,
      entryPrice: 1.085,
      stopLoss: 1.082,
      takeProfit: 1.091,
      recommendedLot: 0.25,
      riskReward: "1:2.00",
      keyThesis: "Strong bullish order block confluence",
    });

    assert.equal(verdictEvt.verdict, "BUY");
    assert.equal(verdictEvt.confluenceScore, 85);
  });

  it("filters events by sessionId, type, and symbol", () => {
    store.append<CommitteeVerdictEvent>({
      sessionId: "sess-A",
      type: "committee/verdict",
      symbol: "EURUSD",
      timeframe: "M15",
      verdict: "BUY",
      confluenceScore: 80,
      keyThesis: "EUR thesis",
    });

    store.append<CommitteeVerdictEvent>({
      sessionId: "sess-B",
      type: "committee/verdict",
      symbol: "GBPUSD",
      timeframe: "H1",
      verdict: "SELL",
      confluenceScore: 75,
      keyThesis: "GBP thesis",
    });

    const eurVerdicts = store.getCommitteeVerdicts("EURUSD");
    assert.equal(eurVerdicts.length, 1);
    assert.equal(eurVerdicts[0]?.symbol, "EURUSD");

    const sessBEvents = store.getEvents({ sessionId: "sess-B" });
    assert.equal(sessBEvents.length, 1);
    assert.equal(sessBEvents[0]?.sessionId, "sess-B");
  });

  it("matches committee verdicts to historical chart candles", () => {
    // Generate synthetic candles: 10 bars spaced by 60 seconds (1000s to 1540s)
    const baseTimeSec = 1700000000;
    const candles: TradingCandle[] = Array.from({ length: 10 }, (_, i) => ({
      time: baseTimeSec + i * 60,
      open: 1.085 + i * 0.0001,
      high: 1.0855 + i * 0.0001,
      low: 1.0848 + i * 0.0001,
      close: 1.0852 + i * 0.0001,
    }));

    // Verdict at bar 3 (time: baseTimeSec + 180s)
    store.append<CommitteeVerdictEvent>({
      sessionId: "sess-1",
      type: "committee/verdict",
      symbol: "EURUSD",
      timeframe: "M1",
      verdict: "BUY",
      confluenceScore: 90,
      timestamp: (baseTimeSec + 180) * 1000,
      keyThesis: "Bar 3 signal",
    });

    // Verdict at bar 7 (time: baseTimeSec + 420s)
    store.append<CommitteeVerdictEvent>({
      sessionId: "sess-1",
      type: "committee/verdict",
      symbol: "EURUSD",
      timeframe: "M1",
      verdict: "SELL",
      confluenceScore: 85,
      timestamp: (baseTimeSec + 420) * 1000,
      keyThesis: "Bar 7 signal",
    });

    const matched = store.matchVerdictsToCandles(candles, "EURUSD");

    assert.equal(matched.size, 2);
    const bar3Verdicts = matched.get(3);
    assert.ok(bar3Verdicts && bar3Verdicts.length === 1);
    assert.equal(bar3Verdicts[0]?.verdict, "BUY");

    const bar7Verdicts = matched.get(7);
    assert.ok(bar7Verdicts && bar7Verdicts.length === 1);
    assert.equal(bar7Verdicts[0]?.verdict, "SELL");

    // Candle 0 has no verdicts
    assert.equal(matched.get(0), undefined);
  });

  it("notifies real-time subscribers on event append", () => {
    const received: string[] = [];
    const unsubscribe = store.subscribe((evt) => {
      received.push(evt.type);
    });

    store.append({
      sessionId: "s",
      type: "turn/start",
      turnIndex: 1,
      userPrompt: "prompt",
    });
    store.append({
      sessionId: "s",
      type: "turn/end",
      turnIndex: 1,
    });

    unsubscribe();
    assert.deepEqual(received, ["turn/start", "turn/end"]);
  });
});
