import { createApiHandler } from "@/lib/api/handler";
import { queryHistoricalCandles } from "@/lib/forex/candle-storage";
import { getMt5DataForTools } from "@/lib/mt5/service";
import { normalizeMt5Symbol } from "@/lib/desk/trade-overlays";
import {
  analyzeAccountStrategyFingerprint,
  type CandlesByTimeframe,
} from "@/lib/desk/strategy-fingerprint";

export const GET = createApiHandler({
  handler: async (_input, req) => {
    const { searchParams } = new URL(req.url);
    const requestedSymbol = searchParams.get("symbol")?.trim();

    const mt5 = await getMt5DataForTools();
    const history = mt5.history || [];
    const positions = mt5.positions || [];

    // Resolve dominant symbol across history/positions unless explicitly provided
    let targetSymbol = requestedSymbol ? normalizeMt5Symbol(requestedSymbol) : "";
    if (!targetSymbol) {
      const counts = new Map<string, number>();
      for (const h of history) {
        const s = normalizeMt5Symbol(h.symbol);
        counts.set(s, (counts.get(s) ?? 0) + 1);
      }
      if (counts.size > 0) {
        targetSymbol = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
      } else if (positions[0]?.symbol) {
        targetSymbol = normalizeMt5Symbol(positions[0].symbol);
      } else {
        targetSymbol = "XAUUSD";
      }
    }

    // Load bounded historical candles covering the MT5 history window + lookback
    const nowMs = Date.now() + 60_000;
    const candlesByTf: CandlesByTimeframe = {
      m1: queryHistoricalCandles({ symbol: targetSymbol, timeframe: "m1", toTs: nowMs, limit: 35000 }),
      m5: queryHistoricalCandles({ symbol: targetSymbol, timeframe: "m5", toTs: nowMs, limit: 15000 }),
      m15: queryHistoricalCandles({ symbol: targetSymbol, timeframe: "m15", toTs: nowMs, limit: 8000 }),
      h1: queryHistoricalCandles({ symbol: targetSymbol, timeframe: "h1", toTs: nowMs, limit: 5000 }),
      h4: queryHistoricalCandles({ symbol: targetSymbol, timeframe: "h4", toTs: nowMs, limit: 2500 }),
      d1: queryHistoricalCandles({ symbol: targetSymbol, timeframe: "d1", toTs: nowMs, limit: 400 }),
    };

    const report = analyzeAccountStrategyFingerprint({
      history,
      positions,
      candlesByTf,
      symbol: targetSymbol,
    });

    return Response.json({
      success: true,
      source: mt5.source,
      account: mt5.account,
      report,
    });
  },
});
