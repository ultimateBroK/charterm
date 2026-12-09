import type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingMarker,
  TradingSegment,
} from "@/lib/charts/types";
import { computePriceProximity, createProximityScale } from "@/lib/desk/chart-cleaner";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import type { TrackedSignalView } from "@/lib/signals/signal-lifecycle";
import { toUnixSeconds } from "@/lib/forex/candle";
import { formatPlaybookPrice } from "./format";

export type PlaybookChartLayer = "all" | "structure" | "poi" | "execution";

export interface PlaybookChartOverlays {
  boxes: TradingBox[];
  bands: TradingBand[];
  levels: TradingLevel[];
  markers: TradingMarker[];
  segments: TradingSegment[];
}

interface PlaybookOverlayPalette {
  analysisBg: string;
  analysisBorder: string;
  htfLevel: string;
  liqHot: string;
  liqHotBorder: string;
  liqBsl: string;
  liqSsl: string;
  structBull: string;
  structBear: string;
  entryLine: string;
  entryLabel: string;
  entryBg: string;
  entryBorder: string;
  beLine: string;
  beLabel: string;
  beBg: string;
  beBorder: string;
  slLine: string;
  slLabel: string;
  slBg: string;
  slBorder: string;
  tp1Line: string;
  tp1Label: string;
  tp1Bg: string;
  tp1Border: string;
  tp2Line: string;
  tp2Label: string;
  tp2Bg: string;
  tp2Border: string;
  mutedLine: string;
  mutedLabel: string;
  mutedBg: string;
  mutedBorder: string;
}

function resolvePlaybookPalette(isDark: boolean): PlaybookOverlayPalette {
  if (isDark) {
    return {
      analysisBg: "rgba(19, 23, 34, 0.88)",
      analysisBorder: "rgba(255, 255, 255, 0.12)",
      htfLevel: "#D97706",
      liqHot: "#F59E0B",
      liqHotBorder: "rgba(245, 158, 11, 0.45)",
      liqBsl: "#FB7185",
      liqSsl: "#2DD4BF",
      structBull: "#10b981",
      structBear: "#f43f5e",
      entryLine: "#3b82f6",
      entryLabel: "#93c5fd",
      entryBg: "rgba(30, 58, 138, 0.86)",
      entryBorder: "rgba(59, 130, 246, 0.52)",
      beLine: "#f59e0b",
      beLabel: "#fcd34d",
      beBg: "rgba(120, 53, 15, 0.86)",
      beBorder: "rgba(245, 158, 11, 0.52)",
      slLine: "#f43f5e",
      slLabel: "#fda4af",
      slBg: "rgba(136, 19, 55, 0.85)",
      slBorder: "rgba(244, 63, 94, 0.48)",
      tp1Line: "#10b981",
      tp1Label: "#6ee7b7",
      tp1Bg: "rgba(6, 78, 59, 0.85)",
      tp1Border: "rgba(16, 185, 129, 0.48)",
      tp2Line: "#22c55e",
      tp2Label: "#86efac",
      tp2Bg: "rgba(6, 78, 59, 0.88)",
      tp2Border: "rgba(34, 197, 94, 0.5)",
      mutedLine: "rgba(148, 163, 184, 0.55)",
      mutedLabel: "#cbd5e1",
      mutedBg: "rgba(15, 23, 42, 0.84)",
      mutedBorder: "rgba(148, 163, 184, 0.35)",
    };
  }

  return {
    analysisBg: "rgba(255, 255, 255, 0.96)",
    analysisBorder: "rgba(100, 116, 139, 0.45)",
    htfLevel: "#92400e",
    liqHot: "#92400e",
    liqHotBorder: "rgba(180, 83, 9, 0.48)",
    liqBsl: "#be123c",
    liqSsl: "#0f766e",
    structBull: "#047857",
    structBear: "#b91c1c",
    entryLine: "#2563eb",
    entryLabel: "#1d4ed8",
    entryBg: "rgba(239, 246, 255, 0.96)",
    entryBorder: "rgba(37, 99, 235, 0.45)",
    beLine: "#b45309",
    beLabel: "#92400e",
    beBg: "rgba(255, 251, 235, 0.96)",
    beBorder: "rgba(180, 83, 9, 0.48)",
    slLine: "#dc2626",
    slLabel: "#b91c1c",
    slBg: "rgba(255, 241, 242, 0.96)",
    slBorder: "rgba(220, 38, 38, 0.45)",
    tp1Line: "#059669",
    tp1Label: "#047857",
    tp1Bg: "rgba(240, 253, 244, 0.96)",
    tp1Border: "rgba(5, 150, 105, 0.45)",
    tp2Line: "#16a34a",
    tp2Label: "#15803d",
    tp2Bg: "rgba(240, 253, 244, 0.96)",
    tp2Border: "rgba(22, 163, 74, 0.45)",
    mutedLine: "rgba(71, 85, 105, 0.68)",
    mutedLabel: "#334155",
    mutedBg: "rgba(248, 250, 252, 0.96)",
    mutedBorder: "rgba(100, 116, 139, 0.50)",
  };
}

function snapToCandleTimeSec(candles: TradingCandle[], rawTs: number | string | null | undefined): number | undefined {
  if (rawTs == null || candles.length === 0) return undefined;
  const ms = typeof rawTs === "number" ? rawTs : Date.parse(rawTs);
  if (!Number.isFinite(ms) || ms <= 0) return undefined;
  const targetSec = toUnixSeconds(ms);
  const first = candles[0]!.time;
  const last = candles[candles.length - 1]!.time;
  if (targetSec < first) return undefined;
  if (targetSec >= last) return last;

  let best = candles[0]!.time;
  let bestDiff = Math.abs(best - targetSec);
  for (let i = 1; i < candles.length; i++) {
    const t = candles[i]!.time;
    const diff = Math.abs(t - targetSec);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = t;
    }
  }
  return best;
}

/**
 * Maps Playbook 8-stage telemetry + tracked signal lifecycle onto Terminal-grade AuroraChart primitives
 * (Dealing Range, OTE band, BOS/CHoCH/MSS Right Ray, POI boxes with OB rail labels, PDH/PDL & BSL/SSL rays,
 * and right-margin Position rays + markers).
 */
