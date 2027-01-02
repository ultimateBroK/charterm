import type { IndicatorKey, IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import type { IndicatorMutedMap } from "@/lib/desk/indicator-params";

export type ChartFocusLens = "balanced" | "trend" | "levels" | "naked" | "custom";

export type ChartCalmMode = {
  /** Collapse stacked legend chips into a single-line capsule */
  compactLegend: boolean;
  /** Dim horizontal levels far from live price so nearby zones pop */
  proximityFocus: boolean;
  /** Soften competing rainbow hues down to a 2-tier calm palette */
  monochromeLevels: boolean;
  /** Align Pivot & HTF labels on one right-edge lane with ±delta */
  alignLabelsRight: boolean;
  /** Minimal neutral hairline & short date tag for Session Breaks */
  quietBreaks: boolean;
  /** Show 1-line live decision summary (price vs EMA, nearest S/R) */
  showDecisionStrip: boolean;
  /** Hide redundant bottom-left "EMA-89 · Fib pivots · N bars" pill */
  hideBottomLegend: boolean;
  /** Active quick focus lens */
  focusLens: ChartFocusLens;
};

export const CALM_MODE_STORAGE_KEY = "desk:analyze:calm-mode:v1";

export const DEFAULT_CALM_MODE: ChartCalmMode = {
  compactLegend: true,
  proximityFocus: true,
  monochromeLevels: true,
  alignLabelsRight: true,
  quietBreaks: true,
  showDecisionStrip: true,
  hideBottomLegend: true,
  focusLens: "balanced",
};

/** Full-off legacy baseline so users can toggle back to compare side-by-side */
export const CLASSIC_CALM_MODE: ChartCalmMode = {
  compactLegend: false,
  proximityFocus: false,
  monochromeLevels: false,
  alignLabelsRight: false,
  quietBreaks: false,
  showDecisionStrip: false,
  hideBottomLegend: false,
  focusLens: "balanced",
};

const LENS_ALLOWLIST: Record<Exclude<ChartFocusLens, "custom">, readonly IndicatorKey[] | "all"> = {
  balanced: "all",
  trend: ["ema", "htf", "mtf_dash"],
  levels: ["htf", "pp"],
  naked: [],
};

export function sanitizeCalmMode(raw: unknown): ChartCalmMode {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_CALM_MODE };
  const obj = raw as Record<string, unknown>;
  const lens = obj.focusLens;
  const validLens: ChartFocusLens =
    lens === "balanced" ||
    lens === "trend" ||
    lens === "levels" ||
    lens === "naked" ||
    lens === "custom"
      ? lens
      : DEFAULT_CALM_MODE.focusLens;

  return {
    compactLegend: typeof obj.compactLegend === "boolean" ? obj.compactLegend : DEFAULT_CALM_MODE.compactLegend,
    proximityFocus: typeof obj.proximityFocus === "boolean" ? obj.proximityFocus : DEFAULT_CALM_MODE.proximityFocus,
    monochromeLevels: typeof obj.monochromeLevels === "boolean" ? obj.monochromeLevels : DEFAULT_CALM_MODE.monochromeLevels,
    alignLabelsRight: typeof obj.alignLabelsRight === "boolean" ? obj.alignLabelsRight : DEFAULT_CALM_MODE.alignLabelsRight,
    quietBreaks: typeof obj.quietBreaks === "boolean" ? obj.quietBreaks : DEFAULT_CALM_MODE.quietBreaks,
    showDecisionStrip: typeof obj.showDecisionStrip === "boolean" ? obj.showDecisionStrip : DEFAULT_CALM_MODE.showDecisionStrip,
    hideBottomLegend: typeof obj.hideBottomLegend === "boolean" ? obj.hideBottomLegend : DEFAULT_CALM_MODE.hideBottomLegend,
    focusLens: validLens,
  };
}

export function loadChartCalmMode(): ChartCalmMode {
  if (typeof window === "undefined") return { ...DEFAULT_CALM_MODE };
  try {
    const raw = window.localStorage.getItem(CALM_MODE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CALM_MODE };
    return sanitizeCalmMode(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CALM_MODE };
  }
}

export function saveChartCalmMode(mode: ChartCalmMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CALM_MODE_STORAGE_KEY, JSON.stringify(mode));
  } catch {
    /* ignore storage quota failures */
  }
}

/**
 * Computes a non-destructive muted map for a quick focus lens.
 * Active indicators stay enabled in settings so switching back to "balanced" restores all of them.
 */
export function buildMutedMapForLens(
  lens: Exclude<ChartFocusLens, "custom">,
  indicators: IndicatorVisibility,
  currentMuted: IndicatorMutedMap,
): IndicatorMutedMap {
  const allow = LENS_ALLOWLIST[lens];
  const next: IndicatorMutedMap = { ...currentMuted };
  const keys = Object.keys(indicators) as IndicatorKey[];

  for (const k of keys) {
    if (!indicators[k]) {
      delete next[k];
      continue;
    }
    if (allow === "all" || allow.includes(k)) {
      delete next[k];
    } else {
      next[k] = true;
    }
  }
  return next;
}

