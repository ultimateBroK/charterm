import { describe, expect, it, mock } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  appendHistoryPoint,
  attachDeviceTelemetryListeners,
  buildHistoryPoint,
  MAX_HISTORY_POINTS,
  mergeAsyncCapabilities,
  mergeViewportMetrics,
  shouldPollHealth,
  useSystemHealth,
  type UseSystemHealthResult,
} from "./use-system-health";
import { createEmptyDeviceSnapshot } from "@/lib/system/device-info";
import type {
  DeviceSnapshot,
  HealthHistoryPoint,
  SystemHealthResponse,
} from "@/lib/system/types";

function makeHealth(collectedAt: string, cpuPct = 22.5, ramPct = 40.0): SystemHealthResponse {
  return {
    host: {
      hostname: "test-host",
      osName: "Ubuntu 24.04",
      osPlatform: "linux",
      kernelVersion: "6.8.0",
      arch: "x86_64",
      systemUptimeSecs: 1000,
      serverUptimeSecs: 200,
    },
    cpu: {
      model: "Test CPU",
      physicalCores: 8,
      logicalCores: 16,
      freqMhz: 4000,
      loadAvg1m: 1.0,
      loadAvg5m: 0.9,
      loadAvg15m: 0.8,
      breakdown: {
        usagePct: cpuPct,
        userPct: cpuPct * 0.7,
        systemPct: cpuPct * 0.25,
        iowaitPct: cpuPct * 0.05,
        idlePct: 100 - cpuPct,
      },
      perCorePct: [cpuPct, cpuPct],
    },
    memory: {
      totalBytes: 32 * 1024 ** 3,
      usedBytes: Math.round((ramPct / 100) * 32 * 1024 ** 3),
      availableBytes: Math.round(((100 - ramPct) / 100) * 32 * 1024 ** 3),
      cachedBytes: 2 * 1024 ** 3,
      buffersBytes: 512 * 1024 ** 2,
      usedPct: ramPct,
      swapTotalBytes: 0,
      swapUsedBytes: 0,
      swapPct: 0,
    },
    disks: [],
    databases: {
      mainDbBytes: 1024,
      mainWalBytes: 0,
      candleDbBytes: 2048,
      candleWalBytes: 0,
      totalBytes: 3072,
    },
    thermals: [],
    batteries: [],
    network: [],
    score: 95,
    status: "healthy",
    alerts: [],
    services: {
      mainDb: { ok: true, sizeBytes: 1024 },
      candleDb: { ok: true, totalCandles: 100, seriesCount: 2 },
      forexCache: { entries: 1, maxEntries: 64 },
      mt5: { connected: false, startupResolved: true, activeEndpoint: null },
      proprWs: { connected: false, trackedMarks: 0 },
      tts: { binaryReady: false, cachedClips: 0 },
      julia: { binaryReady: false, modelReady: false, cachedDecisions: 0 },
    },
    collectedAt,
  };
}

function makeDevice(overrides?: Partial<DeviceSnapshot>): DeviceSnapshot {
  return {
    ...createEmptyDeviceSnapshot(),
    browserName: "Chrome",
    osName: "Linux",
    viewport: { width: 1280, height: 720 },
    screen: { width: 1920, height: 1080, availWidth: 1920, availHeight: 1040 },
    devicePixelRatio: 1,
    webgl2: {
      supported: true,
      vendor: "Mesa",
      renderer: "Radeon",
      maxTextureSize: 16384,
    },
    storage: { quotaBytes: 1000, usageBytes: 100, usedPct: 10 },
    battery: { charging: true, levelPct: 80, chargingTimeSecs: 600, dischargingTimeSecs: null },
    jsHeap: { usedBytes: 1000, totalBytes: 2000, limitBytes: 4000 },
    ...overrides,
  };
}

