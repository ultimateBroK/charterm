"use client";

import { useEffect, useMemo, useState } from "react";
import { CandlestickChartIcon, Loader2Icon } from "lucide-react";
import { AuroraChart } from "@/components/charts/aurora-chart";
import { Frame } from "@/components/panelui/frame";
import type { TradingCandle } from "@/lib/charts/types";
import type { OhlcBar } from "@/lib/forex/analyze";
import { sanitizeOhlcValues, toUnixSeconds } from "@/lib/forex/candle";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import type { TrackedSignalView } from "@/lib/signals/signal-lifecycle";
import { toPlaybookTradingCandles } from "./format";
import {
  buildBacktestTradeChartOverlays,
  buildTrackedSignalChartOverlays,
} from "./playbook-chart-overlays";

const TIMEFRAME_MS: Record<string, number> = {
  m1: 60_000,
  m5: 5 * 60_000,
  m15: 15 * 60_000,
  m30: 30 * 60_000,
  h1: 60 * 60_000,
  h4: 4 * 60 * 60_000,
  d1: 24 * 60 * 60_000,
};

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

/**
 * Interactive AuroraChart preview embedded inside the Audit detail Sheet,
 * framing the trade's Entry, SL, BE, TP1/TP2 levels and lifecycle markers.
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

  const localCandles = useMemo(() => {
    if (
      !initialCandles?.length ||
      reportSymbol?.toUpperCase() !== symbol.toUpperCase() ||
      reportTimeframe?.toLowerCase() !== tfKey
    ) {
      return null;
    }
    const firstMs = initialCandles[0]!.timestamp;
    const lastMs = initialCandles[initialCandles.length - 1]!.timestamp;
    if (anchorStartMs < firstMs) return null;
    if (isTerminal && anchorEndMs && anchorEndMs > lastMs + tfMs) return null;
    return toPlaybookTradingCandles(initialCandles);
  }, [anchorEndMs, anchorStartMs, initialCandles, isTerminal, reportSymbol, reportTimeframe, symbol, tfKey, tfMs]);

  const [fetchedCandles, setFetchedCandles] = useState<TradingCandle[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (localCandles) {
      setFetchedCandles(null);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setFetchedCandles(null);

    const params = new URLSearchParams({
      symbol: symbol.toUpperCase(),
      timeframe: tfKey,
      limit: "140",
    });
    if (isTerminal && anchorEndMs && Date.now() - anchorEndMs > 30 * tfMs) {
      params.set("beforeTs", String(anchorEndMs + 15 * tfMs));
    }

    fetch(`/api/desk/series?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((json) => {
        if (controller.signal.aborted) return;
        const parsed = parseSeriesCandles(json?.candle?.data);
        if (parsed.length === 0) {
          setError(isVi ? "Chưa có dữ liệu nến cho kèo này." : "No candle bars available for this trade.");
        } else {
          setFetchedCandles(parsed);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load chart bars");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [anchorEndMs, isTerminal, isVi, localCandles, symbol, tfKey, tfMs]);

  const candles = localCandles ?? fetchedCandles ?? [];

  const overlays = useMemo(() => {
    if (candles.length === 0) {
      return { boxes: [], bands: [], levels: [], markers: [] };
    }
    if (trackedSignal) {
      return buildTrackedSignalChartOverlays(trackedSignal, candles, decimals, isVi, {
        showTerminalBox: true,
      });
    }
    if (backtestTrade) {
      return buildBacktestTradeChartOverlays(backtestTrade, candles, decimals, isVi);
    }
    return { boxes: [], bands: [], levels: [], markers: [] };
  }, [backtestTrade, candles, decimals, isVi, trackedSignal]);

  const visibleBars = useMemo(() => {
    if (candles.length === 0) return 60;
    const anchorSec = toUnixSeconds(anchorStartMs);
    let anchorIdx = candles.findIndex((bar) => bar.time >= anchorSec);
    if (anchorIdx < 0) anchorIdx = Math.max(0, candles.length - 40);
    const spanFromAnchor = candles.length - anchorIdx + 14;
    return Math.min(candles.length, Math.max(44, spanFromAnchor));
  }, [anchorStartMs, candles]);

  const paneId = trackedSignal
    ? `audit-live-${trackedSignal.id}`
    : backtestTrade
      ? `audit-bt-${symbol}-${tfKey}-${backtestTrade.id}`
      : `audit-${symbol}-${tfKey}`;

  return (
    <Frame variant="band" data-testid="audit-trade-chart" className="overflow-hidden rounded-xl">
      <Frame.Header className="py-1.5 px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <CandlestickChartIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />
          <Frame.Title className="text-[11px] font-semibold">
            {symbol.toUpperCase()} · {timeframe.toUpperCase()}
          </Frame.Title>
        </div>
        <Frame.Action className="font-mono text-[10px] text-muted-foreground">
          {loading
            ? isVi
              ? "Đang tải nến..."
              : "Loading bars..."
            : candles.length > 0
              ? `${candles.length} ${isVi ? "nến" : "bars"}`
              : null}
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel
        className="h-[240px] relative overflow-hidden p-0 bg-background"
        onTouchStart={(e) => e.stopPropagation()}
      >
        {loading && candles.length === 0 ? (
          <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin text-primary" aria-hidden="true" />
            <span>{isVi ? "Đang tải biểu đồ nến..." : "Loading trade chart..."}</span>
          </div>
        ) : error && candles.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
            {error}
          </div>
        ) : candles.length > 0 ? (
          <AuroraChart
            candles={candles}
            boxes={overlays.boxes}
            levels={overlays.levels}
            markers={overlays.markers}
            fitContainerHeight={true}
            height={240}
            visibleBars={visibleBars}
            extraRightBars={8}
            decimals={decimals}
            paneId={paneId}
            className="h-full w-full"
          />
        ) : null}
      </Frame.Panel>
    </Frame>
  );
}
