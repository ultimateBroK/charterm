import { buildDeskCalendar, buildDeskSeries } from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";
import { runPlaybookPipeline, type PlaybookTelemetryReport } from "@/lib/playbook";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { NewsEventLite } from "@/lib/signals/news-window";

function toBars(candles: Array<{ timestamp?: number; time?: number; open: number; high: number; low: number; close: number }> | undefined): OhlcBar[] {
  if (!candles?.length) return [];
  return candles.map((c) => ({
    timestamp: c.timestamp ?? (c.time ? c.time * 1000 : Date.now()),
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
  }));
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const opts = parseDeskRequestOptions(req, {
      defaultSymbol: "XAUUSD",
      defaultTf: "m15",
    });
    const htf = (url.searchParams.get("htf") || url.searchParams.get("htfTimeframe") || "h4").toLowerCase();
    const execRaw = url.searchParams.get("executionModel") || url.searchParams.get("model") || "limit_ce";
    const executionModel: ExecutionModel =
      execRaw === "confirmation" || execRaw === "retest" || execRaw === "limit_ce" ? execRaw : "limit_ce";
    const balanceRaw = Number(url.searchParams.get("accountBalance") || url.searchParams.get("balance") || 10_000);
    const riskRaw = Number(url.searchParams.get("riskPercent") || url.searchParams.get("risk") || 0.5);
    const accountBalance = Number.isFinite(balanceRaw) && balanceRaw > 0 ? balanceRaw : 10_000;
    const riskPercent = Number.isFinite(riskRaw) && riskRaw > 0 ? riskRaw : 0.5;

    let ltfBars: OhlcBar[] = [];
    let htfBars: OhlcBar[] | undefined;
    let calendarEvents: NewsEventLite[] = [];

    try {
      const ltf = await buildDeskSeries({
        symbol: opts.symbol,
        timeframe: opts.timeframe,
        source: opts.source,
        bypassCache: opts.bypassCache,
      });
      ltfBars = toBars(ltf?.candle?.data).slice(-250);
    } catch {
      ltfBars = [];
    }

    try {
      const htfData = await buildDeskSeries({
        symbol: opts.symbol,
        timeframe: htf,
        source: opts.source,
        bypassCache: opts.bypassCache,
      });
      const mapped = toBars(htfData?.candle?.data).slice(-120);
      htfBars = mapped.length ? mapped : undefined;
    } catch {
      htfBars = undefined;
    }

    try {
      const cal = await buildDeskCalendar({
        scope: "next_24h",
        minImpact: "high",
        bypassCache: opts.bypassCache,
      });
      calendarEvents = (cal?.events ?? []).map((event) => ({
        title: event.title,
        currency: event.currency,
        impact: event.impact,
        at: event.at,
      }));
    } catch {
      calendarEvents = [];
    }

    const data: PlaybookTelemetryReport = runPlaybookPipeline({
      symbol: opts.symbol,
      timeframe: opts.timeframe,
      htfTimeframe: htf,
      ltfBars,
      htfBars,
      executionModel,
      accountBalance,
      riskPercent,
      calendarEvents,
    });

    return Response.json(
      { success: true, data },
      { headers: opts.headers },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Playbook pipeline failed";
    return apiError(message, "UPSTREAM", 500);
  }
}
