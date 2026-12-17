import type { BoxOverlay } from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import {
  formatZoneQualityLabels,
  isZoneReachable,
  scoreSmcZoneReaction,
} from "@/lib/desk/zone-scoring";
import type { BoxBuildContext, SmcTaggedBlock } from "./types";
import {
  blocksOverlapVertically,
  computePriceProximity,
  deduplicateSameSideSmc,
  formatPivotPrice,
  isBlockInPriceZone,
  resolveSmcProBias,
} from "./proximity-and-pivots";

export function appendSmcBoxes(boxes: BoxOverlay[], ctx: BoxBuildContext): void {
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
  // 2. SMC Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) — unlimited reachable zones ranked by reaction probability
  if (indicators.ob && suite?.smc) {
    const resolveSmcEndTime = (block: SmcTaggedBlock) => {
      if (barStepSec > 0 && block.endTime >= currentChartTime - barStepSec) {
        return currentChartTime + barStepSec * 12;
      }
      return block.endTime;
    };

    const validPosPrices = (options.activePositionPrices ?? []).filter(
      (p) => typeof p === "number" && Number.isFinite(p) && p > 0,
    );
    const posTol =
      typeof options.atrValue === "number" && Number.isFinite(options.atrValue) && options.atrValue > 0
        ? options.atrValue * 0.5
        : 0;
    const fvgBands = (options.smcData?.fvg ?? [])
      .filter((f) => !f.mitigated && f.qualified)
      .map((f) => ({ bottom: f.bottom, top: f.top }));
    const srBands = (options.srData?.levels ?? [])
      .filter((lv) => Number.isFinite(lv.price))
      .map((lv) => ({
        bottom: lv.zoneLow ?? lv.price,
        top: lv.zoneHigh ?? lv.price,
      }));
    const smcScoringCtx = {
      corridor,
      confluenceLevels,
      confluenceBands: [...fvgBands, ...srBands],
    };

    const filterReachableQualifiedSmc = <T extends SmcTaggedBlock>(
      items: T[],
      dir: "bull" | "bear",
      kind: "ob" | "breaker",
    ) =>
      items.filter((b) => {
        if (b.mitigated && !isBlockInPriceZone(b.bottom, b.top, options.currentPrice, lastCandle)) {
          return false;
        }
        if (!isZoneReachable(b.bottom, b.top, corridor, dir)) return false;
        const grade = scoreSmcZoneReaction(
          {
            bottom: b.bottom,
            top: b.top,
            mitigated: b.mitigated,
            isBreaker: b.isBreaker,
            displacement: b.displacement,
            hasFvg: b.hasFvg,
            kind,
          },
          smcScoringCtx,
        );
        return grade.shouldRender;
      });

    const bullDedup = deduplicateSameSideSmc(
      filterReachableQualifiedSmc(suite.smc.bullObs, "bull", "ob"),
      filterReachableQualifiedSmc(suite.smc.bullBbs, "bull", "breaker"),
      proxScale,
      lastCandle,
      Infinity,
      Infinity,
      options.atrValue,
      true,
    );
    const bearDedup = deduplicateSameSideSmc(
      filterReachableQualifiedSmc(suite.smc.bearObs, "bear", "ob"),
      filterReachableQualifiedSmc(suite.smc.bearBbs, "bear", "breaker"),
      proxScale,
      lastCandle,
      Infinity,
      Infinity,
      options.atrValue,
      true,
    );
    const bullObs = bullDedup.obs;
    const bullBbs = bullDedup.bbs;
    const bearObs = bearDedup.obs;
    const bearBbs = bearDedup.bbs;
    const isDimmedSmc = (block: SmcTaggedBlock) =>
      Boolean(block.mitigated) &&
      !isBlockInPriceZone(block.bottom, block.top, options.currentPrice, lastCandle);

    const resolveSmcZoneMeta = (block: SmcTaggedBlock, kind: "ob" | "breaker") => {
      const priceInZone = isBlockInPriceZone(
        block.bottom,
        block.top,
        options.currentPrice,
        lastCandle,
      );
      const midlineVisibility = "always" as const;
      const grade = scoreSmcZoneReaction(
        {
          bottom: block.bottom,
          top: block.top,
          mitigated: block.mitigated,
          isBreaker: block.isBreaker,
          displacement: block.displacement,
          hasFvg: block.hasFvg,
          kind,
        },
        smcScoringCtx,
      );
      let proximity = grade.visualProximity;
      if (validPosPrices.length > 0 && !priceInZone) {
        const lo = Math.min(block.bottom, block.top) - posTol;
        const hi = Math.max(block.bottom, block.top) + posTol;
        const nearActivePos = validPosPrices.some((p) => p >= lo && p <= hi);
        if (!nearActivePos) {
          proximity = Number((proximity * 0.65).toFixed(3));
        }
      }
      return { midlineVisibility, proximity, grade, priceInZone };
    };

    const obParam = options.indicatorParams?.ob;
    const showSmcOb = obParam?.showOb !== false;
    const showSmcBreaker = obParam?.showBreaker !== false;
    const showSmcFvg = obParam?.showFvg !== false;
    const showSmcMidline = obParam?.showMidline !== false;

    // Bullish OB (+OB Demand / Cầu)
    (showSmcOb ? bullObs : []).forEach((ob, idx) => {
      const isMit = isDimmedSmc(ob);
      const { midlineVisibility, proximity, grade, priceInZone } = resolveSmcZoneMeta(ob, "ob");
      const midPrice = (ob.top + ob.bottom) / 2;
      const textMeta = formatZoneQualityLabels({
        title: isEn ? "+OB (Demand)" : "+OB (Cầu)",
        shortTag: "+OB",
        grade,
        isEn,
        priceInside: priceInZone,
        midlineSummary: `50% MT ${formatPivotPrice(midPrice, options.decimals)}`,
      });
      boxes.push({
        id: `smc-bull-ob-${idx}`,
        top: ob.top,
        bottom: ob.bottom,
        startTime: ob.startTime,
        endTime: resolveSmcEndTime(ob),
        color: isDark
          ? isMit
            ? "rgba(16, 185, 129, 0.03)"
            : grade.isInstitutional
              ? "rgba(16, 185, 129, 0.10)"
              : grade.isHighReaction
                ? "rgba(16, 185, 129, 0.075)"
                : "rgba(16, 185, 129, 0.045)"
          : isMit
            ? "rgba(13, 148, 136, 0.08)"
            : grade.isInstitutional
              ? "rgba(13, 148, 136, 0.25)"
              : grade.isHighReaction
                ? "rgba(13, 148, 136, 0.20)"
                : "rgba(13, 148, 136, 0.12)",
        borderColor: isDark
          ? isMit
            ? "rgba(52, 211, 153, 0.32)"
            : grade.isInstitutional
              ? "rgba(52, 211, 153, 0.88)"
              : grade.isHighReaction
                ? "rgba(52, 211, 153, 0.72)"
                : "rgba(52, 211, 153, 0.46)"
          : isMit
            ? "rgba(15, 118, 110, 0.42)"
            : grade.isInstitutional
              ? "rgba(15, 118, 110, 0.94)"
              : grade.isHighReaction
                ? "rgba(15, 118, 110, 0.82)"
                : "rgba(15, 118, 110, 0.58)",
        ...(isMit ? { borderStyle: "dotted" as const } : {}),
        borderWidth: isMit ? 1 : grade.isInstitutional ? 1.6 : grade.isHighReaction ? 1.35 : 1.1,
        label: textMeta.label,
        compactLabel: textMeta.compactLabel,
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#6EE7B7" : "#065F46",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.82)" }),
        labelAlign: "bottom-left",
        midline: showSmcMidline,
        midlineVisibility,
        midlineLabel: "50% MT",
        midlineColor: isDark
          ? isMit
            ? "rgba(110, 231, 183, 0.35)"
            : "rgba(110, 231, 183, 0.65)"
          : isMit
            ? "rgba(15, 118, 110, 0.30)"
            : "rgba(15, 118, 110, 0.58)",
        extendRight: false,
        glassStyle: true,
        kind: "ob",
        direction: "bull",
        proximity,
        ...(grade.isInstitutional
          ? { glowIntensity: 0.85 }
          : grade.isHighReaction
            ? { glowIntensity: 0.65 }
            : {}),
      });
    });

    // Bearish OB (-OB Supply / Cung)
    (showSmcOb ? bearObs : []).forEach((ob, idx) => {
      const isMit = isDimmedSmc(ob);
      const { midlineVisibility, proximity, grade, priceInZone } = resolveSmcZoneMeta(ob, "ob");
      const midPrice = (ob.top + ob.bottom) / 2;
      const textMeta = formatZoneQualityLabels({
        title: isEn ? "-OB (Supply)" : "-OB (Cung)",
        shortTag: "-OB",
        grade,
        isEn,
        priceInside: priceInZone,
        midlineSummary: `50% MT ${formatPivotPrice(midPrice, options.decimals)}`,
      });
      boxes.push({
        id: `smc-bear-ob-${idx}`,
        top: ob.top,
        bottom: ob.bottom,
        startTime: ob.startTime,
        endTime: resolveSmcEndTime(ob),
        color: isDark
          ? isMit
            ? "rgba(244, 63, 94, 0.03)"
            : grade.isInstitutional
              ? "rgba(244, 63, 94, 0.10)"
              : grade.isHighReaction
                ? "rgba(244, 63, 94, 0.075)"
                : "rgba(244, 63, 94, 0.045)"
          : isMit
            ? "rgba(225, 29, 72, 0.08)"
            : grade.isInstitutional
              ? "rgba(225, 29, 72, 0.25)"
              : grade.isHighReaction
                ? "rgba(225, 29, 72, 0.20)"
                : "rgba(225, 29, 72, 0.12)",
        borderColor: isDark
          ? isMit
            ? "rgba(251, 113, 133, 0.32)"
            : grade.isInstitutional
              ? "rgba(251, 113, 133, 0.88)"
              : grade.isHighReaction
                ? "rgba(251, 113, 133, 0.72)"
                : "rgba(251, 113, 133, 0.46)"
          : isMit
            ? "rgba(190, 18, 60, 0.42)"
            : grade.isInstitutional
              ? "rgba(190, 18, 60, 0.94)"
              : grade.isHighReaction
                ? "rgba(190, 18, 60, 0.82)"
                : "rgba(190, 18, 60, 0.58)",
        ...(isMit ? { borderStyle: "dotted" as const } : {}),
        borderWidth: isMit ? 1 : grade.isInstitutional ? 1.6 : grade.isHighReaction ? 1.35 : 1.1,
        label: textMeta.label,
        compactLabel: textMeta.compactLabel,
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#FDA4AF" : "#881337",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.82)" }),
        labelAlign: "top-left",
        midline: showSmcMidline,
        midlineVisibility,
        midlineLabel: "50% MT",
        midlineColor: isDark
          ? isMit
            ? "rgba(253, 164, 175, 0.35)"
            : "rgba(253, 164, 175, 0.65)"
          : isMit
            ? "rgba(190, 18, 60, 0.30)"
            : "rgba(190, 18, 60, 0.58)",
        extendRight: false,
        glassStyle: true,
        kind: "ob",
        direction: "bear",
        proximity,
        ...(grade.isInstitutional
          ? { glowIntensity: 0.85 }
          : grade.isHighReaction
            ? { glowIntensity: 0.65 }
            : {}),
      });
    });

    // Bullish Breakers (+BB Support / Đỡ)
    (showSmcBreaker ? bullBbs : []).forEach((bb, idx) => {
      const isMit = isDimmedSmc(bb);
      const { midlineVisibility, proximity, grade, priceInZone } = resolveSmcZoneMeta(bb, "breaker");
      const midPrice = (bb.top + bb.bottom) / 2;
      const textMeta = formatZoneQualityLabels({
        title: isEn ? "+BB (Support)" : "+BB (Đỡ)",
        shortTag: "+BB",
        grade,
        isEn,
        priceInside: priceInZone,
        midlineSummary: `50% MT ${formatPivotPrice(midPrice, options.decimals)}`,
      });
      boxes.push({
        id: `smc-bull-bb-${idx}`,
        top: bb.top,
        bottom: bb.bottom,
        startTime: bb.startTime,
        endTime: resolveSmcEndTime(bb),
        color: isDark
          ? isMit
            ? "rgba(56, 189, 248, 0.03)"
            : grade.isHighReaction
              ? "rgba(56, 189, 248, 0.08)"
              : "rgba(56, 189, 248, 0.045)"
          : isMit
            ? "rgba(59, 130, 246, 0.07)"
            : "rgba(59, 130, 246, 0.16)",
        borderColor: isDark
          ? isMit
            ? "rgba(56, 189, 248, 0.32)"
            : grade.isHighReaction
              ? "rgba(56, 189, 248, 0.78)"
              : "rgba(56, 189, 248, 0.52)"
          : isMit
            ? "rgba(37, 99, 235, 0.38)"
            : "rgba(37, 99, 235, 0.78)",
        borderStyle: "dashed",
        borderWidth: isMit ? 1 : grade.isInstitutional ? 1.55 : grade.isHighReaction ? 1.35 : 1.15,
        label: textMeta.label,
        compactLabel: textMeta.compactLabel,
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#7DD3FC" : "#1E40AF",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.84)" }),
        labelAlign: "top-left",
        midline: showSmcMidline,
        midlineVisibility,
        midlineLabel: "50% MT",
        midlineColor: isDark
          ? isMit
            ? "rgba(125, 211, 252, 0.35)"
            : "rgba(125, 211, 252, 0.65)"
          : isMit
            ? "rgba(37, 99, 235, 0.28)"
            : "rgba(37, 99, 235, 0.52)",
        extendRight: false,
        glassStyle: true,
        kind: "breaker",
        direction: "bull",
        proximity,
        ...(grade.isHighReaction ? { glowIntensity: grade.isInstitutional ? 0.8 : 0.6 } : {}),
      });
    });

    // Bearish Breakers (-BB Resist / Cản)
    (showSmcBreaker ? bearBbs : []).forEach((bb, idx) => {
      const isMit = isDimmedSmc(bb);
      const { midlineVisibility, proximity, grade, priceInZone } = resolveSmcZoneMeta(bb, "breaker");
      const midPrice = (bb.top + bb.bottom) / 2;
      const textMeta = formatZoneQualityLabels({
        title: isEn ? "-BB (Resist)" : "-BB (Cản)",
        shortTag: "-BB",
        grade,
        isEn,
        priceInside: priceInZone,
        midlineSummary: `50% MT ${formatPivotPrice(midPrice, options.decimals)}`,
      });
      boxes.push({
        id: `smc-bear-bb-${idx}`,
        top: bb.top,
        bottom: bb.bottom,
        startTime: bb.startTime,
        endTime: resolveSmcEndTime(bb),
        color: isDark
          ? isMit
            ? "rgba(245, 158, 11, 0.03)"
            : grade.isHighReaction
              ? "rgba(245, 158, 11, 0.08)"
              : "rgba(245, 158, 11, 0.045)"
          : isMit
            ? "rgba(217, 119, 6, 0.08)"
            : "rgba(217, 119, 6, 0.18)",
        borderColor: isDark
          ? isMit
            ? "rgba(251, 191, 36, 0.32)"
            : grade.isHighReaction
              ? "rgba(251, 191, 36, 0.78)"
              : "rgba(251, 191, 36, 0.52)"
          : isMit
            ? "rgba(217, 119, 6, 0.42)"
            : "rgba(217, 119, 6, 0.82)",
        borderStyle: "dashed",
        borderWidth: isMit ? 1 : grade.isInstitutional ? 1.55 : grade.isHighReaction ? 1.35 : 1.15,
        label: textMeta.label,
        compactLabel: textMeta.compactLabel,
        hoverLabel: textMeta.hoverLabel,
        labelColor: isDark ? "#FCD34D" : "#92400E",
        ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.84)" }),
        labelAlign: "bottom-left",
        midline: showSmcMidline,
        midlineVisibility,
        midlineLabel: "50% MT",
        midlineColor: isDark
          ? isMit
            ? "rgba(252, 211, 77, 0.35)"
            : "rgba(252, 211, 77, 0.65)"
          : isMit
            ? "rgba(217, 119, 6, 0.30)"
            : "rgba(217, 119, 6, 0.55)",
        extendRight: false,
        glassStyle: true,
        kind: "breaker",
        direction: "bear",
        proximity,
        ...(grade.isHighReaction ? { glowIntensity: grade.isInstitutional ? 0.8 : 0.6 } : {}),
      });
    });

    // Qualified Fair Value Gaps (+FVG / -FVG with 50% Consequent Encroachment) — unlimited reachable FVGs
    if (showSmcFvg && options.smcData?.fvg && options.smcData.fvg.length > 0) {
      const smcProBias = resolveSmcProBias(suite, options.currentPrice, options.smcData);
      const existingBullBlocks: SmcTaggedBlock[] = [...bullObs, ...bullBbs];
      const existingBearBlocks: SmcTaggedBlock[] = [...bearObs, ...bearBbs];

      const fvgCandidates = options.smcData.fvg
        .filter(
          (f) =>
            !f.mitigated &&
            f.qualified === true &&
            Number.isFinite(f.top) &&
            Number.isFinite(f.bottom) &&
            f.top > f.bottom &&
            typeof f.timestamp === "number" &&
            Number.isFinite(f.timestamp) &&
            isZoneReachable(f.bottom, f.top, corridor, f.direction),
        )
        .map((f) => ({
          ...f,
          startTime: toUnixSeconds(f.timestamp!),
        }));

      const rankAndDedupeFvg = (
        list: typeof fvgCandidates,
        existingSameSide: SmcTaggedBlock[],
      ) => {
        const scored = list
          .map((f) => ({
            fvg: f,
            grade: scoreSmcZoneReaction(
              {
                bottom: f.bottom,
                top: f.top,
                mitigated: f.mitigated,
                qualified: f.qualified,
                kind: "fvg",
              },
              {
                corridor,
                confluenceLevels,
                confluenceBands: [
                  ...srBands,
                  ...existingSameSide.map((b) => ({ bottom: b.bottom, top: b.top })),
                ],
              },
            ),
          }))
          .filter((item) => item.grade.shouldRender)
          .sort((a, b) => {
            if (b.grade.score !== a.grade.score) return b.grade.score - a.grade.score;
            return b.fvg.startTime - a.fvg.startTime;
          });

        const kept: typeof scored = [];
        for (const item of scored) {
          const asBlock: SmcTaggedBlock = {
            top: item.fvg.top,
            bottom: item.fvg.bottom,
            startTime: item.fvg.startTime,
            endTime: item.fvg.startTime,
            mitigated: false,
            isBreaker: false,
          };
          const overlapsExisting = existingSameSide.some((ex) =>
            blocksOverlapVertically(ex, asBlock, options.atrValue),
          );
          if (overlapsExisting) continue;
          const overlapsSelf = kept.some((k) =>
            blocksOverlapVertically(
              {
                top: k.fvg.top,
                bottom: k.fvg.bottom,
                startTime: k.fvg.startTime,
                endTime: k.fvg.startTime,
                mitigated: false,
                isBreaker: false,
              },
              asBlock,
              options.atrValue,
            ),
          );
          if (!overlapsSelf) kept.push(item);
        }
        return kept;
      };

      const bullFvgs = rankAndDedupeFvg(
        fvgCandidates.filter((f) => f.direction === "bull"),
        existingBullBlocks,
      );
      const bearFvgs = rankAndDedupeFvg(
        fvgCandidates.filter((f) => f.direction === "bear"),
        existingBearBlocks,
      );

      for (const [side, items] of [
        ["bull", bullFvgs],
        ["bear", bearFvgs],
      ] as const) {
        const isBull = side === "bull";
        items.forEach(({ fvg: f, grade }, idx) => {
          const priceInZone = isBlockInPriceZone(
            f.bottom,
            f.top,
            options.currentPrice,
            lastCandle,
          );
          const midlineVisibility = "always" as const;
          let proximity = grade.visualProximity;
          if (smcProBias !== "neutral") {
            if (f.direction === smcProBias) {
              proximity = Number(Math.min(1, proximity + 0.08).toFixed(3));
            } else if (!priceInZone) {
              proximity = Number((proximity * 0.72).toFixed(3));
            }
          }

          const midPrice = (f.top + f.bottom) / 2;
          const textMeta = formatZoneQualityLabels({
            title: isBull
              ? isEn ? "+FVG (Imbalance)" : "+FVG (Mất Cân Bằng)"
              : isEn ? "-FVG (Imbalance)" : "-FVG (Mất Cân Bằng)",
            shortTag: isBull ? "+FVG" : "-FVG",
            grade,
            isEn,
            priceInside: priceInZone,
            midlineSummary: `CE 50% ${formatPivotPrice(midPrice, options.decimals)}`,
          });

          boxes.push({
            id: `smc-fvg-${side}-${idx}`,
            top: f.top,
            bottom: f.bottom,
            startTime: f.startTime,
            endTime:
              barStepSec > 0 ? currentChartTime + barStepSec * 12 : f.startTime + 3600,
            color: isDark
              ? isBull
                ? grade.isHighReaction ? "rgba(16, 185, 129, 0.065)" : "rgba(16, 185, 129, 0.035)"
                : grade.isHighReaction ? "rgba(244, 63, 94, 0.065)" : "rgba(244, 63, 94, 0.035)"
              : isBull
                ? "rgba(13, 148, 136, 0.14)"
                : "rgba(225, 29, 72, 0.14)",
            borderColor: isDark
              ? isBull
                ? grade.isHighReaction ? "rgba(52, 211, 153, 0.72)" : "rgba(52, 211, 153, 0.42)"
                : grade.isHighReaction ? "rgba(251, 113, 133, 0.72)" : "rgba(251, 113, 133, 0.42)"
              : isBull
                ? "rgba(15, 118, 110, 0.68)"
                : "rgba(190, 18, 60, 0.68)",
            borderStyle: "dashed",
            borderWidth: grade.isInstitutional ? 1.5 : grade.isHighReaction ? 1.3 : 1,
            label: textMeta.label,
            compactLabel: textMeta.compactLabel,
            hoverLabel: textMeta.hoverLabel,
            labelColor: isDark
              ? isBull
                ? "#6EE7B7"
                : "#FDA4AF"
              : isBull
                ? "#065F46"
                : "#881337",
            ...(isDark ? {} : { labelBgColor: "rgba(255, 255, 255, 0.82)" }),
            labelAlign: isBull ? "bottom-left" : "top-left",
            midline: showSmcMidline,
            midlineVisibility,
            midlineLabel: "CE 50%",
            midlineColor: isDark
              ? isBull
                ? "rgba(110, 231, 183, 0.50)"
                : "rgba(253, 164, 175, 0.50)"
              : isBull
                ? "rgba(15, 118, 110, 0.48)"
                : "rgba(190, 18, 60, 0.48)",
            extendRight: false,
            glassStyle: true,
            kind: "fvg",
            direction: side,
            proximity,
            ...(grade.isHighReaction ? { glowIntensity: grade.isInstitutional ? 0.8 : 0.62 } : {}),
          });
        });
      }
    }
  }
}
