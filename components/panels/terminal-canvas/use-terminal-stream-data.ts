import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSeriesResponse, FeedFreshness } from "@/lib/desk";
import type { Candle } from "@/lib/charts/types";
import { sanitizeOhlcValues, toUnixSeconds, toUnixMillis } from "@/lib/forex/candle";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { isSymbolMarketClosed } from "@/lib/forex/market-schedule";
import { isProprSupportedSymbol } from "@/lib/propr/symbol-map";
import {
  fillCandleGaps,
  isCanonicalSessionBar,
  normalizeTimeframe,
  TIMEFRAME_MS,
  type LiveCandle,
} from "@/lib/forex/candle-aggregator";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { INITIAL_SERIES_LIMIT } from "@/lib/desk/defaults";

export const MAX_PREPENDED_BARS = 48_500;
export const OLDER_PAGE_LIMIT = 2_000;
export const SERIES_STALE_TIME_MS = 30_000;
export const BYPASS_COOLDOWN_MS = 15_000;

export function canonicalizeSeriesUrl(
  symbol: string,
  timeframe: string,
  source: string,
  limit: number = INITIAL_SERIES_LIMIT,
): string {
  const sym = symbol.trim().toUpperCase();
  const tf = normalizeTimeframe(timeframe);
  const src = source.trim().toLowerCase();
  return `/api/desk/series?symbol=${encodeURIComponent(sym)}&timeframe=${encodeURIComponent(tf)}&source=${encodeURIComponent(src)}&limit=${limit}`;
}

type BypassCoalesceEntry = {
  inFlight: Promise<DeskSeriesResponse | null> | null;
  lastCompletedMs: number;
};

const bypassCoalesceMap = new Map<string, BypassCoalesceEntry>();

export function coalescedBypassFetch(
  seriesUrl: string,
  fetcher: (url: string) => Promise<Response> = (u) => fetch(u),
  options?: { nowMs?: number; cooldownMs?: number },
): Promise<DeskSeriesResponse | null> {
  const nowMs = options?.nowMs ?? Date.now();
  const cooldownMs = options?.cooldownMs ?? BYPASS_COOLDOWN_MS;
  const existing = bypassCoalesceMap.get(seriesUrl);

  if (existing?.inFlight) {
    return existing.inFlight;
  }
  if (existing && existing.lastCompletedMs > 0 && nowMs - existing.lastCompletedMs <= cooldownMs) {
    return Promise.resolve(null);
  }

  const bypassUrl = `${seriesUrl}${seriesUrl.includes("?") ? "&" : "?"}bypassCache=true`;
  const entry: BypassCoalesceEntry = {
    inFlight: null,
    lastCompletedMs: existing?.lastCompletedMs ?? 0,
  };

  const promise = fetcher(bypassUrl)
    .then((res) => (res.ok ? (res.json() as Promise<DeskSeriesResponse>) : null))
    .catch(() => null)
    .finally(() => {
      entry.inFlight = null;
      entry.lastCompletedMs = nowMs;
    });

  entry.inFlight = promise;
  bypassCoalesceMap.set(seriesUrl, entry);
  return promise;
}

export function mergePrependedCandles(
  prev: Candle[],
  incoming: Candle[],
  maxBars: number = MAX_PREPENDED_BARS,
): { merged: Candle[]; reachedCap: boolean } {
  const existingTimes = new Set(prev.map((c) => c.time));
  const fresh = incoming.filter((c) => !existingTimes.has(c.time));
  const merged = [...fresh, ...prev].sort((a, b) => a.time - b.time);
  if (merged.length > maxBars) {
    return {
      merged: merged.slice(merged.length - maxBars),
      reachedCap: true,
    };
  }
  return {
    merged,
    reachedCap: merged.length >= maxBars,
  };
}

export interface UseTerminalStreamDataOptions {
  symbol: string;
  timeframe: string;
  dataSource: ForexDataSource;
  locale?: "vi" | "en";
}

