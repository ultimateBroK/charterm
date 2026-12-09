import { buildDeskCalendar } from "@/lib/desk";
import { parseDeskRequestOptions } from "@/lib/desk/route-helpers";
import { apiError } from "@/lib/api/response";
import { runPlaybookPipeline, type PlaybookTelemetryReport } from "@/lib/playbook";
import type { OhlcBar } from "@/lib/forex/analyze";
import { cacheGet, cacheSet } from "@/lib/forex/cache";
import { queryHistoricalCandles } from "@/lib/forex/candle-storage";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { NewsEventLite } from "@/lib/signals/news-window";
import {
  listTrackedSignals,
  syncPlaybookSignalLifecycle,
} from "@/lib/signals/signal-repository";

const CALENDAR_FRESH_TTL_MS = 5 * 60 * 1000;
const CALENDAR_STALE_TTL_MS = 30 * 60 * 1000;
const CALENDAR_COLD_TIMEOUT_MS = 400;
const PLAYBOOK_RESPONSE_TTL_MS = 10_000;

let cachedCalendarEvents: NewsEventLite[] | null = null;
let cachedCalendarAt = 0;
let calendarRefreshPromise: Promise<NewsEventLite[]> | null = null;

function refreshCalendarInBackground(): Promise<NewsEventLite[]> {
  if (calendarRefreshPromise) return calendarRefreshPromise;
  calendarRefreshPromise = buildDeskCalendar({
    scope: "next_24h",
    minImpact: "high",
  })
    .then((cal) => {
      const mapped: NewsEventLite[] = (cal?.events ?? []).map((event) => ({
        title: event.title,
        currency: event.currency,
        impact: event.impact,
        at: event.at,
      }));
      cachedCalendarEvents = mapped;
      cachedCalendarAt = Date.now();
      return mapped;
    })
    .catch(() => cachedCalendarEvents ?? [])
    .finally(() => {
      calendarRefreshPromise = null;
    });
  return calendarRefreshPromise;
}

async function getPlaybookCalendarEvents(): Promise<NewsEventLite[]> {
  const now = Date.now();
  if (cachedCalendarEvents !== null) {
    const age = now - cachedCalendarAt;
    if (age < CALENDAR_FRESH_TTL_MS) {
      return cachedCalendarEvents;
    }
    if (age < CALENDAR_STALE_TTL_MS) {
      void refreshCalendarInBackground();
      return cachedCalendarEvents;
    }
  }
  // Cold or expired cache: race against a tight 400ms budget so slow external calendar APIs never stall Playbook.
  const refresh = refreshCalendarInBackground();
  const timeout = new Promise<NewsEventLite[]>((resolve) =>
    setTimeout(() => resolve(cachedCalendarEvents ?? []), CALENDAR_COLD_TIMEOUT_MS),
  );
  return Promise.race([refresh, timeout]);
}

