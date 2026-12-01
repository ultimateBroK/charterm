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
  isKillzoneVisibleTimeframe,
} from "@/lib/desk/chart-cleaner";
import {
  buildTradeOverlays,
  isMatchingSymbol,
  type TradeOverlayConfig,
} from "@/lib/desk/trade-overlays";
import type { LiveCandle } from "@/lib/forex/candle-aggregator";
import type {
  IndicatorClarityMode,
  IndicatorVisibility,
} from "@/lib/desk/indicator-profiles";
import { toUnixSeconds } from "@/lib/forex/candle";
import { computePivotPoints } from "@/lib/forex/indicators/pivot-points";
import {
  checkPositionSlExposure,
  computeAnchoredVwap,
  computeEmaPack,
  computeHtfLevels,
  computeIctKillzones,
  computeLiquiditySweeps,
  computeSmcOrderBlocks,
  type LiquiditySweepResult,
  type SlExposureWarning,
  type SuiteBar,
} from "@/lib/forex/indicators/suite-engine";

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
  clarityMode?: IndicatorClarityMode;
  tradeOverlayConfig: TradeOverlayConfig;
  locale: string;
  isDark: boolean;
  brokerOffsetHours?: number;
  isLiveBarUnclosed?: boolean;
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
  clarityMode = "focus",
  tradeOverlayConfig,
  locale,
  isDark,
  brokerOffsetHours,
  isLiveBarUnclosed,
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

  // Backfill indicators across full scrolled-back candle history when user pans into the past
  const effectiveSuite = useMemo(() => {
    const baseSuite = seriesData?.indicators?.suite;
    if (!baseSuite || indicatorCandles.length === 0) return baseSuite;

    const earliestCandleSec = toUnixSeconds(indicatorCandles[0]!.time);
    const seriesFirstRaw = seriesData?.candle?.data?.[0]?.time;
    const seriesFirstSec =
      typeof seriesFirstRaw === "number" ? toUnixSeconds(seriesFirstRaw) : earliestCandleSec;
    const hasPrependedHistory = earliestCandleSec < seriesFirstSec - 60;

    const emaFirstSec = baseSuite.ema?.ema89?.[0]?.time ?? Infinity;
    const vwapFirstSec = baseSuite.vwap?.vwap?.[0]?.time ?? Infinity;
    const kzFirstSec = baseSuite.killzones?.[0]?.startTime ?? Infinity;

    const needsEma = Boolean(indicators.ema) && (hasPrependedHistory || emaFirstSec > earliestCandleSec + 60);
    const needsVwap = Boolean(indicators.vwap) && (hasPrependedHistory || vwapFirstSec > earliestCandleSec + 60);
    const needsKz =
      isKillzoneVisibleTimeframe(timeframe) &&
      Boolean(indicators.kz) &&
      (hasPrependedHistory || kzFirstSec > earliestCandleSec + 60);
    const needsOb = Boolean(indicators.ob) && hasPrependedHistory;

    if (!needsEma && !needsVwap && !needsKz && !needsOb) {
      return baseSuite;
    }

    const suiteBars: SuiteBar[] = indicatorCandles.map((c) => ({
      time: toUnixSeconds(c.time),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume,
    }));

    return {
      ...baseSuite,
      ema: needsEma ? computeEmaPack(suiteBars) : baseSuite.ema,
      vwap: needsVwap
        ? computeAnchoredVwap(suiteBars, { anchor: "Daily", stdevMult: 1.5 })
        : baseSuite.vwap,
      killzones: needsKz
        ? computeIctKillzones(suiteBars, { maxSessions: 300 })
        : baseSuite.killzones,
      smc: needsOb
        ? computeSmcOrderBlocks(suiteBars, { timeframe, maxCount: 6 })
        : baseSuite.smc,
    };
  }, [
    seriesData?.indicators?.suite,
    seriesData?.candle?.data,
    indicatorCandles,
    timeframe,
    indicators.ema,
    indicators.vwap,
    indicators.kz,
    indicators.ob,
  ]);

  const effectivePivot = useMemo(() => {
    const basePivot = seriesData?.indicators?.pivot;
    if (!basePivot || !indicators.pp || indicatorCandles.length === 0) return basePivot;

    const existingHistory = basePivot.history ?? [];
    const earliestHistSec =
      existingHistory.length > 0 ? toUnixSeconds(existingHistory[0]!.startTs) : Infinity;
    const earliestCandleSec = toUnixSeconds(indicatorCandles[0]!.time);

    if (earliestCandleSec >= earliestHistSec - 60) {
      return basePivot;
    }

    const ohlcBars = indicatorCandles.map((c) => ({
      timestamp: toUnixSeconds(c.time) * 1000,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume ?? 0,
    }));
    const fullPivot = computePivotPoints(ohlcBars, {
      method: "fibonacci",
      anchor: "auto",
      chartTimeframe: timeframe,
      decimals,
      maxHistory: 200,
    });
    if (!fullPivot?.history || fullPivot.history.length === 0) {
      return basePivot;
    }

    const existingKeys = new Set(existingHistory.map((h) => h.periodKey));
    const olderSegments = fullPivot.history.filter(
      (h) => !existingKeys.has(h.periodKey) && toUnixSeconds(h.startTs) < earliestHistSec,
    );
    if (olderSegments.length === 0) {
      return basePivot;
    }

    return {
      ...basePivot,
      history: [...olderSegments, ...existingHistory],
    };
  }, [seriesData?.indicators?.pivot, indicators.pp, indicatorCandles, timeframe, decimals]);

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
      suite: effectiveSuite,
      indicators,
      candles: indicatorCandles,
      isDark,
    });
  }, [effectiveSuite, indicators, indicatorCandles, isDark]);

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

  const atrValue = seriesData?.indicators?.atr?.value ?? undefined;

  const liveUnclosed =
    typeof isLiveBarUnclosed === "boolean"
      ? isLiveBarUnclosed
      : Boolean(liveCandle && !liveCandle.isClosed);

  const liquiditySweeps: LiquiditySweepResult | null = useMemo(() => {
    if (!indicators.liq || indicatorCandles.length < 6) return null;
    const suiteBars: SuiteBar[] = indicatorCandles.map((c) => ({
      time: toUnixSeconds(c.time),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume,
    }));
    const kz =
      effectiveSuite?.killzones && effectiveSuite.killzones.length > 0
        ? effectiveSuite.killzones
        : computeIctKillzones(suiteBars, { maxSessions: 12 });
    const htf = effectiveSuite?.htf ?? computeHtfLevels(suiteBars);

    return computeLiquiditySweeps(suiteBars, {
      timeframe,
      decimals,
      atrValue,
      killzones: kz,
      htf,
      isLiveBarUnclosed: liveUnclosed,
    });
  }, [
    indicators.liq,
    indicatorCandles,
    effectiveSuite?.killzones,
    effectiveSuite?.htf,
    timeframe,
    decimals,
    atrValue,
    liveUnclosed,
  ]);

  const slWarnings: SlExposureWarning[] = useMemo(() => {
    if (!indicators.liq || !liquiditySweeps || positions.length === 0) return [];
    const matching = positions.filter((p) => isMatchingSymbol(p.symbol, symbol));
    if (matching.length === 0) return [];
    return checkPositionSlExposure({
      positions: matching,
      sweeps: liquiditySweeps,
      decimals,
    });
  }, [indicators.liq, liquiditySweeps, positions, symbol, decimals]);

  // Key active position anchors by structural levels (open/sl/tp) so live PnL ticks do not recompute overlays
  const activePositionPricesKey = useMemo(() => {
    if (!positions || positions.length === 0) return "";
    const vals: number[] = [];
    for (const p of positions) {
      if (!isMatchingSymbol(p.symbol, symbol)) continue;
      for (const v of [p.openPrice, p.sl, p.tp]) {
        if (typeof v === "number" && Number.isFinite(v) && v > 0) {
          vals.push(Number(v.toFixed(decimals)));
        }
      }
    }
    if (vals.length === 0) return "";
    return [...new Set(vals)].sort((a, b) => a - b).join(",");
  }, [positions, symbol, decimals]);

  const activePositionPrices = useMemo(() => {
    if (!activePositionPricesKey) return undefined;
    return activePositionPricesKey.split(",").map(Number);
  }, [activePositionPricesKey]);

  const chartBoxes: TradingBox[] = useMemo(() => {
    return buildCleanBoxes({
      suite: effectiveSuite,
      pivot: effectivePivot,
      candles: indicatorCandles,
      currentPrice,
      atrValue,
      indicators,
      symbol,
      locale: locale as "vi" | "en",
      timeframe,
      decimals,
      clarityMode,
      activePositionPrices,
      isDark,
    });
  }, [
    effectiveSuite,
    effectivePivot,
    indicators,
    indicatorCandles,
    currentPrice,
    atrValue,
    symbol,
    locale,
    timeframe,
    decimals,
    clarityMode,
    activePositionPrices,
    isDark,
  ]);

  const chartLevels: TradingLevel[] = useMemo(() => {
    return buildCleanLevels({
      suite: effectiveSuite,
      pivot: effectivePivot,
      indicators,
    });
  }, [effectiveSuite, effectivePivot, indicators]);

  const chartMarkers: TradingMarker[] = useMemo(() => {
    return buildCleanMarkers({
      suite: effectiveSuite,
      indicators,
      candleData: indicatorCandles,
      liquiditySweeps,
      locale: locale as "vi" | "en",
      clarityMode,
      isDark,
    });
  }, [effectiveSuite, indicators, indicatorCandles, liquiditySweeps, locale, clarityMode, isDark]);

  const chartSegments: TradingSegment[] = useMemo(() => {
    return buildCleanSegments({
      suite: effectiveSuite,
      pivot: effectivePivot,
      indicators,
      candles: indicatorCandles,
      currentPrice,
      atrValue,
      decimals,
      liquiditySweeps,
      locale: locale as "vi" | "en",
      clarityMode,
      activePositionPrices,
      isDark,
    });
  }, [
    effectiveSuite,
    effectivePivot,
    indicators,
    indicatorCandles,
    currentPrice,
    atrValue,
    decimals,
    liquiditySweeps,
    locale,
    clarityMode,
    activePositionPrices,
    isDark,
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
    liquiditySweeps,
    slWarnings,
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
