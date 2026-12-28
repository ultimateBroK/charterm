import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  resolveDefaultSingleOrderDockPx,
  saveSingleOrderDockPx,
} from "./use-terminal-layout";

describe("single-order dock default height parity", () => {
  it("uses separate sensible defaults for desktop and phone viewports", () => {
    expect(resolveDefaultSingleOrderDockPx(false)).toBe(212);
    expect(resolveDefaultSingleOrderDockPx(true)).toBe(266);
  });

  it("persists and restores single-order height separately for phone and desktop", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    };
    try {
      saveSingleOrderDockPx(224, false);
      saveSingleOrderDockPx(248, true);
      expect(resolveDefaultSingleOrderDockPx(false)).toBe(224);
      expect(resolveDefaultSingleOrderDockPx(true)).toBe(248);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it("applies resolved single-order dock height on phone even after saved layout and skips gliding when stationary", () => {
    const src = readFileSync(
      resolve(process.cwd(), "components/panels/terminal-canvas/use-terminal-layout.ts"),
      "utf8",
    );
    expect(src).toContain("saveSingleOrderDockPx(targetPx, isPhone)");
    expect(src).toContain("(isPhone || !hasUserResizedRef.current) && groupH > defaultDockPx * 2");
    expect(src).toContain("if (targetPx != null && Math.abs(currentPx - targetPx) <= 1)");
    expect(src).not.toContain("? { chart: 64, bottom: 36 }");
    expect(src).not.toContain("parsed.bottom < 34 ? 36");

    const dockSrc = readFileSync(
      resolve(process.cwd(), "components/panels/terminal-canvas/terminal-bottom-dock.tsx"),
      "utf8",
    );
    const ordersTabSrc = readFileSync(
      resolve(process.cwd(), "components/panels/terminal-canvas/bottom-dock/orders-tab.tsx"),
      "utf8",
    );
    expect(dockSrc).toContain("isLockEligible = !isChartMaximized && activeTab === \"positions\" && positions.length > 0");
    expect(dockSrc).toContain('[data-dock-probe="true"]');
    expect(dockSrc).toContain("dockBorderY + headerH + innerH");
    expect(ordersTabSrc).toContain("overscroll-contain scrollbar-thin p-1 sm:p-1.5 overflow-y-auto");
    expect(dockSrc).toContain("lastDeckHeightByCountRef");
    expect(dockSrc).toContain("resolveDefaultSingleOrderDockPx(isPhone)");
    expect(dockSrc).toContain("Math.max(tableTotalH, cachedDeckH)");
  });

  it("keeps dock height consistent when switching between tabs while trades are open", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    };
    try {
      saveSingleOrderDockPx(168, false);
      expect(resolveDefaultSingleOrderDockPx(false)).toBe(168);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }

    const layoutSrc = readFileSync(
      resolve(process.cwd(), "components/panels/terminal-canvas/use-terminal-layout.ts"),
      "utf8",
    );
    const canvasSrc = readFileSync(
      resolve(process.cwd(), "components/panels/terminal-canvas.tsx"),
      "utf8",
    );
    expect(layoutSrc).toContain("preserveHeightOnUnlock?: boolean");
    expect(layoutSrc).toContain("useCachedLockHeight?: boolean");
    expect(layoutSrc).toContain("!options?.preserveHeightOnUnlock");
    expect(layoutSrc).toContain('action === "expand" && lockedTargetPxRef.current');
    expect(canvasSrc).toContain('activeBottomTab !== "positions" ||');
    expect(canvasSrc).toContain("hasAnyOpenTrades,");
    expect(canvasSrc).toContain("useCachedLockHeight: activeBottomTab === \"orders\" && (positions.length > 0 || openOrdersCount > 0)");
  });
});
