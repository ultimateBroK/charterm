"use client";

import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import { useMemo } from "react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSeriesResponse } from "@/lib/desk";
import { toUnixSeconds } from "@/lib/forex/candle";
import type { MtfBarInput } from "@/lib/forex/indicators/suite/dashboard/mtf-dashboard";

export type MtfAnchorBars = {
  m1Bars?: MtfBarInput[];
  m5Bars?: MtfBarInput[];
  h1Bars?: MtfBarInput[];
  h4Bars?: MtfBarInput[];
  htfBars?: MtfBarInput[];
};

function buildAnchorUrl(symbol: string, timeframe: string, dataSource: string, limit: number): string {
  return `/api/desk/series?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}&source=${encodeURIComponent(dataSource)}&candlesOnly=1&limit=${limit}`;
}

/**
 * Fetches canonical multi-timeframe anchor bars (`m1`, `m5`, `h1`, `h4`, `d1`)
 * keyed solely by `(symbol, dataSource)` so MTF Matrix stays synchronized
 * regardless of which chart timeframe is currently open.
 */
export function useMtfAnchorBars({
  symbol,
  dataSource,
  enabled,
  htfEnabled = false,
}: {
  symbol: string;
  dataSource: string;
  enabled: boolean;
  htfEnabled?: boolean;
}): MtfAnchorBars {
  const demo = useDemo();
  const exness = useExness();
  const feed = exness ? "exness" : demo ? "gate-tradfi" : dataSource;
  const mtfFetchOpts = {
    enabled: Boolean(enabled && symbol),
    staleTime: 60_000,
    refreshIntervalMs: 120_000,
  };
  const d1FetchOpts = {
    enabled: Boolean((enabled || htfEnabled) && symbol),
    staleTime: 60_000,
    refreshIntervalMs: 120_000,
  };

  const m1Res = useDeskFetch<DeskSeriesResponse>(
    enabled ? buildAnchorUrl(symbol, "m1", feed, 500) : null,
    mtfFetchOpts,
  );
  const m5Res = useDeskFetch<DeskSeriesResponse>(
    enabled ? buildAnchorUrl(symbol, "m5", feed, 500) : null,
    mtfFetchOpts,
  );
  const h1Res = useDeskFetch<DeskSeriesResponse>(
    enabled ? buildAnchorUrl(symbol, "h1", feed, 400) : null,
    mtfFetchOpts,
  );
  const h4Res = useDeskFetch<DeskSeriesResponse>(
    enabled ? buildAnchorUrl(symbol, "h4", feed, 300) : null,
    mtfFetchOpts,
  );
  const d1Res = useDeskFetch<DeskSeriesResponse>(
    enabled || htfEnabled ? buildAnchorUrl(symbol, "d1", feed, 400) : null,
    d1FetchOpts,
  );

  const m1Bars = m1Res.data?.candle?.data;
  const m5Bars = m5Res.data?.candle?.data;
  const h1Bars = h1Res.data?.candle?.data;
  const h4Bars = h4Res.data?.candle?.data;
  const htfBars = d1Res.data?.candle?.data;

  return useMemo(
    () => ({
      m1Bars,
      m5Bars,
      h1Bars,
      h4Bars,
      htfBars,
    }),
    [m1Bars, m5Bars, h1Bars, h4Bars, htfBars],
  );
}

function patchAnchorTail(
  bars: MtfBarInput[],
  last: MtfBarInput,
  liveClose: number,
): MtfBarInput[] {
  if (
    last.close === liveClose &&
    last.high >= liveClose &&
    last.low <= liveClose
  ) {
    return bars;
  }
  const copy = bars.slice();
  copy[copy.length - 1] = {
    ...last,
    high: Math.max(last.high, liveClose),
    low: Math.min(last.low, liveClose),
    close: liveClose,
  };
  return copy;
}

/**
 * Patches an anchor bar series with the latest live chart candle close/extremes
 * (pure copy of the tail bar or appended bucket) so all 10 MTF tiles share the
 * exact same real-time price.
 */
export function syncAnchorWithLiveBar(
  bars: MtfBarInput[] | undefined,
  latestBar: { time: number; open: number; high: number; low: number; close: number } | undefined,
  bucketSec: number,
  chartBucketSec?: number,
): MtfBarInput[] | undefined {
  if (!bars || bars.length === 0 || !latestBar) return bars;
  const latestSec = toUnixSeconds(latestBar.time);
  const last = bars[bars.length - 1]!;
  const rawLastTime = last.time ?? (last.timestamp ? Math.floor(last.timestamp / 1000) : 0);
  const lastSec = toUnixSeconds(rawLastTime);
  if (lastSec <= 0) return bars;

  // When viewing a higher-timeframe chart (e.g. H1/H4/D1), latestBar.time is the
  // start of the active HTF candle, so lower-TF anchor bars inside [latestSec, latestSec + chartBucketSec)
  // still share latestBar.close as the freshest real-time tick.
  if (latestSec < lastSec) {
    const withinActiveHtfBar =
      typeof chartBucketSec === "number" &&
      chartBucketSec > bucketSec &&
      lastSec < latestSec + chartBucketSec;
    return withinActiveHtfBar ? patchAnchorTail(bars, last, latestBar.close) : bars;
  }

  const bucketStart = Math.floor(latestSec / bucketSec) * bucketSec;
  const lastBucket = Math.floor(lastSec / bucketSec) * bucketSec;

  if (bucketStart === lastBucket) {
    return patchAnchorTail(bars, last, latestBar.close);
  }

  // Only synthesize a single current forming bucket; if gap is large, keep anchor bars intact.
  if (bucketStart > lastBucket && bucketStart - lastBucket <= bucketSec * 4) {
    return [
      ...bars,
      {
        time: bucketStart,
        open: last.close,
        high: Math.max(last.close, latestBar.close),
        low: Math.min(last.close, latestBar.close),
        close: latestBar.close,
      },
    ];
  }

  return bars;
}
