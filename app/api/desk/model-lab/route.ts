import { buildDeskSeries } from "@/lib/desk";
import { apiError } from "@/lib/api/response";
import { generatePriceActionSignal, type PriceActionSignal } from "@/lib/signals/price-action-engine";
import { runPriceActionBacktest, type BacktestTrade } from "@/lib/signals/price-action-backtester";
import { evaluateModelGate, GATE_FEATURES, gateModelPath, loadGateModel } from "@/lib/signals/gate";
import { runQuantPipeline } from "@/lib/quant";
import type { OhlcBar } from "@/lib/forex/analyze";
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbol = (url.searchParams.get("symbol") || "XAUUSD").toUpperCase();
    const timeframe = (url.searchParams.get("timeframe") || "m15").toLowerCase();

    const model = loadGateModel();
    const series = await buildDeskSeries({ symbol, timeframe, bypassCache: url.searchParams.get("bypassCache") === "true" });
    const candles = series?.candle?.data ?? [];
    const bars: OhlcBar[] = candles.map((c: { timestamp?: number; time?: number; open: number; high: number; low: number; close: number }) => ({
      timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    let signal: PriceActionSignal | null = null;
    let trades: BacktestTrade[] = [];
    if (bars.length > 60) {
      signal = generatePriceActionSignal({
        symbol,
        ltfBars: bars,
        timeframe,
        htfTimeframe: "h4",
        accountBalance: 10_000,
        riskPercent: 0.5,
        executionModel: "limit_ce",
        isLiveBarUnclosed: false,
        livePrice: bars[bars.length - 1]?.close,
      });

      try {
        const btResult = runPriceActionBacktest({
          symbol,
          ltfBars: bars,
          initialBalance: 10_000,
          riskPercent: 0.5,
          executionModel: "limit_ce",
        });
        trades = btResult.trades ?? [];
      } catch {
        trades = [];
      }
    }

    const gate = signal ? evaluateModelGate({ signal, bars }) : null;

    const lastBar = bars[bars.length - 1];
    const spreadEst = lastBar ? Math.max(0.05, (lastBar.high - lastBar.low) * 0.05) : 0.2;
    const bidPrice = lastBar?.close ?? 2000;
    const askPrice = bidPrice + spreadEst;

    const orderBookProxy = {
      spreadPips: spreadEst * 10,
      bidDepth: 120,
      askDepth: 95,
      bestBid: bidPrice,
      bestAsk: askPrice,
    };

    const pipeline = runQuantPipeline({
      bars,
      symbol,
      timeframe,
      accountBalance: 10_000,
      riskPercent: 0.5,
      recentTrades: trades,
      currentPrice: bidPrice,
      orderBookProxy,
    });
    return Response.json(
      {
        success: true,
        data: {
          symbol,
          timeframe,
          bars: bars.length,
          candles: bars.slice(-150),
          recentTrades: trades.slice(-50),
          currentPrice: bidPrice,
          orderBookProxy,
          model: model
            ? {
                version: model.version,
                createdAt: model.createdAt,
                threshold: model.threshold,
                trained: model.trained,
                weights: model.features.map((f, i) => ({
                  feature: f,
                  coef: model.coef[i],
                  mean: model.mean[i],
                  std: model.std[i],
                })),
              }
            : null,
          featureNames: [...GATE_FEATURES],
          signal: signal
            ? {
                stance: signal.stance,
                setup: signal.setup,
                setupNameVi: signal.setupNameVi,
                executable: signal.executable,
                rrRatio: signal.rrRatio,
                entryPrice: signal.entryPrice,
                stopLoss: signal.stopLoss,
                takeProfit1: signal.takeProfit1,
                score: signal.scorecard.totalScore,
                maxScore: signal.scorecard.maxPossibleScore,
                grade: signal.scorecard.grade,
              }
            : null,
          gate,
          pipeline,
        },
      },
      { headers: { "Cache-Control": "private, max-age=10" } },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "model-lab failed";
    return apiError(message, "UPSTREAM", 502);
  }
}
