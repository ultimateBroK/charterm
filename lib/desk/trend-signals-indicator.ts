import type {
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingSegment,
} from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import { getBarTime, type SuiteBar } from "@/lib/forex/indicators/suite/types";
import {
  computeTrendSignalsPro,
  type TrendSignalEngine,
  type TrendSignalsOptions,
  type TrendSignalsProResult,
} from "@/lib/forex/indicators/suite/signals/trend-signals-pro";

export type TrendSignalsChartParams = Required<TrendSignalsOptions> & {
  showTrailLine: boolean;
  showRrBox: boolean;
  showTpMarkers: boolean;
  showPerfTable: boolean;
};

export type TrendSignalsChartResult = {
  result: TrendSignalsProResult;
  lines: TradingLine[];
  boxes: TradingBox[];
  levels: TradingLevel[];
  segments: TradingSegment[];
  markers: TradingMarker[];
  decimals: number;
  symbol: string;
  timeframe: string;
};

export const TREND_ENGINE_LABELS: Record<
  TrendSignalEngine,
  { short: string; labelVi: string; labelEn: string }
> = {
  twin_trend: {
    short: "Twin",
    labelVi: "Twin Trend Volatility (Khuyên Dùng)",
    labelEn: "Twin Trend Volatility (Recommended)",
  },
  chandelier: {
    short: "Chan",
    labelVi: "Chandelier Volatility (1-Bar)",
    labelEn: "Chandelier Volatility (1-Bar)",
  },
  chandelier_pro: {
    short: "ChanPro",
    labelVi: "Chandelier Pro (Hysteresis)",
    labelEn: "Chandelier Pro (Hysteresis)",
  },
  supertrend: {
    short: "ST",
    labelVi: "SuperTrend ATR Trailing",
    labelEn: "SuperTrend ATR Trailing",
  },
  range_filter: {
    short: "RF",
    labelVi: "Range Filter Pro",
    labelEn: "Range Filter Pro",
  },
};