export function getSourceFamily(source?: string | null): "mt5" | "gate" | "propr" | null {
  if (!source) return null;
  const s = source.trim().toLowerCase();
  if (s === "mt5") return "mt5";
  if (s === "propr" || s === "propr-ws") return "propr";
  if (s === "gate" || s === "gate-ws" || s === "gate-tradfi-ws") return "gate";
  return null;
}

function mergeSameBarOverlay(
  prev: LiveCandle | null,
  candle: LiveCandle,
  time: number,
  clean: { open: number; high: number; low: number; close: number },
): LiveCandle {
  return {
    ...candle,
    time,
    open: clean.open,
    high: prev ? Math.max(prev.high, clean.high, clean.close) : clean.high,
    low: prev ? Math.min(prev.low, clean.low, clean.close) : clean.low,
    close: clean.close,
    volume: Math.max(prev?.volume ?? 0, candle.volume ?? 0),
  };
}

function applyOverlayToLastBar(candles: Candle[], overlay: LiveCandle): Candle[] {
  if (candles.length === 0) return candles;
  const lastIdx = candles.length - 1;
  const cur = candles[lastIdx]!;
  const next = candles.slice();
  next[lastIdx] = {
    ...cur,
    high: Math.max(cur.high, overlay.high, overlay.close),
    low: Math.min(cur.low, overlay.low, overlay.close),
    close: overlay.close,
    volume: Math.max(cur.volume ?? 0, overlay.volume ?? 0),
  };
  return next;
}

export type BufferedLiveCandle = Candle & {
  symbol?: string;
  isClosed?: boolean;
  source?: string;
};
export type SameBarOverlayState = { time: number; candle: LiveCandle } | null;

export function normalizeBaseCandles(
  rawList: ReadonlyArray<{ time?: number; open: number; high: number; low: number; close: number; volume?: number }>,
  timeframe: string,
  symbol: string,
  nowSec = Math.floor(Date.now() / 1000) + 60,
  source?: string | null,
): Candle[] {
  const map = new Map<number, Candle>();
  for (const d of rawList) {
    if (
      d != null &&
      typeof d.time === "number" &&
      Number.isFinite(d.time) &&
      d.time > 0
    ) {
      const clean = sanitizeOhlcValues(d.open, d.high, d.low, d.close);
      if (!clean) continue;
      const timeSec = toUnixSeconds(d.time);
      if (timeSec > nowSec) {
        continue;
      }
      map.set(timeSec, {
        time: timeSec,
        open: clean.open,
        high: clean.high,
        low: clean.low,
        close: clean.close,
        ...(typeof d.volume === "number" && Number.isFinite(d.volume) ? { volume: d.volume } : {}),
      });
    }
  }
  const sorted = Array.from(map.values()).sort((a, b) => a.time - b.time);
  const canonTf = normalizeTimeframe(timeframe);
  const stepSec = Math.max(1, Math.floor((TIMEFRAME_MS[canonTf] ?? 60_000) / 1000));
  const minThresholdSec = Math.floor(stepSec * 0.70);
  const dedupedByStep: Candle[] = [];
  for (const c of sorted) {
    if (dedupedByStep.length === 0) {
      dedupedByStep.push(c);
      continue;
    }
    const prev = dedupedByStep[dedupedByStep.length - 1]!;
    if (c.time - prev.time >= minThresholdSec) {
      dedupedByStep.push(c);
    } else if (canonTf === "h4" || canonTf === "d1") {
      const prevCanonical = isCanonicalSessionBar(prev.time * 1000, canonTf, symbol, source);
      const currCanonical = isCanonicalSessionBar(c.time * 1000, canonTf, symbol, source);
      if (!prevCanonical && currCanonical) {
        dedupedByStep[dedupedByStep.length - 1] = c;
      }
    }
  }
  return dedupedByStep;
}

