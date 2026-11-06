import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSeriesResponse } from "@/lib/desk";
import type { TradingCandle } from "@/components/charts/trading-chart";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { isSymbolMarketClosed } from "@/lib/forex/market-schedule";
import {
  fillCandleGaps,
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

  const {
    data: seriesData,
    loading: chartLoading,
    refetch: refetchSeries,
  } = useDeskFetch<DeskSeriesResponse>(
    `/api/desk/series?symbol=${symbol}&timeframe=${timeframe}&source=${dataSource}`,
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
  const triggerSeriesRefetch = useCallback(() => {
    const now = Date.now();
    if (now - lastRefetchRef.current > 5_000) {
      lastRefetchRef.current = now;
      refetchSeries();
    }
  }, [refetchSeries]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        triggerSeriesRefetch();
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
        const beforeTs =
          earliestTimeSec > 1e11 ? earliestTimeSec : earliestTimeSec * 1000;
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
              const timeSec =
                d.time > 1e11 ? Math.floor(d.time / 1000) : Math.floor(d.time);
              incoming.push({
                time: timeSec,
                open: d.open,
                high: d.high,
                low: d.low,
                close: d.close,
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
        d.time > 0 &&
        typeof d.open === "number" &&
        Number.isFinite(d.open) &&
        typeof d.close === "number" &&
        Number.isFinite(d.close)
      ) {
        const timeSec =
          d.time > 1e11 ? Math.floor(d.time / 1000) : Math.floor(d.time);
        if (timeSec > nowSec) {
          continue;
        }
        map.set(timeSec, {
          time: timeSec,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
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
      } else {
        if (canonTf === "h4") {
          const prevCanonical = new Date(prev.time * 1000).getUTCHours() % 4 === 1;
          const currCanonical = new Date(c.time * 1000).getUTCHours() % 4 === 1;
          if (!prevCanonical && currCanonical) {
            dedupedByStep[dedupedByStep.length - 1] = c;
          }
        } else if (canonTf === "d1") {
          const prevCanonical = new Date(prev.time * 1000).getUTCHours() === 21;
          const currCanonical = new Date(c.time * 1000).getUTCHours() === 21;
          if (!prevCanonical && currCanonical) {
            dedupedByStep[dedupedByStep.length - 1] = c;
          }
        }
      }
    }
    return dedupedByStep;
  }, [seriesData?.candle?.data, prependedCandles, timeframe]);

  const liveStreamBufferRef = useRef<Map<number, TradingCandle>>(new Map());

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
    const lastHistoricalTime =
      lastHistoricalBar.time > 1e11
        ? Math.floor(lastHistoricalBar.time / 1000)
        : Math.floor(lastHistoricalBar.time);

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
    for (const candle of incoming) {
      const liveTime =
        candle.time > 1e11
          ? Math.floor(candle.time / 1000)
          : Math.floor(candle.time);
      if (liveTime > nowSec) continue;
      if (liveTime > lastHistoricalTime) {
        for (const [t, b] of buffer.entries()) {
          if (t < liveTime) {
            (b as any).isClosed = true;
          }
        }

        const existing = buffer.get(liveTime);
        const isClosed =
          (existing as any)?.isClosed || Boolean(candle.isClosed);
        if (existing) {
          buffer.set(liveTime, {
            time: liveTime,
            open: existing.open,
            high: (existing as any).isClosed
              ? existing.high
              : Math.max(existing.high, candle.high, candle.close),
            low: (existing as any).isClosed
              ? existing.low
              : Math.min(existing.low, candle.low, candle.close),
            close: (existing as any).isClosed ? existing.close : candle.close,
            volume: Math.max(existing.volume ?? 0, candle.volume ?? 0),
            ...(isClosed ? { isClosed: true } : {}),
          });
        } else {
          buffer.set(liveTime, {
            time: liveTime,
            open: candle.open,
            high: candle.high,
            low: candle.low,
            close: candle.close,
            volume: candle.volume,
            ...(isClosed ? { isClosed: true } : {}),
          });
        }
      }
    }
    // Fast-path: When there are no new forward bars in buffer, avoid multi-pass allocations
    if (buffer.size === 0) {
      if (incoming.length > 0) {
        const lastIncoming = incoming[incoming.length - 1]!;
        const liveTime =
          lastIncoming.time > 1e11
            ? Math.floor(lastIncoming.time / 1000)
            : Math.floor(lastIncoming.time);
        if (liveTime === lastHistoricalTime) {
          const lastIdx = baseCandles.length - 1;
          const cur = baseCandles[lastIdx]!;
          const updatedLast: TradingCandle = {
            ...cur,
            high: Math.max(cur.high, lastIncoming.high, lastIncoming.close),
            low: Math.min(cur.low, lastIncoming.low, lastIncoming.close),
            close: lastIncoming.close,
            volume: Math.max(cur.volume ?? 0, lastIncoming.volume ?? 0),
          };
          const next = baseCandles.slice();
          next[lastIdx] = updatedLast;
          return next;
        }
      }
      return baseCandles;
    }

    let combined = [...baseCandles];
    if (incoming.length > 0 && combined.length > 0) {
      const lastIncoming = incoming[incoming.length - 1]!;
      const liveTime =
        lastIncoming.time > 1e11
          ? Math.floor(lastIncoming.time / 1000)
          : Math.floor(lastIncoming.time);
      if (liveTime === lastHistoricalTime) {
        const lastIdx = combined.length - 1;
        const cur = combined[lastIdx]!;
        combined[lastIdx] = {
          ...cur,
          high: Math.max(cur.high, lastIncoming.high, lastIncoming.close),
          low: Math.min(cur.low, lastIncoming.low, lastIncoming.close),
          close: lastIncoming.close,
          volume: Math.max(cur.volume ?? 0, lastIncoming.volume ?? 0),
        };
      }
    }

    const bufferedBars = (
      Array.from(buffer.values()) as TradingCandle[]
    ).sort((a, b) => a.time - b.time);
    for (const bar of bufferedBars) {
      combined = fillCandleGaps(
        combined,
        bar as unknown as LiveCandle,
        timeframe,
      );
    }
    return combined;
  }, [baseCandles, liveCandle, liveBatch, timeframe, isMarketClosed]);

  useEffect(() => {
    if (isMarketClosed || !liveCandle || !baseCandles.length) return;
    const lastHistoricalBar = baseCandles[baseCandles.length - 1]!;
    const lastHistoricalTime =
      lastHistoricalBar.time > 1e11
        ? Math.floor(lastHistoricalBar.time / 1000)
        : Math.floor(lastHistoricalBar.time);
    const liveTime =
      liveCandle.time > 1e11
        ? Math.floor(liveCandle.time / 1000)
        : Math.floor(liveCandle.time);

    const tfMs =
      TIMEFRAME_MS[normalizeTimeframe(timeframe)] || 15 * 60 * 1000;
    const tfSec = Math.floor(tfMs / 1000);

    if (liveTime - lastHistoricalTime > tfSec * 2) {
      triggerSeriesRefetch();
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
