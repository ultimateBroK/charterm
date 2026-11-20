"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CameraIcon, Loader2Icon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import {
  CandlestickChart,
  type CandlestickChartColor,
  type CandlestickChartDatum,
} from "@/components/panelui/candlestick-chart";
import { Frame } from "@/components/panelui/frame";
import type { TradingCandle } from "@/lib/charts/types";
import type { OhlcBar } from "@/lib/forex/analyze";
import { sanitizeOhlcValues, toUnixSeconds } from "@/lib/forex/candle";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import { isPlausibleBarForEntry, type TrackedSignalView } from "@/lib/signals/signal-lifecycle";
import { formatPlaybookPrice, toPlaybookTradingCandles } from "./format";
import { formatSignalClock } from "./signal-status";

const TIMEFRAME_MS: Record<string, number> = {
  m1: 60_000,
  m5: 5 * 60_000,
  m15: 15 * 60_000,
  m30: 30 * 60_000,
  h1: 60 * 60_000,
  h4: 4 * 60 * 60_000,
  d1: 24 * 60 * 60_000,
};

const SNAPSHOT_PRE_BARS = 14;
const SNAPSHOT_POST_BARS = 10;
const SNAPSHOT_MAX_BARS = 64;

interface AuditTradeChartProps {
  symbol: string;
  timeframe: string;
  decimals: number;
  isVi: boolean;
  anchorStartMs: number;
  anchorEndMs?: number | null;
  isTerminal: boolean;
  reportSymbol?: string;
  reportTimeframe?: string;
  initialCandles?: OhlcBar[];
  trackedSignal?: TrackedSignalView;
  backtestTrade?: BacktestTrade;
}

interface SnapshotLevel {
  id: string;
  y: number;
  color: CandlestickChartColor;
  dashArray?: string;
  label: string;
}

interface SnapshotBand {
  id: string;
  top: number;
  bottom: number;
  color: CandlestickChartColor;
  opacity: number;
}

interface SnapshotMarker {
  id: string;
  index: number;
  color: CandlestickChartColor;
  dashArray?: string;
  label: string;
}

function parseSeriesCandles(raw: unknown): TradingCandle[] {
  if (!Array.isArray(raw)) return [];
  const out: TradingCandle[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const rawTime =
      typeof row.time === "number"
        ? row.time
        : typeof row.timestamp === "number"
          ? row.timestamp
          : NaN;
    const open = Number(row.open);
    const high = Number(row.high);
    const low = Number(row.low);
    const close = Number(row.close);
    if (!Number.isFinite(rawTime) || rawTime <= 0) continue;
    const clean = sanitizeOhlcValues(open, high, low, close);
    if (!clean) continue;
    out.push({
      time: toUnixSeconds(rawTime),
      open: clean.open,
      high: clean.high,
      low: clean.low,
      close: clean.close,
    });
  }
  return out;
}

function findNearestBarIndex(candles: TradingCandle[], rawTs: number | string | null | undefined): number {
  if (rawTs == null || candles.length === 0) return -1;
  const ms = typeof rawTs === "number" ? rawTs : Date.parse(rawTs);
  if (!Number.isFinite(ms) || ms <= 0) return -1;
  const targetSec = toUnixSeconds(ms);
  if (targetSec < candles[0]!.time) return -1;
  if (targetSec >= candles[candles.length - 1]!.time) return candles.length - 1;

  let bestIdx = 0;
  let bestDiff = Math.abs(candles[0]!.time - targetSec);
  for (let i = 1; i < candles.length; i++) {
    const diff = Math.abs(candles[i]!.time - targetSec);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Slices a frozen, trade-centered snapshot window around [anchorStartMs, anchorEndMs].
 * For terminal trades, freezes right after exit (+10 bars) instead of showing live candles.
 */
function sliceSnapshotWindow(
  candles: TradingCandle[],
  anchorStartMs: number,
  anchorEndMs: number | null | undefined,
  isTerminal: boolean,
): TradingCandle[] {
  if (candles.length === 0) return [];
  const startSec = toUnixSeconds(anchorStartMs);
  let startIdx = candles.findIndex((bar) => bar.time >= startSec);
  if (startIdx < 0) startIdx = Math.max(0, candles.length - 30);

  let endExclusive = candles.length;
  if (isTerminal && anchorEndMs && Number.isFinite(anchorEndMs) && anchorEndMs > 0) {
    const endSec = toUnixSeconds(anchorEndMs);
    const exitIdx = candles.findIndex((bar) => bar.time >= endSec);
    if (exitIdx >= 0) {
      endExclusive = Math.min(candles.length, exitIdx + 1 + SNAPSHOT_POST_BARS);
    }
  }

  let windowStart = Math.max(0, startIdx - SNAPSHOT_PRE_BARS);
  if (endExclusive - windowStart > SNAPSHOT_MAX_BARS) {
    windowStart = Math.max(0, endExclusive - SNAPSHOT_MAX_BARS);
  }
  if (endExclusive - windowStart < 16 && endExclusive >= 16) {
    windowStart = Math.max(0, endExclusive - 24);
  }

  return candles.slice(windowStart, endExclusive);
}

function formatBarShortTime(sec: number): string {
  const ms = sec < 1e11 ? sec * 1000 : sec;
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(11, 16);
  }
}

function formatBarFullTime(sec: number): string {
  const ms = sec < 1e11 ? sec * 1000 : sec;
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(5, 16).replace("T", " ");
  }
}

