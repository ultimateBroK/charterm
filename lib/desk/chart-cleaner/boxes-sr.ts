import type { BoxOverlay } from "@/lib/charts/types";
import { toUnixMillis, toUnixSeconds } from "@/lib/forex/candle";
import {
  computeSupportResistance,
  defaultSwingLength,
  evaluateSrZoneReactions,
} from "@/lib/forex/indicators/support-resistance";
import { fitSrReactionModel } from "@/lib/forex/indicators/sr-reaction-ml";
import {
  formatZoneQualityLabels,
  isZoneReachable,
  scoreSrZoneReaction,
} from "@/lib/desk/zone-scoring";
import type { BoxBuildContext } from "./types";
import { computePriceProximity } from "./proximity-and-pivots";

export function appendSrBoxes(boxes: BoxOverlay[], ctx: BoxBuildContext): void {
  const {
    options,
    isDark,
    lastCandle,
    barStepSec,
    currentChartTime,
    proxScale,
    corridor,
    isEn,
    confluenceLevels,
    smcConfluenceBands,
  } = ctx;
  const { suite, indicators, candles } = options;
  // 1. Support & Resistance Focal Zones (indicators.sr) — key high-reaction zones ranked by reaction probability
  if (indicators.sr) {
    const refPrice =
      typeof options.currentPrice === "number" && Number.isFinite(options.currentPrice) && options.currentPrice > 0
        ? options.currentPrice
        : lastCandle?.close ?? 0;
    const safeAtr =
      typeof options.atrValue === "number" && Number.isFinite(options.atrValue) && options.atrValue > 0
        ? options.atrValue
        : refPrice > 0
          ? refPrice * 0.0025
          : 1;
    const minBandHalf = Math.max(safeAtr * 0.18, refPrice * 0.0005);
    const maxBandWidth = safeAtr * 1.15;

    const srConfluenceLevels = [...confluenceLevels];
    if (options.pivot) {
      for (const lv of [
        options.pivot.pivot,
        options.pivot.r1,
        options.pivot.s1,
        options.pivot.r2,
        options.pivot.s2,
      ]) {
        if (typeof lv === "number" && Number.isFinite(lv)) srConfluenceLevels.push(lv);
      }
    }
    if (suite?.orderFlow?.vpocs) {
      for (const vpoc of suite.orderFlow.vpocs) {
        if (!vpoc.mitigated && Number.isFinite(vpoc.price)) {
          srConfluenceLevels.push(vpoc.price);
        }
      }
    }

    const ohlcForSr =
      candles && candles.length >= 15
        ? candles.map((c) => ({
          timestamp: toUnixMillis(c.time),
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume,
        }))
        : null;

    const srParam = options.indicatorParams?.sr;
    const customSrActive = Boolean(
      srParam &&
        (srParam.swingLength > 0 ||
          srParam.method !== "aio_pattern" ||
          srParam.maxLevels !== 20),
    );
    const srMaxLevels = srParam?.maxLevels ?? 20;
    const srMethod = srParam?.method ?? "aio_pattern";
    const swingLen =
      srParam && srParam.swingLength > 0
        ? srParam.swingLength
        : defaultSwingLength(options.timeframe ?? "h1");
    const srMlModel =
      ohlcForSr && ohlcForSr.length >= 28
        ? fitSrReactionModel(ohlcForSr, {
          atrRef: safeAtr,
          swingLength: swingLen,
          confluenceLevels: srConfluenceLevels,
          confluenceBands: smcConfluenceBands,
        })
        : null;

    const combinedRawLevels = customSrActive && ohlcForSr ? [] : [...(options.srData?.levels ?? [])];
    if (ohlcForSr) {
      if (combinedRawLevels.length === 0) {
        const aioSr = computeSupportResistance(ohlcForSr, {
          swingLength: swingLen,
          decimals: options.decimals ?? 5,
          maxLevels: srMaxLevels,
          method: srMethod,
        });
        combinedRawLevels.push(...aioSr.levels);
      }
      if (!customSrActive || srMethod === "aio_pattern") {
        // Supplement with focal swing-cluster + polarity-flip S/R
        const swingSr = computeSupportResistance(ohlcForSr, {
          swingLength: swingLen,
          decimals: options.decimals ?? 5,
          maxLevels: srMaxLevels,
          method: "swing_cluster",
        });
        combinedRawLevels.push(...swingSr.levels);
      }
    }

    type NormalizedSrZone = {
      kind: "support" | "resistance";
      bottom: number;
      top: number;
      center: number;
      startTime: number;
      touches: number;
      hasAioOrigin: boolean;
      isMajorSwing: boolean;
    };

    const clampFocalBand = (
      kind: "support" | "resistance",
      rawLo: number,
      rawHi: number,
    ): { bottom: number; top: number } => {
      const lo = Math.min(rawLo, rawHi);
      const hi = Math.max(rawLo, rawHi);
      const span = hi - lo;
      if (span < minBandHalf * 2) {
        const mid = (lo + hi) / 2;
        return { bottom: mid - minBandHalf, top: mid + minBandHalf };
      }
      if (span > maxBandWidth) {
        return kind === "resistance"
          ? { bottom: hi - maxBandWidth, top: hi }
          : { bottom: lo, top: lo + maxBandWidth };
      }
      return { bottom: lo, top: hi };
    };

    const rawZones: NormalizedSrZone[] = combinedRawLevels
      .filter((lv) => Number.isFinite(lv.price) && lv.price > 0)
      .map((lv) => {
        const rawHi = typeof lv.zoneHigh === "number" && Number.isFinite(lv.zoneHigh) ? lv.zoneHigh : lv.price + minBandHalf;
        const rawLo = typeof lv.zoneLow === "number" && Number.isFinite(lv.zoneLow) ? lv.zoneLow : lv.price - minBandHalf;
        const { bottom, top } = clampFocalBand(lv.kind, rawLo, rawHi);
        const idx = typeof lv.index === "number" && candles && lv.index >= 0 && lv.index < candles.length
          ? lv.index
          : Math.max(0, (candles?.length ?? 1) - 48);
        const startTime =
          candles && candles[idx]
            ? toUnixSeconds(candles[idx]!.time)
            : currentChartTime - barStepSec * 48;
        return {
          kind: lv.kind,
          bottom,
          top,
          center: (bottom + top) / 2,
          startTime,
          touches: lv.touches ?? 1,
          hasAioOrigin: Boolean(lv.pattern),
          isMajorSwing: Boolean(lv.isMajorSwing),
        };
      });

    const srHighReactionOnly = Boolean(srParam?.highReactionOnly);
    const srShowSupport = srParam?.showSupport !== false;
    const srShowResistance = srParam?.showResistance !== false;
    const srShowLabels = srParam?.showLabels !== false;

    const MAX_FOCAL_SR_PER_SIDE = customSrActive
      ? Math.max(1, Math.min(8, Math.round(srMaxLevels / 5)))
      : 4;

    const mergeAndRankSrSide = (kind: "support" | "resistance") => {
      const dir = kind === "support" ? "bull" : "bear";
      const reachable = rawZones.filter(
        (z) => z.kind === kind && isZoneReachable(z.bottom, z.top, corridor, dir),
      );
      // Merge overlapping / flush detections on same side without inflating fake touches
      reachable.sort((a, b) => a.center - b.center);
      const merged: NormalizedSrZone[] = [];
      for (const z of reachable) {
        const existing = merged.find(
          (ex) =>
            Math.abs(ex.center - z.center) <= safeAtr * 0.75 ||
            (z.bottom <= ex.top + safeAtr * 0.15 && z.top >= ex.bottom - safeAtr * 0.15),
        );
        if (existing) {
          const hadAio = existing.hasAioOrigin;
          const hadMajor = existing.isMajorSwing;
          existing.touches = Math.max(existing.touches, z.touches);
          existing.hasAioOrigin = existing.hasAioOrigin || z.hasAioOrigin;
          existing.isMajorSwing = existing.isMajorSwing || z.isMajorSwing;
          existing.startTime = Math.min(existing.startTime, z.startTime);
          if ((z.hasAioOrigin && !hadAio) || (z.isMajorSwing && !hadMajor)) {
            existing.bottom = z.bottom;
            existing.top = z.top;
            existing.center = z.center;
          }
        } else {
          merged.push({ ...z });
        }
      }

      const scored = merged
        .map((z) => {
          const metrics = ohlcForSr
            ? evaluateSrZoneReactions(ohlcForSr, z.bottom, z.top, kind, safeAtr)
            : null;
          const startTime =
            metrics &&
              candles &&
              metrics.firstReactionIndex >= 0 &&
              metrics.firstReactionIndex < candles.length
              ? Math.min(z.startTime, toUnixSeconds(candles[metrics.firstReactionIndex]!.time))
              : z.startTime;
          const zone = { ...z, startTime };
          const grade = scoreSrZoneReaction(
            {
              bottom: zone.bottom,
              top: zone.top,
              touches: zone.touches,
              hasAioOrigin: zone.hasAioOrigin,
              isMajorSwing: zone.isMajorSwing,
              ...(metrics
                ? {
                  reactionCount: metrics.reactionCount,
                  isFlip: metrics.isFlip,
                  hasStrongWick: metrics.hasStrongWick,
                  maxWickRatio: metrics.maxWickRatio,
                  departureAtr: metrics.departureAtr,
                  sliceThroughCount: metrics.sliceThroughCount,
                  chopped: metrics.chopped,
                }
                : {}),
            },
            {
              corridor,
              confluenceLevels: srConfluenceLevels,
              confluenceBands: smcConfluenceBands,
              srMlModel,
            },
          );
          const priceInside =
            refPrice > 0 && refPrice >= zone.bottom && refPrice <= zone.top;
          return { zone, grade, priceInside };
        })
        .filter(({ grade }) => grade.shouldRender && (!srHighReactionOnly || grade.isHighReaction))
        .sort((a, b) => {
          if (b.grade.score !== a.grade.score) return b.grade.score - a.grade.score;
          const distA = refPrice > 0 ? Math.abs(a.zone.center - refPrice) : 0;
          const distB = refPrice > 0 ? Math.abs(b.zone.center - refPrice) : 0;
          return distA - distB;
        });

      // Spatial Non-Maximum Suppression: ensure well-spaced focal zones and suppress weak B-tier clutter
      const minEdgeGap = safeAtr * 0.65;
      const minCenterGap = safeAtr * 1.1;
      const selected: typeof scored = [];
      let highReactionCount = 0;

      for (const candidate of scored) {
        if (selected.length >= MAX_FOCAL_SR_PER_SIDE) break;
        if (
          highReactionCount >= 2 &&
          candidate.grade.tier === "B" &&
          candidate.grade.score < 60 &&
          !candidate.priceInside
        ) {
          continue;
        }
        const tooClose = selected.some((kept) => {
          const centerDist = Math.abs(kept.zone.center - candidate.zone.center);
          const edgeGap =
            Math.max(kept.zone.bottom, candidate.zone.bottom) -
            Math.min(kept.zone.top, candidate.zone.top);
          return centerDist < minCenterGap || edgeGap < minEdgeGap;
        });
        if (tooClose) continue;
        selected.push(candidate);
        if (candidate.grade.isHighReaction) highReactionCount += 1;
      }

      return selected;
    };

    const supports = srShowSupport ? mergeAndRankSrSide("support") : [];
    const resistances = srShowResistance ? mergeAndRankSrSide("resistance") : [];
    const srEndTime = currentChartTime + barStepSec * 10;

    supports.forEach(({ zone: z, grade, priceInside }, idx) => {
      const textMeta = formatZoneQualityLabels({
        title: "",
        shortTag: "",
        grade,
        isEn,
        priceInside,
        omitTitle: true,
        asProbabilityPercent: true,
      });
      boxes.push({
        id: `sr-sup-${idx}`,
        top: z.top,
        bottom: z.bottom,
        startTime: z.startTime,
        endTime: srEndTime,
        color: isDark
          ? grade.isInstitutional
            ? "rgba(20, 184, 166, 0.105)"
            : grade.isHighReaction
              ? "rgba(20, 184, 166, 0.07)"
              : "rgba(20, 184, 166, 0.032)"
          : grade.isInstitutional
            ? "rgba(13, 148, 136, 0.18)"
            : grade.isHighReaction
              ? "rgba(13, 148, 136, 0.13)"
              : "rgba(13, 148, 136, 0.065)",
        borderColor: isDark
          ? grade.isInstitutional
            ? "rgba(45, 212, 191, 0.85)"
            : grade.isHighReaction
              ? "rgba(45, 212, 191, 0.62)"
              : "rgba(45, 212, 191, 0.30)"
          : grade.isInstitutional
            ? "rgba(15, 118, 110, 0.88)"
            : grade.isHighReaction
              ? "rgba(15, 118, 110, 0.68)"
              : "rgba(15, 118, 110, 0.38)",
        borderStyle: grade.isHighReaction ? "solid" : "dashed",
        borderWidth: grade.isInstitutional ? 1.6 : grade.isHighReaction ? 1.3 : 1,
        ...(srShowLabels
          ? {
              label: textMeta.label,
              compactLabel: textMeta.compactLabel,
            }
          : {}),
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#5EEAD4" : "#0F766E",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.86)" }),
        labelAlign: "bottom-left",
        midline: false,
        glassStyle: true,
        kind: "custom",
        direction: "bull",
        proximity: grade.visualProximity,
        ...(grade.isInstitutional
          ? { glowIntensity: 0.85 }
          : grade.isHighReaction
            ? { glowIntensity: 0.62 }
            : {}),
      });
    });

    resistances.forEach(({ zone: z, grade, priceInside }, idx) => {
      const textMeta = formatZoneQualityLabels({
        title: "",
        shortTag: "",
        grade,
        isEn,
        priceInside,
        omitTitle: true,
        asProbabilityPercent: true,
      });
      boxes.push({
        id: `sr-res-${idx}`,
        top: z.top,
        bottom: z.bottom,
        startTime: z.startTime,
        endTime: srEndTime,
        color: isDark
          ? grade.isInstitutional
            ? "rgba(244, 63, 94, 0.105)"
            : grade.isHighReaction
              ? "rgba(244, 63, 94, 0.07)"
              : "rgba(244, 63, 94, 0.032)"
          : grade.isInstitutional
            ? "rgba(225, 29, 72, 0.18)"
            : grade.isHighReaction
              ? "rgba(225, 29, 72, 0.13)"
              : "rgba(225, 29, 72, 0.065)",
        borderColor: isDark
          ? grade.isInstitutional
            ? "rgba(251, 113, 133, 0.85)"
            : grade.isHighReaction
              ? "rgba(251, 113, 133, 0.62)"
              : "rgba(251, 113, 133, 0.30)"
          : grade.isInstitutional
            ? "rgba(190, 18, 60, 0.88)"
            : grade.isHighReaction
              ? "rgba(190, 18, 60, 0.68)"
              : "rgba(190, 18, 60, 0.38)",
        borderStyle: grade.isHighReaction ? "solid" : "dashed",
        borderWidth: grade.isInstitutional ? 1.6 : grade.isHighReaction ? 1.3 : 1,
        ...(srShowLabels
          ? {
              label: textMeta.label,
              compactLabel: textMeta.compactLabel,
            }
          : {}),
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#FDA4AF" : "#9F1239",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.86)" }),
        labelAlign: "top-left",
        midline: false,
        glassStyle: true,
        kind: "custom",
        direction: "bear",
        proximity: grade.visualProximity,
        ...(grade.isInstitutional
          ? { glowIntensity: 0.85 }
          : grade.isHighReaction
            ? { glowIntensity: 0.62 }
            : {}),
      });
    });
  }
}
