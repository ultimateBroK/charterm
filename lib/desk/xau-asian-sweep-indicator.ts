import type {
  BoxOverlay,
  Candle,
  MarkerOverlay,
  SegmentOverlay,
} from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import {
  ASIA_END,
  LONDON_END,
  computeAsianSweep,
} from "@/lib/forex/indicators/suite/signals/xau-asian-sweep";
import type { IndicatorParams } from "./indicator-params";

export function buildAsianSweepIndicator(opts: {
  candles: readonly Candle[];
  symbol: string;
  timeframe: string;
  lastClosed: boolean;
  settings: IndicatorParams["asian_sweep"];
  decimals: number;
  isDark: boolean;
  isVi: boolean;
}) {
  const {
    candles,
    symbol,
    timeframe,
    lastClosed,
    settings,
    decimals,
    isDark,
    isVi,
  } = opts;
  const { ranges, signals, blocked, status } = computeAsianSweep(
    candles,
    symbol,
    timeframe,
    lastClosed,
    settings,
  );
  const end = toUnixSeconds(candles.at(-1)?.time ?? 0);
  const boxes: BoxOverlay[] = [];
  const segments: SegmentOverlay[] = [];
  const markers: MarkerOverlay[] = [];
  const up = isDark ? "#34D399" : "#047857";
  const down = isDark ? "#FB7185" : "#BE123C";
  const accent = isDark ? "#67E8F9" : "#0E7490";
  const price = (n: number) => n.toFixed(decimals);
  if (settings.showRange)
    for (const r of ranges) {
      const from = r.day + ASIA_END;
      const until = Math.min(end, r.day + LONDON_END);
      boxes.push({
        id: "asian-range-" + r.day,
        top: r.high,
        bottom: r.low,
        startTime: r.day,
        endTime: Math.min(end, from),
        color: isDark ? "rgba(34,211,238,0.06)" : "rgba(8,145,178,0.06)",
        borderColor: accent,
        borderStyle: "dotted",
        midline: true,
        midlineColor: accent,
        label:
          (isVi ? "Phiên Á" : "Asia") + " · $" + (r.high - r.low).toFixed(2),
        labelAlign: "top-left",
        labelColor: accent,
        kind: "session",
        extendRight: false,
      });
      if (until <= from) continue;
      for (const [label, level] of [
        ["AH", r.high],
        ["EQ", r.mid],
        ["AL", r.low],
      ] as const) {
        segments.push({
          id: "asian-" + r.day + "-" + label,
          t1: from,
          t2: until,
          y1: level,
          y2: level,
          color: accent,
          lineStyle: label === "EQ" ? "dotted" : "dashed",
          opacity: 0.7,
          label: label + " " + price(level),
          labelPosition: "left",
          labelLane: "inline",
          kind: "custom",
        });
      }
    }
  if (settings.showBlocked) {
    for (const { time, boundary, rvol } of blocked) {
      const reason =
        rvol === null
          ? isVi
            ? "Thiếu volume"
            : "No volume"
          : (isVi ? "RVOL thấp" : "Low RVOL") + " " + rvol.toFixed(2) + "×";
      markers.push({
        time,
        position: boundary === "AH" ? "aboveBar" : "belowBar",
        shape: "circle",
        color: isDark ? "#CBD5E1" : "#475569",
        text: boundary + " · " + reason,
        kind: "custom",
        variant: "subtle",
      });
    }
  }
  for (const s of signals) {
    const buy = s.side === "BUY";
    markers.push({
      time: s.time,
      price: s.entry,
      shape: buy ? "arrowUp" : "arrowDown",
      position: buy ? "belowBar" : "aboveBar",
      color: buy ? up : down,
      text: "LON " + s.side,
      kind: "signal",
      variant: "solid",
      priority: 86,
    });
    if (!settings.showPlan) continue;
    for (const [label, level, color] of [
      [isVi ? "Vào" : "Entry", s.entry, isDark ? "#FBBF24" : "#B45309"],
      ["SL", s.stop, down],
      ["TP1", s.tp1, up],
      ["TP2", s.tp2, up],
    ] as const) {
      segments.push({
        id: "asian-plan-" + s.time + "-" + label,
        t1: s.time,
        t2: Math.min(end, s.confirmedAt + 7200),
        y1: level,
        y2: level,
        color,
        lineStyle: level === s.entry ? "solid" : "dashed",
        label: label + " " + price(level),
        labelPosition: "right",
        labelLane: "inline",
        kind: "custom",
      });
    }
  }
  const latest = signals.at(-1);
  const captions = {
    unsupported: "XAUUSD · M1/M5",
    idle: "London · 07:30 UTC",
    incomplete: isVi
      ? "Thiếu nến từ 00:00 UTC"
      : "Missing bars since 00:00 UTC",
    forming: isVi ? "Đang đo biên Á" : "Building Asian range",
    range: isVi ? "Chờ London" : "Waiting for London",
    watching: isVi ? "Chờ quét biên" : "Watching for sweep",
    swept: isVi ? "Chờ nến M5 đóng lại trong biên" : "Waiting for M5 return",
    noVolume: isVi ? "Thiếu volume M5" : "Missing M5 volume",
    lowVolume: isVi ? "RVOL chưa đủ" : "Low RVOL",
    filtered: isVi ? "Ngoài điều kiện" : "Filtered",
    finished: isVi ? "Hết phiên · Không có lệnh" : "Closed · No signal",
    confirmed: latest
      ? latest.side + " · RVOL " + latest.rvol.toFixed(2) + "×"
      : "",
  };
  return { boxes, markers, segments, latest, summary: captions[status] };
}