export function reconcileLiveStreamCandles(params: {
  baseCandles: Candle[];
  incoming: LiveCandle[];
  buffer: Map<number, BufferedLiveCandle>;
  prevSameBarOverlay: SameBarOverlayState;
  timeframe: string;
  symbol: string;
  isMarketClosed: boolean;
  chartLoading: boolean;
  liveCandle: LiveCandle | null;
  liveSource: string | null;
  baseSource?: string | null;
  nowSec?: number;
}): { candles: Candle[]; nextSameBarOverlay: SameBarOverlayState } {
  const {
    baseCandles,
    incoming,
    buffer,
    prevSameBarOverlay,
    timeframe,
    symbol,
    isMarketClosed,
    chartLoading,
    liveCandle,
    liveSource,
    baseSource,
    nowSec = Math.floor(Date.now() / 1000) + 60,
  } = params;

  if (!baseCandles.length) {
    if (!chartLoading && liveCandle) {
      return {
        candles: [
          {
            time: liveCandle.time,
            open: liveCandle.open,
            high: liveCandle.high,
            low: liveCandle.low,
            close: liveCandle.close,
            volume: liveCandle.volume,
          },
        ],
        nextSameBarOverlay: null,
      };
    }
    return { candles: [], nextSameBarOverlay: null };
  }

  const baseFamily = getSourceFamily(baseSource);
  const liveFamily = getSourceFamily(liveSource ?? liveCandle?.source ?? incoming[0]?.source);
  if (baseFamily && liveFamily && baseFamily !== liveFamily) {
    buffer.clear();
    return { candles: baseCandles, nextSameBarOverlay: null };
  }

  const lastHistoricalBar = baseCandles[baseCandles.length - 1]!;
  const lastHistoricalTime = toUnixSeconds(lastHistoricalBar.time);
  const canonTf = normalizeTimeframe(timeframe);

  if (isMarketClosed) {
    buffer.clear();
    return { candles: baseCandles, nextSameBarOverlay: null };
  }

  const activePrevOverlay =
    prevSameBarOverlay && prevSameBarOverlay.time === lastHistoricalTime
      ? prevSameBarOverlay.candle
      : null;

  const promotedFromBuffer = buffer.get(lastHistoricalTime);
  for (const time of buffer.keys()) {
    if (time <= lastHistoricalTime) {
      buffer.delete(time);
    }
  }

  let sameBarOverlay: LiveCandle | null =
    activePrevOverlay ??
    (promotedFromBuffer
      ? {
          symbol,
          timeframe: canonTf,
          time: lastHistoricalTime,
          open: lastHistoricalBar.open,
          high: Math.max(lastHistoricalBar.high, promotedFromBuffer.high),
          low: Math.min(lastHistoricalBar.low, promotedFromBuffer.low),
          close:
            promotedFromBuffer.isClosed || buffer.size > 0
              ? promotedFromBuffer.close
              : lastHistoricalBar.close,
          volume: Math.max(lastHistoricalBar.volume ?? 0, promotedFromBuffer.volume ?? 0),
          isClosed: Boolean(promotedFromBuffer.isClosed),
          timestamp: Date.now(),
          source: (promotedFromBuffer.source ?? liveSource ?? "mt5") as LiveCandle["source"],
        }
      : null);

  for (const candle of incoming) {
    const clean = sanitizeOhlcValues(candle.open, candle.high, candle.low, candle.close);
    if (!clean) continue;
    const candleFamily = getSourceFamily(candle.source);
    if (baseFamily && candleFamily && baseFamily !== candleFamily) continue;
    const liveTime = toUnixSeconds(candle.time);
    if (liveTime > nowSec) continue;
    if (liveTime === lastHistoricalTime) {
      sameBarOverlay = mergeSameBarOverlay(sameBarOverlay, candle, liveTime, clean);
    } else if (liveTime > lastHistoricalTime) {
      for (const [t, b] of buffer.entries()) {
        if (t < liveTime) {
          b.isClosed = true;
        }
      }

      const existing = buffer.get(liveTime);
      const isClosed = Boolean(existing?.isClosed) || Boolean(candle.isClosed);
      const entrySource = candle.source ?? existing?.source ?? liveSource ?? undefined;
      if (existing) {
        buffer.set(liveTime, {
          symbol,
          time: liveTime,
          open: existing.open,
          high: existing.isClosed
            ? existing.high
            : Math.max(existing.high, clean.high, clean.close),
          low: existing.isClosed
            ? existing.low
            : Math.min(existing.low, clean.low, clean.close),
          close: existing.isClosed ? existing.close : clean.close,
          volume: Math.max(existing.volume ?? 0, candle.volume ?? 0),
          ...(entrySource ? { source: entrySource } : {}),
          ...(isClosed ? { isClosed: true } : {}),
        });
      } else {
        buffer.set(liveTime, {
          symbol,
          time: liveTime,
          open: clean.open,
          high: clean.high,
          low: clean.low,
          close: clean.close,
          volume: candle.volume,
          ...(entrySource ? { source: entrySource } : {}),
          ...(isClosed ? { isClosed: true } : {}),
        });
      }
    }
  }

  const nextSameBarOverlay: SameBarOverlayState = sameBarOverlay
    ? { time: lastHistoricalTime, candle: sameBarOverlay }
    : null;

  if (buffer.size === 0) {
    return {
      candles: sameBarOverlay ? applyOverlayToLastBar(baseCandles, sameBarOverlay) : baseCandles,
      nextSameBarOverlay,
    };
  }

  let combined = sameBarOverlay
    ? applyOverlayToLastBar(baseCandles, sameBarOverlay)
    : [...baseCandles];

  const bufferedBars = Array.from(buffer.values()).sort((a, b) => a.time - b.time);
  const fallbackSource = (liveSource ?? baseSource ?? undefined) as LiveCandle["source"] | undefined;
  for (const bar of bufferedBars) {
    const barSource = (bar.source ?? fallbackSource) as LiveCandle["source"] | undefined;
    combined = fillCandleGaps(
      combined,
      barSource
        ? ({ ...bar, source: barSource } as unknown as LiveCandle)
        : (bar as unknown as LiveCandle),
      timeframe,
    );
  }
  return { candles: combined, nextSameBarOverlay };
}

