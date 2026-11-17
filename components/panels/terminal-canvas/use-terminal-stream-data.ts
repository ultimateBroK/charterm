import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSeriesResponse } from "@/lib/desk";
import type { TradingCandle } from "@/lib/charts/types";
import { sanitizeOhlcValues, toUnixSeconds, toUnixMillis } from "@/lib/forex/candle";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { isSymbolMarketClosed } from "@/lib/forex/market-schedule";
import {
  fillCandleGaps,
  isCanonicalSessionBar,
  normalizeTimeframe,
  TIMEFRAME_MS,
  type LiveCandle,
} from "@/lib/forex/candle-aggregator";
import type { ForexDataSource } from "@/lib/forex/data-source";

export interface UseTerminalStreamDataOptions {
  symbol: string;
  timeframe: string;
  dataSource: ForexDataSource;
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
    open: prev ? prev.open : clean.open,
    high: prev ? Math.max(prev.high, clean.high, clean.close) : clean.high,
    low: prev ? Math.min(prev.low, clean.low, clean.close) : clean.low,
    close: clean.close,
    volume: Math.max(prev?.volume ?? 0, candle.volume ?? 0),
  };
}

function applyOverlayToLastBar(candles: TradingCandle[], overlay: LiveCandle): TradingCandle[] {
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

export function useTerminalStreamData({
  symbol,
  timeframe,
  dataSource,
}: UseTerminalStreamDataOptions) {
  const refreshIntervalMs =
    timeframe === "m5"
      ? 180_000
      : timeframe === "m15"
        ? 300_000
        : timeframe === "m30"
          ? 600_000
          : 900_000;

  const queryClient = useQueryClient();
  const seriesUrl = `/api/desk/series?symbol=${symbol}&timeframe=${timeframe}&source=${dataSource}`;
  const {
    data: seriesData,
    loading: chartLoading,
    refetch: refetchSeries,
  } = useDeskFetch<DeskSeriesResponse>(
    seriesUrl,
    { refreshIntervalMs },
  );

  const {
    liveCandle,
    batch: liveBatch,
    isConnected: isLiveConnected,
    source: liveSource,
  } = useCandleStream(symbol, timeframe, dataSource);

  const [marketStatus, setMarketStatus] = useState(() =>
    isSymbolMarketClosed(symbol),
  );
  useEffect(() => {
    setMarketStatus(isSymbolMarketClosed(symbol));
    const interval = setInterval(() => {
      setMarketStatus(isSymbolMarketClosed(symbol));
    }, 30_000);
    return () => clearInterval(interval);
  }, [symbol]);

  const isMarketClosed = marketStatus.isClosed;
  const marketClosedReason = marketStatus.reason;

  const lastRefetchRef = useRef<number>(0);
  const lastBypassRefetchRef = useRef<number>(0);
  const activeSeriesUrlRef = useRef<string>(seriesUrl);
  activeSeriesUrlRef.current = seriesUrl;

  const triggerSeriesRefetch = useCallback(
    (forceBypassCache = false) => {
      const now = Date.now();
      if (forceBypassCache) {
        if (now - lastBypassRefetchRef.current <= 15_000) return;
        lastBypassRefetchRef.current = now;
        lastRefetchRef.current = now;
        const targetUrl = seriesUrl;
        void fetch(`${targetUrl}&bypassCache=true`)
          .then((res) => (res.ok ? (res.json() as Promise<DeskSeriesResponse>) : null))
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

  const MAX_PREPENDED_BARS = 3000;
  const [prependedCandles, setPrependedCandles] = useState<TradingCandle[]>([]);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  useEffect(() => {
    setPrependedCandles([]);
  }, [symbol, timeframe, dataSource]);

  const handleLoadOlderCandles = useCallback(
    async (earliestTimeSec: number) => {
      if (isLoadingOlder) return;
      setIsLoadingOlder(true);
      try {
        const beforeTs = toUnixMillis(earliestTimeSec);
        const res = await fetch(
          `/api/desk/series?symbol=${symbol}&tf=${timeframe}&beforeTs=${beforeTs}&limit=500&source=${dataSource}`,
        );
        if (!res.ok) return;
        const json: unknown = await res.json();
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
          const incoming: TradingCandle[] = [];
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
              incoming.push({
                time: timeSec,
                open: clean.open,
                high: clean.high,
                low: clean.low,
                close: clean.close,
              });
            }
          }

          if (incoming.length > 0) {
            setPrependedCandles((prev) => {
              const existingTimes = new Set(prev.map((c) => c.time));
              const fresh = incoming.filter((c) => !existingTimes.has(c.time));
              const merged = [...fresh, ...prev].sort((a, b) => a.time - b.time);
              return merged.length > MAX_PREPENDED_BARS
                ? merged.slice(merged.length - MAX_PREPENDED_BARS)
                : merged;
            });
          }
        }
      } catch {
        // Silent catch for background history pagination
      } finally {
        setIsLoadingOlder(false);
      }
    },
    [symbol, timeframe, dataSource, isLoadingOlder],
  );

  const baseCandles = useMemo((): TradingCandle[] => {
    const seriesCandles = seriesData?.candle?.data;
    if (!seriesCandles && prependedCandles.length === 0) return [];

    const nowSec = Math.floor(Date.now() / 1000) + 60;
    const rawList = [...prependedCandles, ...(seriesCandles || [])];
    const map = new Map<number, TradingCandle>();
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
        });
      }
    }
    const sorted = Array.from(map.values()).sort((a, b) => a.time - b.time);
    const canonTf = normalizeTimeframe(timeframe);
    const stepSec = Math.floor((TIMEFRAME_MS[canonTf] ?? 60_000) / 1000);
    const minThresholdSec = Math.floor(stepSec * 0.70);
    const dedupedByStep: TradingCandle[] = [];
    for (const c of sorted) {
      if (dedupedByStep.length === 0) {
        dedupedByStep.push(c);
        continue;
      }
      const prev = dedupedByStep[dedupedByStep.length - 1]!;
      if (c.time - prev.time >= minThresholdSec) {
        dedupedByStep.push(c);
      } else if (canonTf === "h4" || canonTf === "d1") {
        const prevCanonical = isCanonicalSessionBar(prev.time * 1000, canonTf, symbol);
        const currCanonical = isCanonicalSessionBar(c.time * 1000, canonTf, symbol);
        if (!prevCanonical && currCanonical) {
          dedupedByStep[dedupedByStep.length - 1] = c;
        }
      }
    }
    return dedupedByStep;
  }, [seriesData?.candle?.data, prependedCandles, timeframe, symbol]);

  type BufferedLiveCandle = TradingCandle & { symbol?: string; isClosed?: boolean };
  const liveStreamBufferRef = useRef<Map<number, BufferedLiveCandle>>(new Map());

  useEffect(() => {
    liveStreamBufferRef.current.clear();
  }, [symbol, timeframe, dataSource]);

  const candles = useMemo((): TradingCandle[] => {
    if (!baseCandles.length) {
      if (!chartLoading && liveCandle) {
        return [
          {
            time: liveCandle.time,
            open: liveCandle.open,
            high: liveCandle.high,
            low: liveCandle.low,
            close: liveCandle.close,
          },
        ];
      }
      return [];
    }

    const lastHistoricalBar = baseCandles[baseCandles.length - 1]!;
    const lastHistoricalTime = toUnixSeconds(lastHistoricalBar.time);
    const canonTf = normalizeTimeframe(timeframe);
    const stepMs = TIMEFRAME_MS[canonTf] ?? 60_000;
    const stepSec = Math.max(1, Math.floor(stepMs / 1000));

    const buffer = liveStreamBufferRef.current;

    if (isMarketClosed) {
      buffer.clear();
      return baseCandles;
    }

    for (const time of buffer.keys()) {
      if (time <= lastHistoricalTime) {
        buffer.delete(time);
      }
    }

    const incoming =
      liveBatch && liveBatch.length > 0
        ? liveBatch
        : liveCandle
          ? [liveCandle]
          : [];
    const nowSec = Math.floor(Date.now() / 1000) + 60;
    let sameBarOverlay: LiveCandle | null = null;
    for (const candle of incoming) {
      const clean = sanitizeOhlcValues(candle.open, candle.high, candle.low, candle.close);
      if (!clean) continue;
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
            ...(isClosed ? { isClosed: true } : {}),
          });
        } else {
          // Anchor new forming bar's open to the previous bar's close when consecutive (within 1.5 steps)
          let prevClose: number | null = null;
          let latestPriorTime = lastHistoricalTime;
          let latestPriorClose = sameBarOverlay ? sameBarOverlay.close : lastHistoricalBar.close;
          for (const [t, b] of buffer.entries()) {
            if (t < liveTime && t > latestPriorTime) {
              latestPriorTime = t;
              latestPriorClose = b.close;
            }
          }
          if (liveTime - latestPriorTime <= stepSec * 1.5 && latestPriorClose > 0) {
            prevClose = latestPriorClose;
          }
          const initialOpen = prevClose ?? clean.open;
          buffer.set(liveTime, {
            symbol,
            time: liveTime,
            open: initialOpen,
            high: Math.max(initialOpen, clean.high, clean.close),
            low: Math.min(initialOpen, clean.low, clean.close),
            close: clean.close,
            volume: candle.volume,
            ...(isClosed ? { isClosed: true } : {}),
          });
        }
      }
    }
    // Fast-path: When there are no new forward bars in buffer, avoid multi-pass allocations
    if (buffer.size === 0) {
      return sameBarOverlay ? applyOverlayToLastBar(baseCandles, sameBarOverlay) : baseCandles;
    }

    let combined = sameBarOverlay
      ? applyOverlayToLastBar(baseCandles, sameBarOverlay)
      : [...baseCandles];

    const bufferedBars = Array.from(buffer.values()).sort((a, b) => a.time - b.time);
    for (const bar of bufferedBars) {
      combined = fillCandleGaps(
        combined,
        bar as unknown as LiveCandle,
        timeframe,
      );
    }
    return combined;
  }, [baseCandles, liveCandle, liveBatch, timeframe, symbol, isMarketClosed]);

  useEffect(() => {
    if (isMarketClosed || !liveCandle || !baseCandles.length) return;
    const lastHistoricalBar = baseCandles[baseCandles.length - 1]!;
    const lastHistoricalTime = toUnixSeconds(lastHistoricalBar.time);
    const liveTime = toUnixSeconds(liveCandle.time);

    const tfMs =
      TIMEFRAME_MS[normalizeTimeframe(timeframe)] || 15 * 60 * 1000;
    const tfSec = Math.floor(tfMs / 1000);

    if (liveTime - lastHistoricalTime > tfSec * 1.5) {
      triggerSeriesRefetch(true);
    }
  }, [liveCandle, baseCandles, timeframe, triggerSeriesRefetch, isMarketClosed]);

  return {
    candles,
    chartLoading,
    refetchSeries,
    seriesData,
    liveCandle,
    isLiveConnected,
    liveSource,
    isMarketClosed,
    marketClosedReason,
    handleLoadOlderCandles,
    isLoadingOlder,
  };
}