export function buildPlaybookChartOverlays(
  report: PlaybookTelemetryReport,
  candles: TradingCandle[],
  isVi: boolean,
  layer: PlaybookChartLayer = "all",
  options?: { isDark?: boolean; showTerminalHistory?: boolean },
): PlaybookChartOverlays {
  const boxes: TradingBox[] = [];
  const bands: TradingBand[] = [];
  const levels: TradingLevel[] = [];
  const markers: TradingMarker[] = [];
  const segments: TradingSegment[] = [];

  if (candles.length === 0) {
    return { boxes, bands, levels, markers, segments };
  }

  const isDark = options?.isDark !== false;
  const palette = resolvePlaybookPalette(isDark);
  const decimals = report.decimals;
  const structure = report.stage1Structure;
  const poi = report.stage2Poi;
  const sizing = report.stage7Sizing;
  const tracked = report.trackedSignal ?? null;

  let candleMin = Infinity;
  let candleMax = -Infinity;
  const recentWindow = candles.slice(-72);
  for (const bar of recentWindow) {
    if (bar.low < candleMin) candleMin = bar.low;
    if (bar.high > candleMax) candleMax = bar.high;
  }
  const candleSpan = Math.max(1e-6, candleMax - candleMin);
  const inChartContext = (price: number) =>
    Number.isFinite(price) &&
    price > 0 &&
    price >= candleMin - candleSpan * 0.65 &&
    price <= candleMax + candleSpan * 0.65;

  const currentPrice = candles[candles.length - 1]!.close;
  const atrValue = report.stage3Candle?.atr14 || report.stage4Timing?.atr14 || undefined;
  const proxScale = createProximityScale(currentPrice, candles, atrValue);

  const showStructure = layer === "all" || layer === "structure";
  const showPoi = layer === "all" || layer === "poi";
  const showExecution = layer === "all" || layer === "execution";

  const firstBarTime = candles[0]!.time;
  const lastBarTime = candles[candles.length - 1]!.time;
  const barStepSec =
    candles.length >= 2 ? Math.max(60, lastBarTime - candles[candles.length - 2]!.time) : 300;
  const structureHorizonTime = lastBarTime + barStepSec * 4;
  const poiHorizonTime = lastBarTime + barStepSec * 12;
  const rayEndTime = lastBarTime + barStepSec * 6;

  const rangeStartTime = candles[Math.max(0, candles.length - 72)]?.time;
  const oteStartTime = candles[Math.max(0, candles.length - 18)]?.time;
  const poiStartTime = candles[Math.max(0, candles.length - 24)]?.time;
  const rrStartTime = candles[Math.max(0, candles.length - 10)]?.time;

  if (showStructure) {
    const drLow = structure.dealingRangeLow;
    const drHigh = structure.dealingRangeHigh;
    const drSpan = drHigh - drLow;

    if (Number.isFinite(drLow) && Number.isFinite(drHigh) && drSpan > 0) {
      const ratioFor = (price: number) => (price - drLow) / drSpan;
      const internalLevels = [
        {
          ratio: 0.5,
          label: `EQ 50% (${formatPlaybookPrice(structure.equilibrium, decimals)})`,
          color: isDark ? "rgba(148, 163, 184, 0.72)" : "#334155",
          dashed: true,
        },
      ];

      if (Number.isFinite(structure.ote618)) {
        internalLevels.push({
          ratio: ratioFor(structure.ote618),
          label: "0.618 OTE",
          color: isDark ? "rgba(245, 158, 11, 0.75)" : "#92400e",
          dashed: true,
        });
      }
      if (Number.isFinite(structure.ote705)) {
        internalLevels.push({
          ratio: ratioFor(structure.ote705),
          label: "0.705",
          color: isDark ? "rgba(245, 158, 11, 0.85)" : "#78350f",
          dashed: true,
        });
      }
      if (Number.isFinite(structure.ote79)) {
        internalLevels.push({
          ratio: ratioFor(structure.ote79),
          label: "0.79 OTE",
          color: isDark ? "rgba(245, 158, 11, 0.75)" : "#92400e",
          dashed: true,
        });
      }

      boxes.push({
        id: "playbook-dealing-range",
        top: drHigh,
        bottom: drLow,
        startTime: rangeStartTime,
        endTime: structureHorizonTime,
        extendRight: false,
        color: isDark ? "rgba(148, 163, 184, 0.02)" : "rgba(100, 116, 139, 0.04)",
        borderColor: isDark ? "rgba(148, 163, 184, 0.20)" : "rgba(71, 85, 105, 0.45)",
        borderStyle: "dotted",
        label: `Dealing Range (${structure.htfTimeframe.toUpperCase()})`,
        labelAlign: "top-left",
        labelColor: isDark ? "rgba(148, 163, 184, 0.9)" : "#1e293b",
        labelBgColor: palette.analysisBg,
        kind: "dealing_range",
        internalLevels,
      });
    }

    const oteLow = Math.min(structure.ote618, structure.ote79);
    const oteHigh = Math.max(structure.ote618, structure.ote79);
    if (
      Number.isFinite(oteLow) &&
      Number.isFinite(oteHigh) &&
      oteHigh > oteLow &&
      inChartContext(oteLow) &&
      inChartContext(oteHigh)
    ) {
      boxes.push({
        id: "playbook-ote-zone",
        top: oteHigh,
        bottom: oteLow,
        startTime: oteStartTime,
        endTime: structureHorizonTime,
        extendRight: false,
        color: isDark ? "rgba(245, 158, 11, 0.05)" : "rgba(217, 119, 6, 0.06)",
        borderColor: isDark ? "rgba(245, 158, 11, 0.26)" : "rgba(217, 119, 6, 0.34)",
        borderStyle: "dashed",
        label: "OTE 0.618–0.79",
        labelAlign: "top-right",
        labelColor: isDark ? "#fbbf24" : "#92400e",
        labelBgColor: palette.analysisBg,
        kind: "custom",
      });
    }

    if (
      structure.lastBreakLevel != null &&
      structure.lastBreakType !== "NONE" &&
      inChartContext(structure.lastBreakLevel)
    ) {
      const lvl = structure.lastBreakLevel;
      const prox = computePriceProximity(lvl, lvl, proxScale);
      const breakColor = structure.lastBreakDirection === "bear" ? palette.structBear : palette.structBull;
      const breakOriginSec =
        snapToCandleTimeSec(candles, structure.lastBreakOriginTimestamp ?? structure.lastBreakTimestamp) ??
        candles[Math.max(0, candles.length - 24)]!.time;
      const t1 = Math.min(breakOriginSec, lastBarTime);

      segments.push({
        id: "playbook-struct-break",
        t1,
        t2: rayEndTime,
        y1: lvl,
        y2: lvl,
        color: breakColor,
        lineWidth: prox >= 0.85 ? 1.5 : 1.1,
        lineStyle: "dashed",
        opacity: prox >= 0.65 ? Number((0.86 + 0.14 * prox).toFixed(2)) : Number((0.22 + 0.45 * prox).toFixed(2)),
        fadeStart: true,
        glow: prox >= 0.85,
        proximity: prox,
        extend: "right",
        labelLane: "analysis",
        label: `${structure.lastBreakType} • ${formatPlaybookPrice(lvl, decimals)}`,
        labelPosition: "right",
        labelColor: breakColor,
        labelBgColor: palette.analysisBg,
        glassBorderColor: palette.analysisBorder,
        kind: "ray",
      });
    }
  }

  if (showPoi) {
    const htfDir = structure.htfBias === "bullish" ? "bull" : structure.htfBias === "bearish" ? "bear" : null;
    const maxZones = layer === "poi" ? 3 : 2;
    const minZoneGap = candleSpan * 0.04;
    const maxZoneThickness = candleSpan * 0.45;
    const poiMargin = candleSpan * 0.28;

    const kindRank = (kind: string) =>
      kind === "OB_FVG_CONFLUENCE" ? 3 : kind === "OB" ? 2 : kind === "FVG" ? 1 : 0;

    const inVisibleWindow = (low: number, high: number) =>
      high >= candleMin && low <= candleMax;

    const shortZoneLabel = (zone: (typeof poi.activeZones)[number]) => {
      if (zone.kind === "OB_FVG_CONFLUENCE") return "OB + FVG";
      if (zone.kind === "OB") {
        if (isVi) return zone.direction === "bear" ? "OB cung" : "OB cầu";
        return zone.direction === "bear" ? "Bear OB" : "Bull OB";
      }
      if (zone.kind === "FVG") {
        if (isVi) return zone.direction === "bear" ? "FVG giảm" : "FVG tăng";
        return zone.direction === "bear" ? "Bear FVG" : "Bull FVG";
      }
      return isVi ? zone.labelVi : zone.labelEn;
    };

    const compactZoneLabel = (zone: (typeof poi.activeZones)[number]) => {
      const isBear = zone.direction === "bear";
      if (zone.kind === "OB_FVG_CONFLUENCE") return "OB+FVG";
      if (zone.kind === "OB") return isBear ? "-OB" : "+OB";
      if (zone.kind === "FVG") return isBear ? "-FVG" : "+FVG";
      return shortZoneLabel(zone);
    };

    const candidates = poi.activeZones
      .filter((zone) => {
        if (zone.mitigated) return false;
        if (!(zone.high > zone.low)) return false;
        if (zone.high - zone.low > maxZoneThickness) return false;
        if (zone.midpoint < candleMin - poiMargin || zone.midpoint > candleMax + poiMargin) return false;
        if (layer !== "poi" && zone.freshnessScore === 0) return false;
        return true;
      })
      .sort((a, b) => {
        const aVis = inVisibleWindow(a.low, a.high) ? 1 : 0;
        const bVis = inVisibleWindow(b.low, b.high) ? 1 : 0;
        if (bVis !== aVis) return bVis - aVis;
        const kr = kindRank(b.kind) - kindRank(a.kind);
        if (kr !== 0) return kr;
        const fresh = b.freshnessScore - a.freshnessScore;
        if (fresh !== 0) return fresh;
        const distDiff = a.distancePoints - b.distancePoints;
        if (Math.abs(distDiff) > candleSpan * 0.08) return distDiff;
        const aAligned = htfDir && a.direction === htfDir ? 1 : 0;
        const bAligned = htfDir && b.direction === htfDir ? 1 : 0;
        if (bAligned !== aAligned) return bAligned - aAligned;
        return distDiff;
      });

    const selectedZones: typeof candidates = [];
    for (const candidate of candidates) {
      if (selectedZones.length >= maxZones) break;
      if (
        layer === "all" &&
        selectedZones.some((kept) => kept.direction === candidate.direction) &&
        candidates.some((other) => other.direction !== candidate.direction)
      ) {
        continue;
      }
      const overlapsExisting = selectedZones.some(
        (kept) =>
          kept.direction === candidate.direction &&
          Math.max(kept.low - minZoneGap, candidate.low) <= Math.min(kept.high + minZoneGap, candidate.high),
      );
      if (!overlapsExisting) {
        selectedZones.push(candidate);
      }
    }

    for (const zone of selectedZones) {
      const isBear = zone.direction === "bear";
      const isFvg = zone.kind === "FVG";
      const fillColor = isBear
        ? isFvg
          ? "rgba(244, 63, 94, 0.10)"
          : "rgba(244, 63, 94, 0.12)"
        : isFvg
          ? "rgba(16, 185, 129, 0.10)"
          : "rgba(16, 185, 129, 0.12)";
      const borderColor = isBear
        ? isFvg
          ? isDark ? "rgba(251, 113, 133, 0.56)" : "rgba(225, 29, 72, 0.65)"
          : isDark ? "rgba(251, 113, 133, 0.78)" : "rgba(225, 29, 72, 0.80)"
        : isFvg
          ? isDark ? "rgba(52, 211, 153, 0.56)" : "rgba(5, 150, 105, 0.65)"
          : isDark ? "rgba(52, 211, 153, 0.78)" : "rgba(5, 150, 105, 0.80)";
      const midlineColor = isBear
        ? isDark ? "rgba(251, 113, 133, 0.42)" : "rgba(225, 29, 72, 0.48)"
        : isDark ? "rgba(52, 211, 153, 0.42)" : "rgba(5, 150, 105, 0.48)";

      let startTime = poiStartTime;
      if (zone.originTimestamp != null && zone.originTimestamp > 0) {
        const snapped = snapToCandleTimeSec(candles, zone.originTimestamp);
        if (snapped != null) {
          startTime = snapped;
        } else if (toUnixSeconds(zone.originTimestamp) < firstBarTime) {
          startTime = firstBarTime;
        }
      }

      let endTime = poiHorizonTime;
      if (zone.endTimestamp != null && zone.endTimestamp > 0) {
        const snappedEnd = snapToCandleTimeSec(candles, zone.endTimestamp);
        if (snappedEnd != null && snappedEnd >= (startTime ?? firstBarTime)) {
          endTime = snappedEnd;
        }
      }

      const proximity = computePriceProximity(zone.low, zone.high, proxScale);

      boxes.push({
        id: `playbook-poi-${zone.id}`,
        top: zone.high,
        bottom: zone.low,
        startTime,
        endTime,
        extendRight: false,
        color: fillColor,
        borderColor,
        borderWidth: isFvg ? 1 : 1.25,
        borderStyle: zone.freshnessScore === 0 ? "dashed" : "solid",
        label: shortZoneLabel(zone),
        compactLabel: compactZoneLabel(zone),
        labelAlign: isBear ? "top-left" : "bottom-left",
        labelColor: isBear ? (isDark ? "#fda4af" : "#9f123c") : (isDark ? "#6ee7b7" : "#065f46"),
        labelBgColor: isDark ? undefined : "rgba(255, 255, 255, 0.92)",
        midline: true,
        midlineLabel: isFvg ? "CE 50%" : "50% MT",
        midlineColor,
        glassStyle: true,
        kind: isFvg ? "fvg" : "ob",
        direction: isBear ? "bear" : "bull",
        proximity,
      });
    }

    const pushHtfRay = (id: string, name: "PDH" | "PDL", price: number) => {
      const prox = computePriceProximity(price, price, proxScale);
      const opacity = prox >= 0.65 ? 0.86 + 0.14 * prox : 0.18 + 0.42 * prox;
      segments.push({
        id,
        t1: lastBarTime,
        t2: rayEndTime,
        y1: price,
        y2: price,
        color: palette.htfLevel,
        lineWidth: prox >= 0.85 ? 1.5 : 1,
        lineStyle: "dashed",
        opacity: Number(opacity.toFixed(2)),
        fadeStart: true,
        glow: prox >= 0.85,
        proximity: prox,
        extend: "right",
        labelLane: "analysis",
        label: `${name} • ${formatPlaybookPrice(price, decimals)}`,
        labelPosition: "right",
        labelColor: palette.htfLevel,
        labelBgColor: palette.analysisBg,
        glassBorderColor: palette.analysisBorder,
        kind: "ray",
      });
    };

    const hasPdh = inChartContext(poi.pdh);
    const hasPdl = inChartContext(poi.pdl);
    if (hasPdh) {
      pushHtfRay("playbook-htf-pdh", "PDH", poi.pdh);
    }
    if (hasPdl) {
      pushHtfRay("playbook-htf-pdl", "PDL", poi.pdl);
    }

    const dedupeTol = candleSpan * 0.015;
    const liqStartTime = candles[Math.max(0, candles.length - 24)]!.time;
    const pushLiquidityRay = (id: string, tag: "BSL" | "SSL", price: number, isBsl: boolean) => {
      const prox = computePriceProximity(price, price, proxScale);
      const isHot = prox >= 0.8;
      const color = isHot ? palette.liqHot : isBsl ? palette.liqBsl : palette.liqSsl;
      segments.push({
        id,
        t1: Math.min(liqStartTime, lastBarTime),
        t2: rayEndTime,
        y1: price,
        y2: price,
        color,
        lineWidth: isHot ? 1.25 : 1,
        lineStyle: "dashed",
        opacity: Number((0.24 + 0.56 * prox).toFixed(2)),
        fadeStart: true,
        glow: isHot,
        proximity: prox,
        extend: "right",
        labelLane: "analysis",
        label: `${tag} • ${formatPlaybookPrice(price, decimals)}`,
        labelPosition: "right",
        labelColor: color,
        labelBgColor: palette.analysisBg,
        glassBorderColor: isHot ? palette.liqHotBorder : palette.analysisBorder,
        kind: "liquidity",
      });
    };

    if (
      inChartContext(poi.bslTarget) &&
      !(hasPdh && Math.abs(poi.bslTarget - poi.pdh) <= dedupeTol)
    ) {
      pushLiquidityRay("playbook-liq-bsl", "BSL", poi.bslTarget, true);
    }

    if (
      inChartContext(poi.sslTarget) &&
      !(hasPdl && Math.abs(poi.sslTarget - poi.pdl) <= dedupeTol)
    ) {
      pushLiquidityRay("playbook-liq-ssl", "SSL", poi.sslTarget, false);
    }
  }

  if (showExecution) {
    if (tracked && tracked.entryPrice > 0 && tracked.stopLoss > 0) {
      const showFullTerminal = options?.showTerminalHistory !== false || layer === "execution";
      if (tracked.isTerminal && !showFullTerminal) {
        const hitSec = snapToCandleTimeSec(candles, tracked.hitTime);
        if (hitSec) {
          const isBuy = tracked.stance === "buy";
          const isWin = tracked.status === "TP2_HIT" || tracked.status === "BE_HIT";
          const isSl = tracked.status === "SL_HIT" || tracked.status === "INVALIDATED";
          const hitClock = formatClockShort(tracked.hitTime);
          const outcomeTag =
            tracked.status === "TP2_HIT"
              ? "TP2"
              : tracked.status === "BE_HIT"
                ? "BE"
                : tracked.status === "SL_HIT"
                  ? "SL"
                  : isVi
                    ? "HỦY"
                    : "VOID";
          const rStr =
            typeof tracked.realizedRr === "number" && Number.isFinite(tracked.realizedRr)
              ? ` ${tracked.realizedRr >= 0 ? "+" : ""}${tracked.realizedRr.toFixed(1)}R`
              : "";
          markers.push({
            time: hitSec,
            position: isWin ? (isBuy ? "aboveBar" : "belowBar") : isBuy ? "belowBar" : "aboveBar",
            color: isWin
              ? isDark
                ? "#22c55e"
                : "#15803d"
              : isSl
                ? isDark
                  ? "#f43f5e"
                  : "#be123c"
                : isDark
                  ? "#f59e0b"
                  : "#92400e",
            shape: "square",
            text: `${outcomeTag}${rStr}${hitClock ? ` ${hitClock}` : ""}`,
            price: tracked.hitPrice ?? tracked.entryPrice,
          });
        }
      } else {
        const trackedOverlays = buildTrackedSignalChartOverlays(tracked, candles, decimals, isVi, {
          filterPrice: inChartContext,
          isDark,
        });
        boxes.push(...trackedOverlays.boxes);
        segments.push(...trackedOverlays.segments);
        markers.push(...trackedOverlays.markers);
      }
    } else if (sizing.entryPrice > 0 && sizing.stopLoss > 0) {
      const isExecutable = report.topVerdict.executable;
      const showPlannedLevels = isExecutable || layer === "execution";

      if (showPlannedLevels) {
        if (isExecutable && sizing.takeProfit1 > 0 && inChartContext(sizing.entryPrice)) {
          boxes.push({
            id: "playbook-risk-reward",
            top: Math.max(sizing.entryPrice, sizing.stopLoss, sizing.takeProfit1),
            bottom: Math.min(sizing.entryPrice, sizing.stopLoss, sizing.takeProfit1),
            startTime: rrStartTime,
            extendRight: true,
            color: "transparent",
            kind: "risk_reward",
            riskReward: {
              entry: sizing.entryPrice,
              target: sizing.takeProfit1,
              stop: sizing.stopLoss,
              ratio: sizing.rrRatio,
            },
          });
        }

        const planT1 = rrStartTime ?? lastBarTime;
        const planT2 = Math.max(planT1, lastBarTime);

        if (inChartContext(sizing.entryPrice)) {
          segments.push({
            id: "playbook-plan-entry",
            t1: planT1,
            t2: planT2,
            y1: sizing.entryPrice,
            y2: sizing.entryPrice,
            color: palette.entryLine,
            lineWidth: isExecutable ? 1.35 : 1.1,
            lineStyle: isExecutable ? "solid" : "dashed",
            endpoint: "circle",
            extend: "right",
            labelLane: "position",
            label: `${isExecutable ? "Entry" : "Plan"} • ${formatPlaybookPrice(sizing.entryPrice, decimals)}`,
            labelPosition: "right",
            labelColor: palette.entryLabel,
            labelBgColor: palette.entryBg,
            glassBorderColor: palette.entryBorder,
            kind: "ray",
          });
        }
        if (inChartContext(sizing.stopLoss)) {
          segments.push({
            id: "playbook-plan-sl",
            t1: planT1,
            t2: planT2,
            y1: sizing.stopLoss,
            y2: sizing.stopLoss,
            color: palette.slLine,
            lineWidth: 1,
            lineStyle: "dashed",
            opacity: 0.9,
            extend: "right",
            labelLane: "position",
            label: `SL • ${formatPlaybookPrice(sizing.stopLoss, decimals)}`,
            labelPosition: "right",
            labelColor: palette.slLabel,
            labelBgColor: palette.slBg,
            glassBorderColor: palette.slBorder,
            kind: "ray",
          });
        }
        if (sizing.takeProfit1 > 0 && inChartContext(sizing.takeProfit1)) {
          segments.push({
            id: "playbook-plan-tp1",
            t1: planT1,
            t2: planT2,
            y1: sizing.takeProfit1,
            y2: sizing.takeProfit1,
            color: palette.tp1Line,
            lineWidth: 1,
            lineStyle: "dashed",
            opacity: 0.9,
            extend: "right",
            labelLane: "position",
            label: `TP1 • ${formatPlaybookPrice(sizing.takeProfit1, decimals)}`,
            labelPosition: "right",
            labelColor: palette.tp1Label,
            labelBgColor: palette.tp1Bg,
            glassBorderColor: palette.tp1Border,
            kind: "ray",
          });
        }
        if (isExecutable && sizing.takeProfit2 > 0 && inChartContext(sizing.takeProfit2)) {
          segments.push({
            id: "playbook-plan-tp2",
            t1: planT1,
            t2: planT2,
            y1: sizing.takeProfit2,
            y2: sizing.takeProfit2,
            color: palette.tp2Line,
            lineWidth: 1,
            lineStyle: "dashed",
            opacity: 0.9,
            extend: "right",
            labelLane: "position",
            label: `TP2 • ${formatPlaybookPrice(sizing.takeProfit2, decimals)}`,
            labelPosition: "right",
            labelColor: palette.tp2Label,
            labelBgColor: palette.tp2Bg,
            glassBorderColor: palette.tp2Border,
            kind: "ray",
          });
        }
      }
    }
  }

  return { boxes, bands, levels, markers, segments };
}