describe("hooks/use-system-health helpers and runtime behavior", () => {
  it("caps history ring buffer at 30 points and deduplicates identical collectedAt samples", () => {
    let buffer: HealthHistoryPoint[] = [];
    for (let i = 0; i < 35; i += 1) {
      const sec = String(i).padStart(2, "0");
      const point = buildHistoryPoint(makeHealth(`2026-12-17T09:00:${sec}.000Z`, 10 + i), 60, 5 + i);
      buffer = appendHistoryPoint(buffer, point);
    }

    expect(buffer).toHaveLength(MAX_HISTORY_POINTS);
    expect(buffer[0]?.collectedAt).toBe("2026-12-17T09:00:05.000Z");
    expect(buffer[buffer.length - 1]?.collectedAt).toBe("2026-12-17T09:00:34.000Z");

    const duplicate = buildHistoryPoint(
      makeHealth("2026-12-17T09:00:34.000Z", 99),
      30,
      999,
    );
    const afterDup = appendHistoryPoint(buffer, duplicate);
    expect(afterDup).toBe(buffer);
    expect(afterDup[afterDup.length - 1]?.cpuPct).toBe(44);
  });

  it("merges resize viewport metrics without disturbing WebGL2 or async device capabilities", () => {
    const prev = makeDevice();
    const next = mergeViewportMetrics(prev, {
      viewport: { width: 1600, height: 900 },
      screen: { width: 2560, height: 1440, availWidth: 2560, availHeight: 1400 },
      devicePixelRatio: 2,
    });

    expect(next.viewport).toEqual({ width: 1600, height: 900 });
    expect(next.screen).toEqual({ width: 2560, height: 1440, availWidth: 2560, availHeight: 1400 });
    expect(next.devicePixelRatio).toBe(2);
    expect(next.webgl2).toEqual(prev.webgl2);
    expect(next.storage).toEqual(prev.storage);
    expect(next.battery).toEqual(prev.battery);
    expect(next.jsHeap).toEqual(prev.jsHeap);
  });

  it("merges async capabilities while preserving newer viewport geometry", () => {
    const prev = makeDevice({
      viewport: { width: 1720, height: 980 },
      devicePixelRatio: 2,
    });
    const next = mergeAsyncCapabilities(prev, {
      storage: { quotaBytes: 5000, usageBytes: 250, usedPct: 5 },
      battery: { charging: false, levelPct: 62, chargingTimeSecs: null, dischargingTimeSecs: 7200 },
      jsHeap: { usedBytes: 2048, totalBytes: 4096, limitBytes: 8192 },
    });

    expect(next.viewport).toEqual({ width: 1720, height: 980 });
    expect(next.devicePixelRatio).toBe(2);
    expect(next.webgl2).toEqual(prev.webgl2);
    expect(next.storage).toEqual({ quotaBytes: 5000, usageBytes: 250, usedPct: 5 });
    expect(next.battery?.levelPct).toBe(62);
    expect(next.jsHeap?.usedBytes).toBe(2048);
  });

  it("debounces resize without re-probing WebGL2 and rejects stale out-of-order async probes", async () => {
    const listeners = new Map<string, Set<() => void>>();
    const target = {
      addEventListener: (type: string, fn: () => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: () => void) => {
        listeners.get(type)?.delete(fn);
      },
    };
    const emit = (type: string) => {
      for (const fn of listeners.get(type) ?? []) fn();
    };

    let deviceState = createEmptyDeviceSnapshot();
    const setDevice: React.Dispatch<React.SetStateAction<DeviceSnapshot>> = (updater) => {
      deviceState = typeof updater === "function" ? updater(deviceState) : updater;
    };

    let syncCalls = 0;
    const collectSync = mock(() => {
      syncCalls += 1;
      return makeDevice({
        online: syncCalls === 1,
        storage: null,
        battery: null,
      });
    });

    let currentWidth = 1280;
    const readViewport = mock(() => ({
      viewport: { width: currentWidth, height: 800 },
      screen: { width: 1920, height: 1080, availWidth: 1920, availHeight: 1040 },
      devicePixelRatio: 1.5,
    }));

    const pendingResolvers: Array<(snap: DeviceSnapshot) => void> = [];
    const probeAsync = mock(
      () =>
        new Promise<DeviceSnapshot>((resolve) => {
          pendingResolvers.push(resolve);
        }),
    );

    const seqRef = { current: 0 };
    const cleanup = attachDeviceTelemetryListeners({
      target,
      asyncProbeSeqRef: seqRef,
      setDevice,
      collectSync,
      readViewport,
      probeAsync,
      resizeDebounceMs: 25,
    });

    expect(syncCalls).toBe(1);
    expect(probeAsync).toHaveBeenCalledTimes(1);

    // Burst resize events should collapse into a single debounced viewport update and never call collectSync
    currentWidth = 1440;
    emit("resize");
    currentWidth = 1520;
    emit("resize");
    expect(syncCalls).toBe(1);

    await new Promise((r) => setTimeout(r, 45));
    expect(syncCalls).toBe(1);
    expect(readViewport).toHaveBeenCalledTimes(1);
    expect(deviceState.viewport.width).toBe(1520);
    expect(deviceState.webgl2.supported).toBe(true);

    // Trigger a second full probe via 'online' before first async probe resolves
    emit("online");
    expect(syncCalls).toBe(2);
    expect(probeAsync).toHaveBeenCalledTimes(2);

    // Resize again before probe #2 resolves so newer viewport must survive probe #2 completion
    currentWidth = 1680;
    emit("resize");
    await new Promise((r) => setTimeout(r, 45));
    expect(deviceState.viewport.width).toBe(1680);

    // Resolve probe #2 (newer) first
    pendingResolvers[1]!(
      makeDevice({
        viewport: { width: 999, height: 500 },
        storage: { quotaBytes: 9000, usageBytes: 450, usedPct: 5 },
        battery: { charging: false, levelPct: 77, chargingTimeSecs: null, dischargingTimeSecs: 3600 },
      }),
    );
    await Promise.resolve();
    expect(deviceState.storage?.quotaBytes).toBe(9000);
    expect(deviceState.battery?.levelPct).toBe(77);
    expect(deviceState.viewport.width).toBe(1680);

    // Now resolve stale probe #1 — must be rejected by asyncProbeSeqRef
    pendingResolvers[0]!(
      makeDevice({
        viewport: { width: 640, height: 480 },
        storage: { quotaBytes: 1111, usageBytes: 111, usedPct: 10 },
        battery: { charging: true, levelPct: 12, chargingTimeSecs: 100, dischargingTimeSecs: null },
      }),
    );
    await Promise.resolve();
    expect(deviceState.storage?.quotaBytes).toBe(9000);
    expect(deviceState.battery?.levelPct).toBe(77);
    expect(deviceState.viewport.width).toBe(1680);

    // Debounce timer pending at cleanup must not fire after unmount
    currentWidth = 1920;
    emit("resize");
    cleanup();
    await new Promise((r) => setTimeout(r, 45));
    expect(deviceState.viewport.width).toBe(1680);
  });

  it("disables polling when pollIntervalMs <= 0 or document is hidden", () => {
    expect(shouldPollHealth(2000, false)).toBe(2000);
    expect(shouldPollHealth(5000, false)).toBe(5000);
    expect(shouldPollHealth(0, false)).toBe(false);
    expect(shouldPollHealth(-1000, false)).toBe(false);
    expect(shouldPollHealth(Number.NaN, false)).toBe(false);
    expect(shouldPollHealth(2000, true)).toBe(false);
    expect(shouldPollHealth(5000, true)).toBe(false);
  });

  it("renders useSystemHealth cleanly in SSR with QueryClientProvider without fabricating a 0ms history point from cache", () => {
    let capturedEmpty: UseSystemHealthResult | null = null;
    function EmptyProbe() {
      capturedEmpty = useSystemHealth(2000);
      return React.createElement("div", null, capturedEmpty.loading ? "loading" : "ready");
    }

    const emptyClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const emptyHtml = renderToString(
      React.createElement(
        QueryClientProvider,
        { client: emptyClient },
        React.createElement(EmptyProbe),
      ),
    );
    expect(emptyHtml).toContain("loading");
    expect(capturedEmpty).not.toBeNull();
    expect(capturedEmpty!.history).toEqual([]);
    expect(capturedEmpty!.apiLatencyMs).toBeNull();
    expect(typeof capturedEmpty!.refetch).toBe("function");

    // Pre-populated cache on remount must not append a 0ms cached sample without an active fetch
    let capturedCached: UseSystemHealthResult | null = null;
    function CachedProbe() {
      capturedCached = useSystemHealth(0);
      return React.createElement(
        "div",
        null,
        `${capturedCached.health?.host.hostname ?? "none"}:${capturedCached.history.length}`,
      );
    }

    const cachedClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    cachedClient.setQueryData(["/api/system/health"], makeHealth("2026-12-17T09:05:00.000Z"));
    const cachedHtml = renderToString(
      React.createElement(
        QueryClientProvider,
        { client: cachedClient },
        React.createElement(CachedProbe),
      ),
    );
    expect(cachedHtml).toContain("test-host:0");
    expect(capturedCached!.health?.host.hostname).toBe("test-host");
    expect(capturedCached!.history).toEqual([]);
    expect(capturedCached!.apiLatencyMs).toBeNull();
  });
});
