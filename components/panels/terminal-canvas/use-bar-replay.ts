import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import type {
  TimelineMark,
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPolyline,
  TradingSegment,
} from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import { sessionEventLog, type CommitteeVerdictEvent } from "@/lib/chat/event-log";

export function mapReplayMarkersToTradingMarkers(
  replayMarkers: UseBarReplayReturn["replayMarkers"],
): TradingMarker[] {
  return replayMarkers.map((rm) => {
    const isBuy = rm.type === "BUY";
    const isSell = rm.type === "SELL";
    return {
      time: toUnixSeconds(rm.time),
      position: isBuy ? "belowBar" : isSell ? "aboveBar" : "inBar",
      color: isBuy ? "#00d67d" : isSell ? "#ff4660" : "#94a3b8",
      shape: isBuy ? "arrowUp" : isSell ? "arrowDown" : "circle",
      text: `AI ${rm.type}`,
    };
  });
}

/**
 * Strips any chart primitive extending beyond the active replay cursor timestamp
 * so Bar Replay remains strictly free of future lookahead bias.
 */
export function filterPrimitivesForReplay(params: {
  cursorTime: number | null | undefined;
  boxes: TradingBox[];
  lines: TradingLine[];
  segments: TradingSegment[];
  polylines: TradingPolyline[];
  bands: TradingBand[];
  markers: TradingMarker[];
  marks: TimelineMark[];
  levels: TradingLevel[];
}) {
  const { cursorTime, boxes, lines, segments, polylines, bands, markers, marks, levels } = params;
  if (cursorTime == null || !Number.isFinite(cursorTime)) {
    return { boxes, lines, segments, polylines, bands, markers, marks, levels };
  }
  const cursorSec = toUnixSeconds(cursorTime);

  return {
    boxes: boxes
      .filter((b) => b.startTime == null || toUnixSeconds(b.startTime) <= cursorSec)
      .map((b) =>
        !b.id.startsWith("forecast-proj-") &&
        b.endTime != null &&
        toUnixSeconds(b.endTime) > cursorSec
          ? { ...b, endTime: cursorSec }
          : b,
      ),
    lines: lines.map((l) => ({
      ...l,
      data: l.data.filter((pt) => toUnixSeconds(pt.time) <= cursorSec),
    })),
    segments: segments.filter((s) => {
      const t1Ok = s.t1 == null || toUnixSeconds(s.t1) <= cursorSec;
      if (s.id.startsWith("forecast-proj-")) return t1Ok;
      const t2Ok = s.t2 == null || toUnixSeconds(s.t2) <= cursorSec;
      return t1Ok && t2Ok;
    }),
    polylines: polylines
      .map((pl) => {
        if (pl.id.startsWith("forecast-proj-")) {
          const anchor = pl.points[0]?.time;
          return anchor == null || toUnixSeconds(anchor) <= cursorSec
            ? pl
            : { ...pl, points: [] };
        }
        return {
          ...pl,
          points: pl.points.filter((pt) => pt.time == null || toUnixSeconds(pt.time) <= cursorSec),
        };
      })
      .filter((pl) => pl.points.length >= 2),
    bands: bands.map((b) => {
      if (b.id.startsWith("forecast-proj-")) {
        const anchor = b.upperData?.[0]?.time ?? b.lowerData?.[0]?.time;
        if (anchor == null || toUnixSeconds(anchor) <= cursorSec) return b;
        return { ...b, upperData: [], lowerData: [] };
      }
      return {
        ...b,
        upperData: b.upperData?.filter((pt) => toUnixSeconds(pt.time) <= cursorSec),
        lowerData: b.lowerData?.filter((pt) => toUnixSeconds(pt.time) <= cursorSec),
      };
    }),
    markers: markers.filter((m) => toUnixSeconds(m.time) <= cursorSec),
    marks: marks.filter((m) => toUnixSeconds(m.time) <= cursorSec),
    levels,
  };
}
export interface UseBarReplayOptions {
  candles: TradingCandle[];
  timeframe?: string;
  symbol?: string;
  defaultSpeed?: number; // In milliseconds per bar (e.g. 1000 = 1 sec/bar)
  events?: CommitteeVerdictEvent[];
}

