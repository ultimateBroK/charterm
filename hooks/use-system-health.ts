"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  collectSyncDeviceSnapshot,
  createEmptyDeviceSnapshot,
  probeAsyncDeviceCapabilities,
} from "@/lib/system/device-info";
import type {
  DeviceSnapshot,
  HealthHistoryPoint,
  SystemHealthResponse,
} from "@/lib/system/types";

const MAX_HISTORY_POINTS = 30;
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

/** Polls /api/system/health, tracks 30 history samples, probes device APIs, and measures FPS. */
export function useSystemHealth(pollIntervalMs: number): UseSystemHealthResult {
  const [device, setDevice] = useState<DeviceSnapshot>(createEmptyDeviceSnapshot);
  const [history, setHistory] = useState<HealthHistoryPoint[]>([]);
  const [fps, setFps] = useState<number>(60);
  const [frameTimeMs, setFrameTimeMs] = useState<number>(16.7);
  const [apiLatencyMs, setApiLatencyMs] = useState<number | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  const fpsRef = useRef<number>(60);
  const latencyRef = useRef<number>(0);
  const lastCollectedAtRef = useRef<string | null>(null);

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
      latencyRef.current = elapsed;
      setApiLatencyMs(elapsed);
      setLastUpdatedAt(Date.now());
      return data;
    },
    staleTime: 0,
    refetchInterval: pollIntervalMs > 0 ? pollIntervalMs : false,
    refetchIntervalInBackground: false,
  });

  const health = query.data ?? null;

  useEffect(() => {
    if (!health || health.collectedAt === lastCollectedAtRef.current) {
      return;
    }
    lastCollectedAtRef.current = health.collectedAt;

    const point: HealthHistoryPoint = {
      tsLabel: formatHistoryTimestamp(health.collectedAt),
      cpuPct: Number(health.cpu.breakdown.usagePct.toFixed(1)),
      userPct: Number(health.cpu.breakdown.userPct.toFixed(1)),
      systemPct: Number(health.cpu.breakdown.systemPct.toFixed(1)),
      iowaitPct: Number(health.cpu.breakdown.iowaitPct.toFixed(1)),
      ramPct: Number(health.memory.usedPct.toFixed(1)),
      fps: fpsRef.current,
      latencyMs: latencyRef.current,
    };

    setHistory((prev) => {
      const next = [...prev, point];
      return next.length > MAX_HISTORY_POINTS
        ? next.slice(next.length - MAX_HISTORY_POINTS)
        : next;
    });
  }, [health]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let cancelled = false;
    const refreshDevice = () => {
      const syncSnap = collectSyncDeviceSnapshot();
      setDevice((prev) => ({
        ...syncSnap,
        storage: prev.storage,
        battery: prev.battery,
      }));
      void probeAsyncDeviceCapabilities(syncSnap).then((enriched) => {
        if (!cancelled) {
          setDevice(enriched);
        }
      });
    };

    refreshDevice();
    window.addEventListener("resize", refreshDevice, { passive: true });
    window.addEventListener("online", refreshDevice);
    window.addEventListener("offline", refreshDevice);

    return () => {
      cancelled = true;
      window.removeEventListener("resize", refreshDevice);
      window.removeEventListener("online", refreshDevice);
      window.removeEventListener("offline", refreshDevice);
    };
  }, []);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof document === "undefined" ||
      typeof window.requestAnimationFrame !== "function"
    ) {
      return;
    }

    let rafId = 0;
    let frames = 0;
    let windowStart = performance.now();

    const stopLoop = () => {
      if (rafId !== 0) {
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
      if (document.hidden || rafId !== 0) return;
      frames = 0;
      windowStart = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stopLoop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const refetch = useCallback(() => {
    void query.refetch();
  }, [query]);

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
