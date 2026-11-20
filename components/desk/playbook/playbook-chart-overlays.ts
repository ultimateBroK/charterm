import type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingMarker,
} from "@/lib/charts/types";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import type { TrackedSignalView } from "@/lib/signals/signal-lifecycle";
import { toUnixSeconds } from "@/lib/forex/candle";
import { formatPlaybookPrice } from "./format";
import { formatSignalClock } from "./signal-status";

export type PlaybookChartLayer = "all" | "structure" | "poi" | "execution";

export interface PlaybookChartOverlays {
  boxes: TradingBox[];
  bands: TradingBand[];
  levels: TradingLevel[];
  markers: TradingMarker[];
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
 * Maps Playbook 8-stage telemetry + tracked signal lifecycle onto AuroraChart primitives
 * (Dealing Range, OTE band, structure break, POI boxes, live/terminal Entry-SL-BE-TP levels & markers).
 */
export function buildPlaybookChartOverlays(
  report: PlaybookTelemetryReport,
  candles: TradingCandle[],
  isVi: boolean,
  layer: PlaybookChartLayer = "all",
): PlaybookChartOverlays {
  const boxes: TradingBox[] = [];
  const bands: TradingBand[] = [];
  const levels: TradingLevel[] = [];
  const markers: TradingMarker[] = [];

  if (candles.length === 0) {
    return { boxes, bands, levels, markers };
  }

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
    price >= candleMin - candleSpan * 0.65 &&
    price <= candleMax + candleSpan * 0.65;

  const showStructure = layer === "all" || layer === "structure";
  const showPoi = layer === "all" || layer === "poi";
  const showExecution = layer === "all" || layer === "execution";

  const firstBarTime = candles[0]!.time;
  const lastBarTime = candles[candles.length - 1]!.time;
  const barStepSec =
    candles.length >= 2 ? Math.max(60, lastBarTime - candles[candles.length - 2]!.time) : 300;
  const boxHorizonTime = lastBarTime + barStepSec * 5;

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
          color: "rgba(148, 163, 184, 0.72)",
          dashed: true,
        },
      ];

      if (Number.isFinite(structure.ote618)) {
        internalLevels.push({
          ratio: ratioFor(structure.ote618),
          label: "0.618 OTE",
          color: "rgba(245, 158, 11, 0.75)",
          dashed: true,
        });
      }
      if (Number.isFinite(structure.ote705)) {
        internalLevels.push({
          ratio: ratioFor(structure.ote705),
          label: "0.705",
          color: "rgba(245, 158, 11, 0.85)",
          dashed: true,
        });
      }
      if (Number.isFinite(structure.ote79)) {
        internalLevels.push({
          ratio: ratioFor(structure.ote79),
          label: "0.79 OTE",
          color: "rgba(245, 158, 11, 0.75)",
          dashed: true,
        });
      }

      boxes.push({
        id: "playbook-dealing-range",
        top: drHigh,
        bottom: drLow,
        startTime: rangeStartTime,
        endTime: boxHorizonTime,
        extendRight: false,
        color: "rgba(148, 163, 184, 0.02)",
        borderColor: "rgba(148, 163, 184, 0.20)",
        borderStyle: "dotted",
        label: `Dealing Range (${structure.htfTimeframe.toUpperCase()})`,
        labelAlign: "top-left",
        labelColor: "rgba(148, 163, 184, 0.9)",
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
        endTime: boxHorizonTime,
        extendRight: false,
        color: "rgba(245, 158, 11, 0.05)",
        borderColor: "rgba(245, 158, 11, 0.26)",
        borderStyle: "dashed",
        label: "OTE 0.618–0.79",
        labelAlign: "top-right",
        labelColor: "#fbbf24",
        kind: "custom",
      });
    }

    if (
      structure.lastBreakLevel != null &&
      structure.lastBreakType !== "NONE" &&
      inChartContext(structure.lastBreakLevel)
    ) {
      levels.push({
        price: structure.lastBreakLevel,
        title: `${structure.lastBreakType} ${formatPlaybookPrice(structure.lastBreakLevel, decimals)}`,
        color: structure.lastBreakDirection === "bear" ? "#f43f5e" : "#10b981",
        dashed: true,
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
          ? "rgba(244, 63, 94, 0.12)"
          : "rgba(244, 63, 94, 0.14)"
        : isFvg
          ? "rgba(16, 185, 129, 0.12)"
          : "rgba(16, 185, 129, 0.14)";
      const borderColor = isBear
        ? isFvg
          ? "rgba(251, 113, 133, 0.56)"
          : "rgba(251, 113, 133, 0.72)"
        : isFvg
          ? "rgba(52, 211, 153, 0.56)"
          : "rgba(52, 211, 153, 0.72)";
      const midlineColor = isBear ? "rgba(251, 113, 133, 0.42)" : "rgba(52, 211, 153, 0.42)";

      let startTime = poiStartTime;
      if (zone.originTimestamp != null && zone.originTimestamp > 0) {
        const snapped = snapToCandleTimeSec(candles, zone.originTimestamp);
        if (snapped != null) {
          startTime = snapped;
        } else if (toUnixSeconds(zone.originTimestamp) < firstBarTime) {
          startTime = firstBarTime;
        }
      }

      let endTime = boxHorizonTime;
      if (zone.endTimestamp != null && zone.endTimestamp > 0) {
        const snappedEnd = snapToCandleTimeSec(candles, zone.endTimestamp);
        if (snappedEnd != null && snappedEnd >= (startTime ?? firstBarTime)) {
          endTime = snappedEnd;
        }
      }

      const proximity = Math.max(0.25, Math.min(1, 1 - zone.distancePoints / Math.max(candleSpan * 0.45, 1e-6)));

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
        labelAlign: isBear ? "top-left" : "bottom-left",
        labelColor: isBear ? "#fda4af" : "#6ee7b7",
        midline: true,
        midlineLabel: isFvg ? "CE 50%" : "50% MT",
        midlineColor,
        glassStyle: true,
        kind: isFvg ? "fvg" : "ob",
        direction: isBear ? "bear" : "bull",
        proximity,
      });
    }

    if (inChartContext(poi.pdh)) {
      levels.push({
        price: poi.pdh,
        title: `PDH ${formatPlaybookPrice(poi.pdh, decimals)}`,
        color: "#fb923c",
        dashed: true,
      });
    }
    if (inChartContext(poi.pdl)) {
      levels.push({
        price: poi.pdl,
        title: `PDL ${formatPlaybookPrice(poi.pdl, decimals)}`,
        color: "#38bdf8",
        dashed: true,
      });
    }
  }

  if (showExecution) {
    if (tracked && tracked.entryPrice > 0 && tracked.stopLoss > 0) {
      const trackedOverlays = buildTrackedSignalChartOverlays(tracked, candles, decimals, isVi, {
        filterPrice: inChartContext,
      });
      boxes.push(...trackedOverlays.boxes);
      levels.push(...trackedOverlays.levels);
      markers.push(...trackedOverlays.markers);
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

        if (inChartContext(sizing.entryPrice)) {
          levels.push({
            price: sizing.entryPrice,
            title: `${isExecutable ? "Entry" : "Plan"} ${formatPlaybookPrice(sizing.entryPrice, decimals)}`,
            color: "#3b82f6",
            dashed: !isExecutable,
          });
        }
        if (inChartContext(sizing.stopLoss)) {
          levels.push({
            price: sizing.stopLoss,
            title: `SL ${formatPlaybookPrice(sizing.stopLoss, decimals)}`,
            color: "#f43f5e",
            dashed: true,
          });
        }
        if (sizing.takeProfit1 > 0 && inChartContext(sizing.takeProfit1)) {
          levels.push({
            price: sizing.takeProfit1,
            title: `TP1 ${formatPlaybookPrice(sizing.takeProfit1, decimals)}`,
            color: "#10b981",
            dashed: true,
          });
        }
        if (isExecutable && sizing.takeProfit2 > 0 && inChartContext(sizing.takeProfit2)) {
          levels.push({
            price: sizing.takeProfit2,
            title: `TP2 ${formatPlaybookPrice(sizing.takeProfit2, decimals)}`,
            color: "#22c55e",
            dashed: true,
          });
        }
      }
    }
  }

  return { boxes, bands, levels, markers };
}

