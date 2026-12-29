import { useEffect, type RefObject } from "react";
import type { BottomDockTab } from "../terminal-bottom-dock";

interface DockMeasurement {
  dockHeaderRef: RefObject<HTMLElement | null>;
  dockBodyRef: RefObject<HTMLElement | null>;
  activeTab: BottomDockTab;
  hasMountedBody: boolean;
  isChartMaximized: boolean;
  isHeightLocked?: boolean;
  onMeasuredDefaultHeightChange?: (height: number) => void;
  orderCount?: number;
}

export function useDockMeasurement({
  dockHeaderRef, dockBodyRef, activeTab, hasMountedBody, isChartMaximized,
  isHeightLocked, onMeasuredDefaultHeightChange, orderCount,
}: DockMeasurement) {
  // Only the persistent reference card sets the default size. Live positions,
  // table rows and the empty state must never drive the panel or its animation.
  // On the Orders tab when height-locked, lock cleanly to the first order card.
  useEffect(() => {
    if (!onMeasuredDefaultHeightChange || isChartMaximized) return;
    if (activeTab !== "positions" && !(activeTab === "orders" && isHeightLocked)) return;
    const header = dockHeaderRef.current;
    const dock = header?.parentElement;
    const body = dockBodyRef.current;
    if (!header || !dock || !body) return;
    const target =
      activeTab === "positions"
        ? body.querySelector<HTMLElement>('[data-dock-probe="true"]')
        : body.querySelector<HTMLElement>('[data-dock-measure="true"] > article');
    if (!target) return;

    const measure = () => {
      const border = dock.getBoundingClientRect().height - dock.clientHeight;
      const headerHeight = header.getBoundingClientRect().height;
      const rawTargetH = target.getBoundingClientRect().height;
      let padPx = 0;
      if (activeTab === "orders") {
        const scrollWrap = target.parentElement?.parentElement;
        if (scrollWrap && typeof getComputedStyle === "function") {
          const cs = getComputedStyle(scrollWrap);
          padPx = (Number.parseFloat(cs.paddingTop) || 0) + (Number.parseFloat(cs.paddingBottom) || 0);
        } else {
          padPx = 12;
        }
      }
      const contentHeight = rawTargetH + padPx;
      if (rawTargetH > 0) {
        const nextPx = Math.ceil(border + headerHeight + contentHeight);
        onMeasuredDefaultHeightChange(nextPx);
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    // The first observer delivery runs after restoration of the saved split.
    // Watch the content, not the panel that users resize by dragging.
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    observer.observe(target);
    return () => observer.disconnect();
  }, [activeTab, hasMountedBody, isChartMaximized, isHeightLocked, onMeasuredDefaultHeightChange, dockHeaderRef, dockBodyRef, orderCount]);
}
