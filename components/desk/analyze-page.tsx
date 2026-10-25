"use client";

import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ClockIcon,
  Maximize2Icon,
  Minimize2Icon,
  MessageSquareIcon,
  MoonIcon,
  RefreshCwIcon,
} from "lucide-react";

import type {
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
} from "@/components/charts/trading-chart";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { useCandleCountdown } from "@/lib/forex/use-candle-countdown";
import { fillCandleGaps, type LiveCandle } from "@/lib/forex/candle-aggregator";
import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";

const LazyTradingChart = lazy(() =>
  import("@/components/charts/trading-chart").then((m) => ({
    default: m.TradingChart,
  })),
);

function TradingChart(props: React.ComponentProps<typeof LazyTradingChart>) {
  return (
    <Suspense fallback={<DeskLoadingState className="h-[460px]" />}>
      <LazyTradingChart {...props} />
    </Suspense>
  );
}
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSeriesResponse } from "@/lib/desk";
import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
} from "@/lib/desk/defaults";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { DEFAULT_FOREX_DATA_SOURCE } from "@/lib/forex/data-source";
import { useI18n, localizeError } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { AnalysisDetail } from "./analysis-detail";
import { AnalyzeHero } from "./analyze-hero";
import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import {
  DEFAULT_INDICATORS,
  loadIndicatorPrefs,
  saveIndicatorPrefs,
  type IndicatorVisibility,
} from "@/lib/desk/indicator-profiles";
import {
  buildCleanBands,
  buildCleanLines,
  buildCleanBoxes,
  buildCleanLevels,
  buildCleanMarkers,
  buildCleanPolylines,
  buildCleanSegments,
} from "@/lib/desk/chart-cleaner";
import { IndicatorToggles } from "./indicator-toggles";
import { TimeframeBar } from "./timeframe-bar";
import { AdhdPerformanceHud } from "./adhd-hud";
import { PageHeader } from "./page-header";
import { PairPicker } from "./pair-picker";
import { ChartMarketStatusBadge } from "@/components/charts/chart-market-status-badge";

const PREF_KEY = "desk:analyze";
const LAB_SETTINGS_KEY = "chat-lab:settings";

function readDataSource(): string {
  if (typeof window === "undefined") return DEFAULT_FOREX_DATA_SOURCE;
  try {
    const raw = localStorage.getItem(LAB_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { dataSource?: string };
      if (parsed.dataSource === "gate") {
        return parsed.dataSource;
      }
    }
  } catch { /* ignore */ }
  return DEFAULT_FOREX_DATA_SOURCE;
}

