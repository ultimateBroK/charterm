import { beforeEach, describe, expect, it } from "bun:test";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import {
  clearCounterfactualCacheForTests,
  evaluateBatchCounterfactuals,
} from "./shadow-counterfactual-service";

describe("shadow-counterfactual-service", () => {
  beforeEach(() => {
    clearCounterfactualCacheForTests();
  });

  it("evaluates multiple trades sharing a symbol in a single local candle query without remote fetches", async () => {
    const t1Close = Date.now() - 48 * 3600 * 1000;
    const t1Open = t1Close - 60 * 60 * 1000;
    const t2Close = Date.now() - 40 * 3600 * 1000;
    const t2Open = t2Close - 60 * 60 * 1000;

    const trades: Mt5HistoryTrade[] = [
      {
        ticket: 1001,
        symbol: "XAUUSD.x",
        type: "BUY",
        volume: 0.04,
        openPrice: 4000,
        closePrice: 4005,
        sl: 3990,
        tp: 4025,
        profit: 20,
        openTime: new Date(t1Open).toISOString(),
        closeTime: new Date(t1Close).toISOString(),
      },
      {
        ticket: 1002,
        symbol: "XAUUSD.x",
        type: "SELL",
        volume: 0.04,
        openPrice: 4020,
        closePrice: 4015,
        sl: 4030,
        tp: 4000,
        profit: 20,
        openTime: new Date(t2Open).toISOString(),
        closeTime: new Date(t2Close).toISOString(),
      },
    ];

    const bars: OhlcBar[] = [];
    const startTs = t1Open - 2 * 3600 * 1000;
    const endTs = t2Close + 4 * 3600 * 1000;
    for (let ts = startTs; ts <= endTs; ts += 30 * 60 * 1000) {
      let high = 4010;
      let low = 4002;
      if (ts > t1Close && ts < t2Open) {
        high = 4026; // Hits t1 TP (4025)
      } else if (ts >= t2Open && ts <= t2Close) {
        high = 4022;
        low = 4012; // Trade 2 in-progress range without hitting TP 4000 or SL 4030
      } else if (ts > t2Close) {
        high = 4032; // Hits t2 SL (4030)
        low = 4012;
      }
      bars.push({ timestamp: ts, open: 4005, high, low, close: 4006 });
    }

    let localQueryCount = 0;
    let remoteFetchCount = 0;

    const result = await evaluateBatchCounterfactuals(trades, {
      queryLocalBarsFn: (_sym, tf, fromTs, toTs) => {
        localQueryCount++;
        expect(tf).toBe("m30");
        return bars.filter((b) => b.timestamp >= fromTs && b.timestamp <= toTs);
      },
      fetchRemoteBarsFn: async () => {
        remoteFetchCount++;
        return null;
      },
    });

    expect(localQueryCount).toBe(1);
    expect(remoteFetchCount).toBe(0);
    expect(result.stats.total).toBe(2);
    expect(result.stats.verified).toBe(2);
    expect(result.stats.computed).toBe(2);
    expect(result.stats.cached).toBe(0);
    expect(result.counterfactuals[1001]?.verdict).toBe("EarlyExit");
    expect(result.counterfactuals[1002]?.verdict).toBe("ProtectiveExit");

    // Second call returns cached entries without querying bars
    const second = await evaluateBatchCounterfactuals(trades, {
      queryLocalBarsFn: () => {
        localQueryCount++;
        return [];
      },
    });
    expect(localQueryCount).toBe(1);
    expect(second.stats.cached).toBe(2);
    expect(second.stats.computed).toBe(0);
  });

  it("merges uncovered trade intervals into a single remote fetch and persists bars", async () => {
    const tClose = Date.now() - 36 * 3600 * 1000;
    const tOpen = tClose - 30 * 60 * 1000;
    const trades: Mt5HistoryTrade[] = [
      {
        ticket: 2001,
        symbol: "EURUSD.x",
        type: "BUY",
        volume: 0.1,
        openPrice: 1.08,
        closePrice: 1.082,
        sl: 1.075,
        tp: 1.09,
        profit: 20,
        openTime: new Date(tOpen).toISOString(),
        closeTime: new Date(tClose).toISOString(),
      },
    ];

    const remoteBars: OhlcBar[] = [];
    for (let ts = tOpen - 3600 * 1000; ts <= tClose + 3 * 3600 * 1000; ts += 30 * 60 * 1000) {
      const high = ts > tClose ? 1.091 : 1.0825;
      remoteBars.push({ timestamp: ts, open: 1.08, high, low: 1.079, close: 1.082 });
    }

    let persistedCount = 0;
    let remoteCalls = 0;

    const result = await evaluateBatchCounterfactuals(trades, {
      queryLocalBarsFn: () => [],
      fetchRemoteBarsFn: async () => {
        remoteCalls++;
        return { bars: remoteBars, timeframe: "M30" };
      },
      persistBarsFn: (_sym, tf, barsToSave) => {
        expect(tf).toBe("m30");
        persistedCount = barsToSave.length;
      },
    });

    expect(remoteCalls).toBe(1);
    expect(persistedCount).toBe(remoteBars.length);
    expect(result.counterfactuals[2001]?.verdict).toBe("EarlyExit");
  });

  it("marks trades with missing bars as unverifiableTickets and fast-paths trades without SL/TP", async () => {
    const tClose = Date.now() - 48 * 3600 * 1000;
    const tOpen = tClose - 30 * 60 * 1000;
    const trades: Mt5HistoryTrade[] = [
      {
        ticket: 3001,
        symbol: "XYZEXOTIC",
        type: "BUY",
        volume: 0.1,
        openPrice: 100,
        closePrice: 102,
        sl: 95,
        tp: 110,
        profit: 20,
        openTime: new Date(tOpen).toISOString(),
        closeTime: new Date(tClose).toISOString(),
      },
      {
        ticket: 3002,
        symbol: "XYZEXOTIC",
        type: "BUY",
        volume: 0.1,
        openPrice: 100,
        closePrice: 102,
        profit: 20,
        openTime: new Date(tOpen).toISOString(),
        closeTime: new Date(tClose).toISOString(),
      },
    ];

    const result = await evaluateBatchCounterfactuals(trades, {
      queryLocalBarsFn: () => [],
      skipRemoteFetch: true,
    });

    expect(result.unverifiableTickets).toEqual([3001]);
    expect(result.counterfactuals[3002]?.verdict).toBe("Disciplined");
    expect(result.counterfactuals[3002]?.deltaPnl).toBe(0);
  });
});
