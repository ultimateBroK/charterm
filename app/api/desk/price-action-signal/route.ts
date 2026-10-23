import { buildDeskSeries, buildDeskCalendar } from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";
import {
  generatePriceActionSignal,
  type ExecutionModel,
} from "@/lib/signals/price-action-engine";
import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import type { NewsEventLite } from "@/lib/signals/news-window";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const opts = parseDeskRequestOptions(req, {
      defaultSymbol: "XAUUSD",
      defaultTf: "m15",
    });

    const htfTimeframe = url.searchParams.get("htfTimeframe") || url.searchParams.get("htf") || "h4";
    const accountBalanceRaw = url.searchParams.get("accountBalance") || url.searchParams.get("balance");
    const accountBalance = accountBalanceRaw ? Number(accountBalanceRaw) : 10_000;
    const riskPercentRaw = url.searchParams.get("riskPercent") || url.searchParams.get("risk");
    const riskPercent = riskPercentRaw ? Number(riskPercentRaw) : 0.5;

    const execRaw = url.searchParams.get("executionModel") || url.searchParams.get("model");
    const executionModel: ExecutionModel =
      execRaw === "retest" || execRaw === "limit_ce" || execRaw === "confirmation"
        ? execRaw
        : "confirmation";

    // 1. Fetch LTF series (M15 or M5)
    const ltfData = await buildDeskSeries({
      symbol: opts.symbol,
      timeframe: opts.timeframe,
      source: opts.source,
      bypassCache: opts.bypassCache,
    });

    // 2. Fetch HTF series (H4 or D1)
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
      // Gracefully continue with LTF-inferred structure if HTF fetch fails
    }

    // 3. Fetch Calendar Events for News Blackout check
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
      // Fail-open per playbook
    }

    const now = Date.now();
    const ltfCandles = ltfData?.candle?.data ?? [];
    const ltfBars: OhlcBar[] = ltfCandles.map((c) => ({
      timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    const tfMs = TIMEFRAME_MS[opts.timeframe.toLowerCase()] ?? 900_000;
    const lastCandle = ltfCandles[ltfCandles.length - 1];
    const lastTs = lastCandle?.timestamp ?? (lastCandle?.time ? lastCandle.time * 1000 : 0);
    const isLiveBarUnclosed = Boolean(lastTs && now < lastTs + tfMs);

    const signal = generatePriceActionSignal({
      symbol: opts.symbol,
      ltfBars,
      htfBars,
      timeframe: opts.timeframe,
      htfTimeframe,
      accountBalance,
      riskPercent,
      executionModel,
      calendarEvents,
      now,
      isLiveBarUnclosed,
      livePrice: lastCandle?.close,
    });

    return Response.json(
      {
        success: true,
        data: signal,
      },
      {
        headers: {
          "Cache-Control": opts.bypassCache
            ? "no-store, no-cache, must-revalidate"
            : "private, max-age=15",
        },
      },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Price action signal failed";
    return apiError(message, "UPSTREAM", 500);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const symbol = body.symbol || "XAUUSD";
    const timeframe = body.timeframe || "m15";
    const htfTimeframe = body.htfTimeframe || "h4";
    const accountBalance = typeof body.accountBalance === "number" ? body.accountBalance : 10_000;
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

    const now = Date.now();
    const ltfCandles = ltfData?.candle?.data ?? [];
    const ltfBars: OhlcBar[] = ltfCandles.map((c) => ({
      timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    const tfMs = TIMEFRAME_MS[timeframe.toLowerCase()] ?? 900_000;
    const lastCandle = ltfCandles[ltfCandles.length - 1];
    const lastTs = lastCandle?.timestamp ?? (lastCandle?.time ? lastCandle.time * 1000 : 0);
    const isLiveBarUnclosed = Boolean(lastTs && now < lastTs + tfMs);

    const signal = generatePriceActionSignal({
      symbol,
      ltfBars,
      htfBars,
      timeframe,
      htfTimeframe,
      accountBalance,
      riskPercent,
      executionModel,
      now,
      isLiveBarUnclosed,
      livePrice: lastCandle?.close,
    });

    return Response.json({
      success: true,
      data: signal,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Price action signal POST failed";
    return apiError(message, "UPSTREAM", 500);
  }
}
