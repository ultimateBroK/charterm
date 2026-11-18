import type { BadgeVariant } from "@/components/panelui/badge";
import type { TradingCandle } from "@/lib/charts/types";
import { toUnixSeconds, type CandleDatum } from "@/lib/forex/candle";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { PlaybookStageStatus } from "@/lib/playbook";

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
