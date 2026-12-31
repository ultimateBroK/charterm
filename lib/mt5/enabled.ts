import { useSyncExternalStore } from "react";

export type Mt5TrackingMode = "auto" | "mt5" | "propr";

const PAUSED_FOR_PROPR_KEY = "charterm:mt5-paused-for-propr";

// Unknown during boot. Never probe a broker before the server preference arrives.
let enabled: boolean | null = null;
let syncSeq = 0;
const listeners = new Set<() => void>();

export function setMt5Enabled(next: boolean) {
  if (enabled === next) return;
  enabled = next;
  for (const listener of listeners) listener();
}

export function subscribeMt5Enabled(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const isMt5Enabled = () => enabled === true;
export const mt5PreferenceLoaded = () => enabled !== null;
export const useMt5Enabled = () => useSyncExternalStore(subscribeMt5Enabled, isMt5Enabled, () => false);
export const useMt5PreferenceLoaded = () => useSyncExternalStore(subscribeMt5Enabled, mt5PreferenceLoaded, () => false);

function readPausedForPropr(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(PAUSED_FOR_PROPR_KEY) === "1";
  } catch {
    return false;
  }
}

function writePausedForPropr(paused: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (paused) {
      window.localStorage.setItem(PAUSED_FOR_PROPR_KEY, "1");
    } else {
      window.localStorage.removeItem(PAUSED_FOR_PROPR_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearMt5PausedForPropr(): void {
  writePausedForPropr(false);
}

export function isMt5PausedForPropr(): boolean {
  return readPausedForPropr();
}

/**
 * Pause server-side MT5 MCP polling when switching to Propr mode,
 * and resume it when switching back to MT5/Auto only if this helper paused it.
 * Manual toggles in McpConfigPanel clear the pause flag so user choice always wins.
 */
export async function syncMt5ForTrackingMode(mode: Mt5TrackingMode): Promise<boolean> {
  if (typeof window === "undefined" || typeof fetch === "undefined") {
    return false;
  }

  const shouldPause = mode === "propr";
  if (shouldPause) {
    if (!isMt5Enabled()) {
      return false;
    }
    const seq = ++syncSeq;
    writePausedForPropr(true);
    setMt5Enabled(false);
    try {
      const res = await fetch("/api/mt5/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: false }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { enabled?: boolean };
      if (json.enabled !== false) throw new Error("MT5 disable rejected");
      return true;
    } catch {
      if (seq === syncSeq) {
        writePausedForPropr(false);
        setMt5Enabled(true);
      }
      return false;
    }
  }

  if (!readPausedForPropr()) {
    return false;
  }

  const seq = ++syncSeq;
  writePausedForPropr(false);
  try {
    const res = await fetch("/api/mt5/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: true }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { enabled?: boolean };
    if (json.enabled !== true) throw new Error("MT5 enable rejected");
    if (seq === syncSeq) {
      setMt5Enabled(true);
    }
    return true;
  } catch {
    if (seq === syncSeq) {
      writePausedForPropr(true);
    }
    return false;
  }
}

export function resetMt5EnabledForTest(): void {
  enabled = null;
  syncSeq = 0;
  listeners.clear();
  writePausedForPropr(false);
}
