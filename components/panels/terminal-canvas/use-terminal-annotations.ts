import { useMemo, useState, useEffect, useRef } from "react";
import type { DeskSeriesIndicators, DeskSeriesResponse, DeskSmcResponse } from "@/lib/desk";
import type { Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingMarker,
  TradingPolyline,
  TradingSegment,
} from "@/lib/charts/types";
import {
  buildCleanBands,
  buildCleanLines,
  buildCleanBoxes,
  buildCleanLevels,
  buildCleanMarkers,
  buildCleanPolylines,
  buildCleanSegments,
} from "@/lib/desk/chart-cleaner";
import {
  buildTradeOverlays,
  type TradeOverlayConfig,
} from "@/lib/desk/trade-overlays";
import type { LiveCandle } from "@/lib/forex/candle-aggregator";
import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";

export interface UseTerminalAnnotationsOptions {
  candles: TradingCandle[];
  liveCandle: LiveCandle | null;
  seriesData?: DeskSeriesResponse | null;
  smcData?: DeskSmcResponse | null;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  symbol: string;
  timeframe: string;
  indicators: IndicatorVisibility;
  tradeOverlayConfig: TradeOverlayConfig;
  locale: string;
  isDark: boolean;
  brokerOffsetHours?: number;
}

export function isIndicatorDatasetChanged(
  prev: { symbol: string; timeframe: string; candles: TradingCandle[] },
  next: { symbol: string; timeframe: string; candles: TradingCandle[] },
): boolean {
  if (prev.symbol !== next.symbol || prev.timeframe !== next.timeframe) {
    return true;
  }
  if (prev.candles.length === 0 && next.candles.length === 0) {
    return false;
  }
  if (prev.candles.length === 0 || next.candles.length === 0) {
    return true;
  }
  return prev.candles[0]!.time !== next.candles[0]!.time;
}

