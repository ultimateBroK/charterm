"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Tracks a flex chart container's live pixel height so SVG/chart libraries
 * stretch smoothly to fill their frame with zero empty bands.
 */
export function useContainerHeight(
  ref: RefObject<HTMLElement | null>,
  fallbackHeight: number,
  minHeight = 100,
): number {
  const [height, setHeight] = useState<number>(fallbackHeight);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const next = Math.floor(el.getBoundingClientRect().height);
      if (next < minHeight) return;
      setHeight((prev) => (Math.abs(prev - next) >= 2 ? next : prev));
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, minHeight]);

  return height;
}