/**
 * Builds Entry, SL, BE, TP1, TP2 Right Ray segments, RR projection box, and lifecycle markers
 * for a single tracked Playbook signal (used in both the Funnel chart and Audit drawer).
 */
export function buildTrackedSignalChartOverlays(
  tracked: TrackedSignalView,
  candles: TradingCandle[],
  decimals: number,
  isVi: boolean,
  options?: { filterPrice?: (price: number) => boolean; showTerminalBox?: boolean; isDark?: boolean },
): PlaybookChartOverlays {
  const boxes: TradingBox[] = [];
  const levels: TradingLevel[] = [];
  const markers: TradingMarker[] = [];
  const segments: TradingSegment[] = [];

  if (candles.length === 0 || tracked.entryPrice <= 0 || tracked.stopLoss <= 0) {
    return { boxes, bands: [], levels, markers, segments };
  }

  const isDark = options?.isDark !== false;
  const palette = resolvePlaybookPalette(isDark);
  const allowPrice = options?.filterPrice ?? ((price: number) => Number.isFinite(price) && price > 0);
  const isBuy = tracked.stance === "buy";
  const isTerminal = tracked.isTerminal;
  const isBe = tracked.status === "TP1_HIT" || tracked.status === "BE_HIT";
  const lastBarTime = candles[candles.length - 1]!.time;
  const fallbackAnchor = candles[Math.max(0, candles.length - 10)]!.time;
  const startAnchor =
    snapToCandleTimeSec(candles, tracked.entryFilledAt ?? tracked.confirmedBarTime) ?? fallbackAnchor;
  const endAnchor = isTerminal ? snapToCandleTimeSec(candles, tracked.hitTime) : undefined;
  const segT1 = startAnchor;
  const segT2 = Math.max(segT1, endAnchor ?? lastBarTime);
  const segExtend: TradingSegment["extend"] = "right";

  if ((!isTerminal || options?.showTerminalBox) && tracked.takeProfit1 > 0 && allowPrice(tracked.entryPrice)) {
    const targetForBox = tracked.status === "TP1_HIT" ? tracked.takeProfit2 : tracked.takeProfit1;
    const stopForBox = tracked.status === "TP1_HIT" ? tracked.activeStopLoss : tracked.stopLoss;
    boxes.push({
      id: "playbook-risk-reward",
      top: Math.max(tracked.entryPrice, stopForBox, targetForBox),
      bottom: Math.min(tracked.entryPrice, stopForBox, targetForBox),
      startTime: startAnchor,
      endTime: endAnchor,
      extendRight: !isTerminal,
      color: "transparent",
      kind: "risk_reward",
      riskReward: {
        entry: tracked.entryPrice,
        target: targetForBox,
        stop: stopForBox,
        ratio: tracked.status === "TP1_HIT" ? tracked.rrTp2 : tracked.rrTp1,
      },
    });
  }

  const entryTag =
    tracked.status === "PENDING"
      ? isVi ? "Entry Chờ" : "Entry Pend"
      : tracked.status === "ACTIVE"
        ? "Entry"
        : tracked.status === "TP1_HIT"
          ? "E/BE"
          : tracked.status === "BE_HIT"
            ? isVi ? "BE Đóng" : "BE Hit"
            : isVi ? "Entry Đóng" : "Entry End";

  if (allowPrice(tracked.entryPrice)) {
    const entryColor = isBe ? palette.beLine : isTerminal ? palette.mutedLine : palette.entryLine;
    segments.push({
      id: "playbook-exec-entry",
      t1: segT1,
      t2: segT2,
      y1: tracked.entryPrice,
      y2: tracked.entryPrice,
      color: entryColor,
      lineWidth: isTerminal ? 1 : 1.35,
      lineStyle: tracked.status === "PENDING" || isTerminal ? "dashed" : "solid",
      opacity: isTerminal ? 0.65 : 1,
      endpoint: "circle",
      extend: segExtend,
      labelLane: "position",
      label: `${entryTag} • ${formatPlaybookPrice(tracked.entryPrice, decimals)}`,
      labelPosition: "right",
      labelColor: isBe ? palette.beLabel : isTerminal ? palette.mutedLabel : palette.entryLabel,
      labelBgColor: isBe ? palette.beBg : isTerminal ? palette.mutedBg : palette.entryBg,
      glassBorderColor: isBe ? palette.beBorder : isTerminal ? palette.mutedBorder : palette.entryBorder,
      kind: "ray",
    });
  }

  if (allowPrice(tracked.stopLoss)) {
    const slHit = tracked.status === "SL_HIT";
    const slTag = slHit
      ? isVi ? "SL ĐÃ DÍNH" : "SL HIT"
      : tracked.status === "INVALIDATED"
        ? isVi ? "SL HỦY" : "SL VOID"
        : isBe
          ? isVi ? "SL gốc" : "Orig SL"
          : "SL";
    const isDimSl = isBe || (isTerminal && !slHit);
    segments.push({
      id: "playbook-exec-sl",
      t1: segT1,
      t2: segT2,
      y1: tracked.stopLoss,
      y2: tracked.stopLoss,
      color: isDimSl ? (isDark ? "rgba(244, 63, 94, 0.65)" : "rgba(220, 38, 38, 0.65)") : palette.slLine,
      lineWidth: slHit ? 1.4 : 1,
      lineStyle: slHit ? "solid" : "dashed",
      opacity: isDimSl ? 0.42 : 0.9,
      extend: segExtend,
      labelLane: "position",
      label: `${slTag} • ${formatPlaybookPrice(tracked.stopLoss, decimals)}`,
      labelPosition: "right",
      labelColor: isDimSl ? palette.mutedLabel : palette.slLabel,
      labelBgColor: isDimSl ? palette.mutedBg : palette.slBg,
      glassBorderColor: isDimSl ? palette.mutedBorder : palette.slBorder,
      kind: "ray",
    });
  }

  if (tracked.takeProfit1 > 0 && allowPrice(tracked.takeProfit1)) {
    const tp1Hit = tracked.status === "TP1_HIT" || tracked.status === "TP2_HIT" || tracked.status === "BE_HIT";
    const tp1Tag = tp1Hit ? (isVi ? "TP1 ĐÃ CẮN" : "TP1 HIT") : "TP1 50%";
    const isDimTp1 = isTerminal && tracked.status !== "TP2_HIT" && tracked.status !== "BE_HIT";
    segments.push({
      id: "playbook-exec-tp1",
      t1: segT1,
      t2: segT2,
      y1: tracked.takeProfit1,
      y2: tracked.takeProfit1,
      color: isDimTp1 ? (isDark ? "rgba(16, 185, 129, 0.65)" : "rgba(5, 150, 105, 0.65)") : palette.tp1Line,
      lineWidth: tracked.status === "TP1_HIT" ? 1.35 : 1,
      lineStyle: tracked.status === "TP1_HIT" ? "solid" : "dashed",
      opacity: isDimTp1 ? 0.45 : 0.9,
      extend: segExtend,
      labelLane: "position",
      label: `${tp1Tag} • ${formatPlaybookPrice(tracked.takeProfit1, decimals)}`,
      labelPosition: "right",
      labelColor: isDimTp1 ? palette.mutedLabel : palette.tp1Label,
      labelBgColor: isDimTp1 ? palette.mutedBg : palette.tp1Bg,
      glassBorderColor: isDimTp1 ? palette.mutedBorder : palette.tp1Border,
      kind: "ray",
    });
  }

  if (tracked.takeProfit2 > 0 && allowPrice(tracked.takeProfit2)) {
    const tp2Hit = tracked.status === "TP2_HIT";
    const tp2Tag = tp2Hit
      ? isVi ? "TP2 ĐÃ CẮN" : "TP2 HIT"
      : tracked.status === "TP1_HIT"
        ? isVi ? "TP2 Gồng" : "TP2 Run"
        : "TP2";
    const isDimTp2 = isTerminal && !tp2Hit;
    segments.push({
      id: "playbook-exec-tp2",
      t1: segT1,
      t2: segT2,
      y1: tracked.takeProfit2,
      y2: tracked.takeProfit2,
      color: isDimTp2 ? (isDark ? "rgba(34, 197, 94, 0.65)" : "rgba(22, 163, 74, 0.65)") : palette.tp2Line,
      lineWidth: tp2Hit || tracked.status === "TP1_HIT" ? 1.35 : 1,
      lineStyle: tp2Hit ? "solid" : "dashed",
      opacity: isDimTp2 ? 0.45 : 0.9,
      extend: segExtend,
      labelLane: "position",
      label: `${tp2Tag} • ${formatPlaybookPrice(tracked.takeProfit2, decimals)}`,
      labelPosition: "right",
      labelColor: isDimTp2 ? palette.mutedLabel : palette.tp2Label,
      labelBgColor: isDimTp2 ? palette.mutedBg : palette.tp2Bg,
      glassBorderColor: isDimTp2 ? palette.mutedBorder : palette.tp2Border,
      kind: "ray",
    });
  }

  const confirmClock = formatClockShort(tracked.confirmedBarTime);
  const fillClock = formatClockShort(tracked.entryFilledAt);
  const tp1Clock = formatClockShort(tracked.tp1HitAt);
  const hitClock = formatClockShort(tracked.hitTime);

  const confirmSec = snapToCandleTimeSec(candles, tracked.confirmedBarTime);
  const filledSec = snapToCandleTimeSec(candles, tracked.entryFilledAt);
  if (confirmSec) {
    const sameBarFill = filledSec === confirmSec;
    markers.push({
      time: confirmSec,
      position: isBuy ? "belowBar" : "aboveBar",
      color: sameBarFill
        ? (isDark ? "#06b6d4" : "#0e7490")
        : (isDark ? "#3b82f6" : "#1d4ed8"),
      shape: isBuy ? "arrowUp" : "arrowDown",
      text: sameBarFill
        ? isVi
          ? `VÀO ${isBuy ? "MUA" : "BÁN"} ${fillClock}`
          : `ENTRY ${isBuy ? "BUY" : "SELL"} ${fillClock}`
        : isVi
          ? `A+ ${isBuy ? "MUA" : "BÁN"} ${confirmClock}`
          : `A+ ${isBuy ? "BUY" : "SELL"} ${confirmClock}`,
      price: tracked.entryPrice,
    });
  }

  if (filledSec && filledSec !== confirmSec) {
    markers.push({
      time: filledSec,
      position: isBuy ? "belowBar" : "aboveBar",
      color: isDark ? "#06b6d4" : "#0e7490",
      shape: "circle",
      text: isVi ? `KHỚP ${fillClock}` : `FILL ${fillClock}`,
      price: tracked.entryFilledPrice ?? tracked.entryPrice,
    });
  }

  const tp1Sec = snapToCandleTimeSec(candles, tracked.tp1HitAt);
  if (tp1Sec) {
    markers.push({
      time: tp1Sec,
      position: isBuy ? "aboveBar" : "belowBar",
      color: isDark ? "#10b981" : "#047857",
      shape: "circle",
      text: tp1Clock ? `TP1 ${tp1Clock}` : "TP1",
      price: tracked.takeProfit1,
    });
  }

  const hitSec = snapToCandleTimeSec(candles, tracked.hitTime);
  if (hitSec && isTerminal) {
    const isWin = tracked.status === "TP2_HIT" || tracked.status === "BE_HIT";
    const isSl = tracked.status === "SL_HIT" || tracked.status === "INVALIDATED";
    const baseLabel =
      tracked.status === "TP2_HIT"
        ? "TP2"
        : tracked.status === "BE_HIT"
          ? "BE"
          : tracked.status === "SL_HIT"
            ? "SL"
            : isVi
              ? "HỦY"
              : "VOID";
    markers.push({
      time: hitSec,
      position: isWin ? (isBuy ? "aboveBar" : "belowBar") : isBuy ? "belowBar" : "aboveBar",
      color: isWin
        ? (isDark ? "#22c55e" : "#15803d")
        : isSl
          ? (isDark ? "#f43f5e" : "#be123c")
          : (isDark ? "#f59e0b" : "#92400e"),
      shape: "square",
      text: hitClock ? `${baseLabel} ${hitClock}` : baseLabel,
      price: tracked.hitPrice ?? tracked.entryPrice,
    });
  }

  return { boxes, bands: [], levels, markers, segments };
}

