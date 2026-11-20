import { buildDeskCalendar, buildDeskSeries } from "@/lib/desk";
import { apiError } from "@/lib/api/response";
import { runPlaybookPipeline } from "@/lib/playbook";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { NewsEventLite } from "@/lib/signals/news-window";
import type { LiveBarLike, TrackedSignalStatus } from "@/lib/signals/signal-lifecycle";
import {
  cancelPendingSignalInDb,
  evaluateLiveSignalInDb,
  listTrackedSignals,
  syncPlaybookSignalLifecycle,
} from "@/lib/signals/signal-repository";

const PLAYBOOK_SYMBOLS = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD"] as const;

function toBars(
  candles: Array<{ timestamp?: number; time?: number; open: number; high: number; low: number; close: number }> | undefined,
): OhlcBar[] {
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
    const symbol = url.searchParams.get("symbol") || "ALL";
    const timeframe = url.searchParams.get("timeframe") || url.searchParams.get("tf") || "all";
    const setup = url.searchParams.get("setup") || "all";
    const executionModel = url.searchParams.get("executionModel") || url.searchParams.get("model") || "all";
    const sourceRaw = url.searchParams.get("source");
    const source = sourceRaw === "shadow" || sourceRaw === "all" ? sourceRaw : "live";
    const statusGroupRaw = url.searchParams.get("statusGroup") || "all";
    const statusGroup =
      statusGroupRaw === "open" || statusGroupRaw === "closed" || statusGroupRaw === "invalidated"
        ? statusGroupRaw
        : "all";
    const statusRaw = url.searchParams.get("status") || "ALL";
    const limitRaw = Number(url.searchParams.get("limit") || 100);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(200, limitRaw) : 100;

    const result = listTrackedSignals({
      symbol,
      timeframe,
      setup,
      executionModel,
      source,
      statusGroup,
      status: statusRaw as TrackedSignalStatus | "ALL",
      limit,
    });

    return Response.json({
      success: true,
      data: result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load tracked signals";
    return apiError(message, "INTERNAL", 500);
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "";

    if (action === "cancel") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!id) {
        return apiError("Missing signal id", "VALIDATION", 400);
      }
      const res = cancelPendingSignalInDb(id);
      if (!res.ok) {
        return apiError(res.error, "VALIDATION", 400);
      }
      const latest = listTrackedSignals({
        symbol: typeof body.symbolFilter === "string" ? body.symbolFilter : "ALL",
        timeframe: typeof body.timeframeFilter === "string" ? body.timeframeFilter : "all",
      });
      return Response.json({
        success: true,
        data: {
          signal: res.signal,
          ...latest,
        },
      });
    }

    if (action === "evaluate_live") {
      const liveBar = body.liveBar as LiveBarLike | undefined;
      if (
        !liveBar ||
        typeof liveBar.close !== "number" ||
        typeof liveBar.high !== "number" ||
        typeof liveBar.low !== "number"
      ) {
        return apiError("Invalid liveBar payload", "VALIDATION", 400);
      }
      const id = typeof body.id === "string" ? body.id : undefined;
      const symbol = typeof body.symbol === "string" ? body.symbol : undefined;
      const timeframe = typeof body.timeframe === "string" ? body.timeframe : undefined;
      const updated = evaluateLiveSignalInDb({ id, symbol, timeframe, liveBar });
      const statsScope = listTrackedSignals({
        symbol: symbol ?? "ALL",
        timeframe: timeframe ?? "all",
      });
      return Response.json({
        success: true,
        data: {
          signal: updated,
          stats: statsScope.stats,
        },
      });
    }

    if (action === "scan_all") {
      const timeframe = typeof body.timeframe === "string" ? body.timeframe.toLowerCase() : "m5";
      const htf = typeof body.htf === "string" ? body.htf.toLowerCase() : "h1";
      const execRaw = typeof body.executionModel === "string" ? body.executionModel : "limit_ce";
      const executionModel: ExecutionModel =
        execRaw === "confirmation" || execRaw === "retest" || execRaw === "limit_ce"
          ? execRaw
          : "limit_ce";
      const accountBalance =
        typeof body.accountBalance === "number" && body.accountBalance > 0
          ? body.accountBalance
          : 10_000;
      const riskPercent =
        typeof body.riskPercent === "number" && body.riskPercent > 0 ? body.riskPercent : 0.5;

      let calendarEvents: NewsEventLite[] = [];
      try {
        const cal = await buildDeskCalendar({ scope: "next_24h", minImpact: "high" });
        calendarEvents = (cal?.events ?? []).map((event) => ({
          title: event.title,
          currency: event.currency,
          impact: event.impact,
          at: event.at,
        }));
      } catch {
        calendarEvents = [];
      }

      const settled = await Promise.allSettled(
        PLAYBOOK_SYMBOLS.map(async (sym) => {
          const [ltfRes, htfRes] = await Promise.all([
            buildDeskSeries({ symbol: sym, timeframe, bypassCache: true }),
            buildDeskSeries({ symbol: sym, timeframe: htf, bypassCache: true }).catch(() => null),
          ]);
          const ltfBars = toBars(ltfRes?.candle?.data).slice(-250);
          const htfBars = htfRes ? toBars(htfRes.candle?.data).slice(-120) : undefined;
          const report = runPlaybookPipeline({
            symbol: sym,
            timeframe,
            htfTimeframe: htf,
            ltfBars,
            htfBars: htfBars?.length ? htfBars : undefined,
            executionModel,
            accountBalance,
            riskPercent,
            calendarEvents,
          });
          const synced = syncPlaybookSignalLifecycle({
            symbol: sym,
            timeframe,
            signal: report.signal,
            ltfBars,
          });
          return {
            symbol: sym,
            created: synced.created,
            status: synced.displaySignal?.status ?? null,
          };
        }),
      );

      const scanned: Array<{ symbol: string; created: boolean; status: TrackedSignalStatus | null }> = [];
      for (const item of settled) {
        if (item.status === "fulfilled") {
          scanned.push(item.value);
        }
      }

      const symbolFilter = typeof body.symbolFilter === "string" ? body.symbolFilter : "ALL";
      const timeframeFilter = typeof body.timeframeFilter === "string" ? body.timeframeFilter : "all";
      const result = listTrackedSignals({
        symbol: symbolFilter,
        timeframe: timeframeFilter,
      });

      return Response.json({
        success: true,
        data: {
          scanned,
          createdCount: scanned.filter((s) => s.created).length,
          ...result,
        },
      });
    }

    return apiError(`Unsupported action: ${action}`, "VALIDATION", 400);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Playbook signals operation failed";
    return apiError(message, "INTERNAL", 500);
  }
}
