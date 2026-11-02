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
} from "@/components/charts/trading-chart";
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
  // Stable indicator candles: only advance on bar close, new bar bucket, or throttled to >= 1000ms
  const [indicatorCandles, setIndicatorCandles] = useState<TradingCandle[]>(candles);
  const lastIndicatorTimeRef = useRef<number>(0);
  const lastIndicatorUpdateRef = useRef<number>(0);

  useEffect(() => {
    if (!candles.length) {
      if (indicatorCandles.length) setIndicatorCandles([]);
      return;
    }
    const lastBar = candles[candles.length - 1]!;
    const now = Date.now();
    const barTimeChanged = lastBar.time !== lastIndicatorTimeRef.current;
    const isThrottleExpired = now - lastIndicatorUpdateRef.current >= 1000;

    if (barTimeChanged || isThrottleExpired || liveCandle?.isClosed) {
      lastIndicatorTimeRef.current = lastBar.time;
      lastIndicatorUpdateRef.current = now;
      setIndicatorCandles(candles);
    }
  }, [candles, liveCandle?.isClosed, indicatorCandles.length]);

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
      adhd: seriesData?.indicators?.adhd,
      indicators,
      candles: indicatorCandles,
    });
  }, [seriesData?.indicators?.adhd, indicators, indicatorCandles]);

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
      adhd: seriesData?.indicators?.adhd,
      candles: indicatorCandles,
      indicators,
      symbol,
      locale: locale as "vi" | "en",
      timeframe,
    });
  }, [
    seriesData?.indicators?.adhd,
    indicators,
    indicatorCandles,
    symbol,
    locale,
    timeframe,
  ]);

  const chartLevels: TradingLevel[] = useMemo(() => {
    return buildCleanLevels({
      adhd: seriesData?.indicators?.adhd,
      pivot: seriesData?.indicators?.pivot,
      indicators,
    });
  }, [seriesData?.indicators?.adhd, seriesData?.indicators?.pivot, indicators]);

  const chartMarkers: TradingMarker[] = useMemo(() => {
    return buildCleanMarkers({
      adhd: seriesData?.indicators?.adhd,
      indicators,
      candleData: indicatorCandles,
    });
  }, [seriesData?.indicators?.adhd, indicators, indicatorCandles]);

  const chartSegments: TradingSegment[] = useMemo(() => {
    return buildCleanSegments({
      adhd: seriesData?.indicators?.adhd,
      pivot: seriesData?.indicators?.pivot,
      indicators,
      candles: indicatorCandles,
    });
  }, [
    seriesData?.indicators?.adhd,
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