export interface UseBarReplayReturn {
  isReplayActive: boolean;
  isPlaying: boolean;
  cursorIndex: number;
  totalBars: number;
  speedMs: number;
  currentReplayCandle: TradingCandle | null;
  replayCandles: TradingCandle[];
  startReplay: (startIndex?: number) => void;
  stopReplay: () => void;
  stepForward: () => void;
  stepBackward: () => void;
  togglePlay: () => void;
  setSpeedMs: (speedMs: number) => void;
  jumpToIndex: (index: number) => void;
  historicalVerdicts: CommitteeVerdictEvent[];
  activeVerdictsAtCursor: CommitteeVerdictEvent[];
  replayMarkers: Array<{
    candleIndex: number;
    time: number;
    type: "BUY" | "SELL" | "WAIT";
    verdict: CommitteeVerdictEvent;
  }>;
}
export function useBarReplay({
  candles,
  timeframe = "m15",
  symbol,
  defaultSpeed = 1000,
  events,
}: UseBarReplayOptions): UseBarReplayReturn {
  const [isReplayActive, setIsReplayActive] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [cursorIndex, setCursorIndex] = useState<number>(0);
  const [speedMs, setSpeedMs] = useState<number>(defaultSpeed);

  const totalBars = candles.length;
  const timerRef = useRef<number | null>(null);

  // Stop playback when reaching the end of available history
  useEffect(() => {
    if (!isReplayActive || !isPlaying) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setInterval(() => {
      setCursorIndex((prev) => {
        if (prev >= totalBars - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isReplayActive, isPlaying, speedMs, totalBars]);

  // Start replay at specified index, or rewind ~60 bars back by default
  const startReplay = useCallback(
    (startIndex?: number) => {
      if (totalBars === 0) return;
      const initialIndex =
        typeof startIndex === "number"
          ? Math.max(1, Math.min(totalBars - 1, startIndex))
          : Math.max(1, totalBars - 60);

      setCursorIndex(initialIndex);
      setIsReplayActive(true);
      setIsPlaying(false);
    },
    [totalBars],
  );

  const stopReplay = useCallback(() => {
    setIsPlaying(false);
    setIsReplayActive(false);
  }, []);

  const stepForward = useCallback(() => {
    setCursorIndex((prev) => Math.min(totalBars - 1, prev + 1));
  }, [totalBars]);

  const stepBackward = useCallback(() => {
    setCursorIndex((prev) => Math.max(1, prev - 1));
  }, []);

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev && cursorIndex >= totalBars - 1) {
        // Rewind slightly if at end
        setCursorIndex(Math.max(1, totalBars - 30));
      }
      return !prev;
    });
  }, [cursorIndex, totalBars]);

  const jumpToIndex = useCallback(
    (index: number) => {
      setCursorIndex(Math.max(1, Math.min(totalBars - 1, index)));
    },
    [totalBars],
  );

  // Visible sliced candles during replay
  const replayCandles = useMemo(() => {
    if (!isReplayActive) return candles;
    return candles.slice(0, cursorIndex + 1);
  }, [isReplayActive, candles, cursorIndex]);

  const currentReplayCandle = useMemo(() => {
    if (!isReplayActive || totalBars === 0) return null;
    return candles[cursorIndex] ?? null;
  }, [isReplayActive, candles, cursorIndex, totalBars]);
  const verdictsMap = useMemo(() => {
    if (events) {
      const map = new Map<number, CommitteeVerdictEvent[]>();
      for (const e of events) {
        if (typeof e.candleIndex === "number" && e.candleIndex >= 0 && e.candleIndex < totalBars) {
          const list = map.get(e.candleIndex) || [];
          list.push(e);
          map.set(e.candleIndex, list);
        }
      }
      return map;
    }
    return sessionEventLog.matchVerdictsToCandles(candles, symbol);
  }, [candles, symbol, events, totalBars]);

  const historicalVerdicts = useMemo(() => {
    const list: CommitteeVerdictEvent[] = [];
    for (const arr of verdictsMap.values()) {
      list.push(...arr);
    }
    return list;
  }, [verdictsMap]);

  const activeVerdictsAtCursor = useMemo(() => {
    if (!isReplayActive) return [];
    return verdictsMap.get(cursorIndex) || [];
  }, [isReplayActive, verdictsMap, cursorIndex]);

  const replayMarkers = useMemo(() => {
    if (!isReplayActive) return [];
    const markers: Array<{
      candleIndex: number;
      time: number;
      type: "BUY" | "SELL" | "WAIT";
      verdict: CommitteeVerdictEvent;
    }> = [];

    for (let i = 0; i <= cursorIndex; i++) {
      const vList = verdictsMap.get(i);
      if (vList && vList.length > 0) {
        for (const v of vList) {
          const candle = candles[i];
          markers.push({
            candleIndex: i,
            time: candle ? candle.time : v.timestamp,
            type: v.verdict,
            verdict: v,
          });
        }
      }
    }
    return markers;
  }, [isReplayActive, cursorIndex, verdictsMap, candles]);

  return {
    isReplayActive,
    isPlaying,
    cursorIndex,
    totalBars,
    speedMs,
    currentReplayCandle,
    replayCandles,
    startReplay,
    stopReplay,
    stepForward,
    stepBackward,
    togglePlay,
    setSpeedMs,
    jumpToIndex,
    historicalVerdicts,
    activeVerdictsAtCursor,
    replayMarkers,
  };
}
