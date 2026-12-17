"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  collectSyncDeviceSnapshot,
  createEmptyDeviceSnapshot,
  probeAsyncDeviceCapabilities,
  readViewportMetrics,
  type ViewportMetrics,
} from "@/lib/system/device-info";
import type {
  DeviceSnapshot,
  HealthHistoryPoint,
  SystemHealthResponse,
} from "@/lib/system/types";

export const MAX_HISTORY_POINTS = 30;
const RESIZE_DEBOUNCE_MS = 150;
const HEALTH_QUERY_KEY = ["/api/system/health"] as const;

export interface UseSystemHealthResult {
  health: SystemHealthResponse | null;
  device: DeviceSnapshot;
  history: HealthHistoryPoint[];
  fps: number;
  frameTimeMs: number;
  apiLatencyMs: number | null;
  loading: boolean;
  fetching: boolean;
  error: string | null;
  lastUpdatedAt: number | null;
  refetch: () => void;
}

function formatHistoryTimestamp(iso: string): string {
  const parsed = Date.parse(iso);
  const date = Number.isFinite(parsed) ? new Date(parsed) : new Date();
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** Builds a bounded-precision timeline sample from a SystemHealthResponse payload. */
export function buildHistoryPoint(
  health: SystemHealthResponse,
  fps: number,
  latencyMs: number,
): HealthHistoryPoint {
  return {
    collectedAt: health.collectedAt,
    tsLabel: formatHistoryTimestamp(health.collectedAt),
    cpuPct: Number(health.cpu.breakdown.usagePct.toFixed(1)),
    userPct: Number(health.cpu.breakdown.userPct.toFixed(1)),
    systemPct: Number(health.cpu.breakdown.systemPct.toFixed(1)),
    iowaitPct: Number(health.cpu.breakdown.iowaitPct.toFixed(1)),
    ramPct: Number(health.memory.usedPct.toFixed(1)),
    fps,
    latencyMs,
  };
}

/** Appends a timeline sample while deduplicating identical collectedAt values and capping buffer length. */
export function appendHistoryPoint(
  prev: HealthHistoryPoint[],
  point: HealthHistoryPoint,
  maxPoints = MAX_HISTORY_POINTS,
): HealthHistoryPoint[] {
  if (
    point.collectedAt &&
    prev.some((entry) => entry.collectedAt === point.collectedAt)
  ) {
    return prev;
  }
  const next = [...prev, point];
  return next.length > maxPoints ? next.slice(next.length - maxPoints) : next;
}

/** Merges updated viewport/screen/DPR metrics into prev without touching WebGL2 or async fields. */
export function mergeViewportMetrics(
  prev: DeviceSnapshot,
  metrics: ViewportMetrics,
): DeviceSnapshot {
  return {
    ...prev,
    viewport: metrics.viewport,
    screen: metrics.screen,
    devicePixelRatio: metrics.devicePixelRatio,
  };
}

/** Merges async StorageManager, Battery, and JS Heap probes into prev without overwriting newer viewport metrics. */
export function mergeAsyncCapabilities(
  prev: DeviceSnapshot,
  enriched: Pick<DeviceSnapshot, "storage" | "battery" | "jsHeap">,
): DeviceSnapshot {
  return {
    ...prev,
    storage: enriched.storage,
    battery: enriched.battery,
    jsHeap: enriched.jsHeap,
  };
}

/** Returns polling interval in ms or false when polling is paused or document is hidden. */
export function shouldPollHealth(
  pollIntervalMs: number,
  hidden = false,
): number | false {
  if (hidden || !Number.isFinite(pollIntervalMs) || pollIntervalMs <= 0) {
    return false;
  }
  return pollIntervalMs;
}

export interface DeviceListenerTarget {
  addEventListener: (
    type: string,
    listener: () => void,
    options?: AddEventListenerOptions | boolean,
  ) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export interface AttachDeviceListenersOptions {
  target: DeviceListenerTarget;
  asyncProbeSeqRef: { current: number };
  setDevice: Dispatch<SetStateAction<DeviceSnapshot>>;
  collectSync?: () => DeviceSnapshot;
  readViewport?: () => ViewportMetrics;
  probeAsync?: (current: DeviceSnapshot) => Promise<DeviceSnapshot>;
  resizeDebounceMs?: number;
}

/** Attaches debounced resize + online/offline listeners with monotonic async probe guarding. */
export function attachDeviceTelemetryListeners({
  target,
  asyncProbeSeqRef,
  setDevice,
  collectSync = collectSyncDeviceSnapshot,
  readViewport = readViewportMetrics,
  probeAsync = probeAsyncDeviceCapabilities,
  resizeDebounceMs = RESIZE_DEBOUNCE_MS,
}: AttachDeviceListenersOptions): () => void {
  let cancelled = false;
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;

  const refreshFullDevice = () => {
    const seq = ++asyncProbeSeqRef.current;
    const syncSnap = collectSync();
    setDevice((prev) => ({
      ...syncSnap,
      storage: prev.storage,
      battery: prev.battery,
    }));
    void probeAsync(syncSnap).then((enriched) => {
      if (!cancelled && seq === asyncProbeSeqRef.current) {
        setDevice((prev) => mergeAsyncCapabilities(prev, enriched));
      }
    });
  };

  const handleResize = () => {
    if (resizeTimer !== null) {
      clearTimeout(resizeTimer);
    }
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      if (cancelled) return;
      const metrics = readViewport();
      setDevice((prev) => mergeViewportMetrics(prev, metrics));
    }, resizeDebounceMs);
  };

  refreshFullDevice();
  target.addEventListener("resize", handleResize, { passive: true });
  target.addEventListener("online", refreshFullDevice);
  target.addEventListener("offline", refreshFullDevice);

  return () => {
    cancelled = true;
    asyncProbeSeqRef.current += 1;
    if (resizeTimer !== null) {
      clearTimeout(resizeTimer);
    }
    target.removeEventListener("resize", handleResize);
    target.removeEventListener("online", refreshFullDevice);
    target.removeEventListener("offline", refreshFullDevice);
  };
}

