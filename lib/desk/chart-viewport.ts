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

export function isPhoneLayoutViewport(width: number, height: number): boolean {
  return width <= DOCK_SPLIT_MAX_WIDTH || height <= SHORT_PLOT_MAX_HEIGHT;
}

/** Collapsed blotter thickness. 44px is the thumb target. A mouse desk stays at 32px. */
export function dockStripPx(width: number, height: number, coarsePointer: boolean): number {
  if (coarsePointer || isPhoneLayoutViewport(width, height)) return 44;
  return 32;
}

/** The plot keeps the majority of a short or narrow group. */
export function chartPanelMinSize(width: number, height: number): "58%" | "40%" {
  return isPhoneLayoutViewport(width, height) ? "58%" : "40%";
}
