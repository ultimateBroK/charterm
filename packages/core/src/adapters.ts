/**
 * Framework-agnostic adapters and buses for @auroragl/core.
 * Zero host or framework dependencies.
 */

import { timeToLogical } from "./spatial-math";
import type { ChartDrawing } from "./drawings/types";

export type AuroraLocale = "en" | "vi";

// ---------------------------------------------------------------------------
// 1. Storage Adapter
// ---------------------------------------------------------------------------

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Safe browser localStorage adapter (no-op in SSR or restricted environments). */
export function createBrowserStorageAdapter(): StorageAdapter {
  return {
    getItem(key) {
      if (typeof window === "undefined" || !window.localStorage) return null;
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      if (typeof window === "undefined" || !window.localStorage) return;
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* ignore quota/security errors */
      }
    },
    removeItem(key) {
      if (typeof window === "undefined" || !window.localStorage) return;
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* ignore storage errors */
      }
    },
  };
}

/** In-memory storage adapter for headless tests, Node/Bun, or ephemeral charts. */
export function createMemoryStorageAdapter(initial?: Record<string, string>): StorageAdapter {
  const map = new Map<string, string>(initial ? Object.entries(initial) : undefined);
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

export const defaultBrowserStorage: StorageAdapter = createBrowserStorageAdapter();

// ---------------------------------------------------------------------------
// 2. Crosshair Sync Adapter
// ---------------------------------------------------------------------------

export type CrosshairSyncEvent = {
  sourcePaneId: string;
  time: number | null; // UTC timestamp in seconds, or null if cursor left
  price?: number;
  symbol?: string;
};

export type CrosshairListener = (event: CrosshairSyncEvent) => void;

export interface CrosshairSyncAdapter {
  subscribe(listener: CrosshairListener): () => void;
  emit(event: CrosshairSyncEvent): void;
}

export class CrosshairBus implements CrosshairSyncAdapter {
  private listeners = new Set<CrosshairListener>();

  subscribe(listener: CrosshairListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: CrosshairSyncEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error("[AuroraCrosshairBus] Error in listener:", err);
      }
    });
  }
}

export const auroraCrosshairBus = new CrosshairBus();

// ---------------------------------------------------------------------------
// 2b. Viewport Sync Adapter (Time & Date Range)
// ---------------------------------------------------------------------------

export type ViewportSyncEvent = {
  sourcePaneId: string;
  mode: "time" | "range";
  centerTimeSec: number;
  fromTimeSec: number;
  toTimeSec: number;
};

export type ViewportSyncListener = (event: ViewportSyncEvent) => void;

export interface ViewportSyncAdapter {
  subscribe(listener: ViewportSyncListener): () => void;
  emit(event: ViewportSyncEvent): void;
}

export class ViewportSyncBus implements ViewportSyncAdapter {
  private listeners = new Set<ViewportSyncListener>();

  subscribe(listener: ViewportSyncListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: ViewportSyncEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error("[AuroraViewportBus] Error in listener:", err);
      }
    });
  }
}

export const auroraViewportBus = new ViewportSyncBus();

/**
 * Projects a synced UTC viewport event onto a sibling pane's logical bar indices.
 * Returns null if the event or timeline is non-finite or empty.
 */
export function computeSyncedLogicalRange(params: {
  event: ViewportSyncEvent;
  times: Float64Array | number[];
  currentRange: { from: number; to: number };
  minBars?: number;
}): { from: number; to: number } | null {
  const { event, times, currentRange, minBars = 5 } = params;
  if (times.length === 0) return null;
  if (
    !Number.isFinite(event.centerTimeSec) ||
    !Number.isFinite(event.fromTimeSec) ||
    !Number.isFinite(event.toTimeSec)
  ) {
    return null;
  }

  if (event.mode === "range") {
    let from = timeToLogical(event.fromTimeSec, times);
    let to = timeToLogical(event.toTimeSec, times);
    if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
    if (to < from) {
      const tmp = from;
      from = to;
      to = tmp;
    }
    if (to - from < minBars) {
      const center = (from + to) / 2;
      from = center - minBars / 2;
      to = center + minBars / 2;
    }
    return { from, to };
  }

  const span = Math.max(minBars, currentRange.to - currentRange.from);
  const center = timeToLogical(event.centerTimeSec, times);
  if (!Number.isFinite(center) || !Number.isFinite(span)) return null;
  return { from: center - span / 2, to: center + span / 2 };
}

// ---------------------------------------------------------------------------
// 2c. Drawing Sync Adapter (Live multi-pane drawing sync)
// ---------------------------------------------------------------------------

export type DrawingSyncEvent = {
  sourcePaneId: string;
  storageKey: string;
  drawings: ChartDrawing[];
};

export type DrawingSyncListener = (event: DrawingSyncEvent) => void;

export interface DrawingSyncAdapter {
  subscribe(listener: DrawingSyncListener): () => void;
  emit(event: DrawingSyncEvent): void;
}

