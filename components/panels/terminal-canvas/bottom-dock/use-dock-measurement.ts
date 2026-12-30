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
  // Only the persistent reference card sets the default size and shared card height.
  // Live positions, orders, history, table rows and empty states must never resize the dock.
  useEffect(() => {
    if (!onMeasuredDefaultHeightChange || isChartMaximized) return;
    if (activeTab !== "positions") return;
    const header = dockHeaderRef.current;
    const dock = header?.parentElement;
    const body = dockBodyRef.current;
    if (!header || !dock || !body) return;
    const probeWrap = body.querySelector<HTMLElement>('[data-dock-probe="true"]');
    const probeCard = body.querySelector<HTMLElement>('[data-dock-probe-card="true"]') ?? probeWrap;
    if (!probeWrap || !probeCard) return;

    const measure = () => {
      const border = dock.getBoundingClientRect().height - dock.clientHeight;
      const headerHeight = header.getBoundingClientRect().height;
      const contentHeight = probeWrap.getBoundingClientRect().height;
      const cardHeight = probeCard.getBoundingClientRect().height;
      if (cardHeight > 0) {
        dock.style.setProperty("--dock-card-h", `${Math.ceil(cardHeight)}px`);
      }
      if (contentHeight > 0) {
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
    observer.observe(probeWrap);
    return () => observer.disconnect();
  }, [activeTab, hasMountedBody, isChartMaximized, isHeightLocked, onMeasuredDefaultHeightChange, dockHeaderRef, dockBodyRef, orderCount]);
}
