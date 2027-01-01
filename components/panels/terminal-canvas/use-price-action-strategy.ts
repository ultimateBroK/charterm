"use client";

import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import { useMemo, useState, useEffect, useCallback } from "react";
import type {
  Candle,
  PriceLevel,
  MarkerOverlay,
  BoxOverlay,
} from "@/lib/charts/types";
import {
  generatePriceActionSignal,
  type PriceActionSignal,
  type ExecutionModel,
  type PriceActionSetupType,
  SETUP_METADATA,
} from "@/lib/signals/price-action-engine";
import { runPriceActionBacktest, type BacktestTrade } from "@/lib/signals/price-action-backtester";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { NewsEventLite } from "@/lib/signals/news-window";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSeriesResponse, DeskCalendarResponse } from "@/lib/desk";
import { evaluateTradeAgainstCandles, type TradeEvaluationResult } from "@/lib/trading/execution/candle-trade-evaluator";
import { toUnixMillis, toUnixSeconds } from "@/lib/forex/candle";

const STORAGE_KEYS = {
  ENABLED: "desk_chart_pa_strategy_enabled_v1",
  EXECUTION_MODEL: "desk_chart_pa_execution_model_v1",
  SHOW_HISTORICAL: "desk_chart_pa_show_historical_v1",
  SETUP_FILTER: "desk_chart_pa_setup_filter_v1",
} as const;

export type UsePriceActionStrategyProps = {
  symbol: string;
  timeframe: string;
  candles: Candle[];
  accountBalance?: number;
  riskPercent?: number;
  isEnabled?: boolean;
  dataSource?: string;
  decimals?: number;
  livePrice?: number | null;
  isLiveBarUnclosed?: boolean;
  isReplayActive?: boolean;
  defaultShowHistorical?: boolean;
};

export type UsePriceActionStrategyReturn = {
  isEnabled: boolean;
  setIsEnabled: (enabled: boolean) => void;
  toggleIsEnabled: () => void;
  executionModel: ExecutionModel;
  setExecutionModel: (model: ExecutionModel) => void;
  showHistoricalSignals: boolean;
  setShowHistoricalSignals: (show: boolean) => void;
  toggleHistoricalSignals: () => void;
  selectedSetupFilter: "all" | PriceActionSetupType;
  setSelectedSetupFilter: (filter: "all" | PriceActionSetupType) => void;
  signal: PriceActionSignal | null;
  levels: PriceLevel[];
  markers: MarkerOverlay[];
  boxes: BoxOverlay[];
  historicalTrades: BacktestTrade[];
  candles: Candle[];
  htfTimeframe: string;
  isCalculating: boolean;
  evaluateTrade: () => TradeEvaluationResult | null;
  evaluatedTrade: TradeEvaluationResult | null;
};

function getHtfTimeframe(ltfTimeframe: string): string {
  const tf = ltfTimeframe.toLowerCase();
  if (tf === "m1" || tf === "m5" || tf === "m15" || tf === "m30") {
    return "h4";
  }
  if (tf === "h1" || tf === "h4") {
    return "d1";
  }
  return "w1";
}

function resolveDecimals(symbol: string, userDecimals?: number): number {
  if (typeof userDecimals === "number" && !Number.isNaN(userDecimals)) return userDecimals;
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.includes("XAU") || clean.includes("GOLD") || clean.includes("BTC") || clean.includes("ETH")) return 2;
  if (clean.includes("JPY")) return 3;
  return 5;
}

