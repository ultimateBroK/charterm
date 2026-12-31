import {
  getAuroraTheme,
  getContrastRatio,
  getHexLuminance,
  normalizeHexColor,
} from "@auroragl/core";
import type { AuroraTheme, SeriesStyle } from "@auroragl/core";
import { normalizeSeriesStyle } from "@auroragl/core";
import {
  COLOR_PALETTES,
  readDomColorPalette,
  type ColorPaletteId,
} from "@/lib/desk/color-palette";

export const CHART_APPEARANCE_PREF_KEY = "desk_chart_appearance_v1";

export type ChartAppearanceTemplateId = "default" | "monochrome_paper" | "custom";

export type UiTextScale = "compact" | "standard" | "large";

export const UI_TEXT_SCALE_CONFIG: Record<
  UiTextScale,
  {
    rootFontPx: number;
    canvasScale: number;
    labelVi: string;
    labelEn: string;
    badge: string;
  }
> = {
  compact: {
    rootFontPx: 16,
    canvasScale: 1.0,
    labelVi: "Nhỏ (Gốc)",
    labelEn: "Compact (100%)",
    badge: "100%",
  },
  standard: {
    rootFontPx: 17,
    canvasScale: 1.09,
    labelVi: "Chuẩn (Rõ nét)",
    labelEn: "Standard (Crisp)",
    badge: "108%",
  },
  large: {
    rootFontPx: 18,
    canvasScale: 1.18,
    labelVi: "Lớn (Dễ đọc)",
    labelEn: "Large (115%)",
    badge: "115%",
  },
};

export function normalizeUiTextScale(raw?: unknown): UiTextScale {
  if (raw === "compact" || raw === "standard" || raw === "large") return raw;
  return "standard";
}

export type ChartAppearanceConfig = {
  template: ChartAppearanceTemplateId;
  seriesStyle?: SeriesStyle;
  showGrid: boolean;
  /** Session/day breaks, weekends & holiday dividers (chart setting, not an indicator) */
  showMarketBreaks?: boolean;
  showMarketBreakLabels?: boolean;
  textScale?: UiTextScale;
  /** null = follow app light/dark theme */
  background: string | null;
  bullColor: string | null;
  bearColor: string | null;
  /** null = no outline border (borderWidth = 0) */
  bullBorderColor: string | null;
  bearBorderColor: string | null;
  bullWickColor: string | null;
  bearWickColor: string | null;
};

export const DEFAULT_CHART_APPEARANCE: ChartAppearanceConfig = {
  template: "default",
  seriesStyle: "candles",
  showGrid: true,
  showMarketBreaks: true,
  showMarketBreakLabels: true,
  textScale: "standard",
  background: null,
  bullColor: null,
  bearColor: null,
  bullBorderColor: null,
  bearBorderColor: null,
  bullWickColor: null,
  bearWickColor: null,
};

export type ChartAppearanceTemplateMeta = {
  id: "default" | "monochrome_paper";
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  config: ChartAppearanceConfig;
};

export const CHART_APPEARANCE_TEMPLATES: Record<
  "default" | "monochrome_paper",
  ChartAppearanceTemplateMeta
> = {
  default: {
    id: "default",
    labelVi: "Mặc định",
    labelEn: "Default",
    descVi: "Nến xanh và đỏ trên nền của ứng dụng",
    descEn: "Green and red candles on the app background",
    config: { ...DEFAULT_CHART_APPEARANCE },
  },
  monochrome_paper: {
    id: "monochrome_paper",
    labelVi: "Đen trắng",
    labelEn: "Monochrome",
    descVi: "Nền trắng, nến tăng rỗng và nến giảm đen",
    descEn: "White background with hollow up candles and black down candles",
    config: {
      template: "monochrome_paper",
      showGrid: true,
      background: "#ffffff",
      bullColor: "#ffffff",
      bearColor: "#111111",
      bullBorderColor: "#111111",
      bearBorderColor: "#111111",
      bullWickColor: "#111111",
      bearWickColor: "#111111",
    },
  },
};

function sameColor(a: string | null, b: string | null): boolean {
  const normA = a == null ? null : normalizeHexColor(a);
  const normB = b == null ? null : normalizeHexColor(b);
  return normA === normB;
}

export function detectChartAppearanceTemplate(
  config: ChartAppearanceConfig,
): ChartAppearanceTemplateId {
  for (const id of ["default", "monochrome_paper"] as const) {
    const t = CHART_APPEARANCE_TEMPLATES[id].config;
    if (
      sameColor(config.background, t.background) &&
      sameColor(config.bullColor, t.bullColor) &&
      sameColor(config.bearColor, t.bearColor) &&
      sameColor(config.bullBorderColor, t.bullBorderColor) &&
      sameColor(config.bearBorderColor, t.bearBorderColor) &&
      sameColor(config.bullWickColor, t.bullWickColor) &&
      sameColor(config.bearWickColor, t.bearWickColor)
    ) {
      return id;
    }
  }
  return "custom";
}

export function applyChartAppearanceTemplate(
  current: ChartAppearanceConfig,
  templateId: "default" | "monochrome_paper",
): ChartAppearanceConfig {
  return {
    ...CHART_APPEARANCE_TEMPLATES[templateId].config,
    seriesStyle: normalizeSeriesStyle(current.seriesStyle),
    showGrid: current.showGrid ?? true,
    showMarketBreaks: current.showMarketBreaks ?? true,
    showMarketBreakLabels: current.showMarketBreakLabels ?? true,
    textScale: normalizeUiTextScale(current.textScale),
  };
}

