import type { IndicatorKey, IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import type { PivotAnchor, PivotMethod } from "@/lib/forex/indicators/pivot-points";

export type SrMethod = "aio_pattern" | "swing_cluster";
export type VwapAnchor = "Daily" | "Weekly";
export type EmaSource = "close" | "hl2" | "hlc3" | "ohlc4";
export type IndicatorLineStyle = "solid" | "dashed" | "dotted";
export type ForecastDisplayMode = "all" | "trajectory" | "signal_pane" | "structure";

export type PivotLevelKey =
  | "P"
  | "R1"
  | "S1"
  | "R2"
  | "S2"
  | "R3"
  | "S3"
  | "R4"
  | "S4"
  | "R5"
  | "S5";

export const PIVOT_LEVEL_KEYS: readonly PivotLevelKey[] = [
  "P",
  "R1",
  "S1",
  "R2",
  "S2",
  "R3",
  "S3",
  "R4",
  "S4",
  "R5",
  "S5",
] as const;

export type PivotLevelVisibility = Record<PivotLevelKey, boolean>;

export const DEFAULT_PIVOT_LEVELS: PivotLevelVisibility = {
  P: true,
  R1: true,
  S1: true,
  R2: true,
  S2: true,
  R3: true,
  S3: true,
  R4: true,
  S4: true,
  R5: true,
  S5: true,
};

export type IndicatorParams = {
  sr: {
    method: SrMethod;
    swingLength: number; // 0 = Auto by timeframe, 2..20 custom
    maxLevels: number; // 3..30
    showSupport: boolean;
    showResistance: boolean;
    highReactionOnly: boolean;
    showLabels: boolean;
  };
  ema: {
    period: number; // 5..300
    source: EmaSource;
    lineWidth: number; // 0 = Auto by theme, or 1 | 1.5 | 2 | 2.5
    lineStyle: IndicatorLineStyle;
    showPriceLine: boolean;
    color: string; // "" = theme default
  };
  vwap: {
    anchor: VwapAnchor;
    showVwapLine: boolean;
    stdevMult: number; // 0.5..3.0
    showBands: boolean;
    showBand2: boolean;
    stdevMult2: number; // 1.0..4.0
    showCloud: boolean;
    lineWidth: number; // 1 | 1.5 | 2 | 2.5
    color: string; // "" = theme default
  };
  pp: {
    method: PivotMethod;
    anchor: PivotAnchor;
    levels: PivotLevelVisibility;
    autoRevealExtended: boolean;
    showHistory: boolean;
    maxHistory: number; // 1..60
    showDividers: boolean;
    showLabels: boolean;
    showPrices: boolean;
    lineStyle: IndicatorLineStyle;
    lineWidth: number; // 1 | 1.5 | 2
  };
  ob: {
    swingLen: number; // 0 = Auto by timeframe, 3..20
    maxCount: number; // 4..40
    showOb: boolean;
    showBreaker: boolean;
    showFvg: boolean;
    showMidline: boolean;
  };
  liq: {
    swingLen: number; // 0 = Auto by timeframe, 3..15
    maxPoolsPerSide: number; // 2..12
    maxSweptEvents: number; // 1..12
    showBsl: boolean;
    showSsl: boolean;
    showLiveSweeps: boolean;
    showSweptTrails: boolean;
  };
  kz: {
    maxSessions: number; // 20..300
    showAsia: boolean;
    showLondon: boolean;
    showNy: boolean;
    showMidline: boolean;
    displayMode: "box" | "ribbon";
  };
  structure: {
    swingLen: number; // 0 = Auto by timeframe, 3..20
    maxEvents: number; // 4..20
    showBos: boolean;
    showChoch: boolean;
    showMss: boolean;
    showEq50: boolean;
  };
  htf: {
    showPdhPdl: boolean;
    show2d: boolean;
    showPwhPwl: boolean;
    showLabels: boolean;
    lineStyle: IndicatorLineStyle;
  };
  orb_fvg: {
    showStatsHud: boolean;
  };
  mtf_dash: {
    compactMode: boolean;
  };
  breaks: {
    showLabels: boolean;
    showHistoricalGaps: boolean;
    showSessionBreaks: boolean;
    showLiveHalt: boolean;
  };
  forecast: {
    displayMode: ForecastDisplayMode;
    horizon: number; // 5..24
    lookback: number; // 200..1500
    confidenceThreshold: number; // 0.52..0.72
    showStatsHud: boolean;
    showSubPane: boolean;
  };
};

export const DEFAULT_INDICATOR_PARAMS: IndicatorParams = {
  sr: {
    method: "aio_pattern",
    swingLength: 0,
    maxLevels: 20,
    showSupport: true,
    showResistance: true,
    highReactionOnly: false,
    showLabels: true,
  },
  ema: {
    period: 89,
    source: "close",
    lineWidth: 0,
    lineStyle: "solid",
    showPriceLine: true,
    color: "",
  },
  vwap: {
    anchor: "Daily",
    showVwapLine: true,
    stdevMult: 1.5,
    showBands: true,
    showBand2: false,
    stdevMult2: 2.5,
    showCloud: true,
    lineWidth: 2,
    color: "",
  },
  pp: {
    method: "fibonacci",
    anchor: "auto",
    levels: { ...DEFAULT_PIVOT_LEVELS },
    autoRevealExtended: true,
    showHistory: true,
    maxHistory: 60,
    showDividers: true,
    showLabels: true,
    showPrices: true,
    lineStyle: "solid",
    lineWidth: 1,
  },
  ob: {
    swingLen: 0,
    maxCount: 24,
    showOb: true,
    showBreaker: true,
    showFvg: true,
    showMidline: true,
  },
  liq: {
    swingLen: 0,
    maxPoolsPerSide: 6,
    maxSweptEvents: 4,
    showBsl: true,
    showSsl: true,
    showLiveSweeps: true,
    showSweptTrails: true,
  },
  kz: {
    maxSessions: 150,
    showAsia: true,
    showLondon: true,
    showNy: true,
    showMidline: true,
    displayMode: "box",
  },
  structure: {
    swingLen: 0,
    maxEvents: 10,
    showBos: true,
    showChoch: true,
    showMss: true,
    showEq50: true,
  },
  htf: {
    showPdhPdl: true,
    show2d: true,
    showPwhPwl: true,
    showLabels: true,
    lineStyle: "dashed",
  },
  orb_fvg: {
    showStatsHud: true,
  },
  mtf_dash: {
    compactMode: false,
  },
  breaks: {
    showLabels: true,
    showHistoricalGaps: true,
    showSessionBreaks: true,
    showLiveHalt: true,
  },
  forecast: {
    displayMode: "all",
    horizon: 12,
    lookback: 500,
    confidenceThreshold: 0.58,
    showStatsHud: true,
    showSubPane: true,
  },
};

export const IND_PARAMS_PREF_KEY = "desk:analyze:indicator-params:v2";
export const IND_MUTED_PREF_KEY = "desk:analyze:indicator-muted:v1";
export const IND_LEGEND_COLLAPSED_KEY = "desk:analyze:indicator-legend-collapsed:v1";

export type IndicatorMutedMap = Partial<Record<IndicatorKey, boolean>>;

function cloneDefaults(): IndicatorParams {
  return {
    sr: { ...DEFAULT_INDICATOR_PARAMS.sr },
    ema: { ...DEFAULT_INDICATOR_PARAMS.ema },
    vwap: { ...DEFAULT_INDICATOR_PARAMS.vwap },
    pp: {
      ...DEFAULT_INDICATOR_PARAMS.pp,
      levels: { ...DEFAULT_INDICATOR_PARAMS.pp.levels },
    },
    ob: { ...DEFAULT_INDICATOR_PARAMS.ob },
    liq: { ...DEFAULT_INDICATOR_PARAMS.liq },
    kz: { ...DEFAULT_INDICATOR_PARAMS.kz },
    structure: { ...DEFAULT_INDICATOR_PARAMS.structure },
    htf: { ...DEFAULT_INDICATOR_PARAMS.htf },
    orb_fvg: { ...DEFAULT_INDICATOR_PARAMS.orb_fvg },
    mtf_dash: { ...DEFAULT_INDICATOR_PARAMS.mtf_dash },
    breaks: { ...DEFAULT_INDICATOR_PARAMS.breaks },
    forecast: { ...DEFAULT_INDICATOR_PARAMS.forecast },
  };
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function clampFloat(val: unknown, min: number, max: number, step: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  const clamped = Math.max(min, Math.min(max, val));
  return Math.round(clamped / step) * step;
}

function sanitizeColor(val: unknown): string {
  if (typeof val !== "string") return "";
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : "";
}

const VALID_SR_METHODS: readonly SrMethod[] = ["aio_pattern", "swing_cluster"];
const VALID_VWAP_ANCHORS: readonly VwapAnchor[] = ["Daily", "Weekly"];
const VALID_EMA_SOURCES: readonly EmaSource[] = ["close", "hl2", "hlc3", "ohlc4"];
const VALID_LINE_STYLES: readonly IndicatorLineStyle[] = ["solid", "dashed", "dotted"];
const VALID_PIVOT_METHODS: readonly PivotMethod[] = [
  "fibonacci",
  "traditional",
  "classic",
  "woodie",
  "camarilla",
  "dm",
];
const VALID_PIVOT_ANCHORS: readonly PivotAnchor[] = ["auto", "daily", "weekly", "monthly"];
const VALID_FORECAST_MODES: readonly ForecastDisplayMode[] = [
  "all",
  "trajectory",
  "signal_pane",
  "structure",
];

export function sanitizeIndicatorParams(raw: unknown): IndicatorParams {
  const base = cloneDefaults();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;

  if (obj.sr && typeof obj.sr === "object") {
    const sr = obj.sr as Record<string, unknown>;
    if (VALID_SR_METHODS.includes(sr.method as SrMethod)) {
      base.sr.method = sr.method as SrMethod;
    }
    base.sr.swingLength =
      sr.swingLength === 0 ? 0 : clampInt(sr.swingLength, 2, 20, base.sr.swingLength);
    base.sr.maxLevels = clampInt(sr.maxLevels, 3, 30, base.sr.maxLevels);
    if (typeof sr.showSupport === "boolean") base.sr.showSupport = sr.showSupport;
    if (typeof sr.showResistance === "boolean") base.sr.showResistance = sr.showResistance;
    if (typeof sr.highReactionOnly === "boolean") base.sr.highReactionOnly = sr.highReactionOnly;
    if (typeof sr.showLabels === "boolean") base.sr.showLabels = sr.showLabels;
  }

  if (obj.ema && typeof obj.ema === "object") {
    const ema = obj.ema as Record<string, unknown>;
    base.ema.period = clampInt(ema.period, 5, 300, base.ema.period);
    if (VALID_EMA_SOURCES.includes(ema.source as EmaSource)) {
      base.ema.source = ema.source as EmaSource;
    }
    base.ema.lineWidth =
      ema.lineWidth === 0 ? 0 : clampFloat(ema.lineWidth, 1, 2.5, 0.5, base.ema.lineWidth);
    if (VALID_LINE_STYLES.includes(ema.lineStyle as IndicatorLineStyle)) {
      base.ema.lineStyle = ema.lineStyle as IndicatorLineStyle;
    }
    if (typeof ema.showPriceLine === "boolean") base.ema.showPriceLine = ema.showPriceLine;
    base.ema.color = sanitizeColor(ema.color);
  }

  if (obj.vwap && typeof obj.vwap === "object") {
    const vwap = obj.vwap as Record<string, unknown>;
    if (VALID_VWAP_ANCHORS.includes(vwap.anchor as VwapAnchor)) {
      base.vwap.anchor = vwap.anchor as VwapAnchor;
    }
    if (typeof vwap.showVwapLine === "boolean") base.vwap.showVwapLine = vwap.showVwapLine;
    base.vwap.stdevMult = clampFloat(vwap.stdevMult, 0.5, 3.0, 0.25, base.vwap.stdevMult);
    if (typeof vwap.showBands === "boolean") base.vwap.showBands = vwap.showBands;
    if (typeof vwap.showBand2 === "boolean") base.vwap.showBand2 = vwap.showBand2;
    base.vwap.stdevMult2 = clampFloat(vwap.stdevMult2, 1.0, 4.0, 0.25, base.vwap.stdevMult2);
    if (typeof vwap.showCloud === "boolean") base.vwap.showCloud = vwap.showCloud;
    base.vwap.lineWidth = clampFloat(vwap.lineWidth, 1, 2.5, 0.5, base.vwap.lineWidth);
    base.vwap.color = sanitizeColor(vwap.color);
  }

  if (obj.pp && typeof obj.pp === "object") {
    const pp = obj.pp as Record<string, unknown>;
    if (VALID_PIVOT_METHODS.includes(pp.method as PivotMethod)) {
      base.pp.method = pp.method as PivotMethod;
    }
    if (VALID_PIVOT_ANCHORS.includes(pp.anchor as PivotAnchor)) {
      base.pp.anchor = pp.anchor as PivotAnchor;
    }
    if (pp.levels && typeof pp.levels === "object") {
      const lv = pp.levels as Record<string, unknown>;
      for (const k of PIVOT_LEVEL_KEYS) {
        if (typeof lv[k] === "boolean") {
          base.pp.levels[k] = lv[k];
        }
      }
    }
    if (typeof pp.autoRevealExtended === "boolean") {
      base.pp.autoRevealExtended = pp.autoRevealExtended;
    }
    if (typeof pp.showHistory === "boolean") base.pp.showHistory = pp.showHistory;
    base.pp.maxHistory = clampInt(pp.maxHistory, 1, 60, base.pp.maxHistory);
    if (typeof pp.showDividers === "boolean") base.pp.showDividers = pp.showDividers;
    if (typeof pp.showLabels === "boolean") base.pp.showLabels = pp.showLabels;
    if (typeof pp.showPrices === "boolean") base.pp.showPrices = pp.showPrices;
    if (VALID_LINE_STYLES.includes(pp.lineStyle as IndicatorLineStyle)) {
      base.pp.lineStyle = pp.lineStyle as IndicatorLineStyle;
    }
    base.pp.lineWidth = clampFloat(pp.lineWidth, 1, 2, 0.5, base.pp.lineWidth);
  }

  if (obj.ob && typeof obj.ob === "object") {
    const ob = obj.ob as Record<string, unknown>;
    base.ob.swingLen = ob.swingLen === 0 ? 0 : clampInt(ob.swingLen, 3, 20, base.ob.swingLen);
    base.ob.maxCount = clampInt(ob.maxCount, 4, 40, base.ob.maxCount);
    if (typeof ob.showOb === "boolean") base.ob.showOb = ob.showOb;
    if (typeof ob.showBreaker === "boolean") base.ob.showBreaker = ob.showBreaker;
    if (typeof ob.showFvg === "boolean") base.ob.showFvg = ob.showFvg;
    if (typeof ob.showMidline === "boolean") base.ob.showMidline = ob.showMidline;
  }

  if (obj.liq && typeof obj.liq === "object") {
    const liq = obj.liq as Record<string, unknown>;
    base.liq.swingLen = liq.swingLen === 0 ? 0 : clampInt(liq.swingLen, 3, 15, base.liq.swingLen);
    base.liq.maxPoolsPerSide = clampInt(liq.maxPoolsPerSide, 2, 12, base.liq.maxPoolsPerSide);
    base.liq.maxSweptEvents = clampInt(liq.maxSweptEvents, 1, 12, base.liq.maxSweptEvents);
    if (typeof liq.showBsl === "boolean") base.liq.showBsl = liq.showBsl;
    if (typeof liq.showSsl === "boolean") base.liq.showSsl = liq.showSsl;
    if (typeof liq.showLiveSweeps === "boolean") base.liq.showLiveSweeps = liq.showLiveSweeps;
    if (typeof liq.showSweptTrails === "boolean") base.liq.showSweptTrails = liq.showSweptTrails;
  }

  if (obj.kz && typeof obj.kz === "object") {
    const kz = obj.kz as Record<string, unknown>;
    base.kz.maxSessions = clampInt(kz.maxSessions, 20, 300, base.kz.maxSessions);
    if (typeof kz.showAsia === "boolean") base.kz.showAsia = kz.showAsia;
    if (typeof kz.showLondon === "boolean") base.kz.showLondon = kz.showLondon;
    if (typeof kz.showNy === "boolean") base.kz.showNy = kz.showNy;
    if (typeof kz.showMidline === "boolean") base.kz.showMidline = kz.showMidline;
    if (kz.displayMode === "box" || kz.displayMode === "ribbon") {
      base.kz.displayMode = kz.displayMode;
    }
  }

  if (obj.structure && typeof obj.structure === "object") {
    const st = obj.structure as Record<string, unknown>;
    base.structure.swingLen =
      st.swingLen === 0 ? 0 : clampInt(st.swingLen, 3, 20, base.structure.swingLen);
    base.structure.maxEvents = clampInt(st.maxEvents, 4, 20, base.structure.maxEvents);
    if (typeof st.showBos === "boolean") base.structure.showBos = st.showBos;
    if (typeof st.showChoch === "boolean") base.structure.showChoch = st.showChoch;
    if (typeof st.showMss === "boolean") base.structure.showMss = st.showMss;
    if (typeof st.showEq50 === "boolean") base.structure.showEq50 = st.showEq50;
  }

  if (obj.htf && typeof obj.htf === "object") {
    const htf = obj.htf as Record<string, unknown>;
    if (typeof htf.showPdhPdl === "boolean") base.htf.showPdhPdl = htf.showPdhPdl;
    if (typeof htf.show2d === "boolean") base.htf.show2d = htf.show2d;
    if (typeof htf.showPwhPwl === "boolean") base.htf.showPwhPwl = htf.showPwhPwl;
    if (typeof htf.showLabels === "boolean") base.htf.showLabels = htf.showLabels;
    if (VALID_LINE_STYLES.includes(htf.lineStyle as IndicatorLineStyle)) {
      base.htf.lineStyle = htf.lineStyle as IndicatorLineStyle;
    }
  }

  if (obj.orb_fvg && typeof obj.orb_fvg === "object") {
    const orb = obj.orb_fvg as Record<string, unknown>;
    if (typeof orb.showStatsHud === "boolean") base.orb_fvg.showStatsHud = orb.showStatsHud;
  }

  if (obj.mtf_dash && typeof obj.mtf_dash === "object") {
    const mtf = obj.mtf_dash as Record<string, unknown>;
    if (typeof mtf.compactMode === "boolean") base.mtf_dash.compactMode = mtf.compactMode;
  }

  if (obj.breaks && typeof obj.breaks === "object") {
    const br = obj.breaks as Record<string, unknown>;
    if (typeof br.showLabels === "boolean") base.breaks.showLabels = br.showLabels;
    if (typeof br.showHistoricalGaps === "boolean") base.breaks.showHistoricalGaps = br.showHistoricalGaps;
    if (typeof br.showSessionBreaks === "boolean") base.breaks.showSessionBreaks = br.showSessionBreaks;
    if (typeof br.showLiveHalt === "boolean") base.breaks.showLiveHalt = br.showLiveHalt;
  }

  if (obj.forecast && typeof obj.forecast === "object") {
    const fc = obj.forecast as Record<string, unknown>;
    if (VALID_FORECAST_MODES.includes(fc.displayMode as ForecastDisplayMode)) {
      base.forecast.displayMode = fc.displayMode as ForecastDisplayMode;
    }
    base.forecast.horizon = clampInt(fc.horizon, 5, 24, base.forecast.horizon);
    base.forecast.lookback = clampInt(fc.lookback, 200, 1500, base.forecast.lookback);
    base.forecast.confidenceThreshold = clampFloat(
      fc.confidenceThreshold,
      0.52,
      0.72,
      0.01,
      base.forecast.confidenceThreshold,
    );
    if (typeof fc.showStatsHud === "boolean") base.forecast.showStatsHud = fc.showStatsHud;
    if (typeof fc.showSubPane === "boolean") base.forecast.showSubPane = fc.showSubPane;
  }

  return base;
}

export function loadIndicatorParams(): IndicatorParams {
  if (typeof window === "undefined") return cloneDefaults();
  try {
    const raw = window.localStorage.getItem(IND_PARAMS_PREF_KEY);
    if (!raw) return cloneDefaults();
    return sanitizeIndicatorParams(JSON.parse(raw));
  } catch {
    return cloneDefaults();
  }
}

export function saveIndicatorParams(params: IndicatorParams): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(IND_PARAMS_PREF_KEY, JSON.stringify(params));
  } catch {
    /* ignore */
  }
}