export function AnalyzePage() {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );

  const [symbol, setSymbol] = useState(
    searchParams.get("symbol")?.toUpperCase() || DEFAULT_ANALYZE_SYMBOL,
  );
  const [timeframe, setTimeframe] = useState(
    searchParams.get("tf")?.toLowerCase() || DEFAULT_ANALYZE_TF,
  );
  const [dataSource, setDataSource] = useState<string>(DEFAULT_FOREX_DATA_SOURCE);
  const [indicators, setIndicators] =
    useState<IndicatorVisibility>(DEFAULT_INDICATORS);
  const [prefsReady, setPrefsReady] = useState(false);

  // Fullscreen state & Portal height
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsHeight, setFsHeight] = useState(650);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setIndicators(loadIndicatorPrefs());
    setDataSource(readDataSource());
    setPrefsReady(true);
  }, []);

  useEffect(() => {
    const qs = searchParams.get("symbol");
    const tf = searchParams.get("tf");
    if (qs) setSymbol(qs.toUpperCase());
    if (tf) setTimeframe(tf.toLowerCase());
  }, [searchParams]);

  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ symbol, timeframe }));
    } catch {
      /* ignore */
    }
  }, [symbol, timeframe]);

  useEffect(() => {
    if (!prefsReady) return;
    saveIndicatorPrefs(indicators);
  }, [indicators, prefsReady]);

  // Fullscreen resize & ESC key handler
  useEffect(() => {
    if (!isFullscreen) return;

    const updateFsHeight = () => {
      setFsHeight(Math.max(350, window.innerHeight - 85));
    };

    updateFsHeight();
    window.addEventListener("resize", updateFsHeight);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("resize", updateFsHeight);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isFullscreen]);

  const syncUrl = useCallback(
    (s: string, tf: string) => {
      navigate({
        to: ".",
        search: (prev: any) => ({ ...prev, symbol: s, tf }),
        replace: true,
      });
    },
    [navigate],
  );

  const handleTimeframeChange = useCallback(
    (newTf: string) => {
      setTimeframe(newTf);
      syncUrl(symbol, newTf);
    },
    [symbol, syncUrl],
  );
  const seriesUrl = `/api/desk/series?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&source=${dataSource}`;
  const smcUrl = `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&source=${dataSource}`;

  // Auto-refresh interval per timeframe: shorter TFs get faster refresh
  const refreshIntervalMs =
    timeframe === "m5" ? 180_000   // 3 min
    : timeframe === "m15" ? 300_000  // 5 min
    : timeframe === "m30" ? 600_000  // 10 min
    : 900_000;                       // 15 min for h1/h4/d1

  const series = useDeskFetch<DeskSeriesResponse>(seriesUrl, { refreshIntervalMs });
  const smc = useDeskFetch<DeskSmcResponse>(smcUrl, { refreshIntervalMs });

  const refetch = () => {
    series.refetch();
    smc.refetch();
  };

  const loading = series.loading || smc.loading;
  const chatQ =
    locale === "vi"
      ? `${symbol} ${timeframe}: phân tích Pure Price Action full — cấu trúc nến, swings đỉnh đáy, cản ngang S/R, bẫy giá sweeps, đệm ATR.`
      : `${symbol} ${timeframe}: full Pure Price Action analysis — candle anatomy, swings, S/R levels, liquidity sweeps, ATR buffer.`;

  // Subscribe to real-time O(1) multi-source candle stream (MT5 -> Gate WS -> Gate TradFi)
  const { liveCandle, isConnected: isLiveConnected, source: liveSource } = useCandleStream(symbol, timeframe, dataSource);
  const { countdownStr, isClosed: isMarketClosed, reason: marketClosedReason } = useCandleCountdown(timeframe, symbol);
  const livePrice = liveCandle?.close ?? series.data?.snapshot.last;

  // Infinite history prepend state
  const [prependedCandles, setPrependedCandles] = useState<TradingCandle[]>([]);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  // Reset prepended candles on symbol or timeframe change
  useEffect(() => {
    setPrependedCandles([]);
  }, [symbol, timeframe]);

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
          if (candle && typeof candle === "object" && "data" in candle && Array.isArray(candle.data)) {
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
              incoming.push({
                time: d.time,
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
              return [...fresh, ...prev].sort((a, b) => a.time - b.time);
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

  // Base candles: merges prepended historical candles with primary series data
  const baseCandles = useMemo((): TradingCandle[] => {
    const seriesCandles = series.data?.candle?.data;
    if (!seriesCandles && prependedCandles.length === 0) return [];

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
        map.set(d.time, {
          time: d.time,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.time - b.time);
  }, [series.data?.candle?.data, prependedCandles]);

  const liveStreamBufferRef = useRef<Map<number, TradingCandle>>(new Map());

  // Fast live candle update with stream buffering & gap-filling for seamless streaming
  const candles = useMemo((): TradingCandle[] => {
    if (!baseCandles.length) {
      if (liveCandle) {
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

    // Evict buffered candles that are already part of baseCandles
    const buffer = liveStreamBufferRef.current;

    // When market is closed (weekend, holiday, maintenance), halt live bar accumulation
    // and wipe any synthetic/buffered bars beyond the last historical candle
    if (isMarketClosed) {
      buffer.clear();
      return baseCandles;
    }

    for (const time of buffer.keys()) {
      if (time <= lastHistoricalTime) {
        buffer.delete(time);
      }
    }

    if (liveCandle) {
      const liveTime =
        liveCandle.time > 1e11
          ? Math.floor(liveCandle.time / 1000)
          : Math.floor(liveCandle.time);
      if (liveTime > lastHistoricalTime) {
        // Any earlier buffered bars prior to current live bucket are finalized
        for (const [t, b] of buffer.entries()) {
          if (t < liveTime) {
            (b as any).isClosed = true;
          }
        }

        const existing = buffer.get(liveTime);
        const isClosed = (existing as any)?.isClosed || Boolean(liveCandle.isClosed);
        if (existing) {
          buffer.set(liveTime, {
            time: liveTime,
            open: existing.open,
            high: (existing as any).isClosed
              ? existing.high
              : Math.max(existing.high, liveCandle.high, liveCandle.close),
            low: (existing as any).isClosed
              ? existing.low
              : Math.min(existing.low, liveCandle.low, liveCandle.close),
            close: (existing as any).isClosed ? existing.close : liveCandle.close,
            volume: Math.max(existing.volume ?? 0, liveCandle.volume ?? 0),
            ...(isClosed ? { isClosed: true } : {}),
          });
        } else {
          buffer.set(liveTime, {
            time: liveTime,
            open: liveCandle.open,
            high: liveCandle.high,
            low: liveCandle.low,
            close: liveCandle.close,
            volume: liveCandle.volume,
            ...(isClosed ? { isClosed: true } : {}),
          });
        }
      }
    }

    let combined = [...baseCandles];
    if (liveCandle && combined.length > 0) {
      const liveTime =
        liveCandle.time > 1e11
          ? Math.floor(liveCandle.time / 1000)
          : Math.floor(liveCandle.time);
      if (liveTime === lastHistoricalTime) {
        const lastIdx = combined.length - 1;
        const cur = combined[lastIdx]!;
        combined[lastIdx] = {
          ...cur,
          high: Math.max(cur.high, liveCandle.high, liveCandle.close),
          low: Math.min(cur.low, liveCandle.low, liveCandle.close),
          close: liveCandle.close,
          volume: Math.max(cur.volume ?? 0, liveCandle.volume ?? 0),
        };
      }
    }

    const bufferedBars = (Array.from(buffer.values()) as TradingCandle[]).sort((a, b) => a.time - b.time);
    for (const bar of bufferedBars) {
      combined = fillCandleGaps(combined, bar as unknown as LiveCandle, timeframe);
    }
    return combined;
  }, [baseCandles, liveCandle, timeframe, isMarketClosed]);

  // Derived indicators & overlays on closed candles
  const atrOverlay = useMemo(() => {
    return series.data?.indicators?.atr?.overlay ?? [];
  }, [series.data?.indicators?.atr?.overlay]);

  // Transform raw indicator data into lightweight-charts options
  const chartModel = useMemo(() => {
    const candleData = candles;
    const currentPrice = candleData.length > 0 ? candleData[candleData.length - 1]!.close : undefined;
    // Helper to align server timestamps to client chart candles
    const findCandleIndex = (
      timestampOrIso?: number | string,
    ): { index?: number; sec?: number } => {
      if (!timestampOrIso || !candleData.length) return {};
      let sec: number;
      if (typeof timestampOrIso === "number") {
        sec = timestampOrIso > 1e11 ? Math.floor(timestampOrIso / 1000) : timestampOrIso;
      } else {
        const parsed = Date.parse(timestampOrIso);
        if (isNaN(parsed)) return {};
        sec = Math.floor(parsed / 1000);
      }

      let low = 0;
      let high = candleData.length - 1;
      if (sec <= candleData[0]!.time) return { index: 0, sec };
      if (sec >= candleData[high]!.time) return { index: high, sec };

      while (low <= high) {
        const mid = (low + high) >> 1;
        const t = candleData[mid]!.time;
        if (t === sec) return { index: mid, sec };
        if (t < sec) low = mid + 1;
        else high = mid - 1;
      }
      return { index: Math.max(0, high), sec };
    };

    const lines = buildCleanLines({
      adhd: series.data?.indicators?.adhd,
      indicators,
      candles: candleData,
    });

    const levels = buildCleanLevels({
      adhd: series.data?.indicators?.adhd,
      pivot: series.data?.indicators?.pivot,
      currentPrice,
      indicators,
    });

    const boxes = buildCleanBoxes({
      adhd: series.data?.indicators?.adhd,
      candles: candleData,
      indicators,
      currentPrice,
      symbol,
      locale,
      timeframe,
    });

    const segments = buildCleanSegments({
      adhd: series.data?.indicators?.adhd,
      pivot: series.data?.indicators?.pivot,
      indicators,
      candles: candleData,
    });
    const polylines = buildCleanPolylines({
      indicators,
      candles: candleData,
    });

    const bands = buildCleanBands({
      lines,
      indicators,
    });

    const markers = buildCleanMarkers({
      adhd: series.data?.indicators?.adhd,
      indicators,
      candleData,
    });
    // Sub-panes under price if needed
    const panes: TradingPane[] = [];

    return { lines, levels, boxes, markers, segments, polylines, bands, panes };
  }, [series.data, smc.data, indicators, candles, atrOverlay]);

  const chartBars = series.data?.candle.data.length ?? 0;
  const totalBars = series.data?.snapshot.bars ?? 0;
  const lastUpdated = series.data?.fetchedAt
    ? new Date(series.data.fetchedAt).toLocaleTimeString()
    : null;

  return (
    <div className="flex flex-col space-y-2">
      <PageHeader
        title={t.analyze.title}
        description={t.analyze.description}
        actions={
          <>
            <PairPicker
              symbol={symbol}
              timeframe={timeframe}
              onSymbolChange={(s) => {
                setSymbol(s);
                syncUrl(s, timeframe);
              }}
              onTimeframeChange={(tf) => {
                setTimeframe(tf);
                syncUrl(symbol, tf);
              }}
            />
            <ChartMarketStatusBadge
              symbol={symbol}
              indicators={indicators}
              onIndicatorsChange={setIndicators}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={loading}
              className="h-8 border-border/60"
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
                aria-hidden
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button asChild size="sm" variant="secondary" className="h-8">
              <Link to="/chat" search={{ q: chatQ }}>
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">{t.common.askChat}</span>
              </Link>
            </Button>
          </>
        }
      />

      {series.error ? (
        <EmptyState
          title={t.analyze.seriesUnavailable}
          description={localizeError(series.error, locale)}
          chatQuery={chatQ}
        />
      ) : series.loading && !series.data ? (
        <DeskLoadingState
          pattern="loading"
          label={t.analyze.loadingSeries}
          className="min-h-64"
        />
      ) : series.data ? (
        <div className="flex min-h-0 flex-col gap-3 sm:gap-3.5">
          <AnalyzeHero
            symbol={series.data.snapshot.symbol}
            timeframe={series.data.snapshot.timeframe}
            last={livePrice ?? series.data.snapshot.last}
            changePct={series.data.snapshot.changePct}
            trend={series.data.snapshot.trend}
            decimals={series.data.snapshot.decimals}
            bars={series.data.snapshot.bars}
            cached={series.data.snapshot.cached}
            smc={smc.data}
            candleData={candles}
          />

          <DeskCard
            title={`${series.data.symbol} · ${series.data.timeframe.toUpperCase()}`}
            description={`${chartBars}${totalBars !== chartBars ? `/${totalBars}` : ""} ${t.snapshot.bars}${lastUpdated ? ` · updated ${lastUpdated}` : ""}${series.data.snapshot.cached ? " (cached)" : ""}`}
            flush
            variant="solid"
            action={
              <div className="flex flex-wrap items-center gap-1.5 justify-end">
                <ChartMarketStatusBadge
                  symbol={symbol}
                  indicators={indicators}
                  onIndicatorsChange={setIndicators}
                />
                <TimeframeBar
                  timeframe={timeframe}
                  onTimeframeChange={handleTimeframeChange}
                />
                <IndicatorToggles
                  value={indicators}
                  onChange={setIndicators}
                  compact
                  labels={{
                    title: t.analyze.indicators,
                    levels: isVi ? "Mức Cản & Đệm Rủi Ro" : "Levels & Risk Buffer",
                    smc: isVi ? "Price Action Core" : "Price Action Core",
                    paPreset: isVi ? "PA" : "PA",
                    smcPreset: isVi ? "SMC" : "SMC",
                    levelsPreset: isVi ? "Mức Cản" : "Key Levels",
                    clean: isVi ? "Nến Trơn" : "Clean",
                    full: isVi ? "Tất Cả" : "Full",
                    more: isVi ? "Bộ Lọc Hiển Thị" : "Overlays",
                  }}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsFullscreen(true)}
                  className="h-6.5 text-[11px] gap-1 px-2 border-border/60 bg-background/60 hover:bg-accent"
                  title={isVi ? "Toàn màn hình" : "Fullscreen"}
                >
                  <Maximize2Icon className="size-3" />
                  <span className="hidden sm:inline">{isVi ? "Toàn màn hình" : "Fullscreen"}</span>
                </Button>
              </div>
            }
            bodyClassName="pt-1 sm:pt-1.5"
          >
            <div className="relative w-full">
              <TradingChart
                key={`${series.data.source}-${symbol}-${timeframe}`}
                candles={candles}
                lines={chartModel.lines}
                levels={chartModel.levels}
                boxes={chartModel.boxes}
                segments={chartModel.segments}
                polylines={chartModel.polylines}
                bands={chartModel.bands}
                markers={chartModel.markers}
                panes={chartModel.panes}
                decimals={series.data.snapshot.decimals}
                visibleBars={140}
                className="max-w-full"
                countdown={countdownStr}
                onLoadOlderCandles={handleLoadOlderCandles}
                isLoadingOlder={isLoadingOlder}
              />
              <AdhdPerformanceHud
                adhd={series.data?.indicators?.adhd}
                showMtfDash={indicators.mtf_dash}
                currentTimeframe={timeframe}
                onSelectTimeframe={handleTimeframeChange}
                className="right-[72px] sm:right-[76px] top-2"
              />
            </div>
          </DeskCard>

          {smc.error && !smc.data ? (
            <EmptyState
              title={t.analyze.smcUnavailable}
              description={localizeError(smc.error, locale)}
              chatQuery={chatQ}
            />
          ) : smc.loading && !smc.data ? (
            <DeskLoadingState
              pattern="stream"
              label={t.analyze.loadingSmc}
              className="min-h-40"
            />
          ) : (
            <AnalysisDetail
              indicators={series.data.indicators}
              smc={smc.data}
              last={livePrice ?? series.data.snapshot.last}
              decimals={series.data.snapshot.decimals}
              bars={candles}
              changePct={series.data.snapshot.changePct}
              trend={series.data.snapshot.trend}
            />
          )}
        </div>
      ) : null}

      {/* Fullscreen React Portal Modal Overlay for Analyze Chart */}
      {isFullscreen && mounted && series.data ? (
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex flex-col bg-background text-foreground p-3.5 h-screen w-screen space-y-2 overflow-hidden"
          >
            {/* Fullscreen Header: Symbol, Timeframe, Live Price, Indicator Toggles & Exit Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2">
              <div className="flex items-center gap-2 font-mono text-sm font-bold">
                <span className="text-foreground">{series.data.symbol}</span>
                <span className="text-muted-foreground">·</span>
                <span className="text-primary">{series.data.timeframe.toUpperCase()}</span>
                <span className="text-xs font-semibold text-bull bg-bull/10 border border-bull/20 px-2 py-0.5 rounded-md">
                  {livePrice ?? series.data.snapshot.last}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <TimeframeBar
                  timeframe={timeframe}
                  onTimeframeChange={handleTimeframeChange}
                />
                {isMarketClosed ? (
                  <div
                    className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 h-7 rounded-md border border-rose-500/30 bg-rose-500/10 font-mono text-xs text-rose-400 font-semibold shrink-0 cursor-default select-none"
                    title={marketClosedReason ?? (isVi ? "Thị trường hiện đang đóng cửa" : "Market is currently closed")}
                  >
                    <MoonIcon className="size-3 text-rose-400 shrink-0" />
                    <span>{isVi ? "Đóng cửa" : "Closed"}</span>
                  </div>
                ) : (
                  <div
                    className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 h-7 rounded-md border border-border/60 bg-muted/40 font-mono text-xs text-foreground font-semibold shrink-0 cursor-default"
                    title={isVi ? "Thời gian còn lại của nến hiện tại" : "Current candle countdown"}
                  >
                    <ClockIcon className="size-3 text-primary animate-pulse shrink-0" />
                    <span className="tabular-nums">{countdownStr}</span>
                  </div>
                )}
                <IndicatorToggles
                  value={indicators}
                  onChange={setIndicators}
                  compact
                  labels={{
                    title: t.analyze.indicators,
                    levels: isVi ? "Mức Cản & Đệm Rủi Ro" : "Levels & Risk Buffer",
                    smc: isVi ? "Price Action Core" : "Price Action Core",
                    paPreset: isVi ? "PA" : "PA",
                    smcPreset: isVi ? "SMC" : "SMC",
                    levelsPreset: isVi ? "Mức Cản" : "Key Levels",
                    clean: isVi ? "Nến Trơn" : "Clean",
                    full: isVi ? "Tất Cả" : "Full",
                    more: isVi ? "Bộ Lọc Hiển Thị" : "Overlays",
                  }}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsFullscreen(false)}
                  className="h-7 text-xs gap-1.5 border-border/60 bg-background/60 hover:bg-accent"
                >
                  <Minimize2Icon className="size-3.5" />
                  <span>{isVi ? "Thu nhỏ (ESC)" : "Exit (ESC)"}</span>
                </Button>
              </div>
            </div>

            {/* Main Fullscreen TradingChart Canvas (Bounded fitContainerHeight=true to ensure sub-windows fit inside viewport) */}
            <div className="relative flex-1 w-full overflow-hidden rounded-xl border border-border/40 bg-background/60">
              <TradingChart
                key={`fs-${series.data.source}-${symbol}-${timeframe}`}
                candles={candles}
                lines={chartModel.lines}
                levels={chartModel.levels}
                boxes={chartModel.boxes}
                segments={chartModel.segments}
                polylines={chartModel.polylines}
                bands={chartModel.bands}
                markers={chartModel.markers}
                panes={chartModel.panes}
                fitContainerHeight={true}
                decimals={series.data.snapshot.decimals}
                visibleBars={160}
                className="max-w-full"
                countdown={countdownStr}
                onLoadOlderCandles={handleLoadOlderCandles}
                isLoadingOlder={isLoadingOlder}
              />
              <AdhdPerformanceHud
                adhd={series.data?.indicators?.adhd}
                showMtfDash={indicators.mtf_dash}
                currentTimeframe={timeframe}
                onSelectTimeframe={handleTimeframeChange}
                className="right-[72px] sm:right-[76px] top-3"
              />
            </div>
          </div>,
          document.body,
        )
      ) : null}
    </div>
  );
}
