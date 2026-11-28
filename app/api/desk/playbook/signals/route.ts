import { buildDeskCalendar, buildDeskSeries } from "@/lib/desk";
import { apiError } from "@/lib/api/response";
import type { TradingCandle } from "@/lib/charts/types";
import { runPlaybookPipeline } from "@/lib/playbook";
import type { OhlcBar } from "@/lib/forex/analyze";
import { toUnixMillis } from "@/lib/forex/candle";
import { normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import { isCryptoSymbol } from "@/lib/forex/instruments";
import { getMarketFeedHub } from "@/lib/forex/market-feed-hub";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { NewsEventLite } from "@/lib/signals/news-window";
import { DEFAULT_PLAYBOOK_SYMBOLS, sanitizePlaybookSymbols } from "@/lib/lab-settings";
import {
  computeSignalRMultiples,
  decorateTrackedSignal,
  isTerminalSignalStatus,
  normalizeTimestampMs,
  type LiveBarLike,
  type TrackedSignalRecord,
  type TrackedSignalStatus,
} from "@/lib/signals/signal-lifecycle";
import {
  buildMilestoneSnapshot,
  fromCompactCandleTuples,
  getTimeframeMs,
  mergeSnapshotIntoBundle,
  ohlcBarsToTradingCandles,
  parseSnapshotBundle,
  resampleOhlcBars,
  selectPanoramicTimeframe,
  slicePanoramicWindow,
  SNAPSHOT_MAX_AUTO_BARS,
  SNAPSHOT_MAX_MANUAL_BARS,
  SNAPSHOT_MILESTONE_ORDER,
  SNAPSHOT_POST_BARS,
  SNAPSHOT_PRE_BARS,
  type SignalSnapshotBundle,
  type SnapshotMilestone,
} from "@/lib/signals/signal-snapshot";
import {
  cancelPendingSignalInDb,
  evaluateLiveSignalInDb,
  getOpenSignalForPair,
  getTrackedSignalById,
  listTrackedSignals,
  resolveCandlesForSignalSnapshot,
  syncPlaybookSignalLifecycle,
  updateSignalSnapshotInDb,
} from "@/lib/signals/signal-repository";

// Default to XAUUSD only; callers may pass explicit `symbols` for multi-pair scanning.
const PLAYBOOK_DEFAULT_LIST = [...DEFAULT_PLAYBOOK_SYMBOLS];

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

async function resolveSnapshotCandlesWithFallback(params: {
  signal: TrackedSignalRecord;
  targetTimeframe: string;
  anchorStartMs: number;
  anchorEndMs: number;
}): Promise<TradingCandle[]> {
  const { signal, targetTimeframe, anchorStartMs, anchorEndMs } = params;
  const refEntry = signal.entryFilledPrice ?? signal.entryPrice;
  const localCandles = resolveCandlesForSignalSnapshot({
    symbol: signal.symbol,
    baseTimeframe: signal.timeframe,
    targetTimeframe,
    anchorStartMs,
    anchorEndMs,
    referenceEntryPrice: refEntry,
  });

  const tfMs = getTimeframeMs(targetTimeframe);
  const hasStartCoverage =
    localCandles.length > 0 && localCandles[0]!.time * 1000 <= anchorStartMs + tfMs;
  const hasEndCoverage =
    localCandles.length > 0 &&
    localCandles[localCandles.length - 1]!.time * 1000 >= anchorEndMs - tfMs * 2;

  if (localCandles.length >= 16 && hasStartCoverage && hasEndCoverage) {
    return localCandles;
  }

  // Fallback to upstream series fetcher when local SQLite lacks history for older trades or higher TFs
  const beforeTs =
    Date.now() - anchorEndMs > 12 * tfMs
      ? anchorEndMs + (SNAPSHOT_POST_BARS + 6) * tfMs
      : undefined;
  const spanDays = Math.max(
    4,
    Math.min(60, Math.ceil((Date.now() - anchorStartMs) / 86_400_000) + 3),
  );

  try {
    const fetched = await fetchForexSeries({
      symbol: signal.symbol,
      timeframe: targetTimeframe as ForexTimeframe,
      lookbackDays: spanDays,
      maxChartBars: 180,
      beforeTs,
    });
    if ("bars" in fetched && Array.isArray(fetched.bars) && fetched.bars.length > 0) {
      const mergedMap = new Map<number, TradingCandle>();
      for (const c of localCandles) mergedMap.set(c.time, c);
      for (const c of ohlcBarsToTradingCandles(fetched.bars, refEntry)) {
        mergedMap.set(c.time, c);
      }
      return Array.from(mergedMap.values()).sort((a, b) => a.time - b.time);
    }
  } catch {
    /* try resampling from base timeframe if target TF fetch failed */
  }

  if (normalizeTimeframe(targetTimeframe) !== normalizeTimeframe(signal.timeframe)) {
    try {
      const fetchedBase = await fetchForexSeries({
        symbol: signal.symbol,
        timeframe: signal.timeframe as ForexTimeframe,
        lookbackDays: spanDays,
        maxChartBars: 250,
        beforeTs,
      });
      if ("bars" in fetchedBase && Array.isArray(fetchedBase.bars) && fetchedBase.bars.length > 0) {
        const resampled = resampleOhlcBars(fetchedBase.bars, targetTimeframe, signal.symbol);
        return ohlcBarsToTradingCandles(resampled, refEntry);
      }
    } catch {
      /* keep localCandles */
    }
  }

  return localCandles;
}

async function handleSnapshotGet(url: URL): Promise<Response> {
  const id = (url.searchParams.get("id") || "").trim();
  if (!id) {
    return apiError("Missing signal id", "VALIDATION", 400);
  }
  const signal = getTrackedSignalById(id);
  if (!signal) {
    return apiError("Signal not found", "NOT_FOUND", 404);
  }

  const requestedTfRaw = (url.searchParams.get("timeframe") || "auto").trim().toLowerCase();
  const requestedMilestoneRaw = (url.searchParams.get("milestone") || "auto").trim();
  const nowMs = Date.now();
  const refEntry = signal.entryFilledPrice ?? signal.entryPrice;
  const holdStartMs = signal.entryFilledAt ?? signal.confirmedBarTime;
  const { rrTp1 } = computeSignalRMultiples(signal);

  let bundle: SignalSnapshotBundle | null = parseSnapshotBundle(signal.snapshotJson);
  let didBackfill = false;

  // Lazy backfill milestone captures for signals created before snapshot persistence existed
  const missingMilestones: Array<{
    milestone: SnapshotMilestone;
    capturedAt: number;
    milestonePrice: number;
    realizedRr: number;
    postBars: number;
  }> = [];

  if (signal.tp1HitAt != null && !bundle?.captures.TP1_HIT) {
    missingMilestones.push({
      milestone: "TP1_HIT",
      capturedAt: signal.tp1HitAt,
      milestonePrice: signal.takeProfit1,
      realizedRr: rrTp1,
      postBars: signal.status === "TP1_HIT" ? 0 : 2,
    });
  }
  if (
    (signal.status === "TP2_HIT" || signal.status === "BE_HIT" || signal.status === "SL_HIT") &&
    !bundle?.captures[signal.status]
  ) {
    const parsedHit = signal.hitTime ? Date.parse(signal.hitTime) : NaN;
    const hitMs = Number.isFinite(parsedHit) && parsedHit > 0 ? parsedHit : nowMs;
    const fallbackPrice =
      signal.status === "TP2_HIT"
        ? signal.takeProfit2
        : signal.status === "BE_HIT"
          ? refEntry
          : signal.stopLoss;
    missingMilestones.push({
      milestone: signal.status,
      capturedAt: hitMs,
      milestonePrice: signal.hitPrice ?? fallbackPrice,
      realizedRr: signal.realizedRr ?? (signal.status === "SL_HIT" ? -1 : 0),
      postBars: SNAPSHOT_POST_BARS,
    });
  }

  for (const target of missingMilestones) {
    const panoramic = selectPanoramicTimeframe(
      signal.timeframe,
      signal.confirmedBarTime,
      target.capturedAt,
    );
    const candles = await resolveSnapshotCandlesWithFallback({
      signal,
      targetTimeframe: panoramic.timeframe,
      anchorStartMs: signal.confirmedBarTime,
      anchorEndMs: target.capturedAt,
    });
    if (candles.length === 0) continue;
    const capture = buildMilestoneSnapshot({
      milestone: target.milestone,
      capturedAt: target.capturedAt,
      baseTimeframe: signal.timeframe,
      timeframe: panoramic.timeframe,
      autoUpgraded: panoramic.autoUpgraded,
      anchorStartMs: signal.confirmedBarTime,
      holdStartMs,
      milestonePrice: target.milestonePrice,
      realizedRr: target.realizedRr,
      candles,
      postBars: target.postBars,
    });
    if (capture) {
      bundle = mergeSnapshotIntoBundle(bundle, capture);
      didBackfill = true;
    }
  }

  if (didBackfill && bundle) {
    try {
      updateSignalSnapshotInDb(signal.id, JSON.stringify(bundle));
    } catch {
      /* non-fatal backfill persistence error */
    }
  }

  const isExplicitLive = requestedMilestoneRaw.toLowerCase() === "live";
  const requestedMilestone = SNAPSHOT_MILESTONE_ORDER.includes(
    requestedMilestoneRaw as SnapshotMilestone,
  )
    ? (requestedMilestoneRaw as SnapshotMilestone)
    : null;

  const activeMilestone: SnapshotMilestone | null = isExplicitLive
    ? null
    : requestedMilestone && bundle?.captures[requestedMilestone]
      ? requestedMilestone
      : (bundle?.latestMilestone ?? null);

  const activeCapture = activeMilestone ? (bundle?.captures[activeMilestone] ?? null) : null;
  const hitMs = signal.hitTime ? Date.parse(signal.hitTime) : NaN;
  const anchorEndMs = activeCapture
    ? activeCapture.capturedAt
    : isTerminalSignalStatus(signal.status) && Number.isFinite(hitMs) && hitMs > 0
      ? hitMs
      : nowMs;

  const panoramic = selectPanoramicTimeframe(
    signal.timeframe,
    signal.confirmedBarTime,
    anchorEndMs,
  );
  const isManualTf = requestedTfRaw !== "" && requestedTfRaw !== "auto";
  const resolvedTf = isManualTf ? normalizeTimeframe(requestedTfRaw) : panoramic.timeframe;

  // Fast path: serve exact frozen persisted capture without hitting candle DB or broker
  if (activeCapture && (!isManualTf || resolvedTf === activeCapture.timeframe)) {
    const frozenCandles = fromCompactCandleTuples(activeCapture.bars);
    return Response.json({
      success: true,
      data: {
        signalId: signal.id,
        symbol: signal.symbol,
        baseTimeframe: panoramic.baseTimeframe,
        timeframe: activeCapture.timeframe,
        autoTimeframe: panoramic.timeframe,
        autoUpgraded: activeCapture.autoUpgraded,
        availableTimeframes: panoramic.availableTimeframes,
        activeMilestone,
        isLiveView: false,
        isPersistedCapture: true,
        truncatedStart: false,
        candles: frozenCandles,
        bundle,
      },
    });
  }

  // Custom timeframe override, live runner view, or non-milestone signal (PENDING/ACTIVE/VOID)
  const rawCandles = await resolveSnapshotCandlesWithFallback({
    signal,
    targetTimeframe: resolvedTf,
    anchorStartMs: signal.confirmedBarTime,
    anchorEndMs,
  });

  const isFrozenEnd = Boolean(activeCapture) || isTerminalSignalStatus(signal.status);
  const sliced = slicePanoramicWindow(rawCandles, signal.confirmedBarTime, anchorEndMs, {
    isFrozenEnd,
    timeframe: resolvedTf,
    preBars: SNAPSHOT_PRE_BARS,
    postBars: activeMilestone === "TP1_HIT" ? 2 : SNAPSHOT_POST_BARS,
    maxBars: isManualTf ? SNAPSHOT_MAX_MANUAL_BARS : SNAPSHOT_MAX_AUTO_BARS,
  });

  return Response.json({
    success: true,
    data: {
      signalId: signal.id,
      symbol: signal.symbol,
      baseTimeframe: panoramic.baseTimeframe,
      timeframe: resolvedTf,
      autoTimeframe: panoramic.timeframe,
      autoUpgraded: !isManualTf && panoramic.autoUpgraded,
      availableTimeframes: panoramic.availableTimeframes,
      activeMilestone,
      isLiveView: !isFrozenEnd,
      isPersistedCapture: false,
      truncatedStart: sliced.truncatedStart,
      candles: sliced.candles,
      bundle,
    },
  });
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    if (url.searchParams.get("action") === "snapshot") {
      return await handleSnapshotGet(url);
    }
    const symbol = url.searchParams.get("symbol") || "ALL";
    const symbolsRaw = url.searchParams.get("symbols");
    const symbols =
      symbolsRaw && symbolsRaw.toUpperCase() !== "ALL"
        ? Array.from(
            new Set(
              symbolsRaw
                .split(",")
                .map((s) => s.trim().toUpperCase())
                .filter((s) => s.length > 0 && s !== "ALL"),
            ),
          )
        : undefined;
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
      symbols,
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

function parsePostListFilters(body: Record<string, unknown>) {
  const symbolsFilter = Array.isArray(body.symbolsFilter)
    ? sanitizePlaybookSymbols(body.symbolsFilter)
    : undefined;
  const symbolFilter = typeof body.symbolFilter === "string" ? body.symbolFilter : "ALL";
  const timeframeFilter = typeof body.timeframeFilter === "string" ? body.timeframeFilter : "all";
  const setupFilter = typeof body.setupFilter === "string" ? body.setupFilter : "all";
  const modelFilter = typeof body.modelFilter === "string" ? body.modelFilter : "all";
  const sourceRaw = body.sourceFilter;
  const sourceFilter = sourceRaw === "shadow" || sourceRaw === "all" ? sourceRaw : "live";
  return {
    symbol: symbolFilter,
    symbols: symbolsFilter,
    timeframe: timeframeFilter,
    setup: setupFilter,
    executionModel: modelFilter,
    source: sourceFilter,
  } as const;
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
      const latest = listTrackedSignals(parsePostListFilters(body));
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
      const eventTimeMs =
        typeof body.eventTimeMs === "number" && Number.isFinite(body.eventTimeMs) && body.eventTimeMs > 0
          ? body.eventTimeMs
          : Date.now();

      if (symbol && timeframe) {
        const hubCandle = getMarketFeedHub().getAggregator().getCandle(symbol, timeframe);
        const liveTs = normalizeTimestampMs(liveBar.timestamp ?? liveBar.time ?? 0);
        if (
          hubCandle &&
          hubCandle.close > 0 &&
          liveTs > 0 &&
          toUnixMillis(hubCandle.time) === liveTs
        ) {
          const maxPct = isCryptoSymbol(symbol) ? 0.1 : 0.015;
          const divergesFromHub = [
            liveBar.open,
            liveBar.high,
            liveBar.low,
            liveBar.close,
          ].some(
            (px) =>
              typeof px === "number" &&
              Number.isFinite(px) &&
              Math.abs(px - hubCandle.close) / hubCandle.close > maxPct,
          );
          if (divergesFromHub) {
            const currentRec = id
              ? getTrackedSignalById(id)
              : getOpenSignalForPair(symbol, timeframe);
            const statsScope = listTrackedSignals({
              symbol: symbol ?? "ALL",
              timeframe: timeframe ?? "all",
            });
            return Response.json({
              success: true,
              data: {
                signal: currentRec
                  ? {
                      ...decorateTrackedSignal(currentRec, {
                        awaitingNewSetup: isTerminalSignalStatus(currentRec.status),
                      }),
                      snapshotJson: null,
                    }
                  : null,
                stats: statsScope.stats,
              },
            });
          }
        }
      }

      const updated = evaluateLiveSignalInDb({ id, symbol, timeframe, liveBar, nowMs: eventTimeMs });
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

      const scanSymbols = Array.isArray(body.symbols)
        ? sanitizePlaybookSymbols(body.symbols)
        : PLAYBOOK_DEFAULT_LIST;

      const settled = await Promise.allSettled(
        scanSymbols.map(async (sym) => {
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

      const result = listTrackedSignals(parsePostListFilters(body));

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
