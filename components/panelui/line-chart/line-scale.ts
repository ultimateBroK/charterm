import { scaleLinear } from '@tanstack/charts/scales/linear';

type Cell = string | number | null | undefined;

/** A cell's value, or null for anything that cannot be drawn. */
export function readValue(cell: Cell): number | null {
  return typeof cell === 'number' && Number.isFinite(cell) ? cell : null;
}

/**
 * The value axis for these rows, with one domain across every series so two
 * lines stay comparable. A little headroom keeps a peak off the top edge, a flat
 * series lands mid-plot, and the ends round to numbers worth labelling. Unlike a
 * bar, a line is read by its shape, so zero is not forced in. `extras` are values
 * the axis must also reach, such as a reference line above every point.
 */
export function lineDomain(
  data: readonly Record<string, Cell>[],
  keys: readonly string[],
  ticks: number,
  extras: readonly number[] = []
): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const row of data) {
    for (const key of keys) {
      const value = readValue(row[key]);
      if (value === null) continue;
      if (value < min) min = value;
      if (value > max) max = value;
    }
  }
  for (const value of extras) {
    if (!Number.isFinite(value)) continue;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (min === Infinity) return [0, 1];
  const span = min === max ? Math.abs(min) || 1 : max - min;
  const pad = span * 0.1;
  const rawLow = min - pad;
  const rawHigh = max + pad;
  // Keep single-sided series anchored cleanly at 0 instead of snapping to -50k / +50k.
  const lowBound = min >= 0 && min !== max ? Math.max(0, rawLow) : rawLow;
  const highBound = max <= 0 && min !== max ? Math.min(0, rawHigh) : rawHigh;
  const [low, high] = scaleLinear([lowBound, highBound], [0, 1]).nice(ticks).domain();
  return [low, high];
}

/** Which rows get an x label: evenly spaced, with both ends kept. */
export function tickIndexes(rows: number, ticks: number): number[] {
  const count = Math.min(Math.max(1, Math.floor(ticks)), rows);
  const step = count > 1 ? (rows - 1) / (count - 1) : 0;
  return Array.from({ length: count }, (_unused, index) => Math.round(index * step));
}
