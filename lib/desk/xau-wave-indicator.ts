import type { Candle, MarkerOverlay, SegmentOverlay } from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import {
  computeXauSessionWave,
  type XauWaveMode,
  type XauWaveSignal,
} from "@/lib/forex/indicators/suite/signals/xau-session-wave";

export function buildXauWaveIndicator(opts: {
  candles: readonly Candle[];
  symbol: string;
  timeframe: string;
  lastClosed: boolean;
  mode?: XauWaveMode;
  showPlan: boolean;
  decimals: number;
  isDark: boolean;
  isVi: boolean;
}) {
  const {
    candles,
    symbol,
    timeframe,
    lastClosed,
    showPlan,
    decimals,
    isDark,
    isVi,
  } = opts;
  const mode: XauWaveMode = opts.mode ?? "dual";
  const isDual = mode === "dual";
  const { signals, status, position, adrDays } = computeXauSessionWave(
    candles,
    symbol,
    timeframe,
    lastClosed,
    mode,
  );
  const latest = signals.at(-1);
  const end = toUnixSeconds(candles.at(-1)?.time ?? 0);
  const markers: MarkerOverlay[] = [];
  const segments: SegmentOverlay[] = [];
  const up = isDark ? "#34D399" : "#047857";
  const down = isDark ? "#FB7185" : "#BE123C";
  for (const signal of signals) {
    const buy = signal.side === "BUY";
    const sessTag =
      signal.session === "LON" ? "LON" : signal.session === "NYAM" ? "NY" : "XAU";
    markers.push({
      time: signal.time,
      shape: buy ? "arrowUp" : "arrowDown",
      position: buy ? "belowBar" : "aboveBar",
      text: `${isDual ? sessTag : "XAU"} ${signal.side}${signal.riskScale < 1 ? " · ¼" : ""}`,
      color: buy ? up : down,
      price: signal.entry,
      kind: "signal",
      variant: "solid",
      priority: 85,
    });
    if (!showPlan) continue;
    // Clip the reference lines at the replay cursor.
    const until = Math.min(end, signal.expiresAt);
    for (const [label, price, color] of [
      [isVi ? "Vào" : "Entry", signal.entry, isDark ? "#FBBF24" : "#B45309"],
      ["SL", signal.stop, down],
      [`TP ${signal.rewardR}R`, signal.target, up],
    ] as const) {
      segments.push({
        id: `xau-wave-${signal.session ?? "NYAM"}-${signal.time}-${label}`,
        t1: signal.time,
        t2: until,
        y1: price,
        y2: price,
        color,
        lineStyle: price === signal.entry ? "solid" : "dashed",
        label: `${label} ${price.toFixed(decimals)}`,
        labelPosition: "right",
        labelLane: "inline",
        kind: "custom",
      });
    }
  }
  let summary = isDual ? "LON 02:00 + NY 08:30 ET" : "NY AM · 09:30 ET";
  if (status === "unsupported") summary = "XAUUSD · M1/M5/M15";
  if (status === "incomplete")
    summary = isVi ? "Thiếu nến trong ngày" : "Incomplete day";
  if (status === "warming")
    summary = isVi
      ? `ADR14: ${adrDays ?? 0}/5 ngày`
      : `ADR14: ${adrDays ?? 0}/5 days`;
  if (status === "filtered")
    summary = isVi ? "Bỏ qua hôm nay" : "No setup today";
  if (status === "waiting")
    summary = isVi ? "Chờ 09:45 ET" : "Wait for 09:45 ET";
  if (status === "watching" && position != null)
    summary =
      (isVi ? "Biên ngày " : "Day range ") + Math.round(position * 100) + "%";
  if (latest && end >= latest.time && end < latest.expiresAt) {
    const sessLabel =
      latest.session === "LON" ? "LON · " : latest.session === "NYAM" ? "NY · " : "";
    summary = `${sessLabel}${latest.side} · ${latest.entry.toFixed(decimals)} · ${latest.rewardR}R${latest.riskScale < 1 ? " · ¼" : ""}`;
  }
  return { markers, segments, latest, summary };
}

/** Only announce a just-confirmed signal as the live feed advances. */
export function shouldAlertXauWave(
  signal: XauWaveSignal | undefined,
  liveTime: number,
  liveClosed: boolean,
  previousClose: number,
  now: number,
): signal is XauWaveSignal {
  if (!signal || signal.confirmedAt <= previousClose) return false;
  const age = now - signal.confirmedAt;
  const time = toUnixSeconds(liveTime);
  return (
    age >= 0 &&
    age < 60 &&
    (time === signal.confirmedAt || (liveClosed && time === signal.time))
  );
}
