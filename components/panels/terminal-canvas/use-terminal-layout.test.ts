import { describe, expect, it } from "bun:test";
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
      // A collapsed or oversized panel cannot replace the measured card height.
      saveSingleOrderDockPx(34, false);
      saveSingleOrderDockPx(360, false);
      expect(resolveDefaultSingleOrderDockPx(false)).toBe(224);
      expect(resolveDefaultSingleOrderDockPx(true)).toBe(248);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
