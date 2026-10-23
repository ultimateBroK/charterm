import { buildDeskSeries, buildDeskCalendar } from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";
import {
  runPriceActionBacktest,
  type PriceActionBacktestResult,
} from "@/lib/signals/price-action-backtester";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { NewsEventLite } from "@/lib/signals/news-window";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const opts = parseDeskRequestOptions(req, {
      defaultSymbol: "XAUUSD",
      defaultTf: "m15",
    });

    const htfTimeframe = url.searchParams.get("htfTimeframe") || url.searchParams.get("htf") || "h4";
    const barsCountRaw = url.searchParams.get("barsCount") || url.searchParams.get("bars");
    const barsCount = barsCountRaw ? Math.min(1000, Math.max(50, Number(barsCountRaw))) : 200;

    const initialBalanceRaw = url.searchParams.get("initialBalance") || url.searchParams.get("balance");
    const initialBalance = initialBalanceRaw ? Number(initialBalanceRaw) : 10_000;
    const riskPercentRaw = url.searchParams.get("riskPercent") || url.searchParams.get("risk");
    const riskPercent = riskPercentRaw ? Number(riskPercentRaw) : 0.5;

    const execRaw = url.searchParams.get("executionModel") || url.searchParams.get("model");
    const executionModel: ExecutionModel =
      execRaw === "retest" || execRaw === "limit_ce" || execRaw === "confirmation"
        ? execRaw
        : "confirmation";

    // 1. Fetch LTF series
    const ltfData = await buildDeskSeries({
      symbol: opts.symbol,
      timeframe: opts.timeframe,
      source: opts.source,
      bypassCache: opts.bypassCache,
    });

    // 2. Fetch HTF series
    let htfBars: OhlcBar[] | undefined = undefined;
    try {
      const htfData = await buildDeskSeries({
        symbol: opts.symbol,
        timeframe: htfTimeframe,
        source: opts.source,
        bypassCache: opts.bypassCache,
      });
      if (htfData?.candle?.data && Array.isArray(htfData.candle.data)) {
        htfBars = htfData.candle.data.map((c) => ({
          timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }));
      }
    } catch {
      // Gracefully continue
    }

    // 3. Fetch Calendar Events
    let calendarEvents: NewsEventLite[] = [];
    try {
      const cal = await buildDeskCalendar({
        scope: "next_24h",
        minImpact: "high",
        bypassCache: opts.bypassCache,
      });
      if (cal?.events) {
        calendarEvents = cal.events.map((e) => ({
          title: e.title,
          currency: e.currency,
          impact: e.impact,
          at: e.at,
        }));
      }
    } catch {
      // Fail-open
    }

    const allCandles = ltfData?.candle?.data ?? [];
    const slicedCandles = allCandles.slice(-barsCount);
    const ltfBars: OhlcBar[] = slicedCandles.map((c) => ({
      timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    const result: PriceActionBacktestResult = runPriceActionBacktest({
      symbol: opts.symbol,
      ltfBars,
      htfBars,
      timeframe: opts.timeframe,
      htfTimeframe,
      initialBalance,
      riskPercent,
      executionModel,
      calendarEvents,
      maxTrades: 100,
    });

    return Response.json(
      {
        success: true,
        data: result,
      },
      {
        headers: {
          "Cache-Control": opts.bypassCache
            ? "no-store, no-cache, must-revalidate"
            : "private, max-age=60",
        },
      },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Price action backtest failed";
    return apiError(message, "UPSTREAM", 500);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const symbol = typeof body.symbol === "string" ? body.symbol : "XAUUSD";
    const timeframe = typeof body.timeframe === "string" ? body.timeframe : "m15";
    const htfTimeframe = typeof body.htfTimeframe === "string" ? body.htfTimeframe : "h4";
    const barsCount = typeof body.barsCount === "number" ? Math.min(1000, Math.max(50, body.barsCount)) : 200;
    const initialBalance = typeof body.initialBalance === "number" ? body.initialBalance : 10_000;
    const riskPercent = typeof body.riskPercent === "number" ? body.riskPercent : 0.5;
    const executionModel: ExecutionModel =
      body.executionModel === "retest" || body.executionModel === "limit_ce" || body.executionModel === "confirmation"
        ? body.executionModel
        : "confirmation";

    const ltfData = await buildDeskSeries({
      symbol,
      timeframe,
      bypassCache: Boolean(body.bypassCache),
    });

    let htfBars: OhlcBar[] | undefined = undefined;
    try {
      const htfData = await buildDeskSeries({
        symbol,
        timeframe: htfTimeframe,
        bypassCache: Boolean(body.bypassCache),
      });
      if (htfData?.candle?.data) {
        htfBars = htfData.candle.data.map((c) => ({
          timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }));
      }
    } catch {
      // Continue
    }

    const allCandles = ltfData?.candle?.data ?? [];
    const slicedCandles = allCandles.slice(-barsCount);
    const ltfBars: OhlcBar[] = slicedCandles.map((c) => ({
      timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    const result = runPriceActionBacktest({
      symbol,
      ltfBars,
      htfBars,
      timeframe,
      htfTimeframe,
      initialBalance,
      riskPercent,
      executionModel,
      maxTrades: 100,
    });

    return Response.json({
      success: true,
      data: result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Price action backtest POST failed";
    return apiError(message, "UPSTREAM", 500);
  }
}
