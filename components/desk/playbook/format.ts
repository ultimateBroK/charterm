import type { BadgeVariant } from "@/components/panelui/badge";
import type { TradingCandle } from "@/lib/charts/types";
import { toUnixSeconds, type CandleDatum } from "@/lib/forex/candle";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { LiveCandle } from "@/lib/forex/candle-aggregator";
import { isCandleIntervalMarketClosed } from "@/lib/forex/market-schedule";
import type { PlaybookStageStatus } from "@/lib/playbook";
import { normalizeTimestampMs } from "@/lib/signals/signal-lifecycle";

export function formatPlaybookPrice(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return "n/a";
  return value.toFixed(Math.max(0, decimals));
}

export function statusToBadgeVariant(status: PlaybookStageStatus): BadgeVariant {
  if (status === "pass") return "success";
  if (status === "warn") return "warning";
  return "destructive";
}

export function statusTone(status: PlaybookStageStatus): string {
  if (status === "pass") return "border-bull/40 text-bull";
  if (status === "warn") return "border-warn/40 text-warn";
  return "border-bear/40 text-bear";
}

export function metricTone(tone?: "positive" | "warning" | "negative" | "neutral"): string {
  if (tone === "positive") return "text-bull";
  if (tone === "warning") return "text-warn";
  if (tone === "negative") return "text-bear";
  return "text-foreground";
}

function formatCandleLabel(timestampMs: number): string {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return "";
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function toPlaybookCandleDatums(bars: OhlcBar[] | undefined): CandleDatum[] {
  if (!bars?.length) return [];
  return bars.map((bar) => ({
    t: formatCandleLabel(bar.timestamp),
    time: toUnixSeconds(bar.timestamp),
    timestamp: bar.timestamp,
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
    isUp: bar.close >= bar.open,
  }));
}

export function toPlaybookTradingCandles(bars: OhlcBar[] | undefined): TradingCandle[] {
  if (!bars?.length) return [];
  return bars.map((bar) => ({
    time: toUnixSeconds(bar.timestamp),
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
  }));
}

export function mergePlaybookLiveCandles(params: {
  baseCandles: OhlcBar[] | undefined;
  incoming: LiveCandle[];
  buffer: Map<number, OhlcBar>;
  symbol: string;
  stepMs: number;
  maxBars?: number;
}): { candles: OhlcBar[]; hasGap: boolean } {
  const { baseCandles, incoming, buffer, symbol, stepMs, maxBars = 180 } = params;
  const base = baseCandles ?? [];

  for (const tick of incoming) {
    const tsMs = normalizeTimestampMs(tick.time);
    if (
      tsMs <= 0 ||
      !Number.isFinite(tick.open) ||
      !Number.isFinite(tick.high) ||
      !Number.isFinite(tick.low) ||
      !Number.isFinite(tick.close)
    ) {
      continue;
    }
    const existing = buffer.get(tsMs);
    if (existing) {
      buffer.set(tsMs, {
        timestamp: tsMs,
        open: existing.open,
        high: Math.max(existing.high, tick.high, tick.close),
        low: Math.min(existing.low, tick.low, tick.close),
        close: tick.close,
      });
    } else {
      buffer.set(tsMs, {
        timestamp: tsMs,
        open: tick.open,
        high: Math.max(tick.open, tick.high, tick.close),
        low: Math.min(tick.open, tick.low, tick.close),
        close: tick.close,
      });
    }
  }

  if (base.length === 0) {
    return { candles: base, hasGap: false };
  }

  const lastBase = base[base.length - 1]!;
  const lastBaseTs = normalizeTimestampMs(lastBase.timestamp);

  // Drop buffered bars already superseded by server history
  for (const key of buffer.keys()) {
    if (key < lastBaseTs) {
      buffer.delete(key);
    }
  }

  const sortedBuffered = Array.from(buffer.values()).sort(
    (a, b) => a.timestamp - b.timestamp,
  );
  if (sortedBuffered.length === 0) {
    return { candles: base, hasGap: false };
  }

  const merged: OhlcBar[] = base.slice();
  let hasGap = false;
  const maxContiguousStep = stepMs * 1.5;

  for (const bar of sortedBuffered) {
    const prev = merged[merged.length - 1]!;
    const prevTs = normalizeTimestampMs(prev.timestamp);
    if (bar.timestamp === prevTs) {
      merged[merged.length - 1] = {
        timestamp: prevTs,
        open: prev.open,
        high: Math.max(prev.high, bar.high),
        low: Math.min(prev.low, bar.low),
        close: bar.close,
      };
    } else if (bar.timestamp > prevTs) {
      const dt = bar.timestamp - prevTs;
      if (dt <= maxContiguousStep || isCandleIntervalMarketClosed(symbol, prevTs + stepMs, stepMs)) {
        merged.push(bar);
      } else {
        // Missing intermediate bar(s) while market was open — avoid gluing a gapped candle;
        // signal caller to backfill via silent reload.
        hasGap = true;
        break;
      }
    }
  }

  return {
    candles: merged.length > maxBars ? merged.slice(-maxBars) : merged,
    hasGap,
  };
}