/**
 * Frozen trade snapshot rendered with PanelUI CandlestickChart.
 * Captures the candle window once when a trade is selected so candles never drift/tick live.
 */
export function AuditTradeChart({
  symbol,
  timeframe,
  decimals,
  isVi,
  anchorStartMs,
  anchorEndMs,
  isTerminal,
  reportSymbol,
  reportTimeframe,
  initialCandles,
  trackedSignal,
  backtestTrade,
}: AuditTradeChartProps) {
  const tfKey = timeframe.toLowerCase();
  const tfMs = TIMEFRAME_MS[tfKey] ?? 5 * 60_000;

  const snapshotKey = trackedSignal
    ? `live:${trackedSignal.id}:${trackedSignal.status}:${trackedSignal.hitTime ?? ""}`
    : backtestTrade
      ? `bt:${symbol.toUpperCase()}:${tfKey}:${backtestTrade.id}`
      : `snap:${symbol.toUpperCase()}:${tfKey}:${anchorStartMs}:${anchorEndMs ?? ""}`;

  // Keep latest initialCandles in a ref so live SSE updates never trigger re-snapshotting.
  const initialCandlesRef = useRef(initialCandles);
  initialCandlesRef.current = initialCandles;

  const [snapshotCandles, setSnapshotCandles] = useState<TradingCandle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const referenceEntryPrice =
    trackedSignal?.entryFilledPrice ?? trackedSignal?.entryPrice ?? backtestTrade?.entryPrice ?? null;

  useEffect(() => {
    const localRaw = initialCandlesRef.current;
    const localPlausible =
      Boolean(localRaw?.length) &&
      (referenceEntryPrice == null ||
        isPlausibleBarForEntry(localRaw![localRaw!.length - 1]!, referenceEntryPrice));
    const canUseLocal =
      localPlausible &&
      reportSymbol?.toUpperCase() === symbol.toUpperCase() &&
      reportTimeframe?.toLowerCase() === tfKey &&
      anchorStartMs >= localRaw![0]!.timestamp &&
      (!isTerminal || !anchorEndMs || anchorEndMs <= localRaw![localRaw!.length - 1]!.timestamp + tfMs);

    if (canUseLocal && localRaw) {
      const converted = toPlaybookTradingCandles(localRaw);
      const frozen = sliceSnapshotWindow(converted, anchorStartMs, anchorEndMs, isTerminal);
      setSnapshotCandles(frozen);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setSnapshotCandles([]);

    const params = new URLSearchParams({
      symbol: symbol.toUpperCase(),
      timeframe: tfKey,
      limit: "140",
    });
    if (isTerminal && anchorEndMs && Date.now() - anchorEndMs > 20 * tfMs) {
      params.set("beforeTs", String(anchorEndMs + (SNAPSHOT_POST_BARS + 4) * tfMs));
    }

    fetch(`/api/desk/series?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((json) => {
        if (controller.signal.aborted) return;
        const parsed = parseSeriesCandles(json?.candle?.data).filter(
          (bar) => referenceEntryPrice == null || isPlausibleBarForEntry(bar, referenceEntryPrice),
        );
        const frozen = sliceSnapshotWindow(parsed, anchorStartMs, anchorEndMs, isTerminal);
        if (frozen.length === 0) {
          setError(isVi ? "Chưa có dữ liệu nến cho kèo này." : "No candle bars available for this trade.");
        } else {
          setSnapshotCandles(frozen);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load snapshot");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [snapshotKey, anchorEndMs, anchorStartMs, isTerminal, isVi, referenceEntryPrice, reportSymbol, reportTimeframe, symbol, tfKey, tfMs]);

  const chartData = useMemo<CandlestickChartDatum[]>(
    () =>
      snapshotCandles.map((bar) => ({
        label: formatBarShortTime(bar.time),
        fullTime: formatBarFullTime(bar.time),
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
      })),
    [snapshotCandles],
  );

  const annotations = useMemo(() => {
    const rawLevels: SnapshotLevel[] = [];
    const rawBands: SnapshotBand[] = [];
    const rawMarkers: SnapshotMarker[] = [];

    if (snapshotCandles.length === 0) {
      return {
        levels: rawLevels,
        bands: rawBands,
        markers: rawMarkers,
        yDomain: undefined as [number, number] | undefined,
      };
    }

    if (trackedSignal) {
      const entry = trackedSignal.entryFilledPrice ?? trackedSignal.entryPrice;
      const beActive = Boolean(trackedSignal.tp1HitAt) || trackedSignal.status === "TP1_HIT" || trackedSignal.status === "BE_HIT";
      const activeSl = trackedSignal.activeStopLoss;

      if (Number.isFinite(entry) && Number.isFinite(trackedSignal.stopLoss)) {
        rawBands.push({
          id: "risk-zone",
          top: Math.max(entry, trackedSignal.stopLoss),
          bottom: Math.min(entry, trackedSignal.stopLoss),
          color: "destructive",
          opacity: 0.08,
        });
      }
      if (Number.isFinite(entry) && Number.isFinite(trackedSignal.takeProfit2)) {
        rawBands.push({
          id: "reward-zone",
          top: Math.max(entry, trackedSignal.takeProfit2),
          bottom: Math.min(entry, trackedSignal.takeProfit2),
          color: "success",
          opacity: 0.08,
        });
      }

      if (Number.isFinite(entry)) {
        rawLevels.push({
          id: "entry",
          y: entry,
          color: "info",
          dashArray: "4 3",
          label: `E ${formatPlaybookPrice(entry, decimals)}`,
        });
      }
      if (Number.isFinite(activeSl)) {
        rawLevels.push({
          id: "sl",
          y: activeSl,
          color: beActive ? "warning" : "destructive",
          dashArray: "4 3",
          label: `${beActive ? "BE" : "SL"} ${formatPlaybookPrice(activeSl, decimals)}`,
        });
      }
      if (Number.isFinite(trackedSignal.takeProfit1)) {
        rawLevels.push({
          id: "tp1",
          y: trackedSignal.takeProfit1,
          color: "success",
          dashArray: "2 3",
          label: `TP1 ${formatPlaybookPrice(trackedSignal.takeProfit1, decimals)}`,
        });
      }
      if (Number.isFinite(trackedSignal.takeProfit2)) {
        rawLevels.push({
          id: "tp2",
          y: trackedSignal.takeProfit2,
          color: "success",
          dashArray: "6 2",
          label: `TP2 ${formatPlaybookPrice(trackedSignal.takeProfit2, decimals)}`,
        });
      }

      const confirmIdx = findNearestBarIndex(snapshotCandles, trackedSignal.confirmedBarTime);
      if (confirmIdx >= 0) {
        rawMarkers.push({
          id: "confirm",
          index: confirmIdx,
          color: "info",
          dashArray: "3 3",
          label: `${trackedSignal.stance.toUpperCase()} ${formatSignalClock(trackedSignal.confirmedBarTime)}`,
        });
      }

      const fillIdx = findNearestBarIndex(snapshotCandles, trackedSignal.entryFilledAt);
      if (fillIdx >= 0 && fillIdx !== confirmIdx) {
        rawMarkers.push({
          id: "fill",
          index: fillIdx,
          color: "primary",
          dashArray: "2 3",
          label: isVi ? "Khớp" : "Fill",
        });
      }

      const tp1Idx = findNearestBarIndex(snapshotCandles, trackedSignal.tp1HitAt);
      if (tp1Idx >= 0) {
        rawMarkers.push({
          id: "tp1-hit",
          index: tp1Idx,
          color: "success",
          dashArray: "2 3",
          label: "TP1",
        });
      }

      const exitIdx = findNearestBarIndex(snapshotCandles, trackedSignal.hitTime);
      if (exitIdx >= 0 && trackedSignal.isTerminal) {
        const exitColor: CandlestickChartColor =
          trackedSignal.status === "TP2_HIT" || trackedSignal.status === "BE_HIT"
            ? "success"
            : trackedSignal.status === "SL_HIT" || trackedSignal.status === "INVALIDATED"
              ? "destructive"
              : "warning";
        const exitLabel =
          trackedSignal.status === "TP2_HIT"
            ? "TP2"
            : trackedSignal.status === "BE_HIT"
              ? "BE"
              : trackedSignal.status === "SL_HIT"
                ? "SL"
                : trackedSignal.status;
        rawMarkers.push({
          id: "exit",
          index: exitIdx,
          color: exitColor,
          dashArray: "4 2",
          label: `${exitLabel} ${formatSignalClock(trackedSignal.hitTime)}`,
        });
      }
    } else if (backtestTrade) {
      rawBands.push({
        id: "bt-risk",
        top: Math.max(backtestTrade.entryPrice, backtestTrade.stopLoss),
        bottom: Math.min(backtestTrade.entryPrice, backtestTrade.stopLoss),
        color: "destructive",
        opacity: 0.08,
      });
      rawBands.push({
        id: "bt-reward",
        top: Math.max(backtestTrade.entryPrice, backtestTrade.takeProfit2),
        bottom: Math.min(backtestTrade.entryPrice, backtestTrade.takeProfit2),
        color: "success",
        opacity: 0.08,
      });

      rawLevels.push(
        {
          id: "bt-entry",
          y: backtestTrade.entryPrice,
          color: "info",
          dashArray: "4 3",
          label: `E ${formatPlaybookPrice(backtestTrade.entryPrice, decimals)}`,
        },
        {
          id: "bt-sl",
          y: backtestTrade.stopLoss,
          color: "destructive",
          dashArray: "4 3",
          label: `SL ${formatPlaybookPrice(backtestTrade.stopLoss, decimals)}`,
        },
        {
          id: "bt-tp1",
          y: backtestTrade.takeProfit1,
          color: "success",
          dashArray: "2 3",
          label: `TP1 ${formatPlaybookPrice(backtestTrade.takeProfit1, decimals)}`,
        },
        {
          id: "bt-tp2",
          y: backtestTrade.takeProfit2,
          color: "success",
          dashArray: "6 2",
          label: `TP2 ${formatPlaybookPrice(backtestTrade.takeProfit2, decimals)}`,
        },
      );

      const entryIdx = findNearestBarIndex(snapshotCandles, backtestTrade.entryTimestamp);
      if (entryIdx >= 0) {
        rawMarkers.push({
          id: "bt-entry-marker",
          index: entryIdx,
          color: "info",
          dashArray: "3 3",
          label: `${backtestTrade.direction.toUpperCase()} ${formatSignalClock(backtestTrade.entryTimestamp)}`,
        });
      }
      const exitIdx = findNearestBarIndex(snapshotCandles, backtestTrade.exitTimestamp);
      if (exitIdx >= 0) {
        const isWin = backtestTrade.pnlR >= 0;
        rawMarkers.push({
          id: "bt-exit-marker",
          index: exitIdx,
          color: isWin ? "success" : "destructive",
          dashArray: "4 2",
          label: `${isWin ? "TP" : "SL"} ${formatSignalClock(backtestTrade.exitTimestamp)}`,
        });
      }
    }

    // Smart Y-axis framing: keep candles crisp (at least ~33% of vertical plot)
    // instead of letting far-away TP2/SL crush M5 candles into a flat line.
    let candleMin = Infinity;
    let candleMax = -Infinity;
    for (const bar of snapshotCandles) {
      if (bar.low < candleMin) candleMin = bar.low;
      if (bar.high > candleMax) candleMax = bar.high;
    }
    const candleSpan = Math.max(candleMax - candleMin, Math.abs(candleMax) * 0.0005 || 1e-5);
    const maxAllowedSpan = candleSpan * 3.0;

    let domainMin = candleMin;
    let domainMax = candleMax;
    for (const lvl of rawLevels) {
      const nextMin = Math.min(domainMin, lvl.y);
      const nextMax = Math.max(domainMax, lvl.y);
      if (nextMax - nextMin <= maxAllowedSpan) {
        domainMin = nextMin;
        domainMax = nextMax;
      }
    }
    const pad = (domainMax - domainMin) * 0.1;
    const yDomain: [number, number] = [domainMin - pad, domainMax + pad];

    // Only draw levels inside the visible yDomain and clamp bands to yDomain
    const levels = rawLevels.filter((lvl) => lvl.y >= yDomain[0] && lvl.y <= yDomain[1]);
    const bands = rawBands
      .map((band) => ({
        ...band,
        top: Math.min(yDomain[1], band.top),
        bottom: Math.max(yDomain[0], band.bottom),
      }))
      .filter((band) => band.top > band.bottom);

    // Space marker labels so adjacent bars (e.g. BUY + Fill) never overlap text
    const markers: SnapshotMarker[] = [];
    let lastLabelledIdx = -999;
    for (const marker of [...rawMarkers].sort((a, b) => a.index - b.index)) {
      const tooClose = marker.index - lastLabelledIdx < 6;
      markers.push({
        ...marker,
        label: tooClose ? "" : marker.label,
      });
      if (!tooClose && marker.label) {
        lastLabelledIdx = marker.index;
      }
    }

    return { levels, bands, markers, yDomain };
  }, [backtestTrade, decimals, isVi, snapshotCandles, trackedSignal]);

  const formatPrice = useCallback(
    (value: number) => formatPlaybookPrice(value, decimals),
    [decimals],
  );

  const formatTooltipX = useCallback(
    (datum: CandlestickChartDatum) => String(datum.fullTime ?? datum.label ?? ""),
    [],
  );

  return (
    <Frame variant="band" data-testid="audit-trade-chart" className="overflow-hidden rounded-xl">
      <Frame.Header className="py-1.5 px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <CameraIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />
          <Frame.Title className="text-[13px] font-semibold">
            {symbol.toUpperCase()} · {timeframe.toUpperCase()}
          </Frame.Title>
          <Badge variant="outline" size="sm" className="font-mono text-[10px]">
            {isVi ? "Snapshot" : "Snapshot"}
          </Badge>
        </div>
        <Frame.Action className="font-mono text-xs text-muted-foreground">
          {loading
            ? isVi
              ? "Đang chụp nến..."
              : "Capturing snapshot..."
            : snapshotCandles.length > 0
              ? `${snapshotCandles.length} ${isVi ? "nến" : "bars"}`
              : null}
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel
        className="h-[248px] relative overflow-hidden px-2 py-1.5 bg-background"
        onTouchStart={(e) => e.stopPropagation()}
      >
        {loading && chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin text-primary" aria-hidden="true" />
            <span>{isVi ? "Đang tải snapshot biểu đồ..." : "Loading chart snapshot..."}</span>
          </div>
        ) : error && chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
            {error}
          </div>
        ) : chartData.length > 0 ? (
          <CandlestickChart
            data={chartData}
            xDataKey="label"
            height={232}
            yDomain={annotations.yDomain}
            fitOverlays={false}
            animationDuration={220}
            label={`${symbol.toUpperCase()} ${timeframe.toUpperCase()} trade snapshot`}
          >
            <CandlestickChart.Grid rows={4} opacity={0.5} />

            {annotations.bands.map((band) => (
              <CandlestickChart.Band
                key={band.id}
                top={band.top}
                bottom={band.bottom}
                color={band.color}
                opacity={band.opacity}
              />
            ))}

            <CandlestickChart.Candles
              risingColor="success"
              fallingColor="destructive"
            />

            {annotations.levels.map((lvl) => (
              <CandlestickChart.ReferenceLine
                key={lvl.id}
                y={lvl.y}
                color={lvl.color}
                dashArray={lvl.dashArray}
                label={lvl.label}
              />
            ))}

            {annotations.markers.map((marker) => (
              <CandlestickChart.Marker
                key={marker.id}
                index={marker.index}
                color={marker.color}
                dashArray={marker.dashArray}
                label={marker.label}
              />
            ))}

            <CandlestickChart.XAxis ticks={5} />
            <CandlestickChart.YAxis ticks={4} format={formatPrice} />
            <CandlestickChart.Tooltip
              formatValue={formatPrice}
              formatX={formatTooltipX}
              showChange
            />
          </CandlestickChart>
        ) : null}
      </Frame.Panel>
    </Frame>
  );
}