/** Polls /api/system/health, tracks 30 history samples, probes device APIs, and measures FPS. */
export function useSystemHealth(pollIntervalMs: number): UseSystemHealthResult {
  const [device, setDevice] = useState<DeviceSnapshot>(createEmptyDeviceSnapshot);
  const [history, setHistory] = useState<HealthHistoryPoint[]>([]);
  const [fps, setFps] = useState<number>(60);
  const [frameTimeMs, setFrameTimeMs] = useState<number>(16.7);
  const [apiLatencyMs, setApiLatencyMs] = useState<number | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [hidden, setHidden] = useState<boolean>(() =>
    typeof document !== "undefined" ? Boolean(document.hidden) : false,
  );

  const fpsRef = useRef<number>(60);
  const lastCollectedAtRef = useRef<string | null>(null);
  const asyncProbeSeqRef = useRef<number>(0);
  const activeFetchSeqRef = useRef<number>(0);
  const lastHandledFetchSeqRef = useRef<number>(0);
  const pendingFetchMetaRef = useRef<{
    seq: number;
    collectedAt: string;
    latencyMs: number;
  } | null>(null);

  const query = useQuery<SystemHealthResponse, Error>({
    queryKey: HEALTH_QUERY_KEY,
    queryFn: async ({ signal }) => {
      const start = typeof performance !== "undefined" ? performance.now() : 0;
      const res = await fetch("/api/system/health", {
        signal,
        cache: "no-store",
      });
      if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
          const payload = (await res.json()) as { error?: string };
          if (payload?.error) message = payload.error;
        } catch {
          // Ignore invalid JSON error bodies
        }
        throw new Error(message);
      }

      const data = (await res.json()) as SystemHealthResponse;
      const elapsed =
        typeof performance !== "undefined"
          ? Math.max(0, Math.round(performance.now() - start))
          : 0;
      const seq = ++activeFetchSeqRef.current;
      pendingFetchMetaRef.current = {
        seq,
        collectedAt: data.collectedAt,
        latencyMs: elapsed,
      };
      setApiLatencyMs(elapsed);
      setLastUpdatedAt(Date.now());
      return data;
    },
    staleTime: 0,
    refetchInterval: shouldPollHealth(pollIntervalMs, hidden),
    refetchIntervalInBackground: false,
  });

  const health = query.data ?? null;
  const dataUpdatedAt = query.dataUpdatedAt;

  useEffect(() => {
    if (!health || dataUpdatedAt === 0) {
      return;
    }
    const pending = pendingFetchMetaRef.current;
    if (
      !pending ||
      pending.seq === lastHandledFetchSeqRef.current ||
      pending.collectedAt !== health.collectedAt
    ) {
      return;
    }

    lastHandledFetchSeqRef.current = pending.seq;

    if (health.collectedAt === lastCollectedAtRef.current) {
      return;
    }
    lastCollectedAtRef.current = health.collectedAt;

    const point = buildHistoryPoint(health, fpsRef.current, pending.latencyMs);
    setHistory((prev) => appendHistoryPoint(prev, point));
  }, [health, dataUpdatedAt]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    return attachDeviceTelemetryListeners({
      target: window,
      asyncProbeSeqRef,
      setDevice,
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const canAnimate = typeof window.requestAnimationFrame === "function";
    let rafId = 0;
    let frames = 0;
    let windowStart = typeof performance !== "undefined" ? performance.now() : 0;

    const stopLoop = () => {
      if (rafId !== 0 && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      if (document.hidden) {
        stopLoop();
        return;
      }

      frames += 1;
      const elapsed = now - windowStart;
      if (elapsed >= 1000) {
        const nextFps = Math.max(1, Math.round((frames * 1000) / elapsed));
        const nextFrameTime = Number((elapsed / frames).toFixed(1));
        fpsRef.current = nextFps;
        setFps(nextFps);
        setFrameTimeMs(nextFrameTime);
        frames = 0;
        windowStart = now;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!canAnimate || document.hidden || rafId !== 0) return;
      frames = 0;
      windowStart = typeof performance !== "undefined" ? performance.now() : 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      const nextHidden = Boolean(document.hidden);
      setHidden(nextHidden);
      if (nextHidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    setHidden(Boolean(document.hidden));
    startLoop();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stopLoop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const refetch = useCallback(() => {
    void query.refetch();
  }, [query.refetch]);

  return {
    health,
    device,
    history,
    fps,
    frameTimeMs,
    apiLatencyMs,
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error ? query.error.message : null,
    lastUpdatedAt,
    refetch,
  };
}
