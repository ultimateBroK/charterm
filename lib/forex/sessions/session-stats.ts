import type { OhlcBar } from "../analyze";
import {
  ALL_WINDOWS,
  activeWindows,
  isInWindow,
  utcMinuteOfDay,
  type SessionWindow,
} from "./definitions";

export type WindowStats = {
  id: string;
  label: string;
  kind: "session" | "killzone";
  high: number;
  low: number;
  range: number;
  rangePct: number;
  open: number;
  close: number;
  changePct: number;
  bars: number;
  startUtc: string;
  endUtc: string;
};

export type SessionAnalysis = {
  nowUtc: string;
  activeSessions: string[];
  activeKillzones: string[];
  sessionStats: WindowStats[];
  killzoneStats: WindowStats[];
  /** Prefer today's (UTC) bars for session stats when possible */
  dayKey: string;
};

function round(n: number, decimals: number) {
  return Number(n.toFixed(decimals));
}

function statsForWindow(
  bars: OhlcBar[],
  win: SessionWindow,
  decimals: number,
): WindowStats | null {
  const filtered = bars.filter((b) => isInWindow(utcMinuteOfDay(b.timestamp), win));
  if (filtered.length === 0) return null;
  const first = filtered[0]!;
  const last = filtered[filtered.length - 1]!;
  const high = Math.max(...filtered.map((b) => b.high));
  const low = Math.min(...filtered.map((b) => b.low));
  const range = high - low;
  const open = first.open;
  const close = last.close;
  const change = close - open;
  return {
    id: win.id,
    label: win.label,
    kind: win.kind,
    high: round(high, decimals),
    low: round(low, decimals),
    range: round(range, decimals),
    rangePct: round(low !== 0 ? (range / low) * 100 : 0, 3),
    open: round(open, decimals),
    close: round(close, decimals),
    changePct: round(open !== 0 ? (change / open) * 100 : 0, 3),
    bars: filtered.length,
    startUtc: new Date(first.timestamp).toISOString(),
    endUtc: new Date(last.timestamp).toISOString(),
  };
}

/**
 * Session + killzone stats.
 * When lastDayOnly: keep the latest UTC day PLUS previous-day bars that fall
 * in overnight wrap windows (e.g. Sydney 21–06 UTC) so H/L is not split.
 */
export function analyzeSessions(
  bars: OhlcBar[],
  options?: {
    decimals?: number;
    now?: number;
    /** If true, focus on latest session day (with overnight prev-day portion) */
    lastDayOnly?: boolean;
    windows?: SessionWindow[];
  },
): SessionAnalysis {
  const decimals = options?.decimals ?? 5;
  const now = options?.now ?? Date.now();
  const lastDayOnly = options?.lastDayOnly ?? true;
  const windows = options?.windows ?? ALL_WINDOWS;

  let work = bars;
  let dayKey = new Date(now).toISOString().slice(0, 10);

  if (bars.length > 0 && lastDayOnly) {
    const lastTs = bars[bars.length - 1]!.timestamp;
    dayKey = new Date(lastTs).toISOString().slice(0, 10);
    const prevDayKey = new Date(lastTs - 24 * 3600_000).toISOString().slice(0, 10);
    const wrapWindows = windows.filter((w) => w.startMin > w.endMin);

    work = bars.filter((b) => {
      const d = new Date(b.timestamp).toISOString().slice(0, 10);
      if (d === dayKey) return true;
      // Previous UTC day: keep minutes that belong to overnight wrap sessions
      if (d === prevDayKey && wrapWindows.length > 0) {
        const m = utcMinuteOfDay(b.timestamp);
        return wrapWindows.some((w) => m >= w.startMin);
      }
      return false;
    });
    // Fallback if filter emptied (sparse): use last ~36h of series
    if (work.length === 0) {
      const cutoff = lastTs - 36 * 3600_000;
      work = bars.filter((b) => b.timestamp >= cutoff);
    }
    if (work.length === 0) work = bars;
  }

  const stats = windows
    .map((w) => statsForWindow(work, w, decimals))
    .filter((s): s is WindowStats => s != null);

  const active = activeWindows(now);
  return {
    nowUtc: new Date(now).toISOString(),
    activeSessions: active.filter((w) => w.kind === "session").map((w) => w.label),
    activeKillzones: active
      .filter((w) => w.kind === "killzone")
      .map((w) => w.label),
    sessionStats: stats.filter((s) => s.kind === "session"),
    killzoneStats: stats.filter((s) => s.kind === "killzone"),
    dayKey,
  };
}