function mergeBarsChronological(historical: OhlcBar[], live: OhlcBar[], maxBars: number): OhlcBar[] {
  if (historical.length === 0) return live.slice(-maxBars);
  if (live.length === 0) return historical.slice(-maxBars);
  const byTs = new Map<number, OhlcBar>();
  for (const bar of historical) byTs.set(bar.timestamp, bar);
  for (const bar of live) byTs.set(bar.timestamp, bar);
  return Array.from(byTs.values())
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-maxBars);
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const opts = parseDeskRequestOptions(req, {
      defaultSymbol: "XAUUSD",
      defaultTf: "m5",
    });
    const htf = (url.searchParams.get("htf") || url.searchParams.get("htfTimeframe") || "h4").toLowerCase() as ForexTimeframe;
    const execRaw = url.searchParams.get("executionModel") || url.searchParams.get("model") || "limit_ce";
    const executionModel: ExecutionModel =
      execRaw === "confirmation" || execRaw === "retest" || execRaw === "limit_ce" ? execRaw : "limit_ce";
    const balanceRaw = Number(url.searchParams.get("accountBalance") || url.searchParams.get("balance") || 10_000);
    const riskRaw = Number(url.searchParams.get("riskPercent") || url.searchParams.get("risk") || 0.5);
    const accountBalance = Number.isFinite(balanceRaw) && balanceRaw > 0 ? balanceRaw : 10_000;
    const riskPercent = Number.isFinite(riskRaw) && riskRaw > 0 ? riskRaw : 0.5;
    const mode = (url.searchParams.get("mode") || "").toLowerCase();
    const includeBacktest = mode !== "compact" && url.searchParams.get("includeBacktest") !== "false";

    const cacheKey = `playbook_v2:${opts.symbol}:${opts.timeframe}:${htf}:${executionModel}:${accountBalance}:${riskPercent}:${opts.source ?? "default"}:${includeBacktest ? "full" : "compact"}`;
    if (!opts.bypassCache) {
      const cached = cacheGet<PlaybookTelemetryReport>(cacheKey);
      if (cached) {
        return Response.json({ success: true, data: cached });
      }
    }

    // Fetch LTF, HTF, and Calendar concurrently — direct fetchForexSeries avoids
    // buildDeskSeries's 5-timeframe + full indicator pack overhead.
    const [ltfRes, htfRes, calendarEvents] = await Promise.all([
      fetchForexSeries({
        symbol: opts.symbol,
        timeframe: opts.timeframe as ForexTimeframe,
        lookbackDays: 7,
        maxChartBars: 250,
        source: opts.source,
        bypassCache: opts.bypassCache,
      }).catch(() => ({ error: "ltf fetch failed" })),
      fetchForexSeries({
        symbol: opts.symbol,
        timeframe: htf,
        lookbackDays: 14,
        maxChartBars: 120,
        source: opts.source,
        bypassCache: opts.bypassCache,
      }).catch(() => ({ error: "htf fetch failed" })),
      getPlaybookCalendarEvents(),
    ]);

    const ltfBars: OhlcBar[] =
      "bars" in ltfRes && Array.isArray(ltfRes.bars) ? ltfRes.bars.slice(-250) : [];
    const htfBars: OhlcBar[] | undefined =
      "bars" in htfRes && Array.isArray(htfRes.bars) && htfRes.bars.length > 0
        ? htfRes.bars.slice(-120)
        : undefined;

    let backtestLtfBars: OhlcBar[] | undefined;
    let backtestHtfBars: OhlcBar[] | undefined;
    if (includeBacktest) {
      try {
        const deepLtf = queryHistoricalCandles({
          symbol: opts.symbol,
          timeframe: opts.timeframe,
          limit: 2500,
        });
        if (deepLtf.length > ltfBars.length) {
          backtestLtfBars = mergeBarsChronological(deepLtf, ltfBars, 2500);
        }
        const deepHtf = queryHistoricalCandles({
          symbol: opts.symbol,
          timeframe: htf,
          limit: 600,
        });
        if (deepHtf.length > (htfBars?.length ?? 0)) {
          backtestHtfBars = mergeBarsChronological(deepHtf, htfBars ?? [], 600);
        }
      } catch {
        /* fallback to live series bars */
      }
    }

    const data: PlaybookTelemetryReport = runPlaybookPipeline({
      symbol: opts.symbol,
      timeframe: opts.timeframe,
      htfTimeframe: htf,
      ltfBars,
      htfBars,
      backtestLtfBars,
      backtestHtfBars,
      includeBacktest,
      executionModel,
      accountBalance,
      riskPercent,
      calendarEvents,
    });

    try {
      const synced = syncPlaybookSignalLifecycle({
        symbol: opts.symbol,
        timeframe: opts.timeframe,
        signal: data.signal,
        ltfBars,
      });
      const { stats } = listTrackedSignals({
        symbol: opts.symbol,
        timeframe: opts.timeframe,
      });
      data.trackedSignal = synced.displaySignal;
      data.liveStats = stats;
    } catch {
      data.trackedSignal = null;
    }

    cacheSet(cacheKey, data, PLAYBOOK_RESPONSE_TTL_MS);

    return Response.json({ success: true, data });
  } catch (error: unknown) {
    return apiError(error instanceof Error ? error.message : "Playbook pipeline failed", "PLAYBOOK_ERROR", 500);
  }
}
