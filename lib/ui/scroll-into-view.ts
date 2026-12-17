export type ScrollAxis = "horizontal" | "vertical" | "both";
export type ScrollAlign = "center" | "nearest";

export interface ComputeScrollOffsetInput {
  /** Offset of the child's leading edge inside the scrollable content (px). */
  itemOffset: number;
  /** Size of the child along the target axis (px). */
  itemSize: number;
  /** Current scroll offset of the container (px). */
  containerScroll: number;
  /** Visible viewport size of the container along the target axis (px). */
  containerSize: number;
  /** Total scrollable content size of the container along the target axis (px). */
  scrollExtent: number;
  /** Positioning mode inside the visible container viewport. */
  align: ScrollAlign;
  /** Extra inner buffer (px) used in `nearest` mode so items clear fade masks/edges. */
  edgePadding?: number;
}

export interface ScrollChildIntoContainerOptions {
  /** Axis (or axes) along which to scroll `container`. Default `"horizontal"`. */
  axis?: ScrollAxis;
  /** Whether to center the item or nudge it just inside view. Default `"center"`. */
  align?: ScrollAlign;
  /** Native scroll behavior. Overridden to `"auto"` when reduced motion is active. Default `"smooth"`. */
  behavior?: ScrollBehavior;
  /** Inner margin (px) cleared around the target item in `"nearest"` mode. Default `0`. */
  edgePadding?: number;
}

/**
 * Computes the clamped scroll offset (`scrollLeft` or `scrollTop`) needed to
 * bring an item cleanly into view inside a single scroll container.
 */
export function computeScrollOffset({
  itemOffset,
  itemSize,
  containerScroll,
  containerSize,
  scrollExtent,
  align,
  edgePadding = 0,
}: ComputeScrollOffsetInput): number {
  const maxScroll = Math.max(0, scrollExtent - containerSize);
  if (maxScroll <= 1 || containerSize <= 0) {
    return containerScroll;
  }

  let target = containerScroll;
  if (align === "center") {
    target = itemOffset - (containerSize - itemSize) / 2;
  } else {
    const safePadding = Math.min(
      Math.max(0, edgePadding),
      Math.max(0, (containerSize - itemSize) / 2),
    );
    const visibleStart = containerScroll + safePadding;
    const visibleEnd = containerScroll + containerSize - safePadding;
    const itemEnd = itemOffset + itemSize;

    if (itemOffset < visibleStart) {
      target = itemOffset - safePadding;
    } else if (itemEnd > visibleEnd) {
      target = itemEnd - containerSize + safePadding;
    }
  }

  if (target <= 1) return 0;
  // Snap to full scrollExtent so fractional-DPR browsers clear trailing overflow flags.
  if (target >= maxScroll - 1) return scrollExtent;
  return Math.max(0, Math.min(maxScroll, target));
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Scrolls `container` directly (never scrolling ancestor/page viewports) so
 * `child` is cleanly visible along the requested axis. Returns `true` if a
 * scroll change was issued.
 */
export function scrollChildIntoContainer(
  container: HTMLElement | null | undefined,
  child: HTMLElement | null | undefined,
  options: ScrollChildIntoContainerOptions = {},
): boolean {
  if (typeof window === "undefined" || !container || !child) {
    return false;
  }
  if (container !== child && !container.contains(child)) {
    return false;
  }

  const {
    axis = "horizontal",
    align = "center",
    behavior = "smooth",
    edgePadding = 0,
  } = options;

  const containerRect = container.getBoundingClientRect();
  const childRect = child.getBoundingClientRect();

  const shouldScrollX = axis === "horizontal" || axis === "both";
  const shouldScrollY = axis === "vertical" || axis === "both";

  let nextLeft = container.scrollLeft;
  let nextTop = container.scrollTop;
  let changed = false;

  if (shouldScrollX) {
    const scaleX =
      container.clientWidth > 0 && containerRect.width > 0
        ? containerRect.width / container.clientWidth
        : 1;
    const itemSize = childRect.width / scaleX;
    const itemOffset = container.scrollLeft + (childRect.left - containerRect.left) / scaleX;
    const computed = computeScrollOffset({
      itemOffset,
      itemSize,
      containerScroll: container.scrollLeft,
      containerSize: container.clientWidth,
      scrollExtent: container.scrollWidth,
      align,
      edgePadding,
    });
    if (Math.abs(computed - container.scrollLeft) > 1) {
      nextLeft = computed;
      changed = true;
    }
  }

  if (shouldScrollY) {
    const scaleY =
      container.clientHeight > 0 && containerRect.height > 0
        ? containerRect.height / container.clientHeight
        : 1;
    const itemSize = childRect.height / scaleY;
    const itemOffset = container.scrollTop + (childRect.top - containerRect.top) / scaleY;
    const computed = computeScrollOffset({
      itemOffset,
      itemSize,
      containerScroll: container.scrollTop,
      containerSize: container.clientHeight,
      scrollExtent: container.scrollHeight,
      align,
      edgePadding,
    });
    if (Math.abs(computed - container.scrollTop) > 1) {
      nextTop = computed;
      changed = true;
    }
  }

  if (!changed) return false;

  const effectiveBehavior: ScrollBehavior = prefersReducedMotion() ? "auto" : behavior;
  if (typeof container.scrollTo === "function") {
    container.scrollTo({
      left: shouldScrollX ? nextLeft : container.scrollLeft,
      top: shouldScrollY ? nextTop : container.scrollTop,
      behavior: effectiveBehavior,
    });
  } else {
    if (shouldScrollX) container.scrollLeft = nextLeft;
    if (shouldScrollY) container.scrollTop = nextTop;
  }

  return true;
}
