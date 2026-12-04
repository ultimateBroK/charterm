"use client";

import { useEffect, useMemo, useState } from "react";
import { evaluateEntrySignalAtBar } from "@/lib/algo/backtester";
import { precomputeAlgoFeatures } from "@/lib/algo/features";
import type { SavedAlgoStrategy } from "@/lib/algo/types";
import type {
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingMarker,
} from "@/lib/charts/types";
import type { OhlcBar } from "@/lib/forex/analyze";
import { toUnixSeconds } from "@/lib/forex/candle";
import { getAlgoPriceDecimals } from "@/lib/algo/types";

export interface PinnedAlgoOverlayState {
  pinnedStrategies: SavedAlgoStrategy[];
  activeStrategy: SavedAlgoStrategy | null;
  activeSignal: {
    direction: "buy" | "sell";
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
    reason: string;
    timestampMs: number;
  } | null;
  markers: TradingMarker[];
  levels: TradingLevel[];
  boxes: TradingBox[];
}

export function usePinnedAlgoOverlay(options: {
  symbol: string;
  candles: TradingCandle[];
  enabled?: boolean;
}): PinnedAlgoOverlayState {
  const { symbol, candles, enabled = true } = options;
  const [pinnedStrategies, setPinnedStrategies] = useState<SavedAlgoStrategy[]>([]);

  useEffect(() => {
    if (!enabled || !symbol) {
      setPinnedStrategies([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/desk/algo/strategies?symbol=${encodeURIComponent(symbol.toUpperCase())}&pinned=1`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.ok && Array.isArray(data.strategies)) {
          setPinnedStrategies(data.strategies);
        }
      })
      .catch(() => {
        if (!cancelled) setPinnedStrategies([]);
      });
    return () => {
      cancelled = true;
    };
  }, [symbol, enabled]);

  const activeStrategy = pinnedStrategies[0] ?? null;

  return useMemo(() => {
    if (!activeStrategy || candles.length < 30) {
      return {
        pinnedStrategies,
        activeStrategy,
        activeSignal: null,
        markers: [],
        levels: [],
        boxes: [],
      };
    }

    const bars: OhlcBar[] = candles.map((c) => ({
      timestamp: c.time < 1e11 ? c.time * 1000 : c.time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume,
    }));

    const cache = precomputeAlgoFeatures(bars, undefined, "none");
    const specNoHtf = {
      ...activeStrategy.spec,
      filters: { ...activeStrategy.spec.filters, htfBiasAlignment: false },
    };

    const markers: TradingMarker[] = [];
    const levels: TradingLevel[] = [];
    const boxes: TradingBox[] = [];

    let lastSignal: PinnedAlgoOverlayState["activeSignal"] = null;
    const startIdx = Math.max(20, bars.length - 200);
    const decimals = getAlgoPriceDecimals(symbol);

    for (let i = startIdx; i < bars.length - 1; i++) {
      const sig = evaluateEntrySignalAtBar(specNoHtf, cache, i);
      if (!sig) continue;
      const bar = bars[i]!;
      const isBuy = sig.direction === "buy";
      const risk = Math.abs(bar.close - sig.slPrice);
      const tp = isBuy
        ? bar.close + risk * activeStrategy.spec.exit.tpRr
        : bar.close - risk * activeStrategy.spec.exit.tpRr;

      markers.push({
        time: toUnixSeconds(bar.timestamp),
        position: isBuy ? "belowBar" : "aboveBar",
        shape: isBuy ? "arrowUp" : "arrowDown",
        color: isBuy ? "#00c896" : "#f43f5e",
        text: `ALGO ${isBuy ? "B" : "S"}`,
        price: bar.close,
        kind: "custom",
      });

      lastSignal = {
        direction: sig.direction,
        entryPrice: bar.close,
        stopLoss: sig.slPrice,
        takeProfit: tp,
        reason: sig.reason,
        timestampMs: bar.timestamp,
      };
    }

    if (lastSignal) {
      const startSec = toUnixSeconds(lastSignal.timestampMs);
      levels.push(
        {
          price: lastSignal.entryPrice,
          title: `ALGO ENTRY ${lastSignal.entryPrice.toFixed(decimals)}`,
          color: "#38bdf8",
          dashed: true,
        },
        {
          price: lastSignal.stopLoss,
          title: `ALGO SL ${lastSignal.stopLoss.toFixed(decimals)}`,
          color: "#f43f5e",
        },
        {
          price: lastSignal.takeProfit,
          title: `ALGO TP ${lastSignal.takeProfit.toFixed(decimals)}`,
          color: "#00c896",
        },
      );
      boxes.push({
        id: `algo-pinned-tp-${lastSignal.timestampMs}`,
        top: Math.max(lastSignal.entryPrice, lastSignal.takeProfit),
        bottom: Math.min(lastSignal.entryPrice, lastSignal.takeProfit),
        startTime: startSec,
        extendRight: true,
        color: "rgba(0, 200, 150, 0.08)",
        borderColor: "rgba(0, 200, 150, 0.45)",
        borderStyle: "dashed",
        label: `ALGO TP +${activeStrategy.spec.exit.tpRr.toFixed(1)}R`,
        labelAlign: "top-right",
        labelColor: "#00c896",
        kind: "risk_reward",
      });
    }

    return {
      pinnedStrategies,
      activeStrategy,
      activeSignal: lastSignal,
      markers,
      levels,
      boxes,
    };
  }, [pinnedStrategies, activeStrategy, candles, symbol]);
}
