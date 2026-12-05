/**
 * Coordinated GPU compositor layout-glide notifications for AuroraChart.
 * Panels animating flex width or height (Cockpit, Bottom Dock, Pinned Nav Bay)
 * notify AuroraChart upfront so its ResizeObserver uses pure GPU transforms at
 * native monitor refresh rates (120Hz–240Hz+) instead of redrawing WebGL/Canvas 2D mid-flight.
 */

export type ChartLayoutGlideDetail = {
  axis: "x" | "y" | "xy";
  deltaPx: number;
  deltaW?: number;
  durationMs: number;
  mode?: "resize-track" | "compositor" | "live-resize" | "snap-crisp";
  targetW?: number;
  targetH?: number;
};

export const CHART_LAYOUT_GLIDE_EVENT = "charterm:chart-layout-glide";
export const CHART_LAYOUT_GLIDE_PLAY_EVENT = "charterm:chart-layout-glide-play";
export const CHART_LAYOUT_GLIDE_END_EVENT = "charterm:chart-layout-glide-end";

export function notifyChartLayoutGlide(detail: ChartLayoutGlideDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ChartLayoutGlideDetail>(CHART_LAYOUT_GLIDE_EVENT, { detail }));
}

export function notifyChartLayoutGlidePlay(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CHART_LAYOUT_GLIDE_PLAY_EVENT));
}

export function notifyChartLayoutGlideEnd(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CHART_LAYOUT_GLIDE_END_EVENT));
}

/**
 * Projects a chart's price range from `fromPlotH` to `toPlotH` while keeping the top edge
 * (`max` on linear/log, `min` when inverted) anchored so every visible candle stays at the
 * exact same screen Y pixel when height grows or shrinks at the bottom edge.
 */
export function projectPriceRangeForHeight<
  T extends { min: number; max: number; isLog?: boolean; inverted?: boolean },
>(range: T, fromPlotH: number, toPlotH: number): T {
  if (fromPlotH <= 10 || toPlotH <= 10 || Math.abs(toPlotH - fromPlotH) < 0.5) {
    return range;
  }
  const ratio = toPlotH / fromPlotH;
  if (range.isLog && range.min > 0 && range.max > 0) {
    const logMin = Math.log(range.min);
    const logMax = Math.log(range.max);
    const logSpan = logMax - logMin;
    if (range.inverted) {
      return { ...range, max: Math.exp(logMin + logSpan * ratio) };
    }
    return { ...range, min: Math.exp(logMax - logSpan * ratio) };
  }
  const span = range.max - range.min;
  if (range.inverted) {
    return { ...range, max: range.min + span * ratio };
  }
  return { ...range, min: range.max - span * ratio };
}