export function buildTrendSignalsChartIndicator(opts: {
  candles: TradingCandle[];
  params: TrendSignalsChartParams;
  symbol: string;
  timeframe: string;
  decimals: number;
  isDark?: boolean;
  isVi?: boolean;
}): TrendSignalsChartResult {
  const { candles, params, symbol, timeframe, decimals, isDark = true, isVi = false } = opts;

  const suiteBars: SuiteBar[] = candles.map((c) => ({
    time: toUnixSeconds(c.time),
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume ?? 0,
  }));

  const result = computeTrendSignalsPro(suiteBars, params);
  const lines: TradingLine[] = [];
  const boxes: TradingBox[] = [];
  const levels: TradingLevel[] = [];
  const segments: TradingSegment[] = [];
  const markers: TradingMarker[] = [];

  if (candles.length === 0) {
    return {
      result,
      lines,
      boxes,
      levels,
      segments,
      markers,
      decimals,
      symbol: symbol.toUpperCase(),
      timeframe,
    };
  }

  const buyCol = isDark ? "#00BCD4" : "#0891B2";
  const sellCol = isDark ? "#E91E63" : "#DB2777";
  const tpCol = isDark ? "#00E676" : "#059669";
  const slCol = isDark ? "#EF4444" : "#DC2626";
  const beCol = isDark ? "#00BCD4" : "#0284C7";
  const entryCol = isDark ? "#64748B" : "#475569";

  // 1. Optional Trailing Stop Line split into bullish & bearish regime segments
  if (params.showTrailLine && result.trailStops.length === candles.length) {
    const bullData: Array<{ time: number; value: number }> = [];
    const bearData: Array<{ time: number; value: number }> = [];
    for (let i = 0; i < candles.length; i++) {
      const t = getBarTime(suiteBars[i]!);
      const dir = result.signalDirs[i]!;
      const val = result.trailStops[i]!;
      bullData.push({ time: t, value: dir === 1 ? val : Number.NaN });
      bearData.push({ time: t, value: dir === -1 ? val : Number.NaN });
    }
    lines.push(
      {
        key: "trend-signals-trail-bull",
        color: buyCol,
        data: bullData,
        lineWidth: 1.5,
        lineStyle: 0,
        priceLineVisible: false,
        lastValueVisible: false,
      },
      {
        key: "trend-signals-trail-bear",
        color: sellCol,
        data: bearData,
        lineWidth: 1.5,
        lineStyle: 0,
        priceLineVisible: false,
        lastValueVisible: false,
      },
    );
  }

  // 2. Buy / Sell & TP1 / TP2 / TP3 / BE / SL / Reversal Exit Markers
  const latestSignalIdx = (() => {
    for (let i = result.events.length - 1; i >= 0; i--) {
      const k = result.events[i]!.kind;
      if (k === "buy" || k === "sell") return i;
    }
    return -1;
  })();

  for (let i = 0; i < result.events.length; i++) {
    const ev = result.events[i]!;
    if (ev.kind === "buy") {
      markers.push({
        time: ev.time,
        position: "belowBar",
        color: buyCol,
        shape: "arrowUp",
        text: ev.isReentry ? "BUY+" : "BUY",
        price: ev.price,
        kind: "signal",
        variant: "solid",
        priority: i === latestSignalIdx ? 82 : ev.isReentry ? 72 : 76,
      });
    } else if (ev.kind === "sell") {
      markers.push({
        time: ev.time,
        position: "aboveBar",
        color: sellCol,
        shape: "arrowDown",
        text: ev.isReentry ? "SELL+" : "SELL",
        price: ev.price,
        kind: "signal",
        variant: "solid",
        priority: i === latestSignalIdx ? 82 : ev.isReentry ? 72 : 76,
      });
    } else if (params.showTpMarkers) {
      if (ev.kind === "tp1" || ev.kind === "tp2" || ev.kind === "tp3") {
        const tag = ev.kind.toUpperCase();
        markers.push({
          time: ev.time,
          position: ev.isLong ? "aboveBar" : "belowBar",
          color: tpCol,
          shape: "circle",
          text: tag,
          price: ev.price,
          kind: "history",
          variant: "subtle",
          priority: ev.kind === "tp3" ? 28 : 24,
        });
      } else if (ev.kind === "be") {
        markers.push({
          time: ev.time,
          position: ev.isLong ? "belowBar" : "aboveBar",
          color: beCol,
          shape: "circle",
          text: "BE",
          price: ev.price,
          kind: "history",
          variant: "subtle",
          priority: 26,
        });
      } else if (ev.kind === "sl") {
        markers.push({
          time: ev.time,
          position: ev.isLong ? "belowBar" : "aboveBar",
          color: slCol,
          shape: "circle",
          text: "SL",
          price: ev.price,
          kind: "history",
          variant: "subtle",
          priority: 26,
        });
      }
    }
  }

  // 3. Active / Latest Trade TP/SL Plan Box & Target Lines (indi.pine lines 1434-1615)
  const trade = result.currentTrade;
  if (params.showRrBox && trade) {
    const lastSec = getBarTime(suiteBars[suiteBars.length - 1]!);
    const approxBarSec =
      suiteBars.length >= 2
        ? Math.max(
            60,
            getBarTime(suiteBars[suiteBars.length - 1]!) -
              getBarTime(suiteBars[suiteBars.length - 2]!),
          )
        : 300;
    const x1 = trade.entryTime;
    const x2 = trade.isActive
      ? lastSec + approxBarSec * 12
      : Math.max(x1 + approxBarSec, trade.exitTime ?? lastSec);

    const displaySl = !trade.isActive && !trade.slHit ? trade.initSlPrice : trade.slPrice;
    const tickEps = Math.pow(10, -Math.max(0, decimals)) * 0.5;
    const isSlAtEntry = Math.abs(displaySl - trade.entryPrice) < tickEps;
    const isSlAtTp1 = Math.abs(displaySl - trade.tp1Price) < tickEps;
    const isSlAtTp2 = Math.abs(displaySl - trade.tp2Price) < tickEps;
    const isSlAtTp3 = Math.abs(displaySl - trade.tp3Price) < tickEps;
    const slCoincides = isSlAtEntry || isSlAtTp1 || isSlAtTp2 || isSlAtTp3;

    const isInProfit = trade.isLong
      ? displaySl > trade.entryPrice
      : displaySl < trade.entryPrice;
    const dynamicSlCol = trade.slHit
      ? slCol
      : trade.isActive && isInProfit
        ? tpCol
        : trade.isActive && isSlAtEntry
          ? beCol
          : slCol;

    const riskPts = Math.max(tickEps * 2, Math.abs(trade.entryPrice - trade.initSlPrice));
    const lockedR = Math.abs(displaySl - trade.entryPrice) / riskPts;

    boxes.push({
      id: `tsp-rr-${trade.id}`,
      kind: "risk_reward",
      top: Math.max(trade.tp3Price, trade.initSlPrice),
      bottom: Math.min(trade.tp3Price, trade.initSlPrice),
      startTime: x1,
      endTime: x2,
      color: isDark ? "rgba(52, 168, 83, 0.10)" : "rgba(5, 150, 105, 0.12)",
      riskReward: {
        entry: trade.entryPrice,
        target: trade.tp3Price,
        stop: trade.initSlPrice,
        ratio: params.tp3Mult,
      },
    });

    const entryStatus = trade.isActive
      ? isSlAtEntry
        ? " [BE 0R]"
        : ""
      : trade.slHit
        ? isVi
          ? " [SL]"
          : " [SL Hit]"
        : trade.beHit
          ? " [BE]"
          : isVi
            ? " [Chốt]"
            : " [Closed]";

    segments.push(
      {
        id: `tsp-seg-entry-${trade.id}`,
        t1: x1,
        y1: trade.entryPrice,
        t2: x2,
        y2: trade.entryPrice,
        color: entryCol,
        lineWidth: 1.25,
        lineStyle: "solid",
        hoverLabel: `Entry ${trade.entryPrice.toFixed(decimals)}${entryStatus}`,
        labelLane: "inline",
        labelPosition: "right",
      },
      {
        id: `tsp-seg-tp1-${trade.id}`,
        t1: x1,
        y1: trade.tp1Price,
        t2: x2,
        y2: trade.tp1Price,
        color: tpCol,
        lineWidth: 1,
        lineStyle: trade.tp1Hit ? "solid" : "dashed",
        label: `TP1 (${params.tp1Mult}R) ${trade.tp1Price.toFixed(decimals)}${isSlAtTp1 ? " 🔒" : ""}`,
        labelLane: "inline",
        labelPosition: "right",
      },
      {
        id: `tsp-seg-tp2-${trade.id}`,
        t1: x1,
        y1: trade.tp2Price,
        t2: x2,
        y2: trade.tp2Price,
        color: tpCol,
        lineWidth: 1,
        lineStyle: trade.tp2Hit ? "solid" : "dashed",
        label: `TP2 (${params.tp2Mult}R) ${trade.tp2Price.toFixed(decimals)}${isSlAtTp2 ? " 🔒" : ""}`,
        labelLane: "inline",
        labelPosition: "right",
      },
      {
        id: `tsp-seg-tp3-${trade.id}`,
        t1: x1,
        y1: trade.tp3Price,
        t2: x2,
        y2: trade.tp3Price,
        color: tpCol,
        lineWidth: 1.25,
        lineStyle: "solid",
        label: `TP3 (${params.tp3Mult}R) ${trade.tp3Price.toFixed(decimals)}${isSlAtTp3 ? " 🔒" : ""}`,
        labelLane: "inline",
        labelPosition: "right",
      },
    );

    if (!slCoincides) {
      const slLabel = trade.slHit
        ? `SL Hit ${displaySl.toFixed(decimals)}`
        : trade.isActive && isInProfit
          ? `Trail +${lockedR.toFixed(1)}R ${displaySl.toFixed(decimals)}`
          : `SL ${displaySl.toFixed(decimals)}`;
      segments.push({
        id: `tsp-seg-sl-${trade.id}`,
        t1: x1,
        y1: displaySl,
        t2: x2,
        y2: displaySl,
        color: dynamicSlCol,
        lineWidth: 1.25,
        lineStyle: "dashed",
        label: slLabel,
        labelLane: "inline",
        labelPosition: "right",
      });
    }
  }

  return {
    result,
    lines,
    boxes,
    levels,
    segments,
    markers,
    decimals,
    symbol: symbol.toUpperCase(),
    timeframe,
  };
}