export function useTerminalAnnotations({
  candles,
  liveCandle,
  seriesData,
  smcData,
  positions,
  history,
  symbol,
  timeframe,
  indicators,
  tradeOverlayConfig,
  locale,
  isDark,
  brokerOffsetHours,
}: UseTerminalAnnotationsOptions) {
  // Stable indicator candles: sync immediately on symbol/timeframe/dataset switches,
  // and throttle intra-bar live ticks on the same dataset to >= 1000ms.
  const [indicatorState, setIndicatorState] = useState<{
    symbol: string;
    timeframe: string;
    candles: TradingCandle[];
  }>(() => ({ symbol, timeframe, candles }));
  const lastIndicatorTimeRef = useRef<number>(
    candles.length > 0 ? candles[candles.length - 1]!.time : 0,
  );
  const lastIndicatorUpdateRef = useRef<number>(0);

  const datasetChanged = isIndicatorDatasetChanged(indicatorState, {
    symbol,
    timeframe,
    candles,
  });

  // Synchronously use latest candles on dataset switches so overlays never render 1 frame stale
  const indicatorCandles = datasetChanged ? candles : indicatorState.candles;

  useEffect(() => {
    if (!candles.length) {
      lastIndicatorTimeRef.current = 0;
      lastIndicatorUpdateRef.current = 0;
      if (indicatorState.candles.length || indicatorState.symbol !== symbol || indicatorState.timeframe !== timeframe) {
        setIndicatorState({ symbol, timeframe, candles: [] });
      }
      return;
    }

    const lastBar = candles[candles.length - 1]!;
    const now = Date.now();
    const barTimeChanged = lastBar.time !== lastIndicatorTimeRef.current;
    const isThrottleExpired = now - lastIndicatorUpdateRef.current >= 1000;

    if (datasetChanged || barTimeChanged || isThrottleExpired || liveCandle?.isClosed) {
      lastIndicatorTimeRef.current = lastBar.time;
      lastIndicatorUpdateRef.current = now;
      setIndicatorState({ symbol, timeframe, candles });
    }
  }, [candles, symbol, timeframe, liveCandle?.isClosed, datasetChanged, indicatorState]);

  const decimals = seriesData?.snapshot?.decimals ?? 2;

  const tradeOverlays = useMemo(() => {
    return buildTradeOverlays({
      positions,
      history,
      symbol,
      candles: indicatorCandles,
      config: tradeOverlayConfig,
      decimals,
      isVi: locale === "vi",
      isDark,
      brokerOffsetHours,
    });
  }, [
    positions,
    history,
    symbol,
    indicatorCandles,
    tradeOverlayConfig,
    decimals,
    locale,
    isDark,
    brokerOffsetHours,
  ]);
  const chartLines = useMemo(() => {
    return buildCleanLines({
      suite: seriesData?.indicators?.suite,
      indicators,
      candles: indicatorCandles,
    });
  }, [seriesData?.indicators?.suite, indicators, indicatorCandles]);

  const currentPrice = useMemo(() => {
    return (
      smcData?.last ??
      seriesData?.snapshot?.last ??
      (indicatorCandles.length > 0
        ? indicatorCandles[indicatorCandles.length - 1]?.close
        : 0) ??
      0
    );
  }, [smcData?.last, seriesData?.snapshot?.last, indicatorCandles]);

  const chartBoxes: TradingBox[] = useMemo(() => {
    return buildCleanBoxes({
      suite: seriesData?.indicators?.suite,
      candles: indicatorCandles,
      indicators,
      symbol,
      locale: locale as "vi" | "en",
      timeframe,
    });
  }, [
    seriesData?.indicators?.suite,
    indicators,
    indicatorCandles,
    symbol,
    locale,
    timeframe,
  ]);

  const chartLevels: TradingLevel[] = useMemo(() => {
    return buildCleanLevels({
      suite: seriesData?.indicators?.suite,
      pivot: seriesData?.indicators?.pivot,
      indicators,
    });
  }, [seriesData?.indicators?.suite, seriesData?.indicators?.pivot, indicators]);

  const chartMarkers: TradingMarker[] = useMemo(() => {
    return buildCleanMarkers({
      suite: seriesData?.indicators?.suite,
      indicators,
      candleData: indicatorCandles,
    });
  }, [seriesData?.indicators?.suite, indicators, indicatorCandles]);

  const chartSegments: TradingSegment[] = useMemo(() => {
    return buildCleanSegments({
      suite: seriesData?.indicators?.suite,
      pivot: seriesData?.indicators?.pivot,
      indicators,
      candles: indicatorCandles,
    });
  }, [
    seriesData?.indicators?.suite,
    seriesData?.indicators?.pivot,
    indicators,
    indicatorCandles,
  ]);

  const chartPolylines: TradingPolyline[] = useMemo(() => {
    return buildCleanPolylines({
      swings: smcData?.swings,
      indicators,
      candles: indicatorCandles,
    });
  }, [smcData?.swings, indicators, indicatorCandles]);

  const chartBands: TradingBand[] = useMemo(() => {
    const rawIndicators = seriesData?.indicators as
      | (DeskSeriesIndicators & {
          bb?: {
            upper?: Array<{ time: number; value: number }>;
            lower?: Array<{ time: number; value: number }>;
          };
        })
      | undefined;
    const bb = rawIndicators?.bb;
    if (!bb || !bb.upper || !bb.lower) return [];
    return buildCleanBands({
      lines: [
        { key: "bb-upper", data: bb.upper },
        { key: "bb-lower", data: bb.lower },
      ],
      indicators,
    });
  }, [seriesData?.indicators, indicators]);

  const combinedLevels = useMemo(() => {
    return [...chartLevels, ...tradeOverlays.levels];
  }, [chartLevels, tradeOverlays.levels]);

  const combinedMarkers = useMemo(() => {
    return [...chartMarkers, ...tradeOverlays.markers].sort(
      (a, b) => a.time - b.time,
    );
  }, [chartMarkers, tradeOverlays.markers]);

  const combinedSegments = useMemo(() => {
    return [...chartSegments, ...tradeOverlays.segments];
  }, [chartSegments, tradeOverlays.segments]);

  return {
    indicatorCandles,
    currentPrice,
    chartLines,
    chartBoxes,
    chartLevels,
    chartMarkers,
    chartSegments,
    chartPolylines,
    chartBands,
    tradeOverlays,
    combinedLevels,
    combinedMarkers,
    combinedSegments,
  };
}