export function resolveChartTheme(
  baseIsDark: boolean,
  appearance?: ChartAppearanceConfig,
  textScaleOverride?: UiTextScale,
  paletteOverride?: ColorPaletteId,
): AuroraTheme {
  const customBg = normalizeHexColor(appearance?.background);
  const effectiveIsDark = customBg ? getHexLuminance(customBg) < 0.5 : baseIsDark;
  const rawBase = getAuroraTheme(effectiveIsDark);
  const activePalette = paletteOverride ?? readDomColorPalette();
  const paletteTokens = effectiveIsDark
    ? COLOR_PALETTES[activePalette].dark
    : COLOR_PALETTES[activePalette].light;
  const base: AuroraTheme = customBg
    ? rawBase
    : {
        ...rawBase,
        bull: paletteTokens.bull,
        bear: paletteTokens.bear,
        bullWick: paletteTokens.bull,
        bearWick: paletteTokens.bear,
        crosshair: effectiveIsDark
          ? activePalette === "emerald_amber"
            ? "rgba(245, 166, 35, 0.45)"
            : activePalette === "emerald_gold_red"
              ? "rgba(230, 184, 48, 0.48)"
              : activePalette === "deep_emerald_red"
                ? "rgba(255, 255, 255, 0.42)"
                : "rgba(242, 176, 65, 0.42)"
          : rawBase.crosshair,
      };

  const background = customBg ?? base.background;
  const bull = normalizeHexColor(appearance?.bullColor) ?? base.bull;
  const bear = normalizeHexColor(appearance?.bearColor) ?? base.bear;
  const bullBorder = normalizeHexColor(appearance?.bullBorderColor) ?? undefined;
  const bearBorder = normalizeHexColor(appearance?.bearBorderColor) ?? undefined;
  const bullWick = normalizeHexColor(appearance?.bullWickColor) ?? bullBorder ?? bull;
  const bearWick = normalizeHexColor(appearance?.bearWickColor) ?? bearBorder ?? bear;
  const borderWidth = bullBorder || bearBorder ? 1.0 : 0.0;

  const livePriceBull =
    getContrastRatio(bull, background) < 2.2
      ? (bullBorder ?? bullWick ?? base.text)
      : bull;
  const livePriceBear =
    getContrastRatio(bear, background) < 2.2
      ? (bearBorder ?? bearWick ?? base.text)
      : bear;

  const lightPaperChrome =
    !effectiveIsDark && customBg
      ? {
          grid: "rgba(15, 23, 42, 0.055)",
          gridCross: "rgba(15, 23, 42, 0.09)",
          border: "rgba(15, 23, 42, 0.12)",
          text: "#131722",
          textMuted: "#475569",
          scaleText: "#131722",
          crosshair: "rgba(15, 23, 42, 0.35)",
        }
      : {};

  return {
    ...base,
    ...lightPaperChrome,
    isDark: effectiveIsDark,
    background,
    scaleBackground: background,
    bull,
    bear,
    bullWick,
    bearWick,
    bullBorder,
    bearBorder,
    borderWidth,
    showGrid: appearance?.showGrid ?? true,
    livePriceBull,
    livePriceBear,
    textScale:
      UI_TEXT_SCALE_CONFIG[
        normalizeUiTextScale(textScaleOverride ?? appearance?.textScale)
      ].canvasScale,
  };
}

function getStorage(): Storage | null {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  if (typeof localStorage !== "undefined") {
    return localStorage;
  }
  return null;
}

export function loadChartAppearancePrefs(): ChartAppearanceConfig {
  const storage = getStorage();
  if (!storage) {
    return { ...DEFAULT_CHART_APPEARANCE };
  }
  try {
    const raw = storage.getItem(CHART_APPEARANCE_PREF_KEY);
    if (!raw) return { ...DEFAULT_CHART_APPEARANCE };
    const parsed = JSON.parse(raw) as Partial<ChartAppearanceConfig>;
    const normalized: ChartAppearanceConfig = {
      template: "default",
      seriesStyle: normalizeSeriesStyle(parsed.seriesStyle),
      showGrid: typeof parsed.showGrid === "boolean" ? parsed.showGrid : true,
      showMarketBreaks:
        typeof parsed.showMarketBreaks === "boolean" ? parsed.showMarketBreaks : true,
      showMarketBreakLabels:
        typeof parsed.showMarketBreakLabels === "boolean"
          ? parsed.showMarketBreakLabels
          : true,
      textScale: normalizeUiTextScale(parsed.textScale),
      background: normalizeHexColor(parsed.background),
      bullColor: normalizeHexColor(parsed.bullColor),
      bearColor: normalizeHexColor(parsed.bearColor),
      bullBorderColor: normalizeHexColor(parsed.bullBorderColor),
      bearBorderColor: normalizeHexColor(parsed.bearBorderColor),
      bullWickColor: normalizeHexColor(parsed.bullWickColor),
      bearWickColor: normalizeHexColor(parsed.bearWickColor),
    };
    normalized.template = detectChartAppearanceTemplate(normalized);
    return normalized;
  } catch {
    return { ...DEFAULT_CHART_APPEARANCE };
  }
}

export function saveChartAppearancePrefs(config: ChartAppearanceConfig): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(CHART_APPEARANCE_PREF_KEY, JSON.stringify(config));
  } catch {
    // Ignore quota errors
  }
}