export function resolveEffectiveFreshness(params: {
  rawFreshness: FeedFreshness | null;
  isLiveConnected: boolean;
  isMarketClosed: boolean;
  isReplayActive?: boolean;
}): FeedFreshness {
  const { rawFreshness, isLiveConnected, isMarketClosed, isReplayActive = false } = params;
  if (isReplayActive) {
    return {
      status: "REPLAY",
      vendorTsMs: null,
      serverRxMs: null,
      ageMs: null,
      ageBasis: "none",
    };
  }
  if (isMarketClosed) {
    if (rawFreshness?.status === "MARKET_CLOSED") {
      return rawFreshness;
    }
    return {
      status: "MARKET_CLOSED",
      vendorTsMs: rawFreshness?.vendorTsMs ?? null,
      serverRxMs: rawFreshness?.serverRxMs ?? null,
      ageMs: rawFreshness?.ageMs ?? null,
      ageBasis: rawFreshness?.ageBasis ?? "none",
    };
  }
  if (!isLiveConnected || !rawFreshness) {
    return {
      status: "DISCONNECTED",
      vendorTsMs: null,
      serverRxMs: null,
      ageMs: null,
      ageBasis: "none",
    };
  }
  return rawFreshness;
}

export function useTerminalStreamData({
  symbol,
  timeframe,
  dataSource,
  locale = "vi",
}: UseTerminalStreamDataOptions) {
  const demo = useDemo();
  const exness = useExness();
  const feed = exness ? "exness" : demo ? demo.feed : dataSource;
  const ticker = demo?.snapshot?.quote?.symbol === symbol ? demo.snapshot.quote : null;
  const refreshIntervalMs = exness
    ? 60_000
    : demo
      ? ticker?.open === false
        ? 60_000
        : 5_000
      : timeframe === "m5"
      ? 180_000
      : timeframe === "m15"
        ? 300_000
        : timeframe === "m30"
          ? 600_000
          : 900_000;

  const queryClient = useQueryClient();
  const seriesUrl = canonicalizeSeriesUrl(symbol, timeframe, feed, INITIAL_SERIES_LIMIT);
  const {
    data: seriesData,
    error: chartError,
    loading: chartLoading,
    fetching: chartFetching = false,
    refetch: refetchSeries,
  } = useDeskFetch<DeskSeriesResponse>(
    seriesUrl,
    { refreshIntervalMs, staleTime: SERIES_STALE_TIME_MS },
  );

  const [freshness, setFreshness] = useState<FeedFreshness | null>(null);
  const [uiRxLagMs, setUiRxLagMs] = useState<number | null>(null);
  const sseFreshnessReceivedRef = useRef(false);

  useEffect(() => {
    setFreshness(null);
    setUiRxLagMs(null);
    sseFreshnessReceivedRef.current = false;
  }, [symbol, timeframe, dataSource]);

  useEffect(() => {
    if (!sseFreshnessReceivedRef.current && seriesData?.freshness) {
      setFreshness(seriesData.freshness);
    }
  }, [seriesData?.freshness]);

  const handleStreamCandle = useCallback((candle: LiveCandle) => {
    if (typeof candle.timestamp === "number" && Number.isFinite(candle.timestamp) && candle.timestamp > 0) {
      const uiRxMs = Date.now();
      setUiRxLagMs(Math.max(0, uiRxMs - toUnixMillis(candle.timestamp)));
    }
  }, []);

  const handleStreamFreshness = useCallback((next: FeedFreshness) => {
    sseFreshnessReceivedRef.current = true;
    setFreshness(next);
  }, []);

  const {
    liveCandle: streamCandle,
    batch: liveBatch,
    isConnected: streamConnected,
    source: liveSource,
  } = useCandleStream(
    demo || (exness && !exness.configured) ? "" : symbol,
    timeframe,
    feed,
    handleStreamCandle,
    handleStreamFreshness,
  );

  const isLiveConnected = exness
    ? Boolean(exness.configured && (exness.snapshot?.ws?.connectedTicks || streamConnected))
    : demo
      ? Boolean(ticker && demo.snapshot?.live && !demo.offline)
      : streamConnected;
  // Gate CFD candles use Bid. Overlay only a fresh tick inside the returned
  // bar. Gate supplies the next session boundary and actual volume on refresh.
  const liveCandle = useMemo<LiveCandle | null>(() => {
    if (!demo) return streamCandle;
    const bar = seriesData?.candle?.data?.at(-1);
    const interval = TIMEFRAME_MS[normalizeTimeframe(timeframe)];
    if (!ticker || !isLiveConnected || !bar || !interval || !demo.snapshot) return null;
    const start = toUnixMillis(bar.time ?? bar.timestamp ?? 0);
    if (ticker.at < start || ticker.at >= start + interval) return null;
    const bid = ticker.bid / 10 ** demo.snapshot.spec.digits;
    if (!Number.isFinite(bid)) return null;
    return { symbol, timeframe, time: toUnixSeconds(start), timestamp: ticker.at,
      open: bar.open, high: Math.max(bar.high, bid), low: Math.min(bar.low, bid),
      close: bid, volume: bar.volume ?? 0, isClosed: false, source: "gate" };
  }, [demo, streamCandle, seriesData, ticker, isLiveConnected, symbol, timeframe]);

  const effectiveMarketSource =
    liveSource ??
    seriesData?.source ??
    (dataSource === "propr" && isProprSupportedSymbol(symbol) ? "propr" : dataSource);

  const [marketStatus, setMarketStatus] = useState(() =>
    isSymbolMarketClosed(symbol, Date.now(), effectiveMarketSource),
  );
  useEffect(() => {
    setMarketStatus(isSymbolMarketClosed(symbol, Date.now(), effectiveMarketSource));
    const interval = setInterval(() => {
      setMarketStatus(isSymbolMarketClosed(symbol, Date.now(), effectiveMarketSource));
    }, 30_000);
    return () => clearInterval(interval);
  }, [symbol, effectiveMarketSource]);

  const isLiveFeedActive = Boolean(
    liveCandle &&
      typeof liveCandle.timestamp === "number" &&
      Date.now() - liveCandle.timestamp < 90_000,
  );
  const isHolidayLiveOverride =
    marketStatus.status === "holiday_closed" && isLiveFeedActive;
  const isMarketClosed = ticker ? !ticker.open : marketStatus.isClosed && !isHolidayLiveOverride;
  const marketClosedReason = ticker && !ticker.open
    ? (locale === "en"
        ? demo?.market === "futures"
          ? "Gate Futures session closed"
          : "Gate CFD session closed"
        : demo?.market === "futures"
          ? "Phiên Gate Futures đã đóng"
          : "Phiên Gate CFD đã đóng")
    : locale === "en" ? marketStatus.localeReason.en : marketStatus.localeReason.vi;

  const lastRefetchRef = useRef<number>(0);
  const lastBypassRefetchRef = useRef<number>(0);
  const activeSeriesUrlRef = useRef<string>(seriesUrl);
  activeSeriesUrlRef.current = seriesUrl;

  const triggerSeriesRefetch = useCallback(
    (forceBypassCache = false) => {
      const now = Date.now();
      if (forceBypassCache) {
        if (now - lastBypassRefetchRef.current <= BYPASS_COOLDOWN_MS) return;
        lastBypassRefetchRef.current = now;
        lastRefetchRef.current = now;
        const targetUrl = seriesUrl;
        void coalescedBypassFetch(targetUrl)
          .then((fresh) => {
            if (fresh && activeSeriesUrlRef.current === targetUrl) {
              queryClient.setQueryData([targetUrl], fresh);
            }
          })
          .catch(() => {
            refetchSeries();
          });
        return;
      }

      if (now - lastRefetchRef.current > 5_000) {
        lastRefetchRef.current = now;
        refetchSeries();
      }
    },
    [queryClient, refetchSeries, seriesUrl],
  );

  useEffect(() => {
    let hiddenAt = 0;
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (document.visibilityState === "visible") {
        const wasHiddenLong = hiddenAt > 0 && Date.now() - hiddenAt > 15_000;
        triggerSeriesRefetch(wasHiddenLong);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [triggerSeriesRefetch]);

  const [prependedCandles, setPrependedCandles] = useState<Candle[]>([]);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const exhaustedBeforeSecRef = useRef<number | null>(null);
  const prependedCountRef = useRef<number>(0);
  const reachedCapRef = useRef<boolean>(false);
  const consecutiveOlderFailuresRef = useRef<number>(0);

  useEffect(() => {
    setPrependedCandles([]);
    exhaustedBeforeSecRef.current = null;
    prependedCountRef.current = 0;
    reachedCapRef.current = false;
    consecutiveOlderFailuresRef.current = 0;
  }, [symbol, timeframe, dataSource]);

  const handleLoadOlderCandles = useCallback(
    async (earliestTimeSec: number) => {
      if (isLoadingOlder || reachedCapRef.current || prependedCountRef.current >= MAX_PREPENDED_BARS) {
        return;
      }
      if (
        exhaustedBeforeSecRef.current !== null &&
        earliestTimeSec <= exhaustedBeforeSecRef.current
      ) {
        return;
      }
      setIsLoadingOlder(true);
      try {
        const beforeTs = toUnixMillis(earliestTimeSec);
        const remaining = MAX_PREPENDED_BARS - prependedCountRef.current;
        const reqLimit = Math.min(OLDER_PAGE_LIMIT, Math.max(20, remaining));
        const res = await fetch(
          `/api/desk/series?symbol=${symbol}&tf=${timeframe}&beforeTs=${beforeTs}&limit=${reqLimit}&candlesOnly=1&source=${feed}`,
        );
        if (!res.ok) {
          consecutiveOlderFailuresRef.current += 1;
          if (res.status === 400 || consecutiveOlderFailuresRef.current >= 3) {
            exhaustedBeforeSecRef.current = earliestTimeSec;
          }
          return;
        }
        consecutiveOlderFailuresRef.current = 0;
        const json: unknown = await res.json();
        const jsonSource =
          json && typeof json === "object" && "source" in json && typeof json.source === "string"
            ? json.source
            : null;
        const baseFamily = getSourceFamily(seriesData?.source);
        const pageFamily = getSourceFamily(jsonSource);
        if (baseFamily && pageFamily && baseFamily !== pageFamily) {
          exhaustedBeforeSecRef.current = earliestTimeSec;
          return;
        }
        let incomingRaw: unknown[] | undefined;
        if (json && typeof json === "object" && "candle" in json) {
          const candle = json.candle;
          if (
            candle &&
            typeof candle === "object" &&
            "data" in candle &&
            Array.isArray(candle.data)
          ) {
            incomingRaw = candle.data;
          }
        }
        if (incomingRaw && incomingRaw.length > 0) {
          const incoming: Candle[] = [];
          for (const d of incomingRaw) {
            if (
              d &&
              typeof d === "object" &&
              "time" in d &&
              typeof d.time === "number" &&
              Number.isFinite(d.time) &&
              d.time > 0 &&
              "open" in d &&
              typeof d.open === "number" &&
              Number.isFinite(d.open) &&
              "high" in d &&
              typeof d.high === "number" &&
              Number.isFinite(d.high) &&
              "low" in d &&
              typeof d.low === "number" &&
              Number.isFinite(d.low) &&
              "close" in d &&
              typeof d.close === "number" &&
              Number.isFinite(d.close)
            ) {
              const clean = sanitizeOhlcValues(d.open, d.high, d.low, d.close);
              if (!clean) continue;
              const timeSec = toUnixSeconds(d.time);
              const vol =
                "volume" in d && typeof d.volume === "number" && Number.isFinite(d.volume)
                  ? d.volume
                  : undefined;
              incoming.push({
                time: timeSec,
                open: clean.open,
                high: clean.high,
                low: clean.low,
                close: clean.close,
                ...(vol !== undefined ? { volume: vol } : {}),
              });
            }
          }

          if (incoming.length > 0 && incoming.some((c) => c.time < earliestTimeSec)) {
            exhaustedBeforeSecRef.current = null;
            setPrependedCandles((prev) => {
              const { merged, reachedCap } = mergePrependedCandles(prev, incoming, MAX_PREPENDED_BARS);
              prependedCountRef.current = merged.length;
              reachedCapRef.current = reachedCap;
              return merged;
            });
          } else {
            exhaustedBeforeSecRef.current = earliestTimeSec;
          }
        } else {
          exhaustedBeforeSecRef.current = earliestTimeSec;
        }
      } catch {
        consecutiveOlderFailuresRef.current += 1;
        if (consecutiveOlderFailuresRef.current >= 3) {
          exhaustedBeforeSecRef.current = earliestTimeSec;
        }
      } finally {
        setIsLoadingOlder(false);
      }
    },
    [symbol, timeframe, feed, isLoadingOlder, seriesData?.source],
  );

  const baseCandles = useMemo((): Candle[] => {
    const seriesCandles = seriesData?.candle?.data;
    if (!seriesCandles && prependedCandles.length === 0) return [];
    const rawList = [...prependedCandles, ...(seriesCandles || [])];
    return normalizeBaseCandles(
      rawList,
      timeframe,
      symbol,
      undefined,
      seriesData?.source ?? dataSource,
    );
  }, [seriesData?.candle?.data, seriesData?.source, dataSource, prependedCandles, timeframe, symbol]);

  const liveStreamBufferRef = useRef<Map<number, BufferedLiveCandle>>(new Map());
  const sameBarOverlayRef = useRef<SameBarOverlayState>(null);
  const prevLiveFamilyRef = useRef<"mt5" | "gate" | "propr" | null>(null);
  const liveSourceFamily = getSourceFamily(liveSource);

  useEffect(() => {
    liveStreamBufferRef.current.clear();
    sameBarOverlayRef.current = null;
    prevLiveFamilyRef.current = null;
  }, [symbol, timeframe, dataSource]);

  useEffect(() => {
    if (!liveSourceFamily) return;
    if (prevLiveFamilyRef.current && prevLiveFamilyRef.current !== liveSourceFamily) {
      liveStreamBufferRef.current.clear();
      sameBarOverlayRef.current = null;
    }
    prevLiveFamilyRef.current = liveSourceFamily;
    const seriesFamily = getSourceFamily(seriesData?.source);
    if (seriesFamily && seriesFamily !== liveSourceFamily) {
      triggerSeriesRefetch(true);
    }
  }, [liveSourceFamily, seriesData?.source, triggerSeriesRefetch]);

  const candles = useMemo((): Candle[] => {
    const incoming =
      liveBatch && liveBatch.length > 0
        ? liveBatch
        : liveCandle
          ? [liveCandle]
          : [];
    const result = reconcileLiveStreamCandles({
      baseCandles,
      incoming,
      buffer: liveStreamBufferRef.current,
      prevSameBarOverlay: sameBarOverlayRef.current,
      timeframe,
      symbol,
      isMarketClosed,
      chartLoading,
      liveCandle,
      liveSource,
      baseSource: seriesData?.source ?? null,
    });
    sameBarOverlayRef.current = result.nextSameBarOverlay;
    return result.candles;
  }, [baseCandles, liveCandle, liveBatch, timeframe, symbol, isMarketClosed, chartLoading, liveSource, seriesData?.source]);

  useEffect(() => {
    if (isMarketClosed || !liveCandle || !baseCandles.length) return;
    const lastHistoricalBar = baseCandles[baseCandles.length - 1]!;
    const lastHistoricalTime = toUnixSeconds(lastHistoricalBar.time);
    const liveTime = toUnixSeconds(liveCandle.time);

    const tfMs =
      TIMEFRAME_MS[normalizeTimeframe(timeframe)] || 15 * 60 * 1000;
    const tfSec = Math.floor(tfMs / 1000);

    const nowSec = Math.floor(Date.now() / 1000);
    const isUnseededRolloverBar =
      liveTime - lastHistoricalTime >= tfSec &&
      nowSec - liveTime >= 5 &&
      liveCandle.open === liveCandle.high &&
      liveCandle.high === liveCandle.low &&
      liveCandle.low === liveCandle.close;

    // Propr streams mark prices. Fetch the completed candle's traded volume on rollover.
    const proprRollover = getSourceFamily(liveCandle.source ?? liveSource) === "propr" &&
      liveTime > lastHistoricalTime;
    if (proprRollover || liveTime - lastHistoricalTime > tfSec * 1.5 || isUnseededRolloverBar) {
      triggerSeriesRefetch(true);
    }
  }, [liveCandle, liveSource, baseCandles, timeframe, triggerSeriesRefetch, isMarketClosed]);

  const effectiveFreshness = useMemo(
    () =>
      resolveEffectiveFreshness({
        rawFreshness: freshness,
        isLiveConnected,
        isMarketClosed,
      }),
    [freshness, isLiveConnected, isMarketClosed],
  );
  const effectiveUiRxLagMs = isLiveConnected && !isMarketClosed ? (demo?.snapshot && ticker ? Math.max(0, demo.snapshot.now - ticker.at) : uiRxLagMs) : null;

  return {
    candles,
    chartError,
    chartLoading,
    chartFetching,
    refetchSeries,
    seriesData,
    liveCandle,
    isLiveConnected,
    liveSource,
    effectiveMarketSource,
    isMarketClosed,
    marketClosedReason,
    marketStatusKind: marketStatus.status,
    isHolidayLiveOverride,
    isLiveFeedActive,
    freshness: effectiveFreshness,
    uiRxLagMs: effectiveUiRxLagMs,
    handleLoadOlderCandles,
    isLoadingOlder,
  };
}
