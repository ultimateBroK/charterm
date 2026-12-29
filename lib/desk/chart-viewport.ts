/**
 * Chart viewport rules for a price-action desk.
 *
 * Breakpoints sit where the layout stops working, not on a device list:
 * - 639px: the symbol row and the timeframe row no longer share one line,
 *   and 140 candles become wicks too thin to read.
 * - 767px or 520px tall: a 32% blotter plus the command bar leaves the plot
 *   shorter than a usable swing. That viewport keeps its own dock memory
 *   and opens collapsed.
 * - 1280px: the 338px cockpit rail starts leaving a plot wide enough for
 *   structure. Below that the cockpit is a drawer.
 */

export const CHART_PHONE_MAX_WIDTH = 639;
export const CHART_TABLET_MAX_WIDTH = 1279;
export const DOCK_SPLIT_MAX_WIDTH = 767;
export const SHORT_PLOT_MAX_HEIGHT = 520;

export type ChartDensity = "phone" | "tablet" | "desk";

export function chartDensity(width: number): ChartDensity {
  if (width <= CHART_PHONE_MAX_WIDTH) return "phone";
  if (width <= CHART_TABLET_MAX_WIDTH) return "tablet";
  return "desk";
}

/** Candle count that keeps wicks readable. Desk stays on the existing 140. */
export function visibleBarsForWidth(width: number): number {
  const density = chartDensity(width);
  if (density === "phone") return 52;
  if (density === "tablet") return 96;
  return 140;
}

export type RightMarginPreset = "compact" | "balanced" | "wide";

export const DEFAULT_RIGHT_MARGIN_PRESET: RightMarginPreset = "balanced";
export const RIGHT_MARGIN_PREF_KEY = "desk_chart_right_margin_v1";

const RIGHT_MARGIN_TABLE: Record<ChartDensity, Record<RightMarginPreset, number>> = {
  phone: { compact: 8, balanced: 14, wide: 20 },
  tablet: { compact: 14, balanced: 28, wide: 42 },
  desk: { compact: 22, balanced: 44, wide: 68 },
};

/** Right-edge future whitespace (bars) adapted to viewport density and preset. */
export function rightMarginBarsForWidth(
  width: number,
  preset: RightMarginPreset = DEFAULT_RIGHT_MARGIN_PRESET,
): number {
  return RIGHT_MARGIN_TABLE[chartDensity(width)][preset];
}

/**
 * Visible bar span including the right margin. Wide mode expands total span so
 * the right rail stays generous without cramping historical candles.
 */
export function effectiveVisibleBarsForWidth(
  width: number,
  preset: RightMarginPreset = DEFAULT_RIGHT_MARGIN_PRESET,
): number {
  const base = visibleBarsForWidth(width);
  if (preset !== "wide") return base;
  const extra =
    rightMarginBarsForWidth(width, "wide") - rightMarginBarsForWidth(width, "balanced");
  return base + Math.round(extra * 0.8);
}

/**
 * Default visible bar span and right margin for the secondary pane (`pane-1`)
 * in vertical split mode so candles stay crisp inside the narrower pane.
 */
export function secondarySplitViewportForWidth(
  viewportWidth: number,
  splitRatio: number,
  preset: RightMarginPreset = DEFAULT_RIGHT_MARGIN_PRESET,
): { visibleBars: number; extraRightBars: number } {
  const safeRatio = Number.isFinite(splitRatio) ? Math.min(75, Math.max(25, splitRatio)) : 50;
  const paneWidth = Math.max(1, viewportWidth * ((100 - safeRatio) / 100));
  return {
    visibleBars: effectiveVisibleBarsForWidth(paneWidth, preset),
    extraRightBars: rightMarginBarsForWidth(paneWidth, preset),
  };
}

function getViewportStorage(): Storage | null {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  if (typeof localStorage !== "undefined") {
    return localStorage;
  }
  return null;
}

export function loadRightMarginPreset(): RightMarginPreset {
  const storage = getViewportStorage();
  if (!storage) return DEFAULT_RIGHT_MARGIN_PRESET;
  try {
    const raw = storage.getItem(RIGHT_MARGIN_PREF_KEY);
    if (raw === "compact" || raw === "balanced" || raw === "wide") {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_RIGHT_MARGIN_PRESET;
}

export function saveRightMarginPreset(preset: RightMarginPreset): void {
  const storage = getViewportStorage();
  if (!storage) return;
  try {
    storage.setItem(RIGHT_MARGIN_PREF_KEY, preset);
  } catch {
    // Ignore storage write errors
  }
}

export function isPhoneLayoutViewport(width: number, height: number): boolean {
  return width <= DOCK_SPLIT_MAX_WIDTH || height <= SHORT_PLOT_MAX_HEIGHT;
}

/**
 * Collapsed blotter thickness.
 * Phone keeps 32px, desktop mouse uses 34px for clean concentric rounded-xl framing,
 * and large coarse-pointer screens keep the 44px touch target.
 */
export function dockStripPx(
  width: number,
  height: number,
  coarsePointer: boolean,
  rootFontPx = 17,
): number {
  const base = isPhoneLayoutViewport(width, height) ? 38 : coarsePointer ? 44 : 34;
  if (!Number.isFinite(rootFontPx) || rootFontPx <= 17) return base;
  const clamped = Math.min(32, rootFontPx);
  return Math.round(base * (clamped / 17));
}

/**
 * Phone-layout overrides for chart chrome. Unlayered, so they beat the 44px
 * `pointer-coarse` utilities without raising every other control.
 */
export const PHONE_CHROME_H = "desk-phone-h";
export const PHONE_CHROME_SIZE = "desk-phone-sq";
export const PHONE_CHROME_SIZE_SM = "desk-phone-sq-sm";
export const PHONE_CHROME_H_SM = "desk-phone-h-sm";
export const PHONE_CHROME_PAD = "desk-phone-pad";
export const PHONE_CHROME_MIN0 = "desk-phone-min0";
export const PHONE_CHROME_TOOLBAR = "desk-phone-toolbar";

/** Phone lets the bottom dock expand up to 72% (like a trade sheet) while desktop keeps a 40% chart floor. */
export function chartPanelMinSize(width: number, height: number): "28%" | "40%" {
  return isPhoneLayoutViewport(width, height) ? "28%" : "40%";
}
