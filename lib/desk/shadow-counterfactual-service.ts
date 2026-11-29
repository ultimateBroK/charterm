import type { OhlcBar } from "@/lib/forex/analyze";
import { resolveForexSymbol } from "@/lib/forex/instruments";
import { queryHistoricalCandles, saveCandlesBatch } from "@/lib/forex/candle-storage";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import { kvGet, kvSet } from "@/lib/db/sqlite";
import { parseMt5OpenTimeToUtcMs } from "@/lib/telegram/chart-image";
import { fetchChartBars } from "@/lib/telegram/chart-renderer";
import { parseDateMs } from "./behavioral-bias-engine";
import {
  evaluateMarketCounterfactual,
  type MarketCounterfactualOutcome,
} from "./market-counterfactual";

const COUNTERFACTUAL_CACHE_KEY = "shadow:counterfactuals:v2";
const COUNTERFACTUAL_VERSION = 2;
const PROVISIONAL_TTL_MS = 5 * 60 * 1000;
const POST_EXIT_WINDOW_MS = 24 * 60 * 60 * 1000;
const PRE_OPEN_WINDOW_MS = 36 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2000;
const MAX_REMOTE_SPAN_MS = 14 * 24 * 60 * 60 * 1000;
const MERGE_GAP_MS = 72 * 60 * 60 * 1000;

interface CachedCounterfactualEntry {
  version: number;
  fingerprint: string;
  cachedAt: number;
  finalized: boolean;
  outcome: MarketCounterfactualOutcome;
}

export interface BatchCounterfactualOptions {
  serverOffsetHours?: number;
  forceRefresh?: boolean;
  skipRemoteFetch?: boolean;
  queryLocalBarsFn?: (symbol: string, timeframe: string, fromTs: number, toTs: number) => OhlcBar[];
  fetchRemoteBarsFn?: (
    symbol: string,
    range: { beginTimeSec: number; endTimeSec: number }
  ) => Promise<{ bars: OhlcBar[]; timeframe: string } | null>;
  persistBarsFn?: (symbol: string, timeframe: string, bars: OhlcBar[]) => void;
}

export interface BatchCounterfactualResult {
  counterfactuals: Record<number, MarketCounterfactualOutcome>;
  unverifiableTickets: number[];
  stats: {
    total: number;
    verified: number;
    cached: number;
    computed: number;
    unverifiable: number;
    durationMs: number;
  };
}

let inMemoryTestCache: Map<number, CachedCounterfactualEntry> | null = null;

function isTestEnv(): boolean {
  return (
    process.env.NODE_ENV === "test" ||
    process.env.BUN_ENV === "test" ||
    Boolean(process.env.VITEST) ||
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    (typeof process !== "undefined" &&
      Array.isArray(process.argv) &&
      process.argv.some((arg) => arg === "test" || /\.test\.[tj]sx?$/.test(arg)))
  );
}

export function clearCounterfactualCacheForTests(): void {
  if (inMemoryTestCache) {
    inMemoryTestCache.clear();
  }
  inMemoryTestCache = new Map();
}

