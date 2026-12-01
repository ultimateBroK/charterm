/**
 * Pure geometry & gesture math for PanelUI ImageViewer.
 * Zero DOM dependencies so every function is deterministic and unit-testable.
 */

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Size {
  x: number;
  y: number;
}

/** How much a rubber-banded overshoot gives. Lower is stiffer. */
export const RUBBER_BAND = 0.55;

/** How far a drag has to travel, counting where it was flung, to close the viewer. */
export const DISMISS_DISTANCE = 110;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export function lerpRect(from: Rect, to: Rect, t: number): Rect {
  return {
    x: lerp(from.x, to.x, t),
    y: lerp(from.y, to.y, t),
    width: lerp(from.width, to.width, t),
    height: lerp(from.height, to.height, t),
  };
}

/**
 * The largest rect with the image's proportions that fits inside the box,
 * centred in it. An image with no known size fills the box.
 */
export function fitContain(image: Size, box: Size): Rect {
  if (image.width <= 0 || image.height <= 0 || box.width <= 0 || box.height <= 0) {
    return { x: 0, y: 0, width: Math.max(0, box.width), height: Math.max(0, box.height) };
  }
  const scale = Math.min(box.width / image.width, box.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return { x: (box.width - width) / 2, y: (box.height - height) / 2, width, height };
}

/** `fitContain` inside a rect that does not start at the origin. */
export function fitWithin(image: Size, box: Rect): Rect {
  const fitted = fitContain(image, box);
  return { ...fitted, x: box.x + fitted.x, y: box.y + fitted.y };
}

/**
 * The smallest size with the image's proportions that covers the frame.
 */
export function coverSize(image: Size, frame: Size): Size {
  if (image.width <= 0 || image.height <= 0 || frame.width <= 0 || frame.height <= 0) {
    return { width: Math.max(0, frame.width), height: Math.max(0, frame.height) };
  }
  const scale = Math.max(frame.width / image.width, frame.height / image.height);
  return { width: image.width * scale, height: image.height * scale };
}

/**
 * How far past its limit a value is allowed to travel, given how far it was
 * pushed. The resistance grows with the push and never quite reaches `dimension`.
 */
export function rubberBand(overshoot: number, dimension: number, coefficient?: number): number {
  if (dimension <= 0) return 0;
  const give = coefficient ?? RUBBER_BAND;
  return (1 - 1 / ((overshoot * give) / dimension + 1)) * dimension;
}

/** Clamps to `[min, max]`, letting the value stretch past either end with resistance. */
export function rubberBandClamp(
  value: number,
  min: number,
  max: number,
  dimension: number,
  coefficient?: number,
): number {
  const clamped = clamp(value, min, max);
  const overshoot = Math.abs(value - clamped);
  if (overshoot === 0) return clamped;
  const sign = value < clamped ? -1 : 1;
  return clamped + sign * rubberBand(overshoot, dimension, coefficient);
}

/**
 * How far a zoomed image may be moved along one axis before its edge comes away
 * from the viewport's. Zero while the scaled image is smaller than the viewport.
 */
export function panBound(fitted: number, scale: number, viewport: number): number {
  return Math.max(0, (fitted * scale - viewport) / 2);
}

/**
 * Valid translation range `[min, max]` along one axis for a fitted frame
 * starting at `fitPos` with size `fitSize`, scaled about its own centre inside
 * `[0, viewportSize]`. Handles asymmetric top/bottom chrome padding cleanly.
 */
export function panRange(
  fitPos: number,
  fitSize: number,
  scale: number,
  viewportSize: number,
): { min: number; max: number } {
  const scaled = fitSize * scale;
  if (scaled <= viewportSize) {
    return { min: 0, max: 0 };
  }
  const center = fitPos + fitSize / 2;
  const half = scaled / 2;
  return {
    min: viewportSize - half - center,
    max: half - center,
  };
}

/**
 * Normalizes WheelEvent deltaY across pixel (0), line (1), and page (2) modes
 * and clamps spikes so trackpad/mouse zoom feels consistent across browsers.
 */
export function normalizeWheelDelta(deltaY: number, deltaMode: number): number {
  const px =
    deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return clamp(px, -240, 240);
}

/**
 * The translation that keeps a point under the cursor/fingers while scale changes.
 * `offset` and `focal` are measured relative to the viewport centre.
 */
export function focalTranslation(
  focal: number,
  offset: number,
  fromScale: number,
  toScale: number,
): number {
  if (fromScale === 0) return focal;
  return focal - offset * (toScale / fromScale);
}

/**
 * The page a released pager settles on. Where it would have coasted to decides
 * it rather than where it was let go, bounded to at most 1 page per flick.
 */
export function snapPage(
  offset: number,
  velocity: number,
  current: number,
  count: number,
  pageWidth: number,
): number {
  if (count <= 1 || pageWidth <= 0) return 0;
  const projected = -(offset + velocity * 0.25) / pageWidth;
  const target = Math.round(projected);
  return clamp(clamp(target, current - 1, current + 1), 0, count - 1);
}

/** What a one-finger/pointer drag on a picture at its fitted size is for. */
export type DragIntent = "undecided" | "page" | "dismiss";

/**
 * Sideways across a gallery turns the page; vertical drags dismiss the viewer.
 */
export function dragIntent(translationX: number, translationY: number, count: number): DragIntent {
  if (translationX === 0 && translationY === 0) return "undecided";
  return count > 1 && Math.abs(translationX) > Math.abs(translationY) ? "page" : "dismiss";
}

/**
 * Whether a released drag closes the viewer, factoring velocity projection.
 */
export function shouldDismiss(translation: number, velocity: number): boolean {
  const projected = translation + velocity * 0.2;
  if (Math.abs(projected) <= DISMISS_DISTANCE) return false;
  return translation === 0 || Math.sign(projected) === Math.sign(translation);
}

/**
 * How much of the backdrop remains opaque while the image is dragged away from centre.
 */
export function dragFade(distance: number, viewport: number): number {
  if (viewport <= 0) return 1;
  return 1 - clamp(Math.abs(distance) / (viewport * 0.4), 0, 1) * 0.85;
}

/** How small the image gets while it is dragged. Never below 0.8 of its size. */
export function dragScale(distance: number, viewport: number): number {
  if (viewport <= 0) return 1;
  return 1 - clamp(Math.abs(distance) / viewport, 0, 1) * 0.2;
}

/** Whether a point lands on a rect that has been scaled about its centre and moved. */
export function hitsRect(
  px: number,
  py: number,
  rect: Rect,
  scale: number,
  tx: number,
  ty: number,
): boolean {
  const cx = rect.x + rect.width / 2 + tx;
  const cy = rect.y + rect.height / 2 + ty;
  return (
    Math.abs(px - cx) <= (rect.width * scale) / 2 &&
    Math.abs(py - cy) <= (rect.height * scale) / 2
  );
}