/**
 * Builds Entry, SL, BE, TP1, TP2 levels, RR projection box, and lifecycle markers
 * for a single tracked Playbook signal (used in both the Funnel chart and Audit drawer).
 */
export function buildTrackedSignalChartOverlays(
  tracked: TrackedSignalView,
  candles: TradingCandle[],
  decimals: number,
  isVi: boolean,
  options?: { filterPrice?: (price: number) => boolean; showTerminalBox?: boolean },
): PlaybookChartOverlays {
  const boxes: TradingBox[] = [];
  const levels: TradingLevel[] = [];
  const markers: TradingMarker[] = [];

  if (candles.length === 0 || tracked.entryPrice <= 0 || tracked.stopLoss <= 0) {
    return { boxes, bands: [], levels, markers };
  }

  const allowPrice = options?.filterPrice ?? ((price: number) => Number.isFinite(price) && price > 0);
  const isBuy = tracked.stance === "buy";
  const isTerminal = tracked.isTerminal;
  const isBe = tracked.status === "TP1_HIT" || tracked.status === "BE_HIT";
  const fallbackAnchor = candles[Math.max(0, candles.length - 10)]?.time;
  const startAnchor =
    snapToCandleTimeSec(candles, tracked.entryFilledAt ?? tracked.confirmedBarTime) ?? fallbackAnchor;
  const endAnchor = isTerminal ? snapToCandleTimeSec(candles, tracked.hitTime) : undefined;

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

  const confirmClock = formatSignalClock(tracked.confirmedBarTime);
  const fillClock = formatSignalClock(tracked.entryFilledAt);
  const tp1Clock = formatSignalClock(tracked.tp1HitAt);
  const hitClock = formatSignalClock(tracked.hitTime);

  const entryTag =
    tracked.status === "PENDING"
      ? isVi
        ? `Entry (Chờ từ ${confirmClock || "—"})`
        : `Entry (Pending ${confirmClock || "—"})`
      : tracked.status === "ACTIVE"
        ? isVi
          ? `Entry (Vào ${fillClock || confirmClock || "—"})`
          : `Entry (Filled ${fillClock || confirmClock || "—"})`
        : tracked.status === "TP1_HIT"
          ? isVi
            ? `Entry / SL→BE (Vào ${fillClock || confirmClock || "—"})`
            : `Entry / SL→BE (${fillClock || confirmClock || "—"})`
          : tracked.status === "BE_HIT"
            ? isVi
              ? `BE (Hòa vốn ${hitClock || "—"})`
              : `BE (Closed ${hitClock || "—"})`
            : isVi
              ? `Entry (Đã đóng ${hitClock || "—"})`
              : `Entry (Ended ${hitClock || "—"})`;

  if (allowPrice(tracked.entryPrice)) {
    levels.push({
      price: tracked.entryPrice,
      title: `${entryTag} ${formatPlaybookPrice(tracked.entryPrice, decimals)}`,
      color: isBe ? "#f59e0b" : isTerminal ? "rgba(148, 163, 184, 0.55)" : "#3b82f6",
      dashed: tracked.status === "PENDING" || isTerminal,
    });
  }

  if (allowPrice(tracked.stopLoss)) {
    const slTag =
      tracked.status === "SL_HIT"
        ? isVi ? "SL (ĐÃ DÍNH)" : "SL (HIT)"
        : tracked.status === "INVALIDATED"
          ? isVi ? "SL (PHÁ TRƯỚC KHỚP)" : "SL (PRE-FILL)"
          : isBe
            ? isVi ? "SL gốc (Đã dời BE)" : "Orig SL (Moved BE)"
            : "SL";
    levels.push({
      price: tracked.stopLoss,
      title: `${slTag} ${formatPlaybookPrice(tracked.stopLoss, decimals)}`,
      color:
        tracked.status === "SL_HIT"
          ? "#f43f5e"
          : isBe || isTerminal
            ? "rgba(244, 63, 94, 0.42)"
            : "#f43f5e",
      dashed: tracked.status !== "SL_HIT",
    });
  }

  if (tracked.takeProfit1 > 0 && allowPrice(tracked.takeProfit1)) {
    const tp1Tag =
      tracked.status === "TP1_HIT" || tracked.status === "TP2_HIT" || tracked.status === "BE_HIT"
        ? isVi ? "TP1 50% (ĐÃ CẮN)" : "TP1 50% (HIT)"
        : "TP1 (50%)";
    levels.push({
      price: tracked.takeProfit1,
      title: `${tp1Tag} ${formatPlaybookPrice(tracked.takeProfit1, decimals)}`,
      color: isTerminal && tracked.status !== "TP2_HIT" && tracked.status !== "BE_HIT"
        ? "rgba(16, 185, 129, 0.35)"
        : "#10b981",
      dashed: tracked.status !== "TP1_HIT",
    });
  }

  if (tracked.takeProfit2 > 0 && allowPrice(tracked.takeProfit2)) {
    const tp2Tag =
      tracked.status === "TP2_HIT"
        ? isVi ? "TP2 (ĐÃ CẮN)" : "TP2 (HIT)"
        : tracked.status === "TP1_HIT"
          ? isVi ? "TP2 (Đang gồng)" : "TP2 (Runner)"
          : "TP2";
    levels.push({
      price: tracked.takeProfit2,
      title: `${tp2Tag} ${formatPlaybookPrice(tracked.takeProfit2, decimals)}`,
      color:
        tracked.status === "TP2_HIT" || tracked.status === "TP1_HIT"
          ? "#22c55e"
          : isTerminal
            ? "rgba(34, 197, 94, 0.35)"
            : "#22c55e",
      dashed: tracked.status !== "TP2_HIT",
    });
  }

  const confirmSec = snapToCandleTimeSec(candles, tracked.confirmedBarTime);
  const filledSec = snapToCandleTimeSec(candles, tracked.entryFilledAt);
  if (confirmSec) {
    const sameBarFill = filledSec === confirmSec;
    markers.push({
      time: confirmSec,
      position: isBuy ? "belowBar" : "aboveBar",
      color: sameBarFill ? "#06b6d4" : "#3b82f6",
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
      color: "#06b6d4",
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
      color: "#10b981",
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
      color: isWin ? "#22c55e" : isSl ? "#f43f5e" : "#f59e0b",
      shape: "square",
      text: hitClock ? `${baseLabel} ${hitClock}` : baseLabel,
      price: tracked.hitPrice ?? tracked.entryPrice,
    });
  }

  return { boxes, bands: [], levels, markers };
}

