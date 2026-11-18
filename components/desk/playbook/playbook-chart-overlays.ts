import type { TradingBand, TradingBox, TradingCandle, TradingLevel } from "@/lib/charts/types";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { formatPlaybookPrice } from "./format";

export type PlaybookChartLayer = "all" | "structure" | "poi" | "execution";

export interface PlaybookChartOverlays {
  boxes: TradingBox[];
  bands: TradingBand[];
  levels: TradingLevel[];
}

/**
 * Maps Playbook 8-stage telemetry onto AuroraChart primitives (Dealing Range,
 * OTE band, structure break, POI boxes with CE/MT midlines, liquidity, and R:R).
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

  if (candles.length === 0) {
    return { boxes, bands, levels };
  }

  const decimals = report.decimals;
  const structure = report.stage1Structure;
  const poi = report.stage2Poi;
  const sizing = report.stage7Sizing;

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

  const rangeStartTime = candles[Math.max(0, candles.length - 72)]?.time;
  const poiStartTime = candles[Math.max(0, candles.length - 28)]?.time;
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
        extendRight: true,
        color: "rgba(148, 163, 184, 0.03)",
        borderColor: "rgba(148, 163, 184, 0.25)",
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
    if (Number.isFinite(oteLow) && Number.isFinite(oteHigh) && oteHigh > oteLow && inChartContext(oteLow) && inChartContext(oteHigh)) {
      boxes.push({
        id: "playbook-ote-zone",
        top: oteHigh,
        bottom: oteLow,
        startTime: rangeStartTime,
        extendRight: true,
        color: "rgba(245, 158, 11, 0.10)",
        borderColor: "rgba(245, 158, 11, 0.36)",
        borderStyle: "dashed",
        label: "OTE 0.618–0.79",
        labelAlign: "top-right",
        labelColor: "#fbbf24",
        kind: "custom",
      });
    }

    if (structure.lastBreakLevel != null && structure.lastBreakType !== "NONE" && inChartContext(structure.lastBreakLevel)) {
      levels.push({
        price: structure.lastBreakLevel,
        title: `${structure.lastBreakType} ${formatPlaybookPrice(structure.lastBreakLevel, decimals)}`,
        color: structure.lastBreakDirection === "bear" ? "#f43f5e" : "#10b981",
        dashed: true,
      });
    }
  }

  if (showPoi) {
    const zoneBoxes = poi.activeZones
      .filter((zone) => zone.high > zone.low && inChartContext(zone.midpoint))
      .slice(0, layer === "poi" ? 5 : 3);

    for (const zone of zoneBoxes) {
      const isBear = zone.direction === "bear";
      const fillColor = isBear ? "rgba(244, 63, 94, 0.22)" : "rgba(16, 185, 129, 0.22)";
      const borderColor = isBear ? "rgba(251, 113, 133, 0.82)" : "rgba(52, 211, 153, 0.82)";
      const isFvg = zone.kind === "FVG";
      boxes.push({
        id: `playbook-poi-${zone.id}`,
        top: zone.high,
        bottom: zone.low,
        startTime: poiStartTime,
        extendRight: true,
        color: fillColor,
        borderColor,
        borderStyle: zone.freshnessScore === 0 ? "dashed" : "solid",
        label: isVi ? zone.labelVi : zone.labelEn,
        labelAlign: "top-left",
        labelColor: isBear ? "#fda4af" : "#6ee7b7",
        midline: true,
        midlineLabel: isFvg ? "CE 50%" : "50% MT",
        midlineColor: borderColor,
        glassStyle: true,
        kind: isFvg ? "fvg" : "ob",
        direction: isBear ? "bear" : "bull",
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

  if (showExecution && sizing.entryPrice > 0 && sizing.stopLoss > 0) {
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

  return { boxes, bands, levels };
}