export function resetIndicatorParam(
  params: IndicatorParams,
  key: IndicatorKey,
): IndicatorParams {
  if (key === "pp") {
    return {
      ...params,
      pp: {
        ...DEFAULT_INDICATOR_PARAMS.pp,
        levels: { ...DEFAULT_INDICATOR_PARAMS.pp.levels },
      },
    };
  }
  return {
    ...params,
    [key]: { ...DEFAULT_INDICATOR_PARAMS[key] },
  };
}

export function isIndicatorParamModified(
  params: IndicatorParams,
  key: IndicatorKey,
): boolean {
  return JSON.stringify(params[key]) !== JSON.stringify(DEFAULT_INDICATOR_PARAMS[key]);
}

export function loadIndicatorMuted(): IndicatorMutedMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(IND_MUTED_PREF_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as IndicatorMutedMap;
  } catch {
    return {};
  }
}

export function saveIndicatorMuted(muted: IndicatorMutedMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(IND_MUTED_PREF_KEY, JSON.stringify(muted));
  } catch {
    /* ignore */
  }
}

export function applyMutedVisibility(
  indicators: IndicatorVisibility,
  muted: IndicatorMutedMap,
): IndicatorVisibility {
  const next = { ...indicators };
  for (const key of Object.keys(next) as IndicatorKey[]) {
    if (muted[key]) {
      next[key] = false;
    }
  }
  return next;
}