function formatClockShort(raw: number | string | null | undefined): string {
  if (raw == null) return "";
  const ms = typeof raw === "number" ? (raw < 1e11 ? raw * 1000 : raw) : Date.parse(raw);
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Builds Entry, SL, TP1, TP2 Right Ray segments, RR box, and entry/exit markers for a backtest trade.
 */
export function buildBacktestTradeChartOverlays(
  trade: BacktestTrade,
  candles: TradingCandle[],
  decimals: number,
  isVi: boolean,
  options?: { isDark?: boolean },
): PlaybookChartOverlays {
  const boxes: TradingBox[] = [];
  const levels: TradingLevel[] = [];
  const markers: TradingMarker[] = [];
  const segments: TradingSegment[] = [];

  if (candles.length === 0 || trade.entryPrice <= 0 || trade.stopLoss <= 0) {
    return { boxes, bands: [], levels, markers, segments };
  }

  const isDark = options?.isDark !== false;
  const palette = resolvePlaybookPalette(isDark);
  const isBuy = trade.direction === "buy";
  const lastBarTime = candles[candles.length - 1]!.time;
  const barStepSec =
    candles.length >= 2 ? Math.max(60, lastBarTime - candles[candles.length - 2]!.time) : 300;
  const entrySec = snapToCandleTimeSec(candles, trade.entryTimestamp);
  const exitSec = snapToCandleTimeSec(candles, trade.exitTimestamp);
  const entryClock = formatClockShort(trade.entryTimestamp);
  const exitClock = formatClockShort(trade.exitTimestamp);

  if (trade.takeProfit1 > 0 && entrySec) {
    boxes.push({
      id: `bt-rr-${trade.id}`,
      top: Math.max(trade.entryPrice, trade.stopLoss, trade.takeProfit1),
      bottom: Math.min(trade.entryPrice, trade.stopLoss, trade.takeProfit1),
      startTime: entrySec,
      endTime: exitSec,
      extendRight: !exitSec,
      color: "transparent",
      kind: "risk_reward",
      riskReward: {
        entry: trade.entryPrice,
        target: trade.takeProfit1,
        stop: trade.stopLoss,
        ratio: trade.plannedRr,
      },
    });
  }

  const t1 = entrySec ?? candles[0]!.time;
  const t2 =
    exitSec != null
      ? exitSec <= t1
        ? t1 + barStepSec * 4
        : exitSec
      : lastBarTime;
  const extend: TradingSegment["extend"] = exitSec ? "none" : "right";

  segments.push({
    id: `bt-entry-${trade.id}`,
    t1,
    t2,
    y1: trade.entryPrice,
    y2: trade.entryPrice,
    color: palette.entryLine,
    lineWidth: 1.35,
    lineStyle: "solid",
    endpoint: "circle",
    extend,
    labelLane: "position",
    label: `Entry • ${formatPlaybookPrice(trade.entryPrice, decimals)}`,
    labelPosition: "right",
    labelColor: palette.entryLabel,
    labelBgColor: palette.entryBg,
    glassBorderColor: palette.entryBorder,
    kind: "ray",
  });

  segments.push({
    id: `bt-sl-${trade.id}`,
    t1,
    t2,
    y1: trade.stopLoss,
    y2: trade.stopLoss,
    color: palette.slLine,
    lineWidth: trade.exitReason === "stop_loss" ? 1.35 : 1,
    lineStyle: trade.exitReason === "stop_loss" ? "solid" : "dashed",
    opacity: 0.9,
    extend,
    labelLane: "position",
    label: `SL • ${formatPlaybookPrice(trade.stopLoss, decimals)}`,
    labelPosition: "right",
    labelColor: palette.slLabel,
    labelBgColor: palette.slBg,
    glassBorderColor: palette.slBorder,
    kind: "ray",
  });

  if (trade.takeProfit1 > 0) {
    segments.push({
      id: `bt-tp1-${trade.id}`,
      t1,
      t2,
      y1: trade.takeProfit1,
      y2: trade.takeProfit1,
      color: palette.tp1Line,
      lineWidth: trade.tp1Hit ? 1.35 : 1,
      lineStyle: trade.tp1Hit ? "solid" : "dashed",
      opacity: 0.9,
      extend,
      labelLane: "position",
      label: `TP1 • ${formatPlaybookPrice(trade.takeProfit1, decimals)}`,
      labelPosition: "right",
      labelColor: palette.tp1Label,
      labelBgColor: palette.tp1Bg,
      glassBorderColor: palette.tp1Border,
      kind: "ray",
    });
  }

  if (trade.takeProfit2 > 0) {
    segments.push({
      id: `bt-tp2-${trade.id}`,
      t1,
      t2,
      y1: trade.takeProfit2,
      y2: trade.takeProfit2,
      color: palette.tp2Line,
      lineWidth: trade.exitReason === "tp2_hit" ? 1.35 : 1,
      lineStyle: trade.exitReason === "tp2_hit" ? "solid" : "dashed",
      opacity: 0.9,
      extend,
      labelLane: "position",
      label: `TP2 • ${formatPlaybookPrice(trade.takeProfit2, decimals)}`,
      labelPosition: "right",
      labelColor: palette.tp2Label,
      labelBgColor: palette.tp2Bg,
      glassBorderColor: palette.tp2Border,
      kind: "ray",
    });
  }

  if (entrySec) {
    markers.push({
      time: entrySec,
      position: isBuy ? "belowBar" : "aboveBar",
      color: isDark ? "#06b6d4" : "#0e7490",
      shape: isBuy ? "arrowUp" : "arrowDown",
      text: isVi ? `VÀO ${entryClock}` : `ENTRY ${entryClock}`,
      price: trade.entryPrice,
    });
  }

  if (exitSec) {
    const isWin = trade.pnlR > 0;
    const isSl = trade.exitReason === "stop_loss";
    const exitTag =
      trade.exitReason === "tp2_hit" || trade.exitReason === "take_profit"
        ? "TP2"
        : trade.exitReason === "be_after_tp1"
          ? "TP1+BE"
          : trade.exitReason === "be_early"
            ? "BE"
            : trade.exitReason === "stop_loss"
              ? "SL"
              : isVi
                ? "ĐÓNG"
                : "EXIT";
    markers.push({
      time: exitSec,
      position: isWin ? (isBuy ? "aboveBar" : "belowBar") : isBuy ? "belowBar" : "aboveBar",
      color: isWin
        ? (isDark ? "#22c55e" : "#15803d")
        : isSl
          ? (isDark ? "#f43f5e" : "#be123c")
          : (isDark ? "#f59e0b" : "#92400e"),
      shape: "square",
      text: exitClock ? `${exitTag} ${exitClock}` : exitTag,
      price: trade.exitPrice,
    });
  }

  return { boxes, bands: [], levels, markers, segments };
}