function loadCacheMap(): Map<number, CachedCounterfactualEntry> {
  if (isTestEnv()) {
    if (!inMemoryTestCache) {
      inMemoryTestCache = new Map();
    }
    return new Map(inMemoryTestCache);
  }

  const map = new Map<number, CachedCounterfactualEntry>();
  try {
    const raw = kvGet(COUNTERFACTUAL_CACHE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as Record<string, CachedCounterfactualEntry>;
    if (parsed && typeof parsed === "object") {
      for (const [key, entry] of Object.entries(parsed)) {
        const ticket = Number(key);
        if (
          Number.isFinite(ticket) &&
          entry &&
          entry.version === COUNTERFACTUAL_VERSION &&
          typeof entry.fingerprint === "string" &&
          entry.outcome
        ) {
          map.set(ticket, entry);
        }
      }
    }
  } catch {
    // ignore malformed cache
  }
  return map;
}

function saveCacheMap(map: Map<number, CachedCounterfactualEntry>): void {
  if (map.size > MAX_CACHE_ENTRIES) {
    const sorted = Array.from(map.entries()).sort((a, b) => b[1].cachedAt - a[1].cachedAt);
    map.clear();
    for (const [k, v] of sorted.slice(0, MAX_CACHE_ENTRIES)) {
      map.set(k, v);
    }
  }

  if (isTestEnv()) {
    inMemoryTestCache = new Map(map);
    return;
  }

  try {
    const obj: Record<string, CachedCounterfactualEntry> = {};
    for (const [k, v] of map.entries()) {
      obj[String(k)] = v;
    }
    kvSet(COUNTERFACTUAL_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // ignore cache write failure
  }
}

export function computeTradeCounterfactualFingerprint(trade: Mt5HistoryTrade): string {
  return [
    trade.ticket,
    (trade.symbol || "").toUpperCase().trim(),
    trade.type,
    Number(trade.openPrice || 0).toFixed(6),
    Number(trade.closePrice || 0).toFixed(6),
    Number(trade.sl || 0).toFixed(6),
    Number(trade.tp || 0).toFixed(6),
    Number(trade.profit || 0).toFixed(2),
    Number(trade.swap || 0).toFixed(2),
    Number(trade.commission || 0).toFixed(2),
    trade.openTime || "",
    trade.closeTime || "",
  ].join("|");
}

export function recordCounterfactualToCache(
  trade: Mt5HistoryTrade,
  outcome: MarketCounterfactualOutcome,
  closeTsUtcMs?: number
): void {
  if (!trade || !trade.ticket || !outcome) return;
  const nowMs = Date.now();
  const closeMs =
    closeTsUtcMs ??
    (trade.closeTime ? parseMt5OpenTimeToUtcMs(trade.closeTime) ?? parseDateMs(trade.closeTime) : 0);
  const finalized =
    outcome.outcome !== "NEITHER_HIT" ||
    (closeMs > 0 && nowMs - closeMs >= POST_EXIT_WINDOW_MS);

  const cache = loadCacheMap();
  cache.set(trade.ticket, {
    version: COUNTERFACTUAL_VERSION,
    fingerprint: computeTradeCounterfactualFingerprint(trade),
    cachedAt: nowMs,
    finalized,
    outcome,
  });
  saveCacheMap(cache);
}

function canonicalizeSymbol(symbol: string): string {
  const raw = (symbol || "").trim().toUpperCase();
  return resolveForexSymbol(raw) || raw.split(".")[0] || raw;
}

function resolveApproxTradeTimestamps(
  trade: Mt5HistoryTrade,
  serverOffsetHours?: number,
  nowMs = Date.now()
): { openTs: number; closeTs: number } {
  const rawOpen = trade.openTime || trade.closeTime;
  const rawClose = trade.closeTime || trade.openTime;

  let openTs = rawOpen ? parseMt5OpenTimeToUtcMs(String(rawOpen)) ?? 0 : 0;
  if (!openTs && rawOpen) {
    openTs = parseDateMs(rawOpen, serverOffsetHours);
  }
  if (!openTs) {
    openTs = nowMs - 3 * 3600 * 1000;
  }

  let closeTs = rawClose ? parseMt5OpenTimeToUtcMs(String(rawClose)) ?? 0 : 0;
  if (!closeTs && rawClose) {
    closeTs = parseDateMs(rawClose, serverOffsetHours);
  }
  if (!closeTs) {
    closeTs = Math.min(nowMs, openTs + 90 * 60 * 1000);
  }

  return {
    openTs,
    closeTs: Math.max(openTs, closeTs),
  };
}

function lowerBoundTimestamp(bars: OhlcBar[], targetTs: number): number {
  let lo = 0;
  let hi = bars.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (bars[mid]!.timestamp < targetTs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function sliceBarsRange(bars: OhlcBar[], fromTs: number, toTs: number): OhlcBar[] {
  if (bars.length === 0) return [];
  const startIdx = lowerBoundTimestamp(bars, fromTs);
  let endIdx = lowerBoundTimestamp(bars, toTs + 1);
  if (endIdx < startIdx) endIdx = startIdx;
  return bars.slice(startIdx, endIdx);
}

function mergeSortedBars(existing: OhlcBar[], incoming: OhlcBar[]): OhlcBar[] {
  if (incoming.length === 0) return existing;
  const byTs = new Map<number, OhlcBar>();
  for (const b of existing) {
    if (Number.isFinite(b.timestamp)) byTs.set(b.timestamp, b);
  }
  for (const b of incoming) {
    if (Number.isFinite(b.timestamp)) byTs.set(b.timestamp, b);
  }
  return Array.from(byTs.values()).sort((a, b) => a.timestamp - b.timestamp);
}

function hasTradeBarCoverage(
  sortedBars: OhlcBar[],
  openTs: number,
  closeTs: number,
  nowMs: number
): boolean {
  if (sortedBars.length < 3) return false;
  const windowBars = sliceBarsRange(
    sortedBars,
    openTs - PRE_OPEN_WINDOW_MS,
    closeTs + POST_EXIT_WINDOW_MS
  );
  if (windowBars.length < 3) return false;

  const closeWindow = sliceBarsRange(
    sortedBars,
    closeTs - 4 * 3600 * 1000,
    closeTs + 4 * 3600 * 1000
  );
  if (closeWindow.length === 0) return false;

  if (closeTs + 2 * 3600 * 1000 < nowMs) {
    const lastTs = windowBars[windowBars.length - 1]!.timestamp;
    if (lastTs < closeTs - 30 * 60 * 1000) return false;
  }

  return true;
}

function buildMergedFetchRanges(
  intervals: Array<{ fromTs: number; toTs: number }>
): Array<{ beginTimeSec: number; endTimeSec: number }> {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.fromTs - b.fromTs);
  const merged: Array<{ fromTs: number; toTs: number }> = [
    { fromTs: sorted[0]!.fromTs, toTs: sorted[0]!.toTs },
  ];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i]!;
    const prev = merged[merged.length - 1]!;
    if (curr.fromTs <= prev.toTs + MERGE_GAP_MS) {
      prev.toTs = Math.max(prev.toTs, curr.toTs);
    } else {
      merged.push({ fromTs: curr.fromTs, toTs: curr.toTs });
    }
  }

  const out: Array<{ beginTimeSec: number; endTimeSec: number }> = [];
  for (const span of merged) {
    let cursor = span.fromTs;
    while (cursor < span.toTs) {
      const chunkEnd = Math.min(span.toTs, cursor + MAX_REMOTE_SPAN_MS);
      out.push({
        beginTimeSec: Math.floor(cursor / 1000),
        endTimeSec: Math.ceil(chunkEnd / 1000),
      });
      cursor = chunkEnd;
    }
  }
  return out;
}

export async function evaluateBatchCounterfactuals(
  trades: Mt5HistoryTrade[],
  options: BatchCounterfactualOptions = {}
): Promise<BatchCounterfactualResult> {
  const startedAt = Date.now();
  const nowMs = startedAt;
  const forceRefresh = Boolean(options.forceRefresh);
  const skipRemoteFetch = Boolean(options.skipRemoteFetch);

  const queryLocalBars =
    options.queryLocalBarsFn ??
    ((symbol: string, timeframe: string, fromTs: number, toTs: number) =>
      queryHistoricalCandles({ symbol, timeframe, fromTs, toTs }));

  const fetchRemoteBars =
    options.fetchRemoteBarsFn ??
    (async (symbol: string, range: { beginTimeSec: number; endTimeSec: number }) => {
      const fetched = await fetchChartBars(symbol, undefined, "m30", false, range);
      if (!fetched || !fetched.bars || fetched.bars.length === 0) return null;
      return { bars: fetched.bars, timeframe: fetched.timeframe };
    });

  const persistBars =
    options.persistBarsFn ??
    ((symbol: string, timeframe: string, bars: OhlcBar[]) => {
      saveCandlesBatch(symbol, timeframe, bars);
    });

  const results: Record<number, MarketCounterfactualOutcome> = {};
  const unverifiableTickets: number[] = [];

  if (!trades || trades.length === 0) {
    return {
      counterfactuals: results,
      unverifiableTickets,
      stats: {
        total: 0,
        verified: 0,
        cached: 0,
        computed: 0,
        unverifiable: 0,
        durationMs: 0,
      },
    };
  }

  const cache = loadCacheMap();
  let cacheDirty = false;
  let cachedCount = 0;
  let computedCount = 0;

  interface PendingTradeItem {
    trade: Mt5HistoryTrade;
    fingerprint: string;
    cleanSymbol: string;
    openTs: number;
    closeTs: number;
  }

  const bySymbol = new Map<string, PendingTradeItem[]>();

  for (const trade of trades) {
    const fingerprint = computeTradeCounterfactualFingerprint(trade);
    const cached = !forceRefresh ? cache.get(trade.ticket) : undefined;
    if (
      cached &&
      cached.version === COUNTERFACTUAL_VERSION &&
      cached.fingerprint === fingerprint &&
      (cached.finalized || nowMs - cached.cachedAt < PROVISIONAL_TTL_MS)
    ) {
      results[trade.ticket] = cached.outcome;
      cachedCount++;
      continue;
    }

    const hasSl = Boolean(trade.sl && trade.sl > 0);
    const hasTp = Boolean(trade.tp && trade.tp > 0);
    if (!hasSl && !hasTp) {
      const outcome = evaluateMarketCounterfactual(trade, []);
      results[trade.ticket] = outcome;
      cache.set(trade.ticket, {
        version: COUNTERFACTUAL_VERSION,
        fingerprint,
        cachedAt: nowMs,
        finalized: true,
        outcome,
      });
      cacheDirty = true;
      computedCount++;
      continue;
    }

    const cleanSymbol = canonicalizeSymbol(trade.symbol);
    const { openTs, closeTs } = resolveApproxTradeTimestamps(
      trade,
      options.serverOffsetHours,
      nowMs
    );
    const list = bySymbol.get(cleanSymbol) ?? [];
    list.push({ trade, fingerprint, cleanSymbol, openTs, closeTs });
    bySymbol.set(cleanSymbol, list);
  }

  for (const [cleanSymbol, items] of bySymbol.entries()) {
    const minFromTs = Math.min(...items.map((it) => it.openTs - PRE_OPEN_WINDOW_MS));
    const maxToTs = Math.min(nowMs, Math.max(...items.map((it) => it.closeTs + POST_EXIT_WINDOW_MS)));

    let sortedM30 = mergeSortedBars(
      [],
      queryLocalBars(cleanSymbol, "m30", minFromTs, maxToTs)
    );

    const uncoveredItems = items.filter(
      (it) => !hasTradeBarCoverage(sortedM30, it.openTs, it.closeTs, nowMs)
    );

    let sortedM15: OhlcBar[] = [];
    if (uncoveredItems.length > 0) {
      const m15MinFrom = Math.min(...uncoveredItems.map((it) => it.openTs - PRE_OPEN_WINDOW_MS));
      const m15MaxTo = Math.min(
        nowMs,
        Math.max(...uncoveredItems.map((it) => it.closeTs + POST_EXIT_WINDOW_MS))
      );
      sortedM15 = mergeSortedBars(
        [],
        queryLocalBars(cleanSymbol, "m15", m15MinFrom, m15MaxTo)
      );
    }

    const stillUncovered = uncoveredItems.filter(
      (it) => !hasTradeBarCoverage(sortedM15, it.openTs, it.closeTs, nowMs)
    );

    if (stillUncovered.length > 0 && !skipRemoteFetch) {
      const fetchRanges = buildMergedFetchRanges(
        stillUncovered.map((it) => ({
          fromTs: it.openTs - PRE_OPEN_WINDOW_MS,
          toTs: Math.min(nowMs, it.closeTs + POST_EXIT_WINDOW_MS),
        }))
      );
      const rawSymbol = stillUncovered[0]!.trade.symbol || cleanSymbol;

      for (const range of fetchRanges) {
        try {
          const fetched = await fetchRemoteBars(rawSymbol, range);
          if (fetched && fetched.bars.length > 0) {
            const tfLower = fetched.timeframe.toLowerCase();
            if (tfLower === "m15") {
              sortedM15 = mergeSortedBars(sortedM15, fetched.bars);
            } else {
              sortedM30 = mergeSortedBars(sortedM30, fetched.bars);
            }
            try {
              persistBars(cleanSymbol, tfLower, fetched.bars);
            } catch {
              // ignore persistence failures
            }
          }
        } catch {
          // ignore remote fetch error for this chunk
        }
      }
    }

    for (const item of items) {
      const useM30 = hasTradeBarCoverage(sortedM30, item.openTs, item.closeTs, nowMs);
      const sourceBars = useM30
        ? sortedM30
        : hasTradeBarCoverage(sortedM15, item.openTs, item.closeTs, nowMs)
        ? sortedM15
        : [];

      if (sourceBars.length === 0) {
        unverifiableTickets.push(item.trade.ticket);
        continue;
      }

      const windowBars = sliceBarsRange(
        sourceBars,
        item.openTs - PRE_OPEN_WINDOW_MS,
        item.closeTs + POST_EXIT_WINDOW_MS
      );

      if (windowBars.length < 3) {
        unverifiableTickets.push(item.trade.ticket);
        continue;
      }

      const alignedOpenTs = item.trade.openTime
        ? parseMt5OpenTimeToUtcMs(item.trade.openTime, windowBars, item.trade.openPrice) ?? item.openTs
        : item.openTs;
      const alignedCloseTs = item.trade.closeTime
        ? parseMt5OpenTimeToUtcMs(
            item.trade.closeTime,
            windowBars,
            item.trade.closePrice || item.trade.openPrice
          ) ?? item.closeTs
        : item.closeTs;

      const outcome = evaluateMarketCounterfactual(
        item.trade,
        windowBars,
        alignedCloseTs,
        alignedOpenTs
      );

      results[item.trade.ticket] = outcome;
      const finalized =
        outcome.outcome !== "NEITHER_HIT" ||
        nowMs - alignedCloseTs >= POST_EXIT_WINDOW_MS;

      cache.set(item.trade.ticket, {
        version: COUNTERFACTUAL_VERSION,
        fingerprint: item.fingerprint,
        cachedAt: nowMs,
        finalized,
        outcome,
      });
      cacheDirty = true;
      computedCount++;
    }
  }

  if (cacheDirty) {
    saveCacheMap(cache);
  }

  return {
    counterfactuals: results,
    unverifiableTickets,
    stats: {
      total: trades.length,
      verified: Object.keys(results).length,
      cached: cachedCount,
      computed: computedCount,
      unverifiable: unverifiableTickets.length,
      durationMs: Date.now() - startedAt,
    },
  };
}
