import type { Candle, SegmentOverlay } from "@/lib/charts/types";
import { applyAnalysisRailBudget, mergeConfluentAnalysisRays } from "../level-confluence";
import { toUnixMillis, toUnixSeconds } from "@/lib/forex/candle";
import { defaultSwingLength } from "@/lib/forex/indicators/support-resistance";
import type { LiquidityPoolSource } from "@/lib/forex/indicators/suite-engine";
import { detectSwings } from "@/lib/forex/smc/swing";
import { detectBosChoch } from "@/lib/forex/smc/bos-choch";
import { computePremiumDiscount } from "@/lib/forex/smc/premium-discount";
import { computeReachableCorridor, isZoneReachable } from "@/lib/desk/zone-scoring";
import { formatLevelDelta } from "@/lib/desk/chart-calm-mode";
import type { CleanSegmentsOptions } from "./types";
import {
  PIVOT_CORE_KEYS,
  PIVOT_LEVELS_SPEC,
  computePriceProximity,
  createProximityScale,
  formatPivotPrice,
  resolvePivotColor,
} from "./proximity-and-pivots";

function formatSweepSourceTag(source: LiquidityPoolSource): string {
  switch (source) {
    case "eqh":
      return "EQH";
    case "eql":
      return "EQL";
    case "asia_high":
      return "Asia H";
    case "asia_low":
      return "Asia L";
    case "pdh":
      return "PDH";
    case "pdl":
      return "PDL";
    case "swing_high":
      return "High";
    case "swing_low":
      return "Low";
  }
}