export function formatIndicatorParamSummary(
  key: IndicatorKey,
  params: IndicatorParams,
  isVi: boolean,
): string {
  switch (key) {
    case "sr": {
      const m = params.sr.method === "aio_pattern" ? "AIO" : "Swing";
      const sw = params.sr.swingLength === 0 ? "Auto" : `${params.sr.swingLength}`;
      return `${m} · ${sw} · ${params.sr.maxLevels}`;
    }
    case "ema":
      return params.ema.source === "close"
        ? `${params.ema.period}`
        : `${params.ema.period} · ${params.ema.source.toUpperCase()}`;
    case "vwap": {
      const anc = params.vwap.anchor === "Weekly" ? (isVi ? "Tuần" : "W") : (isVi ? "Ngày" : "D");
      if (!params.vwap.showBands) return anc;
      return params.vwap.showBand2
        ? `${anc} ±${params.vwap.stdevMult}/${params.vwap.stdevMult2}σ`
        : `${anc} ±${params.vwap.stdevMult}σ`;
    }
    case "pp": {
      const methodLabel: Record<PivotMethod, string> = {
        fibonacci: "Fib",
        traditional: "Trad",
        classic: "Classic",
        woodie: "Woodie",
        camarilla: "Cam",
        dm: "DM",
      };
      const ancLabel: Record<PivotAnchor, string> = {
        auto: "Auto",
        daily: "D",
        weekly: "W",
        monthly: "M",
      };
      const enabledCount = PIVOT_LEVEL_KEYS.filter((k) => params.pp.levels[k]).length;
      return enabledCount < PIVOT_LEVEL_KEYS.length
        ? `${methodLabel[params.pp.method]} · ${ancLabel[params.pp.anchor]} · ${enabledCount}/${PIVOT_LEVEL_KEYS.length}`
        : `${methodLabel[params.pp.method]} · ${ancLabel[params.pp.anchor]}`;
    }
    case "ob": {
      const sw = params.ob.swingLen === 0 ? "Auto" : `SW ${params.ob.swingLen}`;
      return `${sw} · ${params.ob.maxCount}`;
    }
    case "liq": {
      const sw = params.liq.swingLen === 0 ? "Auto" : `SW ${params.liq.swingLen}`;
      return `${sw} · ${params.liq.maxPoolsPerSide}`;
    }
    case "kz":
      return `${params.kz.maxSessions} ${isVi ? "phiên" : "sess"}`;
    case "structure": {
      const sw = params.structure.swingLen === 0 ? "Auto" : `SW ${params.structure.swingLen}`;
      return `${sw} · ${params.structure.maxEvents}`;
    }
    case "htf": {
      const tags: string[] = [];
      if (params.htf.showPdhPdl) tags.push("PD");
      if (params.htf.show2d) tags.push("2D");
      if (params.htf.showPwhPwl) tags.push("PW");
      return tags.length > 0 ? tags.join("·") : (isVi ? "Ẩn hết" : "None");
    }
    case "orb_fvg":
      return params.orb_fvg.showStatsHud ? "30m · HUD" : "30m";
    case "mtf_dash":
      return "m1–h4";
    case "breaks":
      return params.breaks.showLabels ? (isVi ? "Nhãn" : "Labels") : (isVi ? "Tối giản" : "Minimal");
    case "forecast": {
      const modeLabel: Record<ForecastDisplayMode, string> = {
        all: isVi ? "Tất cả" : "All",
        trajectory: isVi ? "Quỹ đạo" : "Cone",
        signal_pane: isVi ? "Tín hiệu" : "Signal",
        structure: isVi ? "Cấu trúc" : "Struct",
      };
      return `${modeLabel[params.forecast.displayMode]} · H${params.forecast.horizon}`;
    }
  }
}