/**
 * Detects which quick focus lens matches the current muted map for active indicators.
 * Returns `"custom"` when the user manually muted/unmuted a subset that matches no preset.
 */
export function detectFocusLens(
  indicators: IndicatorVisibility,
  muted: IndicatorMutedMap,
): ChartFocusLens {
  const activeKeys = (Object.keys(indicators) as IndicatorKey[]).filter(
    (k) => Boolean(indicators[k]),
  );
  if (activeKeys.length === 0) return "balanced";
  for (const lens of ["balanced", "trend", "levels", "naked"] as const) {
    const expected = buildMutedMapForLens(lens, indicators, {});
    const matches = activeKeys.every((k) => Boolean(muted[k]) === Boolean(expected[k]));
    if (matches) return lens;
  }
  return "custom";
}

export type DecisionLevelRef = {
  label: string;
  price: number;
  distance: number;
};

export type ChartDecisionSummary = {
  currentPrice: number;
  decimals: number;
  emaPeriod?: number;
  emaValue?: number;
  aboveEma?: boolean;
  nearestSupport: DecisionLevelRef | null;
  nearestResistance: DecisionLevelRef | null;
  mtfBullCount?: number;
  mtfTotalCount?: number;
};

export function buildCalmDecisionSummary(input: {
  currentPrice?: number;
  decimals: number;
  emaPeriod?: number;
  emaValue?: number;
  showEma: boolean;
  showHtf: boolean;
  showPivot: boolean;
  htf?: {
    pdh?: number;
    pdl?: number;
    d2High?: number;
    d2Low?: number;
    pwh?: number;
    pwl?: number;
  } | null;
  pivotLevels?: {
    pivot?: number;
    r1?: number;
    r2?: number;
    r3?: number;
    s1?: number;
    s2?: number;
    s3?: number;
  } | null;
  mtfDashboard?: { bullCount: number; totalCount: number } | null;
}): ChartDecisionSummary | null {
  const { currentPrice, decimals } = input;
  if (typeof currentPrice !== "number" || !Number.isFinite(currentPrice) || currentPrice <= 0) {
    return null;
  }

  const candidates: Array<{ label: string; price: number }> = [];
  if (input.showHtf && input.htf) {
    const htfPairs: Array<[string, number | undefined]> = [
      ["PDH", input.htf.pdh],
      ["PDL", input.htf.pdl],
      ["2D H", input.htf.d2High],
      ["2D L", input.htf.d2Low],
      ["PWH", input.htf.pwh],
      ["PWL", input.htf.pwl],
    ];
    for (const [label, price] of htfPairs) {
      if (typeof price === "number" && Number.isFinite(price) && price > 0) {
        candidates.push({ label, price });
      }
    }
  }

  if (input.showPivot && input.pivotLevels) {
    const ppPairs: Array<[string, number | undefined]> = [
      ["P", input.pivotLevels.pivot],
      ["R1", input.pivotLevels.r1],
      ["R2", input.pivotLevels.r2],
      ["R3", input.pivotLevels.r3],
      ["S1", input.pivotLevels.s1],
      ["S2", input.pivotLevels.s2],
      ["S3", input.pivotLevels.s3],
    ];
    for (const [label, price] of ppPairs) {
      if (typeof price === "number" && Number.isFinite(price) && price > 0) {
        candidates.push({ label, price });
      }
    }
  }

  let nearestSupport: DecisionLevelRef | null = null;
  let nearestResistance: DecisionLevelRef | null = null;

  for (const c of candidates) {
    const diff = c.price - currentPrice;
    if (diff < -1e-6) {
      if (!nearestSupport || diff > nearestSupport.distance) {
        nearestSupport = { label: c.label, price: c.price, distance: diff };
      }
    } else if (diff > 1e-6) {
      if (!nearestResistance || diff < nearestResistance.distance) {
        nearestResistance = { label: c.label, price: c.price, distance: diff };
      }
    }
  }

  const validEma =
    input.showEma &&
    typeof input.emaValue === "number" &&
    Number.isFinite(input.emaValue) &&
    input.emaValue > 0
      ? input.emaValue
      : undefined;

  let mtfBullCount: number | undefined;
  let mtfTotalCount: number | undefined;
  if (input.mtfDashboard && input.mtfDashboard.totalCount > 0) {
    mtfTotalCount = input.mtfDashboard.totalCount;
    mtfBullCount = input.mtfDashboard.bullCount;
  }

  return {
    currentPrice,
    decimals,
    emaPeriod: input.emaPeriod,
    emaValue: validEma,
    aboveEma: validEma !== undefined ? currentPrice >= validEma : undefined,
    nearestSupport,
    nearestResistance,
    mtfBullCount,
    mtfTotalCount,
  };
}

export function formatLevelDelta(diff: number, decimals: number): string {
  const digits = decimals >= 4 ? 4 : decimals === 3 ? 2 : 1;
  const sign = diff >= 0 ? "+" : "";
  return `${sign}${diff.toFixed(digits)}`;
}
