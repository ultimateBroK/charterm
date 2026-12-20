import { useMemo, useState, useEffect, useRef } from "react";
import type { DeskIndicatorSuite, DeskSeriesResponse, DeskSmcResponse } from "@/lib/desk";
import type { Mt5Position, Mt5HistoryTrade, Mt5PendingOrder } from "@/lib/mt5/types";

const EMPTY_PENDING_ORDERS: Mt5PendingOrder[] = [];
import type {
  BandOverlay,
  BoxOverlay,
  Candle,
  PriceLevel,
  MarkerOverlay,
  PolylineOverlay,
  SegmentOverlay,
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
import { TIMEFRAME_SECONDS, normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import {
  DEFAULT_INDICATOR_PARAMS,
  type IndicatorParams,
} from "@/lib/desk/indicator-params";
import { buildAsianSweepIndicator } from "@/lib/desk/xau-asian-sweep-indicator";
import { buildXauWaveIndicator } from "@/lib/desk/xau-wave-indicator";
import { toUnixSeconds } from "@/lib/forex/candle";
import { computePivotPoints, resolvePivotAnchor } from "@/lib/forex/indicators/pivot-points";
import {
  buildOrbChartIndicator,
  type OrbIndicatorStats,
} from "@/lib/orb/orb-chart-indicator";
import {
  buildTrendSignalsChartIndicator,
  type TrendSignalsChartResult,
} from "@/lib/desk/trend-signals-indicator";
import { syncAnchorWithLiveBar, type MtfAnchorBars } from "./use-mtf-anchor-bars";
import {
  checkPositionSlExposure,
  computeAnchoredVwap,
  computeEmaPack,
  computeHtfLevels,
  computeIctKillzones,
  computeLiquiditySweeps,
  computeMtfDashboard,
  computeSmcOrderBlocks,
  type LiquiditySweepResult,
  type SlExposureWarning,
  type SuiteBar,
} from "@/lib/forex/indicators/suite-engine";

export interface UseTerminalAnnotationsOptions {
  candles: Candle[];
  proprSnapshotCandles?: Candle[];
  liveCandle: LiveCandle | null;
  seriesData?: DeskSeriesResponse | null;
  smcData?: DeskSmcResponse | null;
  positions: Mt5Position[];
  pendingOrders?: Mt5PendingOrder[];
  history: Mt5HistoryTrade[];
  symbol: string;
  dataSource?: string | null;
  timeframe: string;
  indicators: IndicatorVisibility;
  indicatorParams?: IndicatorParams;
  tradeOverlayConfig: TradeOverlayConfig;
  locale: string;
  isDark: boolean;
  brokerOffsetHours?: number;
  isLiveBarUnclosed?: boolean;
  isPropr?: boolean;
  mtfAnchors?: MtfAnchorBars;
  isReplayActive?: boolean;
}

export function isIndicatorDatasetChanged(
  prev: { symbol: string; timeframe: string; candles: Candle[] },
  next: { symbol: string; timeframe: string; candles: Candle[] },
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
  proprSnapshotCandles,
  liveCandle,
  seriesData,
  smcData,
  positions,
  pendingOrders = EMPTY_PENDING_ORDERS,
  history,
  symbol,
  dataSource,
  timeframe,
  indicators,
  indicatorParams = DEFAULT_INDICATOR_PARAMS,
  tradeOverlayConfig,
  locale,
  isDark,
  brokerOffsetHours,
  isLiveBarUnclosed,
  isPropr = false,
  mtfAnchors,
  isReplayActive = false,
}: UseTerminalAnnotationsOptions) {
  // Stable indicator candles: sync immediately on symbol/timeframe/dataset switches,
  // and throttle intra-bar live ticks on the same dataset to >= 1000ms.
  const [indicatorState, setIndicatorState] = useState<{
    symbol: string;
    timeframe: string;
    candles: Candle[];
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

  // Single shared SuiteBar[] conversion per indicatorCandles update (reused across EMA/VWAP/KZ/SMC/Sweeps)
  const suiteBars: SuiteBar[] = useMemo(() => {
    if (indicatorCandles.length === 0) return [];
    const n = indicatorCandles.length;
    const out = new Array<SuiteBar>(n);
    for (let i = 0; i < n; i++) {
      const c = indicatorCandles[i]!;
      out[i] = {
        time: toUnixSeconds(c.time),
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      };
    }
    return out;
  }, [indicatorCandles]);

  // Bound heavy structural overlays (SMC / Sweeps / Killzones / Pivot / ORB) to recent 5,000 bars
  // so scrolling to 50,000 candles keeps the main thread responsive.
  const MAX_HEAVY_ANNOTATION_BARS = 5_000;
  const heavySuiteBars = useMemo(
    () => (suiteBars.length > MAX_HEAVY_ANNOTATION_BARS ? suiteBars.slice(-MAX_HEAVY_ANNOTATION_BARS) : suiteBars),
    [suiteBars],
  );

  // Structural bar signature changes only on bar open/close or history prepend — never on intra-bar price ticks
  const structuralBarSig =
    indicatorCandles.length > 0
      ? `${indicatorCandles.length}:${indicatorCandles[0]!.time}:${indicatorCandles[indicatorCandles.length - 2]?.time ?? 0}:${indicatorCandles[indicatorCandles.length - 1]!.time}`
      : "0";

  const latestSuiteBarsRef = useRef(heavySuiteBars);
  latestSuiteBarsRef.current = heavySuiteBars;
  const latestCandlesRef = useRef(indicatorCandles);
  latestCandlesRef.current = indicatorCandles;

  const baseSuite = seriesData?.indicators?.suite;
  const seriesFirstRaw = seriesData?.candle?.data?.[0]?.time;
  const earliestCandleSec =
    indicatorCandles.length > 0 ? toUnixSeconds(indicatorCandles[0]!.time) : 0;
  const seriesFirstSec =
    typeof seriesFirstRaw === "number" ? toUnixSeconds(seriesFirstRaw) : earliestCandleSec;
  const hasPrependedHistory =
    indicatorCandles.length > 0 && earliestCandleSec < seriesFirstSec - 60;

  // Split backfill memos so toggling one indicator never recomputes the others
  const effectiveEma = useMemo(() => {
    if (suiteBars.length === 0) return baseSuite?.ema;
    const emaPeriod = indicatorParams.ema.period;
    const emaSource = indicatorParams.ema.source;
    const basePoints = baseSuite?.ema?.ema89;
    const needsEma =
      Boolean(indicators.ema) &&
      (!basePoints || basePoints.length === 0 || emaPeriod !== 89 || emaSource !== "close" || hasPrependedHistory);
    return needsEma ? computeEmaPack(suiteBars, { period: emaPeriod, source: emaSource }) : baseSuite?.ema;
  }, [baseSuite, suiteBars, indicators.ema, indicatorParams.ema.period, indicatorParams.ema.source, hasPrependedHistory]);

  const effectiveVwap = useMemo(() => {
    if (suiteBars.length === 0) return baseSuite?.vwap;
    const { anchor, stdevMult } = indicatorParams.vwap;
    const vwapFirstSec = baseSuite?.vwap?.vwap?.[0]?.time ?? Infinity;
    const needsVwap =
      Boolean(indicators.vwap) &&
      (!baseSuite?.vwap || anchor !== "Daily" || stdevMult !== 1.5 || hasPrependedHistory || vwapFirstSec > earliestCandleSec + 60);
    return needsVwap
      ? computeAnchoredVwap(suiteBars, { anchor, stdevMult })
      : baseSuite?.vwap;
  }, [baseSuite, suiteBars, indicators.vwap, indicatorParams.vwap.anchor, indicatorParams.vwap.stdevMult, hasPrependedHistory, earliestCandleSec]);

  const effectiveKillzones = useMemo(() => {
    if (structuralBarSig === "0") return baseSuite?.killzones;
    const maxSessions = indicatorParams.kz.maxSessions;
    const kzFirstSec = baseSuite?.killzones?.[0]?.startTime ?? Infinity;
    const needsKz =
      isKillzoneVisibleTimeframe(timeframe) &&
      Boolean(indicators.kz) &&
      (!baseSuite?.killzones || maxSessions !== 150 || hasPrependedHistory || kzFirstSec > earliestCandleSec + 60);
    return needsKz
      ? computeIctKillzones(latestSuiteBarsRef.current, {
          maxSessions: hasPrependedHistory ? Math.max(maxSessions, 300) : maxSessions,
        })
      : baseSuite?.killzones;
  }, [baseSuite, structuralBarSig, timeframe, indicators.kz, indicatorParams.kz.maxSessions, hasPrependedHistory, earliestCandleSec]);

  const effectiveSmc = useMemo(() => {
    if (structuralBarSig === "0") return baseSuite?.smc;
    const { swingLen, maxCount } = indicatorParams.ob;
    const needsOb =
      Boolean(indicators.ob) &&
      (!baseSuite?.smc || swingLen > 0 || maxCount !== 24 || hasPrependedHistory);
    return needsOb
      ? computeSmcOrderBlocks(latestSuiteBarsRef.current, {
          timeframe,
          ...(swingLen > 0 ? { swingLen } : {}),
          maxCount,
        })
      : baseSuite?.smc;
  }, [baseSuite, structuralBarSig, timeframe, indicators.ob, indicatorParams.ob.swingLen, indicatorParams.ob.maxCount, hasPrependedHistory]);

  const mtfAnchorSig = [
    mtfAnchors?.m1Bars?.length ?? 0,
    mtfAnchors?.m5Bars?.length ?? 0,
    mtfAnchors?.h1Bars?.length ?? 0,
    mtfAnchors?.h4Bars?.length ?? 0,
    mtfAnchors?.htfBars?.length ?? 0,
  ].join(":");
  const latestBarClose =
    indicatorCandles.length > 0 ? indicatorCandles[indicatorCandles.length - 1]!.close : 0;

  const syncedD1AnchorBars = useMemo(() => {
    if (isReplayActive || !mtfAnchors?.htfBars?.length) return undefined;
    const curBars = latestCandlesRef.current;
    const rawLast = curBars.length > 0 ? curBars[curBars.length - 1]! : undefined;
    const latestBar = rawLast
      ? {
          time: toUnixSeconds(rawLast.time),
          open: rawLast.open,
          high: rawLast.high,
          low: rawLast.low,
          close: rawLast.close,
        }
      : undefined;
    const chartBucketSec = TIMEFRAME_SECONDS[normalizeTimeframe(timeframe)] ?? 3600;
    const synced = syncAnchorWithLiveBar(mtfAnchors.htfBars, latestBar, 86400, chartBucketSec);
    if (!synced || synced.length === 0) return undefined;
    return synced.map((b) => {
      const sec = toUnixSeconds(b.time ?? (b.timestamp ? Math.floor(b.timestamp / 1000) : 0));
      return {
        timestamp: sec * 1000,
        time: sec,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
        volume: b.volume ?? 0,
      };
    });
  }, [isReplayActive, mtfAnchors?.htfBars, latestBarClose, timeframe]);

  const effectiveHtf = useMemo(() => {
    if (structuralBarSig === "0") return baseSuite?.htf;
    const needsHtf =
      Boolean(indicators.htf || indicators.liq) &&
      (Boolean(syncedD1AnchorBars?.length) || !baseSuite?.htf || hasPrependedHistory);
    return needsHtf
      ? computeHtfLevels(latestSuiteBarsRef.current, { htfBars: syncedD1AnchorBars })
      : baseSuite?.htf;
  }, [baseSuite, structuralBarSig, indicators.htf, indicators.liq, hasPrependedHistory, syncedD1AnchorBars]);

  const effectiveMtfDashboard = useMemo(() => {
    if (structuralBarSig === "0") return baseSuite?.mtfDashboard;
    const needsMtf =
      Boolean(indicators.mtf_dash) &&
      (!baseSuite?.mtfDashboard || hasPrependedHistory || Boolean(mtfAnchors && !isReplayActive));
    if (!needsMtf) return baseSuite?.mtfDashboard;

    const curBars = latestCandlesRef.current;
    const rawLast = curBars.length > 0 ? curBars[curBars.length - 1]! : undefined;
    const latestBar = rawLast
      ? {
          time: toUnixSeconds(rawLast.time),
          open: rawLast.open,
          high: rawLast.high,
          low: rawLast.low,
          close: rawLast.close,
        }
      : undefined;

    // Outside Bar Replay, feed canonical (symbol, source) anchor bars synced with the live price
    // so all 10 MTF Matrix timeframes stay consistent across 1M / 5M / 15M / 1H / 4H / 1D tabs.
    const useCanonicalAnchors = Boolean(mtfAnchors) && !isReplayActive;
    const chartBucketSec = TIMEFRAME_SECONDS[normalizeTimeframe(timeframe)] ?? 3600;
    return computeMtfDashboard(latestSuiteBarsRef.current, {
      timeframe,
      decimals,
      ...(useCanonicalAnchors
        ? {
            m1Bars: syncAnchorWithLiveBar(mtfAnchors?.m1Bars, latestBar, 60, chartBucketSec),
            m5Bars: syncAnchorWithLiveBar(mtfAnchors?.m5Bars, latestBar, 300, chartBucketSec),
            h1Bars: syncAnchorWithLiveBar(mtfAnchors?.h1Bars, latestBar, 3600, chartBucketSec),
            h4Bars: syncAnchorWithLiveBar(mtfAnchors?.h4Bars, latestBar, 14400, chartBucketSec),
            htfBars: syncAnchorWithLiveBar(mtfAnchors?.htfBars, latestBar, 86400, chartBucketSec),
          }
        : {}),
    });
  }, [
    baseSuite,
    structuralBarSig,
    timeframe,
    decimals,
    indicators.mtf_dash,
    hasPrependedHistory,
    mtfAnchors,
    mtfAnchorSig,
    latestBarClose,
    isReplayActive,
  ]);

  const effectiveSuite = useMemo((): DeskIndicatorSuite | undefined => {
    if (indicatorCandles.length === 0) return baseSuite;
    if (
      baseSuite &&
      effectiveEma === baseSuite.ema &&
      effectiveVwap === baseSuite.vwap &&
      effectiveKillzones === baseSuite.killzones &&
      effectiveSmc === baseSuite.smc &&
      effectiveHtf === baseSuite.htf &&
      effectiveMtfDashboard === baseSuite.mtfDashboard
    ) {
      return baseSuite;
    }
    return {
      orderFlow: baseSuite?.orderFlow ?? { currentSession: null, historySessions: [], vpocs: [] },
      ...(baseSuite ?? {}),
      ema: effectiveEma ?? baseSuite?.ema ?? { ema89: [] },
      vwap: effectiveVwap ?? baseSuite?.vwap ?? { vwap: [], upperBand: [], lowerBand: [] },
      killzones: effectiveKillzones ?? baseSuite?.killzones ?? [],
      smc: effectiveSmc ?? baseSuite?.smc ?? { bullObs: [], bearObs: [], bullBbs: [], bearBbs: [] },
      htf: (effectiveHtf ?? baseSuite?.htf ?? {}) as DeskIndicatorSuite["htf"],
      mtfDashboard: effectiveMtfDashboard ?? baseSuite?.mtfDashboard,
    } as DeskIndicatorSuite;
  }, [
    baseSuite,
    indicatorCandles.length,
    effectiveEma,
    effectiveVwap,
    effectiveKillzones,
    effectiveSmc,
    effectiveHtf,
    effectiveMtfDashboard,
  ]);

  const effectivePivot = useMemo(() => {
    const basePivot = seriesData?.indicators?.pivot;
    const curCandles = latestCandlesRef.current;
    if (!indicators.pp || curCandles.length === 0) return basePivot;

    const { method, anchor } = indicatorParams.pp;
    const customPivotParams = method !== "fibonacci" || anchor !== "auto";
    const hasCanonicalHtf = Boolean(syncedD1AnchorBars && syncedD1AnchorBars.length > 0);

    const existingHistory = basePivot?.history ?? [];
    const earliestHistSec =
      existingHistory.length > 0 ? toUnixSeconds(existingHistory[0]!.startTs) : Infinity;

    const resolvedAnchor = resolvePivotAnchor(timeframe, anchor);
    // Server pivot built for another anchor/method (stale source or TF) must never be mixed with client segments.
    const baseMismatch =
      !basePivot || basePivot.anchor !== resolvedAnchor || basePivot.method !== method;

    if (
      !customPivotParams &&
      !baseMismatch &&
      !hasCanonicalHtf &&
      earliestCandleSec >= earliestHistSec - 60
    ) {
      return basePivot;
    }

    const ohlcBars = curCandles.map((c) => ({
      timestamp: toUnixSeconds(c.time) * 1000,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume ?? 0,
    }));
    const fullPivot = computePivotPoints(ohlcBars, {
      method,
      anchor,
      chartTimeframe: timeframe,
      decimals,
      maxHistory: 200,
      ...(hasCanonicalHtf ? { htfBars: syncedD1AnchorBars } : {}),
    });
    if (!fullPivot) {
      return basePivot;
    }
    if (customPivotParams || baseMismatch || hasCanonicalHtf) {
      return fullPivot;
    }
    if (!fullPivot.history || fullPivot.history.length === 0) {
      return basePivot;
    }

    // Reconcile scrolled/prepended client history with server segments:
    // replace any overlapping earliest server period (which may have been truncated) AND prepend older periods.
    const fullByKey = new Map(fullPivot.history.map((h) => [h.periodKey, h]));
    const updatedExisting = existingHistory.map((h) => fullByKey.get(h.periodKey) ?? h);
    const existingKeys = new Set(existingHistory.map((h) => h.periodKey));
    const olderSegments = fullPivot.history.filter(
      (h) => !existingKeys.has(h.periodKey) && toUnixSeconds(h.startTs) < earliestHistSec,
    );
    const mergedHistory =
      olderSegments.length > 0 ? [...olderSegments, ...updatedExisting] : updatedExisting;
    const latestSeg = mergedHistory[mergedHistory.length - 1];

    return {
      ...basePivot,
      ...(latestSeg
        ? {
            pivot: latestSeg.levels.pivot,
            r1: latestSeg.levels.r1,
            r2: latestSeg.levels.r2,
            r3: latestSeg.levels.r3,
            r4: latestSeg.levels.r4,
            r5: latestSeg.levels.r5,
            s1: latestSeg.levels.s1,
            s2: latestSeg.levels.s2,
            s3: latestSeg.levels.s3,
            s4: latestSeg.levels.s4,
            s5: latestSeg.levels.s5,
            basis: {
              ...basePivot.basis,
              high: latestSeg.basis.high,
              low: latestSeg.basis.low,
              close: latestSeg.basis.close,
              periodKey: latestSeg.periodKey,
            },
          }
        : {}),
      history: mergedHistory,
    };
  }, [
    seriesData?.indicators?.pivot,
    indicators.pp,
    indicatorParams.pp.method,
    indicatorParams.pp.anchor,
    structuralBarSig,
    earliestCandleSec,
    timeframe,
    decimals,
    syncedD1AnchorBars,
  ]);

  const tradeOverlays = useMemo(() => {
    return buildTradeOverlays({
      positions,
      pendingOrders,
      history,
      symbol,
      candles: indicatorCandles,
      config: tradeOverlayConfig,
      decimals,
      isVi: locale === "vi",
      isDark,
      brokerOffsetHours,
      isPropr,
    });
  }, [
    positions,
    pendingOrders,
    history,
    symbol,
    indicatorCandles,
    tradeOverlayConfig,
    decimals,
    locale,
    isDark,
    brokerOffsetHours,
    isPropr,
  ]);
  const baseChartLines = useMemo(() => {
    return buildCleanLines({
      suite: effectiveSuite,
      indicators,
      candles: indicatorCandles,
      isDark,
      indicatorParams,
    });
  }, [effectiveSuite, indicators, indicatorCandles, isDark, indicatorParams]);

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
    if (!indicators.liq || heavySuiteBars.length < 6) return null;
    const kz =
      effectiveSuite?.killzones && effectiveSuite.killzones.length > 0
        ? effectiveSuite.killzones
        : computeIctKillzones(heavySuiteBars, { maxSessions: 12 });
    const htf = effectiveSuite?.htf ?? computeHtfLevels(heavySuiteBars);

    return computeLiquiditySweeps(heavySuiteBars, {
      timeframe,
      ...(indicatorParams.liq.swingLen > 0 ? { swingLen: indicatorParams.liq.swingLen } : {}),
      maxPoolsPerSide: indicatorParams.liq.maxPoolsPerSide,
      maxSweptEvents: indicatorParams.liq.maxSweptEvents,
      decimals,
      atrValue,
      killzones: kz,
      htf,
      isLiveBarUnclosed: liveUnclosed,
    });
  }, [
    indicators.liq,
    indicatorParams.liq.swingLen,
    indicatorParams.liq.maxPoolsPerSide,
    indicatorParams.liq.maxSweptEvents,
    heavySuiteBars,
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

  const srData = seriesData?.indicators?.sr ?? null;

  const orbIndicator = useMemo(() => {
    if (!indicators.orb_fvg) return null;
    const orbCandles =
      indicatorCandles.length > MAX_HEAVY_ANNOTATION_BARS
        ? indicatorCandles.slice(-MAX_HEAVY_ANNOTATION_BARS)
        : indicatorCandles;
    return buildOrbChartIndicator({
      candles: orbCandles,
      symbol,
      timeframe,
      decimals,
      isDark,
    });
  }, [indicators.orb_fvg, indicatorCandles, symbol, timeframe, decimals, isDark]);

  // Use the actual replay prefix or the latest feed snapshot, including its close event.
  const waveLastClosed = isReplayActive || Boolean(
    liveCandle?.isClosed && liveCandle.symbol === symbol && liveCandle.timeframe === timeframe &&
    toUnixSeconds(liveCandle.time) === toUnixSeconds(candles.at(-1)?.time ?? 0),
  );
  const waveCandles = waveLastClosed ? candles : indicatorCandles;
  // A mark-price rollover cannot confirm RVOL. Wait for the next Hyperliquid snapshot.
  const snapshot = isReplayActive ? undefined : proprSnapshotCandles;
  const sweepCandles = snapshot ?? waveCandles;
  const sweepLastClosed = !snapshot && waveLastClosed;
  const asianSweep = useMemo(() => {
    if (!indicators.asian_sweep) return null;
    return buildAsianSweepIndicator({
      candles: sweepCandles, symbol, timeframe, decimals, isDark, isVi: locale === "vi",
      lastClosed: sweepLastClosed, settings: indicatorParams.asian_sweep,
    });
  }, [indicators.asian_sweep, indicatorParams.asian_sweep, sweepCandles, symbol, timeframe,
    decimals, isDark, locale, sweepLastClosed]);
  const xauWave = useMemo(() => {
    if (!indicators.xau_wave) return null;
    return buildXauWaveIndicator({
      candles: waveCandles, symbol, timeframe, decimals, isDark, isVi: locale === "vi",
      lastClosed: waveLastClosed,
      showPlan: indicatorParams.xau_wave.showPlan,
      mode: indicatorParams.xau_wave.mode,
    });
  }, [indicators.xau_wave, indicatorParams.xau_wave.showPlan, indicatorParams.xau_wave.mode, waveCandles, symbol, timeframe,
    decimals, isDark, locale, waveLastClosed]);

  const trendSignalsIndicator: TrendSignalsChartResult | null = useMemo(() => {
    if (!indicators.trend_signals) return null;
    return buildTrendSignalsChartIndicator({
      candles: indicatorCandles,
      params: indicatorParams.trend_signals,
      symbol,
      timeframe,
      decimals,
      isDark,
      isVi: locale === "vi",
    });
  }, [
    indicators.trend_signals,
    indicatorParams.trend_signals,
    indicatorCandles,
    symbol,
    timeframe,
    decimals,
    isDark,
    locale,
  ]);

  const chartLines = useMemo(() => {
    const extraTs = trendSignalsIndicator?.lines ?? [];
    return extraTs.length > 0 ? [...baseChartLines, ...extraTs] : baseChartLines;
  }, [baseChartLines, trendSignalsIndicator]);

  const chartBoxes: BoxOverlay[] = useMemo(() => {
    const clean = buildCleanBoxes({
      suite: effectiveSuite,
      smcData,
      srData,
      pivot: effectivePivot,
      candles: indicatorCandles,
      currentPrice,
      atrValue,
      indicators,
      symbol,
      dataSource,
      locale: locale as "vi" | "en",
      timeframe,
      decimals,
      activePositionPrices,
      isDark,
      indicatorParams,
    });
    const extraOrb = orbIndicator?.boxes ?? [];
    const extraTs = trendSignalsIndicator?.boxes ?? [];
    const asia = asianSweep?.boxes ?? [];
    return extraOrb.length > 0 || extraTs.length > 0 || asia.length > 0
      ? [...clean, ...extraOrb, ...extraTs, ...asia]
      : clean;
  }, [
    effectiveSuite,
    smcData,
    srData,
    effectivePivot,
    indicators,
    indicatorParams,
    indicatorCandles,
    currentPrice,
    atrValue,
    symbol,
    dataSource,
    locale,
    timeframe,
    decimals,
    activePositionPrices,
    isDark,
    orbIndicator,
    trendSignalsIndicator,
    asianSweep,
  ]);

  const chartLevels: PriceLevel[] = useMemo(() => {
    const clean = buildCleanLevels({
      suite: effectiveSuite,
      pivot: effectivePivot,
      indicators,
    });
    const extraOrb = orbIndicator?.levels ?? [];
    const extraTs = trendSignalsIndicator?.levels ?? [];
    return extraOrb.length > 0 || extraTs.length > 0
      ? [...clean, ...extraOrb, ...extraTs]
      : clean;
  }, [effectiveSuite, effectivePivot, indicators, orbIndicator, trendSignalsIndicator]);

  const chartMarkers: MarkerOverlay[] = useMemo(() => {
    const clean = buildCleanMarkers({
      suite: effectiveSuite,
      indicators,
      liquiditySweeps,
      isDark,
    });
    const extraOrb = orbIndicator?.markers ?? [];
    const extraTs = trendSignalsIndicator?.markers ?? [];
    return extraOrb.length > 0 || extraTs.length > 0
      ? [...clean, ...extraOrb, ...extraTs]
      : clean;
  }, [
    effectiveSuite,
    indicators,
    liquiditySweeps,
    isDark,
    orbIndicator,
    trendSignalsIndicator,
  ]);

  const chartSegments: SegmentOverlay[] = useMemo(() => {
    const clean = buildCleanSegments({
      suite: effectiveSuite,
      pivot: effectivePivot,
      indicators,
      candles: indicatorCandles,
      currentPrice,
      atrValue,
      decimals,
      timeframe,
      structureEvents: smcData?.structure,
      swings: smcData?.swings,
      premiumDiscount: smcData?.premiumDiscount,
      liquiditySweeps,
      locale: locale as "vi" | "en",
      activePositionPrices,
      isDark,
      indicatorParams,
    });
    const extraOrb = orbIndicator?.segments ?? [];
    const extraTs = trendSignalsIndicator?.segments ?? [];
    return extraOrb.length > 0 || extraTs.length > 0
      ? [...clean, ...extraOrb, ...extraTs]
      : clean;
  }, [
    effectiveSuite,
    effectivePivot,
    indicators,
    indicatorParams,
    indicatorCandles,
    currentPrice,
    atrValue,
    decimals,
    timeframe,
    smcData?.structure,
    smcData?.swings,
    smcData?.premiumDiscount,
    liquiditySweeps,
    locale,
    activePositionPrices,
    isDark,
    orbIndicator,
    trendSignalsIndicator,
  ]);

  const chartPolylines: PolylineOverlay[] = useMemo(() => {
    return buildCleanPolylines({
      swings: smcData?.swings,
      indicators,
      candles: indicatorCandles,
    });
  }, [smcData?.swings, indicators, indicatorCandles]);

  const chartBands: BandOverlay[] = useMemo(() => {
    if (!indicators.vwap || chartLines.length === 0) return [];
    return buildCleanBands({
      lines: chartLines,
      indicators,
      isDark,
      indicatorParams,
    });
  }, [chartLines, indicators, isDark, indicatorParams]);

  const combinedLevels = useMemo(() => {
    return [...chartLevels, ...tradeOverlays.levels];
  }, [chartLevels, tradeOverlays.levels]);

  const combinedMarkers = useMemo(() => {
    return [...chartMarkers, ...tradeOverlays.markers, ...(xauWave?.markers ?? []), ...(asianSweep?.markers ?? [])].sort(
      (a, b) => a.time - b.time,
    );
  }, [chartMarkers, tradeOverlays.markers, xauWave, asianSweep]);

  const combinedSegments = useMemo(() => {
    return [...chartSegments, ...tradeOverlays.segments, ...(xauWave?.segments ?? []), ...(asianSweep?.segments ?? [])];
  }, [chartSegments, tradeOverlays.segments, xauWave, asianSweep]);

  const orbIndicatorStats: OrbIndicatorStats | null = orbIndicator?.stats ?? null;

  return {
    indicatorCandles,
    suite: effectiveSuite,
    currentPrice,
    liquiditySweeps,
    slWarnings,
    orbIndicatorStats,
    xauWave,
    asianSweep,
    trendSignalsIndicator,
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