export class DrawingSyncBus implements DrawingSyncAdapter {
  private listeners = new Set<DrawingSyncListener>();

  subscribe(listener: DrawingSyncListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: DrawingSyncEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error("[AuroraDrawingBus] Error in listener:", err);
      }
    });
  }
}

export const auroraDrawingBus = new DrawingSyncBus();

// ---------------------------------------------------------------------------
// 3. Countdown Adapter
// ---------------------------------------------------------------------------

export type CountdownTarget = {
  timeframe: string;
  symbol?: string;
  disabled?: boolean;
  ignoreHolidayClosed?: boolean;
  source?: string | null;
};

export type CountdownState = {
  countdownStr: string;
  isClosed: boolean;
};

export type CountdownProvider = (target: CountdownTarget, nowMs?: number) => CountdownState;

const TF_SECONDS: Record<string, number> = {
  m1: 60,
  "1m": 60,
  m3: 180,
  "3m": 180,
  m5: 300,
  "5m": 300,
  m15: 900,
  "15m": 900,
  m30: 1800,
  "30m": 1800,
  h1: 3600,
  "1h": 3600,
  h2: 7200,
  "2h": 7200,
  h4: 14400,
  "4h": 14400,
  h6: 21600,
  "6h": 21600,
  h8: 28800,
  "8h": 28800,
  h12: 43200,
  "12h": 43200,
  d1: 86400,
  "1d": 86400,
  w1: 604800,
  "1w": 604800,
};

function formatCountdownSeconds(remainingSec: number): string {
  const s = Math.max(0, Math.floor(remainingSec));
  if (s >= 3600) {
    const h = String(Math.floor(s / 3600)).padStart(2, "0");
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const sec = String(s % 60).padStart(2, "0");
    return `${h}:${m}:${sec}`;
  }
  const m = String(Math.floor(s / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${m}:${sec}`;
}

/** Pure UTC-aligned fallback countdown when no host market-schedule provider is supplied. */
export const defaultCountdownProvider: CountdownProvider = (target, nowMs = Date.now()) => {
  if (target.disabled) return { countdownStr: "", isClosed: false };
  const tfSec = TF_SECONDS[target.timeframe.trim().toLowerCase()] ?? 60;
  const nowSec = Math.floor(nowMs / 1000);
  const rem = tfSec - (nowSec % tfSec);
  return {
    countdownStr: formatCountdownSeconds(rem === tfSec ? 0 : rem),
    isClosed: false,
  };
};

// ---------------------------------------------------------------------------
// 4. Coordinated GPU Layout Glide Protocol
// ---------------------------------------------------------------------------

export type ChartLayoutGlideDetail = {
  axis: "x" | "y" | "xy";
  deltaPx: number;
  deltaW?: number;
  durationMs: number;
  mode?: "resize-track" | "compositor" | "live-resize" | "snap-crisp";
  targetW?: number;
  targetH?: number;
};

export const AURORA_LAYOUT_GLIDE_EVENT = "aurora:layout-glide";
export const AURORA_LAYOUT_GLIDE_PLAY_EVENT = "aurora:layout-glide-play";
export const AURORA_LAYOUT_GLIDE_END_EVENT = "aurora:layout-glide-end";

export function notifyAuroraLayoutGlide(detail: ChartLayoutGlideDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ChartLayoutGlideDetail>(AURORA_LAYOUT_GLIDE_EVENT, { detail }));
}

export function notifyAuroraLayoutGlidePlay(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AURORA_LAYOUT_GLIDE_PLAY_EVENT));
}

export function notifyAuroraLayoutGlideEnd(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AURORA_LAYOUT_GLIDE_END_EVENT));
}

/**
 * Scales a horizontal layout-glide detail by a split pane's width share (`scaleX`).
 * Leaves `axis: "y"`, `mode: "snap-crisp"`, and invalid/unit ratios untouched.
 */
export function scaleLayoutGlideDetail(
  detail: ChartLayoutGlideDetail,
  scaleX?: number | (() => number),
): ChartLayoutGlideDetail {
  if (detail.mode === "snap-crisp" || detail.axis === "y" || scaleX === undefined) {
    return detail;
  }
  const raw = typeof scaleX === "function" ? scaleX() : scaleX;
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0 || raw >= 1) {
    return detail;
  }
  const s = Math.max(0.05, raw);
  if (detail.axis === "x") {
    return { ...detail, deltaPx: Math.round(detail.deltaPx * s) };
  }
  return {
    ...detail,
    ...(typeof detail.deltaW === "number" ? { deltaW: Math.round(detail.deltaW * s) } : {}),
    ...(typeof detail.targetW === "number" ? { targetW: Math.round(detail.targetW * s) } : {}),
  };
}

/**
 * Projects a chart's price range from `fromPlotH` to `toPlotH` while keeping the top edge
 * (`max` on linear/log, `min` when inverted) anchored so visible candles stay at the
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