/**
 * Builds Entry, SL, TP1, TP2 levels, RR box, and entry/exit markers for a backtest trade.
 */
export function buildBacktestTradeChartOverlays(
  trade: BacktestTrade,
  candles: TradingCandle[],
  decimals: number,
  isVi: boolean,
): PlaybookChartOverlays {
  const boxes: TradingBox[] = [];
  const levels: TradingLevel[] = [];
  const markers: TradingMarker[] = [];

  if (candles.length === 0 || trade.entryPrice <= 0 || trade.stopLoss <= 0) {
    return { boxes, bands: [], levels, markers };
  }

  const isBuy = trade.direction === "buy";
  const entrySec = snapToCandleTimeSec(candles, trade.entryTimestamp);
  const exitSec = snapToCandleTimeSec(candles, trade.exitTimestamp);
  const entryClock = formatSignalClock(trade.entryTimestamp);
  const exitClock = formatSignalClock(trade.exitTimestamp);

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

  levels.push({
    price: trade.entryPrice,
    title: `Entry ${formatPlaybookPrice(trade.entryPrice, decimals)}`,
    color: "#3b82f6",
    dashed: false,
  });
  levels.push({
    price: trade.stopLoss,
    title: `SL ${formatPlaybookPrice(trade.stopLoss, decimals)}`,
    color: "#f43f5e",
    dashed: trade.exitReason !== "stop_loss",
  });
  if (trade.takeProfit1 > 0) {
    levels.push({
      price: trade.takeProfit1,
      title: `TP1 ${formatPlaybookPrice(trade.takeProfit1, decimals)}`,
      color: "#10b981",
      dashed: !trade.tp1Hit,
    });
  }
  if (trade.takeProfit2 > 0) {
    levels.push({
      price: trade.takeProfit2,
      title: `TP2 ${formatPlaybookPrice(trade.takeProfit2, decimals)}`,
      color: "#22c55e",
      dashed: trade.exitReason !== "tp2_hit",
    });
  }

  if (entrySec) {
    markers.push({
      time: entrySec,
      position: isBuy ? "belowBar" : "aboveBar",
      color: "#06b6d4",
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
          : trade.exitReason === "stop_loss"
            ? "SL"
            : isVi
              ? "ĐÓNG"
              : "EXIT";
    markers.push({
      time: exitSec,
      position: isWin ? (isBuy ? "aboveBar" : "belowBar") : isBuy ? "belowBar" : "aboveBar",
      color: isWin ? "#22c55e" : isSl ? "#f43f5e" : "#f59e0b",
      shape: "square",
      text: exitClock ? `${exitTag} ${exitClock}` : exitTag,
      price: trade.exitPrice,
    });
  }

  return { boxes, bands: [], levels, markers };
}