export function buildCleanSegments(options?: CleanSegmentsOptions): SegmentOverlay[] {
  if (!options || !options.indicators) return [];
  const { suite, pivot, indicators, candles } = options;
  const isDark = options.isDark ?? true;
  const segments: SegmentOverlay[] = [];

  if (Object.values(indicators).every((v) => !v)) {
    return [];
  }

  const proxScale = createProximityScale(options.currentPrice, candles, options.atrValue);
  const segCorridor = computeReachableCorridor(options.currentPrice, candles, options.atrValue);
  const calm = options.calmMode;
  const calmProximity = Boolean(calm?.proximityFocus);
  const calmMono = Boolean(calm?.monochromeLevels);
  const calmAlignRight = Boolean(calm?.alignLabelsRight);
  const calmAccentColor = isDark ? "#2DD4BF" : "#0F766E";
  const calmMutedColor = isDark ? "#94A3B8" : "#64748B";
  const hasCalmPrice =
    typeof options.currentPrice === "number" &&
    Number.isFinite(options.currentPrice) &&
    options.currentPrice > 0;
  const formatDeltaSuffix = (levelPrice: number): string => {
    if (!calmAlignRight || !hasCalmPrice) return "";
    return ` (${formatLevelDelta(levelPrice - options.currentPrice!, options.decimals ?? 2)})`;
  };
  const resolveCalmColor = (fallback: string, prox: number | undefined): string => {
    if (!calmMono) return fallback;
    const isNear = prox !== undefined ? prox >= 0.6 : true;
    return isNear ? calmAccentColor : calmMutedColor;
  };
  const resolveCalmOpacity = (fallback: number, prox: number | undefined, isCurrent = true): number => {
    if (!isCurrent) return Math.min(fallback, calmProximity ? 0.2 : 0.42);
    if (!calmProximity || prox === undefined) return fallback;
    return prox >= 0.6 ? Math.max(fallback, 0.88) : Number((0.18 + 0.34 * prox).toFixed(2));
  };

  // Pivot Points MTF Fibonacci Segments (TradingView-standard P, R1-R3, S1-S3 + dynamic R4-R5/S4-S5)
  if (indicators.pp && pivot) {
    const ppParam = options.indicatorParams?.pp;
    const ppLevels = ppParam?.levels;
    const ppAutoRevealExtended = ppParam?.autoRevealExtended !== false;
    const ppShowHistory = ppParam?.showHistory !== false;
    const ppMaxHistory = ppParam?.maxHistory ?? 60;
    const ppShowDividers = ppParam?.showDividers !== false;
    const ppShowLabels = ppParam?.showLabels !== false;
    const ppShowPrices = ppParam?.showPrices !== false;
    const ppLineStyle = ppParam?.lineStyle ?? "solid";
    const ppLineWidth = ppParam?.lineWidth ?? 1;

    const formatPpLabel = (name: string, priceText: string) => {
      if (ppShowLabels && ppShowPrices) return `${name} ${priceText}`;
      if (ppShowLabels) return name;
      if (ppShowPrices) return priceText;
      return undefined;
    };
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const firstCandle = candles && candles.length > 0 ? candles[0] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;
    const sepColor = isDark ? "rgba(148, 163, 184, 0.28)" : "rgba(100, 116, 139, 0.32)";
    const hasCurrentPrice =
      typeof options.currentPrice === "number" &&
      Number.isFinite(options.currentPrice) &&
      options.currentPrice > 0;

    const pivotTierOpacity = (key: string, isCurrent: boolean): number => {
      if (isCurrent) {
        if (key === "P") return 0.86;
        if (key === "R1" || key === "S1") return 0.78;
        if (key === "R2" || key === "S2") return 0.66;
        return 0.56;
      }
      if (key === "P") return 0.52;
      if (key === "R1" || key === "S1") return 0.44;
      if (key === "R2" || key === "S2") return 0.36;
      return 0.28;
    };

    const getPeriodExtrema = (startTs: number, endTs: number, isCurrent: boolean) => {
      let periodHigh = isCurrent && hasCurrentPrice ? options.currentPrice! : -Infinity;
      let periodLow = isCurrent && hasCurrentPrice ? options.currentPrice! : Infinity;
      if (candles && candles.length > 0) {
        let lo = 0;
        let hi = candles.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (toUnixSeconds(candles[mid]!.time) < startTs) lo = mid + 1;
          else hi = mid;
        }
        for (let idx = lo; idx < candles.length; idx++) {
          const c = candles[idx]!;
          const ts = toUnixSeconds(c.time);
          if (isCurrent ? ts > endTs : ts >= endTs) break;
          if (c.high > periodHigh) periodHigh = c.high;
          if (c.low < periodLow) periodLow = c.low;
        }
      }
      return { periodHigh, periodLow };
    };

    const getVisiblePivotSpecs = (
      levels: {
        pivot?: number;
        r1?: number;
        s1?: number;
        r2?: number;
        s2?: number;
        r3?: number;
        s3?: number;
        r4?: number;
        s4?: number;
        r5?: number;
        s5?: number;
      },
      periodHigh: number,
      periodLow: number,
    ) => {
      const showR4 =
        typeof levels.r4 === "number" &&
        typeof levels.r3 === "number" &&
        levels.r4 > levels.r3 &&
        periodHigh >= levels.r3;
      const showR5 =
        showR4 &&
        typeof levels.r5 === "number" &&
        typeof levels.r4 === "number" &&
        levels.r5 > levels.r4 &&
        periodHigh >= levels.r4;
      const showS4 =
        typeof levels.s4 === "number" &&
        typeof levels.s3 === "number" &&
        levels.s4 < levels.s3 &&
        periodLow <= levels.s3;
      const showS5 =
        showS4 &&
        typeof levels.s5 === "number" &&
        typeof levels.s4 === "number" &&
        levels.s5 < levels.s4 &&
        periodLow <= levels.s4;

      return PIVOT_LEVELS_SPEC.filter((spec) => {
        if (ppLevels && ppLevels[spec.key as keyof typeof ppLevels] === false) {
          return false;
        }
        if (PIVOT_CORE_KEYS.has(spec.key)) return true;
        if (!ppAutoRevealExtended) {
          return spec.key === "R4" || spec.key === "R5" || spec.key === "S4" || spec.key === "S5";
        }
        if (spec.key === "R4") return showR4;
        if (spec.key === "R5") return showR5;
        if (spec.key === "S4") return showS4;
        if (spec.key === "S5") return showS5;
        return false;
      });
    };

    // Render full pivot history cleanly: uniform thin solid lines, vertical period dividers, current ends at candle close
    if (pivot.history && pivot.history.length > 0) {
      const historyToRender = ppShowHistory
        ? pivot.history.slice(-Math.max(1, ppMaxHistory))
        : [pivot.history[pivot.history.length - 1]!];
      for (let i = 0; i < historyToRender.length; i++) {
        const h = historyToRender[i]!;
        const nextH = historyToRender[i + 1];
        const isCurrent = i === historyToRender.length - 1;
        const t1 = toUnixSeconds(h.startTs);
        let t2 = isCurrent
          ? lastCandle && lastCandle.time >= t1
            ? lastCandle.time + candleStep
            : toUnixSeconds(h.endTs)
          : nextH
            ? toUnixSeconds(nextH.startTs)
            : toUnixSeconds(h.endTs);

        if (t2 <= t1) {
          t2 = Math.max(toUnixSeconds(h.endTs), t1 + (candleStep || 3600));
        }

        const { periodHigh, periodLow } = getPeriodExtrema(t1, t2, isCurrent);
        const specsToRender = getVisiblePivotSpecs(h.levels, periodHigh, periodLow);

        const periodVals: number[] = [];
        for (const spec of specsToRender) {
          const val = spec.getter(h.levels);
          if (typeof val === "number" && !isNaN(val)) {
            periodVals.push(val);
            const ppProx = isCurrent && proxScale ? computePriceProximity(val, val, proxScale) : undefined;
            const pivotColor = resolveCalmColor(resolvePivotColor(spec, isDark), ppProx);
            const priceText = formatPivotPrice(val, options.decimals);
            const baseOpacity = pivotTierOpacity(spec.key, isCurrent);
            const opacity = resolveCalmOpacity(baseOpacity, ppProx, isCurrent);
            const baseLabel = formatPpLabel(spec.name, priceText);
            const currentLabel = baseLabel ? `${baseLabel}${formatDeltaSuffix(val)}` : undefined;
            const isNearCalm = isCurrent && ppProx !== undefined && ppProx >= 0.6;
            segments.push({
              id: `pp-${h.periodKey}-${spec.key}`,
              t1,
              t2,
              y1: val,
              y2: val,
              color: pivotColor,
              lineWidth: calmProximity && isNearCalm ? Math.max(ppLineWidth, 1.5) : ppLineWidth,
              lineStyle: ppLineStyle,
              opacity,
              fadeStart: isCurrent && calmAlignRight,
              glow: false,
              ...(isCurrent && calmAlignRight ? { extend: "right" as const, labelLane: "analysis" as const } : {}),
              ...(isCurrent && !calmAlignRight ? { labelLane: "inline" as const } : {}),
              label: isCurrent ? currentLabel : undefined,
              ...(!isCurrent
                ? {
                  hoverLabel: `${spec.name} · ${h.periodKey} · ${priceText}`,
                  ...(ppShowLabels && !calmAlignRight ? { inlineTag: spec.name } : {}),
                }
                : {}),
              ...(isCurrent && ppShowLabels ? { compactLabel: spec.name } : {}),
              labelPosition: "right",
              labelColor: pivotColor,
              labelBgColor: isDark ? "rgba(19, 23, 34, 0.88)" : "rgba(255, 255, 255, 0.88)",
              glassBorderColor: isDark && isCurrent ? "rgba(255, 255, 255, 0.12)" : undefined,
              kind: "custom",
            });
          }
        }

        if (ppShowDividers && periodVals.length >= 2) {
          const minY = Math.min(...periodVals);
          const maxY = Math.max(...periodVals);
          if (maxY > minY) {
            segments.push({
              id: `pp-${h.periodKey}-sep`,
              t1,
              t2: t1,
              y1: minY,
              y2: maxY,
              color: sepColor,
              lineWidth: 1,
              lineStyle: "dashed",
              opacity: isCurrent ? 0.65 : 0.45,
              fadeStart: false,
              glow: false,
              kind: "vertical",
            });
          }
        }
      }
    } else if (typeof pivot.pivot === "number") {
      // Fallback single period
      const periodKey = pivot.basis?.periodKey ?? "current";
      const t1 = firstCandle ? firstCandle.time : Math.floor(Date.now() / 1000) - 86400;
      let t2 = lastCandle && lastCandle.time >= t1
        ? lastCandle.time + candleStep
        : Math.floor(Date.now() / 1000);

      if (t2 <= t1) {
        t2 = t1 + (candleStep || 3600);
      }

      const { periodHigh, periodLow } = getPeriodExtrema(t1, t2, true);
      const specsToRender = getVisiblePivotSpecs(pivot, periodHigh, periodLow);

      const periodVals: number[] = [];
      for (const spec of specsToRender) {
        const val = spec.getter(pivot);
        if (typeof val === "number" && !isNaN(val)) {
          periodVals.push(val);
          const ppProx = proxScale ? computePriceProximity(val, val, proxScale) : undefined;
          const pivotColor = resolveCalmColor(resolvePivotColor(spec, isDark), ppProx);
          const priceText = formatPivotPrice(val, options.decimals);
          const baseLabel = formatPpLabel(spec.name, priceText);
          const isNearCalm = ppProx !== undefined && ppProx >= 0.6;
          segments.push({
            id: `pp-${periodKey}-${spec.key}`,
            t1,
            t2,
            y1: val,
            y2: val,
            color: pivotColor,
            lineWidth: calmProximity && isNearCalm ? Math.max(ppLineWidth, 1.5) : ppLineWidth,
            lineStyle: ppLineStyle,
            opacity: resolveCalmOpacity(pivotTierOpacity(spec.key, true), ppProx, true),
            fadeStart: calmAlignRight,
            glow: false,
            ...(calmAlignRight ? { extend: "right" as const, labelLane: "analysis" as const } : { labelLane: "inline" as const }),
            label: baseLabel ? `${baseLabel}${formatDeltaSuffix(val)}` : undefined,
            ...(ppShowLabels ? { compactLabel: spec.name } : {}),
            labelPosition: "right",
            labelColor: pivotColor,
            labelBgColor: isDark ? "rgba(19, 23, 34, 0.88)" : "rgba(255, 255, 255, 0.88)",
            glassBorderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(15, 23, 42, 0.13)",
            kind: "custom",
          });
        }
      }

      if (periodVals.length >= 2) {
        const minY = Math.min(...periodVals);
        const maxY = Math.max(...periodVals);
        if (maxY > minY) {
          segments.push({
            id: `pp-${periodKey}-sep`,
            t1,
            t2: t1,
            y1: minY,
            y2: maxY,
            color: sepColor,
            lineWidth: 1,
            lineStyle: "dashed",
            opacity: 0.65,
            fadeStart: false,
            glow: false,
            kind: "vertical",
          });
        }
      }
    }
  }
  // HTF Key Levels (PDH/PDL, 2D H/L, PWH/PWL) as Right Rays (dedupe PDH/PDL when liq already emits BSL/SSL PDH/PDL)
  if (indicators.htf && suite?.htf) {
    const { pdh, pdl, d2High, d2Low, pwh, pwl } = suite.htf;
    const liqPools =
      indicators.liq && options.liquiditySweeps
        ? [
            ...options.liquiditySweeps.unsweptBsl,
            ...options.liquiditySweeps.unsweptSsl,
            ...options.liquiditySweeps.liveSweeps,
          ]
        : [];
    const skipPdh = liqPools.some((p) => p.source === "pdh");
    const skipPdl = liqPools.some((p) => p.source === "pdl");
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;

    const startTs = lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000);
    const endTs = startTs + candleStep * 6;

    const htfParam = options.indicatorParams?.htf;
    const allowPd = htfParam?.showPdhPdl !== false;
    const allow2d = htfParam?.show2d !== false;
    const allowPw = htfParam?.showPwhPwl !== false;
    const htfShowLabels = htfParam?.showLabels !== false;
    const htfLineStyle = htfParam?.lineStyle ?? "dashed";

    const htfItems: Array<{ key: string; name: string; val: number | undefined; color: string }> = [
      ...(skipPdh || !allowPd ? [] : [{ key: "pdh", name: "PDH", val: pdh, color: isDark ? "#D99B38" : "#D97706" }]),
      ...(skipPdl || !allowPd ? [] : [{ key: "pdl", name: "PDL", val: pdl, color: isDark ? "#D99B38" : "#D97706" }]),
      ...(allow2d
        ? [
            { key: "d2High", name: "2D High", val: d2High, color: isDark ? "#A78BFA" : "#9333EA" },
            { key: "d2Low", name: "2D Low", val: d2Low, color: isDark ? "#A78BFA" : "#9333EA" },
          ]
        : []),
      ...(allowPw
        ? [
            { key: "pwh", name: "PWH", val: pwh, color: isDark ? "#60A5FA" : "#2563EB" },
            { key: "pwl", name: "PWL", val: pwl, color: isDark ? "#60A5FA" : "#2563EB" },
          ]
        : []),
    ];

    for (const item of htfItems) {
      if (item.val != null && Number.isFinite(item.val)) {
        const htfProx = proxScale ? computePriceProximity(item.val, item.val, proxScale) : undefined;
        const baseOpacity =
          htfProx !== undefined
            ? htfProx >= 0.65
              ? 0.86 + 0.14 * htfProx
              : 0.18 + 0.42 * htfProx
            : 0.78;
        const htfColor = resolveCalmColor(item.color, htfProx);
        const htfOpacity = resolveCalmOpacity(baseOpacity, htfProx, true);
        const isNearHot = htfProx !== undefined && htfProx >= (calmProximity ? 0.6 : 0.85);
        segments.push({
          id: `htf-${item.key}`,
          t1: startTs,
          t2: endTs,
          y1: item.val,
          y2: item.val,
          color: htfColor,
          lineWidth: isNearHot ? 1.5 : 1,
          lineStyle: htfLineStyle,
          opacity: htfOpacity,
          fadeStart: true,
          glow: !calmMono && htfProx !== undefined && htfProx >= 0.85,
          ...(htfProx !== undefined ? { proximity: htfProx } : {}),
          extend: "right",
          labelLane: "analysis",
          ...(htfShowLabels
            ? {
                label: `${item.name} ${formatPivotPrice(item.val, options.decimals)}${formatDeltaSuffix(item.val)}`,
                compactLabel: item.name,
              }
            : {}),
          labelPosition: "right",
          labelColor: htfColor,
          labelBgColor: isDark ? "rgba(19, 23, 34, 0.88)" : "rgba(255, 255, 255, 0.88)",
          glassBorderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(15, 23, 42, 0.13)",
          kind: "ray",
        });
      }
    }
  }

  // Liquidity Pools (Unswept BSL/SSL SL-Trap rays) & Confirmed/Live Sweeps
  if (indicators.liq && options.liquiditySweeps) {
    const liqParam = options.indicatorParams?.liq;
    const allowBsl = liqParam?.showBsl !== false;
    const allowSsl = liqParam?.showSsl !== false;
    const allowLiveSweeps = liqParam?.showLiveSweeps !== false;
    const allowSweptTrails = liqParam?.showSweptTrails !== false;

    const { unsweptBsl, unsweptSsl, liveSweeps, recentSweeps } = options.liquiditySweeps;
    const isEn = options.locale === "en";
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;
    const rayStartFloor = lastCandle ? lastCandle.time - candleStep * 48 : 0;
    const rayEndTs = (lastCandle ? lastCandle.time : Math.floor(Date.now() / 1000)) + candleStep * 6;

    for (const pool of [
      ...(allowBsl ? unsweptBsl : []),
      ...(allowSsl ? unsweptSsl : []),
    ]) {
      const isBsl = pool.side === "buy_side";
      if (!isZoneReachable(pool.level, pool.level, segCorridor, isBsl ? "bear" : "bull")) {
        continue;
      }
      const prox = proxScale ? computePriceProximity(pool.level, pool.level, proxScale) : 0.75;
      const isHot = prox >= 0.8;
      const color = isDark
        ? isHot
          ? "#F59E0B"
          : isBsl
            ? "#FB7185"
            : "#2DD4BF"
        : isHot
          ? "#D97706"
          : isBsl
            ? "#E11D48"
            : "#0D9488";
      const sideTag = isBsl ? "BSL" : "SSL";
      const sourceTag = formatSweepSourceTag(pool.source);
      const compactTag =
        pool.source === "swing_high" || pool.source === "swing_low"
          ? sideTag
          : `${sideTag} ${sourceTag}`;

      segments.push({
        id: pool.id,
        t1: rayStartFloor > 0 ? Math.max(pool.originTime, rayStartFloor) : pool.originTime,
        t2: rayEndTs,
        y1: pool.level,
        y2: pool.level,
        color,
        lineWidth: isHot ? 1.25 : 1,
        lineStyle: "dashed",
        opacity: Number((0.24 + 0.56 * prox).toFixed(2)),
        fadeStart: true,
        glow: isHot,
        proximity: prox,
        extend: "right",
        labelLane: "analysis",
        label: `${compactTag} ${formatPivotPrice(pool.level, options.decimals)}`,
        compactLabel: compactTag,
        labelPosition: "right",
        labelColor: color,
        labelBgColor: isDark ? "rgba(19, 23, 34, 0.86)" : "rgba(255, 255, 255, 0.88)",
        glassBorderColor: isDark
          ? isHot
            ? "rgba(245, 158, 11, 0.4)"
            : "rgba(255, 255, 255, 0.10)"
          : isHot
            ? "rgba(217, 119, 6, 0.45)"
            : "rgba(15, 23, 42, 0.12)",
        kind: "liquidity",
      });
    }

    for (const live of (allowLiveSweeps ? liveSweeps : [])) {
      const isBsl = live.side === "buy_side";
      if ((isBsl && !allowBsl) || (!isBsl && !allowSsl)) continue;
      const sideTag = isBsl ? "BSL" : "SSL";
      segments.push({
        id: `${live.id}-live`,
        t1: live.originTime,
        t2: rayEndTs,
        y1: live.level,
        y2: live.level,
        color: isDark ? "#F59E0B" : "#D97706",
        lineWidth: 1.75,
        lineStyle: "solid",
        opacity: 0.95,
        glow: true,
        extend: "right",
        labelLane: "analysis",
        label: isEn
          ? `⚡ SWEEPING ${sideTag} — WAIT CLOSE`
          : `⚡ ĐANG QUÉT ${sideTag} — CHỜ ĐÓNG NẾN`,
        labelPosition: "right",
        labelColor: isDark ? "#FBBF24" : "#B45309",
        labelBgColor: isDark ? "rgba(19, 23, 34, 0.94)" : "rgba(255, 251, 235, 0.94)",
        glassBorderColor: isDark ? "rgba(245, 158, 11, 0.6)" : "rgba(217, 119, 6, 0.55)",
        kind: "liquidity",
      });
    }

    const sweptTrails = allowSweptTrails ? recentSweeps.slice(0, 2) : [];
    for (const swept of sweptTrails) {
      if (swept.sweepTime == null) continue;
      const isBsl = swept.side === "buy_side";
      if ((isBsl && !allowBsl) || (!isBsl && !allowSsl)) continue;
      segments.push({
        id: `${swept.id}-swept`,
        t1: swept.originTime,
        t2: swept.sweepTime,
        y1: swept.level,
        y2: swept.level,
        color: isDark ? (isBsl ? "#FB7185" : "#10B981") : (isBsl ? "#E11D48" : "#0D9488"),
        lineWidth: 1,
        lineStyle: "dotted",
        opacity: isDark ? 0.28 : 0.42,
        endpoint: "circle",
        kind: "liquidity",
      });
    }
  }

  // Market Structure (BOS / CHoCH / MSS) + Dealing Range Equilibrium (EQ 50%)
  if (indicators.structure) {
    const parseIsoSec = (iso?: string): number | null => {
      if (!iso) return null;
      const ms = Date.parse(iso);
      return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
    };
    const candleStep =
      candles && candles.length >= 2
        ? Math.max(60, candles[candles.length - 1]!.time - candles[candles.length - 2]!.time)
        : 300;
    const lastCandle = candles && candles.length > 0 ? candles[candles.length - 1] : undefined;

    const structParam = options.indicatorParams?.structure;
    const customStructActive = Boolean(
      structParam && (structParam.swingLen > 0 || structParam.maxEvents !== 10),
    );
    let structEvents = customStructActive ? [] : (options.structureEvents ?? []);
    let swings = customStructActive ? [] : (options.swings ?? []);
    let pd = customStructActive ? null : (options.premiumDiscount ?? null);

    if (structEvents.length === 0 && candles && candles.length >= 20) {
      const ohlc = candles.map((c) => ({
        timestamp: toUnixMillis(c.time),
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      }));
      const swingLen =
        structParam && structParam.swingLen > 0
          ? structParam.swingLen
          : defaultSwingLength(options.timeframe ?? "h1");
      const computedSwings = detectSwings(ohlc, swingLen);
      swings = computedSwings;
      structEvents = detectBosChoch(ohlc, computedSwings, {
        decimals: options.decimals ?? 5,
        maxEvents: structParam?.maxEvents ?? 10,
      }).map((ev) => ({
        type: ev.type,
        direction: ev.direction,
        level: ev.level,
        displacement: ev.displacement,
        hasFvg: ev.hasFvg,
        time: ev.time,
        brokenTime: ev.brokenTime,
        brokenIndex: ev.brokenIndex,
        swingIndex: ev.swingIndex,
      }));
      if (!pd) {
        const computedPd = computePremiumDiscount(ohlc, computedSwings, {
          decimals: options.decimals ?? 5,
        });
        if (computedPd) {
          pd = {
            zone: computedPd.zone,
            position: computedPd.position,
            equilibrium: computedPd.equilibrium,
            dealingRangeHigh: computedPd.dealingRangeHigh,
            dealingRangeLow: computedPd.dealingRangeLow,
            impulse: computedPd.impulse,
            levels: {
              ote618: computedPd.levels.ote618,
              ote705: computedPd.levels.ote705,
              fib50: computedPd.levels.fib50,
            },
          };
        }
      }
    }

    const refPrice =
      typeof options.currentPrice === "number" && Number.isFinite(options.currentPrice) && options.currentPrice > 0
        ? options.currentPrice
        : lastCandle?.close ?? 0;
    const safeAtr =
      typeof options.atrValue === "number" && Number.isFinite(options.atrValue) && options.atrValue > 0
        ? options.atrValue
        : refPrice > 0
          ? refPrice * 0.002
          : 1;
    const dedupeTol = safeAtr * 0.25;
    const maxStruct = 6;

    const swingTimeByIndex = new Map<number, number>();
    for (const sw of swings) {
      const t =
        parseIsoSec(sw.time) ??
        (candles && sw.index >= 0 && sw.index < candles.length
          ? toUnixSeconds(candles[sw.index]!.time)
          : null);
      if (t !== null) swingTimeByIndex.set(sw.index, t);
    }

    const sortedEvents = [...structEvents]
      .filter((ev) => Number.isFinite(ev.level) && ev.level > 0)
      .sort((a, b) => (b.brokenIndex ?? 0) - (a.brokenIndex ?? 0));

    const keptLevels: number[] = [];
    let emittedStruct = 0;
    for (let i = 0; i < sortedEvents.length && emittedStruct < maxStruct; i++) {
      const ev = sortedEvents[i]!;
      if (keptLevels.some((lv) => Math.abs(lv - ev.level) <= dedupeTol)) {
        continue;
      }
      const t2 =
        parseIsoSec(ev.brokenTime) ??
        (candles && typeof ev.brokenIndex === "number" && ev.brokenIndex >= 0 && ev.brokenIndex < candles.length
          ? toUnixSeconds(candles[ev.brokenIndex]!.time)
          : lastCandle?.time ?? null);
      if (t2 === null) continue;

      const rawT1 =
        (typeof ev.swingIndex === "number" ? swingTimeByIndex.get(ev.swingIndex) : undefined) ??
        parseIsoSec(ev.time) ??
        (candles && typeof ev.swingIndex === "number" && ev.swingIndex >= 0 && ev.swingIndex < candles.length
          ? toUnixSeconds(candles[ev.swingIndex]!.time)
          : undefined) ??
        t2 - candleStep * 8;
      const t1 = rawT1 < t2 ? rawT1 : t2 - candleStep * 4;

      const isBull = ev.direction === "bull";
      const isMss = ev.type === "mss";
      const isChoch = ev.type === "choch";
      if (isMss && structParam?.showMss === false) continue;
      if (isChoch && structParam?.showChoch === false) continue;
      if (!isMss && !isChoch && structParam?.showBos === false) continue;
      const color = isMss
        ? isDark
          ? isBull ? "#22D3EE" : "#F59E0B"
          : isBull ? "#0891B2" : "#D97706"
        : isDark
          ? isBull ? "#34D399" : "#FB7185"
          : isBull ? "#059669" : "#E11D48";

      const tag = isMss ? "MSS ⚡" : isChoch ? "CHoCH" : "BOS";
      keptLevels.push(ev.level);
      emittedStruct += 1;

      segments.push({
        id: `struct-${ev.type}-${ev.direction}-${emittedStruct}-${Math.round(ev.level * 100)}`,
        t1,
        t2,
        y1: ev.level,
        y2: ev.level,
        color,
        lineWidth: isMss ? 1.75 : isChoch ? 1.25 : 1,
        lineStyle: isMss ? "solid" : isChoch ? "dashed" : "dotted",
        opacity: isMss ? 0.92 : isChoch ? 0.78 : 0.62,
        label: tag,
        labelPosition: "center",
        labelLane: "inline",
        labelColor: color,
        labelBgColor: isDark ? "rgba(19, 23, 34, 0.86)" : "rgba(255, 255, 255, 0.88)",
        kind: ev.type,
      });
    }

    if (structParam?.showEq50 !== false && pd && typeof pd.equilibrium === "number" && Number.isFinite(pd.equilibrium) && pd.equilibrium > 0 && lastCandle) {
      const eq = pd.equilibrium;
      const eqColor = isDark ? "#A78BFA" : "#7C3AED";
      const eqProx = proxScale ? computePriceProximity(eq, eq, proxScale) : 0.7;
      segments.push({
        id: "pd-eq-50",
        t1: lastCandle.time - candleStep * 12,
        t2: lastCandle.time + candleStep * 6,
        y1: eq,
        y2: eq,
        color: eqColor,
        lineWidth: 1,
        lineStyle: "dashed",
        opacity: 0.58,
        fadeStart: true,
        proximity: eqProx,
        extend: "right",
        labelLane: "analysis",
        label: `EQ 50% ${formatPivotPrice(eq, options.decimals)}`,
        compactLabel: "EQ 50%",
        labelPosition: "right",
        labelColor: eqColor,
        labelBgColor: isDark ? "rgba(19, 23, 34, 0.86)" : "rgba(255, 255, 255, 0.88)",
        glassBorderColor: isDark ? "rgba(167, 139, 250, 0.25)" : "rgba(124, 58, 237, 0.25)",
        kind: "ray",
      });
    }
  }

  const merged = mergeConfluentAnalysisRays(segments, {
    atrValue: options.atrValue,
    decimals: options.decimals,
  });
  const hasActivePos = Boolean(
    options.activePositionPrices && options.activePositionPrices.some((p) => Number.isFinite(p) && p > 0),
  );
  return applyAnalysisRailBudget(merged, {
    currentPrice: options.currentPrice,
    maxPerSide: hasActivePos ? 2 : 3,
    activePositionPrices: options.activePositionPrices,
    atrValue: options.atrValue,
  });
}