export function usePriceActionStrategy({
  symbol,
  timeframe,
  candles,
  accountBalance = 10_000,
  riskPercent = 0.5,
  isEnabled: controlledIsEnabled,
  dataSource = "gate",
  decimals: userDecimals,
  livePrice,
  isLiveBarUnclosed,
  isReplayActive = false,
  defaultShowHistorical = true,
}: UsePriceActionStrategyProps): UsePriceActionStrategyReturn {
  // Strategy toggle state with localStorage fallback
  const [internalIsEnabled, setInternalIsEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ENABLED);
      return saved !== null ? saved === "true" : true;
    } catch {
      return true;
    }
  });

  const isEnabled = controlledIsEnabled !== undefined ? controlledIsEnabled : internalIsEnabled;

  const setIsEnabled = useCallback((nextVal: boolean) => {
    setInternalIsEnabled(nextVal);
    try {
      localStorage.setItem(STORAGE_KEYS.ENABLED, String(nextVal));
    } catch {}
  }, []);

  const toggleIsEnabled = useCallback(() => {
    setIsEnabled(!isEnabled);
  }, [isEnabled, setIsEnabled]);

  // Execution model: confirmation | retest | limit_ce
  const [executionModel, setExecutionModelState] = useState<ExecutionModel>(() => {
    if (typeof window === "undefined") return "confirmation";
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EXECUTION_MODEL);
      if (saved === "retest" || saved === "limit_ce" || saved === "confirmation") {
        return saved;
      }
    } catch {}
    return "confirmation";
  });

  const setExecutionModel = useCallback((nextModel: ExecutionModel) => {
    setExecutionModelState(nextModel);
    try {
      localStorage.setItem(STORAGE_KEYS.EXECUTION_MODEL, nextModel);
    } catch {}
  }, []);

  // Show historical signal markers
  const [showHistoricalSignals, setShowHistoricalSignalsState] = useState<boolean>(() => {
    if (typeof window === "undefined") return defaultShowHistorical;
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SHOW_HISTORICAL);
      return saved !== null ? saved === "true" : defaultShowHistorical;
    } catch {
      return defaultShowHistorical;
    }
  });

  const setShowHistoricalSignals = useCallback((nextVal: boolean) => {
    setShowHistoricalSignalsState(nextVal);
    try {
      localStorage.setItem(STORAGE_KEYS.SHOW_HISTORICAL, String(nextVal));
    } catch {}
  }, []);

  const toggleHistoricalSignals = useCallback(() => {
    setShowHistoricalSignals(!showHistoricalSignals);
  }, [showHistoricalSignals, setShowHistoricalSignals]);

  // Selected setup filter: all | 6.1..6.6
  const [selectedSetupFilter, setSelectedSetupFilterState] = useState<"all" | PriceActionSetupType>(() => {
    if (typeof window === "undefined") return "all";
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETUP_FILTER);
      if (saved && (saved === "all" || saved in SETUP_METADATA)) {
        return saved as "all" | PriceActionSetupType;
      }
    } catch {}
    return "all";
  });

  const setSelectedSetupFilter = useCallback((nextFilter: "all" | PriceActionSetupType) => {
    setSelectedSetupFilterState(nextFilter);
    try {
      localStorage.setItem(STORAGE_KEYS.SETUP_FILTER, nextFilter);
    } catch {}
  }, []);

  const demo = useDemo();
  const exness = useExness();
  const feed = exness ? "exness" : demo ? "gate-tradfi" : dataSource;
  const htfTimeframe = useMemo(() => getHtfTimeframe(timeframe), [timeframe]);
  const decimals = useMemo(() => resolveDecimals(symbol, userDecimals), [symbol, userDecimals]);

  // 1. Fetch HTF candle series for multi-timeframe structure
  const { data: htfSeriesData, loading: htfLoading } = useDeskFetch<DeskSeriesResponse>(
    isEnabled ? `/api/desk/series?symbol=${symbol}&timeframe=${htfTimeframe}&source=${feed}` : null,
    { refreshIntervalMs: 120_000 }
  );

  // 2. Fetch High-impact Calendar events for News Blackout check
  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    isEnabled ? `/api/desk/calendar?scope=next_24h&minImpact=high` : null,
    { refreshIntervalMs: 300_000 }
  );

  // Convert client candles to OhlcBar[]
  const ltfBars = useMemo((): OhlcBar[] => {
    if (!candles || candles.length === 0) return [];
    return candles.map((c) => ({
      timestamp: toUnixMillis(c.time),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume,
    }));
  }, [candles]);

  const htfBars = useMemo((): OhlcBar[] | undefined => {
    if (!htfSeriesData?.candle?.data || !Array.isArray(htfSeriesData.candle.data)) {
      return undefined;
    }
    return htfSeriesData.candle.data.map((c) => ({
      timestamp: c.timestamp ?? (c.time ? toUnixMillis(c.time) : Date.now()),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: (c as { volume?: number }).volume,
    }));
  }, [htfSeriesData]);

  const calendarEvents = useMemo((): NewsEventLite[] => {
    if (!calendarData?.events || !Array.isArray(calendarData.events)) return [];
    return calendarData.events.map((e) => ({
      title: e.title,
      currency: e.currency,
      impact: e.impact,
      at: e.at,
    }));
  }, [calendarData]);

  // 3. Compute active Price Action Signal
  const signal = useMemo((): PriceActionSignal | null => {
    if (!isEnabled || ltfBars.length === 0) return null;

    const currentPrice =
      typeof livePrice === "number" && !Number.isNaN(livePrice)
        ? livePrice
        : ltfBars[ltfBars.length - 1]?.close;

    const effectiveNow =
      isReplayActive && ltfBars.length > 0
        ? ltfBars[ltfBars.length - 1]!.timestamp
        : Date.now();

    return generatePriceActionSignal({
      symbol,
      ltfBars,
      htfBars,
      timeframe,
      htfTimeframe,
      accountBalance,
      riskPercent,
      executionModel,
      calendarEvents,
      now: effectiveNow,
      decimals,
      livePrice: currentPrice,
      isLiveBarUnclosed: isReplayActive
        ? false
        : typeof isLiveBarUnclosed === "boolean"
          ? isLiveBarUnclosed
          : typeof livePrice === "number" && !Number.isNaN(livePrice),
    });
  }, [
    isEnabled,
    symbol,
    ltfBars,
    htfBars,
    timeframe,
    htfTimeframe,
    accountBalance,
    riskPercent,
    executionModel,
    calendarEvents,
    decimals,
    livePrice,
    isLiveBarUnclosed,
    isReplayActive,
  ]);

  // 4. Compute Historical signals via Backtester (last 150 bars)
  const historicalTrades = useMemo(() => {
    if (!isEnabled || !showHistoricalSignals || ltfBars.length < 20) return [];
    try {
      const backtestBars = ltfBars.length > 150 ? ltfBars.slice(-150) : ltfBars;
      const res = runPriceActionBacktest({
        symbol,
        ltfBars: backtestBars,
        htfBars,
        timeframe,
        htfTimeframe,
        initialBalance: accountBalance,
        riskPercent,
        executionModel,
        calendarEvents,
        decimals,
      });
      return res.trades || [];
    } catch {
      return [];
    }
  }, [
    isEnabled,
    showHistoricalSignals,
    symbol,
    ltfBars,
    htfBars,
    timeframe,
    htfTimeframe,
    accountBalance,
    riskPercent,
    executionModel,
    calendarEvents,
  ]);

  // 5. Transform Signal to Aurora Chart Levels
  const levels = useMemo((): PriceLevel[] => {
    if (!isEnabled || !signal) {
      return [];
    }

    const isOutcomeFinished =
      signal.executionStatus === "in_profit" || signal.executionStatus === "invalidated";
    const hasValidCoordinates =
      signal.entryPrice > 0 && signal.stopLoss > 0 && signal.takeProfit1 > 0;
    const isDisplayable =
      (signal.executable && signal.stance !== "wait") ||
      (isOutcomeFinished && hasValidCoordinates);

    if (!isDisplayable) {
      return [];
    }

    if (selectedSetupFilter !== "all" && signal.setup !== selectedSetupFilter) {
      return [];
    }

    const result: PriceLevel[] = [];
    const isTp1Hit = signal.executionStatus === "in_profit";
    const isSlHit = signal.executionStatus === "invalidated";

    // Entry Ray (Blue dashed)
    result.push({
      price: signal.entryPrice,
      title: `PA ENTRY: ${signal.entryPrice.toFixed(decimals)}`,
      color: "#60a5fa",
      dashed: true,
      textColor: "#93c5fd",
    });

    // Stop Loss Ray (Red solid)
    const riskUsdFmt = signal.riskUsd.toFixed(2);
    result.push({
      price: signal.stopLoss,
      title: isSlHit
        ? `SL HIT: ${signal.stopLoss.toFixed(decimals)} (-1.0R)`
        : `PA SL: ${signal.stopLoss.toFixed(decimals)} (-1R / $${riskUsdFmt})`,
      color: "#f43f5e",
      dashed: false,
      textColor: isSlHit ? "#ff4d6a" : "#fda4af",
    });

    // Take Profit 1 (Emerald solid >= 2.0R)
    result.push({
      price: signal.takeProfit1,
      title: isTp1Hit
        ? `TP1 HIT: ${signal.takeProfit1.toFixed(decimals)} (+${signal.rrRatio.toFixed(1)}R)`
        : `PA TP1: ${signal.takeProfit1.toFixed(decimals)} (+${signal.rrRatio.toFixed(1)}R)`,
      color: "#00c896",
      dashed: false,
      textColor: isTp1Hit ? "#00ffb4" : "#6ee7b7",
    });

    // Take Profit 2 (Dark emerald dashed)
    if (signal.takeProfit2 > 0 && Math.abs(signal.takeProfit2 - signal.takeProfit1) > 1e-6) {
      result.push({
        price: signal.takeProfit2,
        title: `PA TP2: ${signal.takeProfit2.toFixed(decimals)}`,
        color: "#059669",
        dashed: true,
        textColor: "#34d399",
      });
    }

    return result;
  }, [isEnabled, signal, selectedSetupFilter, decimals]);

  // 6. Transform Signal & Historical Trades to Aurora Chart Markers
  const markers = useMemo((): MarkerOverlay[] => {
    if (!isEnabled) return [];
    const list: MarkerOverlay[] = [];

    // Historical markers (Backtest trades)
    if (showHistoricalSignals && historicalTrades.length > 0) {
      for (const t of historicalTrades) {
        if (selectedSetupFilter !== "all" && t.setup !== selectedSetupFilter) {
          continue;
        }

        const entryTimeSec = toUnixSeconds(t.entryTimestamp);

        const isWin = t.pnlR > 0;
        const color = isWin ? "#00c896" : "#f43f5e";
        const shape = t.direction === "buy" ? "arrowUp" : "arrowDown";
        const position = t.direction === "buy" ? "belowBar" : "aboveBar";

        list.push({
          time: entryTimeSec,
          position,
          shape,
          color,
          text: `PA ${t.direction.toUpperCase()} ${isWin ? `+${t.pnlR.toFixed(1)}R` : `${t.pnlR.toFixed(1)}R`}`,
          price: t.entryPrice,
        });

        // Exit Marker for backtest trade
        if (t.exitTimestamp && t.exitPrice) {
          const exitTimeSec = toUnixSeconds(t.exitTimestamp);
          if (t.exitReason === "take_profit" || t.exitReason === "tp2_hit" || t.exitReason === "be_after_tp1") {
            list.push({
              time: exitTimeSec,
              position: t.direction === "buy" ? "aboveBar" : "belowBar",
              shape: "circle",
              color: "#00c896",
              text: `TP HIT (+${t.pnlR.toFixed(1)}R)`,
              price: t.exitPrice,
            });
          } else if (t.exitReason === "stop_loss") {
            list.push({
              time: exitTimeSec,
              position: t.direction === "buy" ? "belowBar" : "aboveBar",
              shape: "square",
              color: "#f43f5e",
              text: "SL HIT (-1.0R)",
              price: t.exitPrice,
            });
          }
        }
      }
    }

    // Live Signal Markers
    if (
      signal &&
      (selectedSetupFilter === "all" || signal.setup === selectedSetupFilter)
    ) {
      const isOutcomeFinished =
        signal.executionStatus === "in_profit" || signal.executionStatus === "invalidated";
      const isActive = signal.executable && signal.stance !== "wait";
      const hasValidCoordinates =
        signal.entryPrice > 0 && signal.stopLoss > 0 && signal.takeProfit1 > 0;

      const isBuy = signal.outcome?.direction
        ? signal.outcome.direction === "buy"
        : signal.stance === "buy" || signal.takeProfit1 > signal.entryPrice;

      if (isActive) {
        const triggerTimeMs = signal.confirmedBarTime || signal.timestamp;
        const triggerTimeSec = toUnixSeconds(triggerTimeMs);

        list.push({
          time: triggerTimeSec,
          position: isBuy ? "belowBar" : "aboveBar",
          shape: isBuy ? "arrowUp" : "arrowDown",
          color: isBuy ? "#00c896" : "#f43f5e",
          text: `PA ${signal.scorecard.grade} (${signal.scorecard.totalScore}/9)`,
          price: signal.entryPrice,
        });
      } else if (isOutcomeFinished && hasValidCoordinates) {
        const triggerTimeMs = signal.confirmedBarTime || signal.timestamp;
        const triggerTimeSec = toUnixSeconds(triggerTimeMs);

        // Entry Marker
        list.push({
          time: triggerTimeSec,
          position: isBuy ? "belowBar" : "aboveBar",
          shape: isBuy ? "arrowUp" : "arrowDown",
          color: isBuy ? "#00c896" : "#f43f5e",
          text: `PA ${signal.scorecard.grade} (${signal.scorecard.totalScore}/9)`,
          price: signal.entryPrice,
        });

        // Exit Marker at hit time/price
        const exitTimeMs = signal.outcome?.hitTime || signal.timestamp;
        const exitTimeSec = toUnixSeconds(exitTimeMs);

        if (signal.executionStatus === "in_profit") {
          list.push({
            time: exitTimeSec,
            position: isBuy ? "aboveBar" : "belowBar",
            shape: "circle",
            color: "#00c896",
            text: `TP1 HIT (+${signal.rrRatio.toFixed(1)}R)`,
            price: signal.takeProfit1,
          });
        } else if (signal.executionStatus === "invalidated") {
          list.push({
            time: exitTimeSec,
            position: isBuy ? "belowBar" : "aboveBar",
            shape: "circle",
            color: "#f43f5e",
            text: "SL HIT (-1.0R)",
            price: signal.stopLoss,
          });
        }
      }
    }

    return list;
  }, [isEnabled, showHistoricalSignals, historicalTrades, selectedSetupFilter, signal]);

  // 7. Transform Signal to Aurora Chart Boxes (R:R target boxes + POI zone)
  const boxes = useMemo((): BoxOverlay[] => {
    if (!isEnabled || !signal) {
      return [];
    }

    const isOutcomeFinished =
      signal.executionStatus === "in_profit" || signal.executionStatus === "invalidated";
    const hasValidCoordinates =
      signal.entryPrice > 0 && signal.stopLoss > 0 && signal.takeProfit1 > 0;
    const isDisplayable =
      (signal.executable && signal.stance !== "wait") ||
      (isOutcomeFinished && hasValidCoordinates);

    if (!isDisplayable) {
      return [];
    }

    if (selectedSetupFilter !== "all" && signal.setup !== selectedSetupFilter) {
      return [];
    }

    const result: BoxOverlay[] = [];
    const triggerTimeMs = signal.confirmedBarTime || signal.timestamp;
    const triggerTimeSec = toUnixSeconds(triggerTimeMs);

    const isTp1Hit = signal.executionStatus === "in_profit";
    const isSlHit = signal.executionStatus === "invalidated";

    // Reward projection box (emerald glass)
    const riskUsdFmt = signal.riskUsd.toFixed(2);
    result.push({
      id: `pa-box-profit-${signal.timestamp}`,
      top: Math.max(signal.entryPrice, signal.takeProfit1),
      bottom: Math.min(signal.entryPrice, signal.takeProfit1),
      startTime: triggerTimeSec,
      extendRight: true,
      color: isTp1Hit
        ? "rgba(0, 200, 150, 0.14)"
        : isSlHit
          ? "rgba(0, 200, 150, 0.03)"
          : "rgba(0, 200, 150, 0.05)",
      borderColor: isTp1Hit
        ? "rgba(0, 200, 150, 0.72)"
        : isSlHit
          ? "rgba(0, 200, 150, 0.16)"
          : "rgba(0, 200, 150, 0.30)",
      borderStyle: isTp1Hit ? "solid" : "dashed",
      borderWidth: isTp1Hit ? 1.5 : 1,
      label: isTp1Hit
        ? `+${signal.rrRatio.toFixed(1)}R TP TARGET REACHED`
        : `+${signal.rrRatio.toFixed(1)}R TP`,
      labelAlign: "top-right",
      labelColor: isTp1Hit ? "#00ffb4" : "#34d399",
    });

    // Risk zone box (rose glass)
    result.push({
      id: `pa-box-risk-${signal.timestamp}`,
      top: Math.max(signal.entryPrice, signal.stopLoss),
      bottom: Math.min(signal.entryPrice, signal.stopLoss),
      startTime: triggerTimeSec,
      extendRight: true,
      color: isSlHit
        ? "rgba(244, 63, 94, 0.14)"
        : isTp1Hit
          ? "rgba(244, 63, 94, 0.03)"
          : "rgba(244, 63, 94, 0.05)",
      borderColor: isSlHit
        ? "rgba(244, 63, 94, 0.72)"
        : isTp1Hit
          ? "rgba(244, 63, 94, 0.16)"
          : "rgba(244, 63, 94, 0.30)",
      borderStyle: isSlHit ? "solid" : "dashed",
      borderWidth: isSlHit ? 1.5 : 1,
      label: isSlHit
        ? "-1.0R STOPPED OUT"
        : `-1R ($${riskUsdFmt})`,
      labelAlign: "bottom-right",
      labelColor: isSlHit ? "#ff4d6a" : "#fb7185",
    });

    // POI zone box (if entryMin and entryMax exist)
    if (signal.entryMin > 0 && signal.entryMax > 0 && signal.entryMax > signal.entryMin) {
      result.push({
        id: `pa-box-poi-${signal.timestamp}`,
        top: signal.entryMax,
        bottom: signal.entryMin,
        startTime: triggerTimeSec,
        extendRight: true,
        color: "rgba(96, 165, 250, 0.12)",
        borderColor: "rgba(96, 165, 250, 0.4)",
        borderStyle: "solid",
        borderWidth: 1,
        label: `POI: ${signal.setupNameVi}`,
        labelAlign: "top-left",
        labelColor: "#93c5fd",
      });
    }

    return result;
  }, [isEnabled, signal, selectedSetupFilter]);

  const evaluateTrade = useCallback((): TradeEvaluationResult | null => {
    if (!candles || candles.length === 0 || !signal || signal.entryPrice <= 0) {
      return null;
    }
    const direction = signal.outcome?.direction
      ? signal.outcome.direction
      : signal.stance === "sell" || signal.takeProfit1 < signal.entryPrice
        ? "sell"
        : "buy";

    const tradeBars = candles.map((b) => ({
      timestamp: toUnixMillis(b.time),
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
    }));

    return evaluateTradeAgainstCandles({
      type: direction,
      entryPrice: signal.entryPrice,
      sl: signal.stopLoss,
      tp: signal.takeProfit1,
      bars: tradeBars,
      symbol,
      entryTime: signal.confirmedBarTime || signal.timestamp,
      decimals,
      exactHitPrice: true,
    });
  }, [candles, signal, symbol, decimals]);

  const evaluatedTrade = useMemo(() => evaluateTrade(), [evaluateTrade]);

  return {
    isEnabled,
    setIsEnabled,
    toggleIsEnabled,
    executionModel,
    setExecutionModel,
    showHistoricalSignals,
    setShowHistoricalSignals,
    toggleHistoricalSignals,
    selectedSetupFilter,
    setSelectedSetupFilter,
    signal,
    levels,
    markers,
    boxes,
    historicalTrades,
    candles,
    htfTimeframe,
    isCalculating: htfLoading,
    evaluateTrade,
    evaluatedTrade,
  };
}
