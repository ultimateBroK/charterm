import { afterEach, describe, expect, it, mock } from "bun:test";
import {
  buildRadarProfile,
  collectSyncDeviceSnapshot,
  formatBatteryStatus,
  formatBytes,
  formatDpr,
  formatFreqMhz,
  formatUptime,
  healthToneForPct,
  probeAsyncDeviceCapabilities,
  readViewportMetrics,
} from "./device-info";
import type { DeviceSnapshot, SystemHealthResponse } from "./types";

const originalDocument = globalThis.document;
const originalNavigator = globalThis.navigator;
const originalWindow = globalThis.window;
const originalScreen = globalThis.screen;

afterEach(() => {
  Object.defineProperty(globalThis, "document", {
    value: originalDocument,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "navigator", {
    value: originalNavigator,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "window", {
    value: originalWindow,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "screen", {
    value: originalScreen,
    configurable: true,
    writable: true,
  });
});

function createMinimalHealth(overrides?: Partial<SystemHealthResponse>): SystemHealthResponse {
  return {
    host: {
      hostname: "desk-node",
      osName: "Ubuntu 24.04",
      osPlatform: "linux",
      kernelVersion: "6.8.0",
      arch: "x86_64",
      systemUptimeSecs: 3600,
      serverUptimeSecs: 600,
    },
    cpu: {
      model: "Ryzen 9",
      physicalCores: 8,
      logicalCores: 16,
      freqMhz: 3800,
      loadAvg1m: 1.5,
      loadAvg5m: 1.2,
      loadAvg15m: 1.0,
      breakdown: {
        usagePct: 20,
        userPct: 14,
        systemPct: 4,
        iowaitPct: 2,
        idlePct: 80,
      },
      perCorePct: [20, 20],
    },
    memory: {
      totalBytes: 32 * 1024 ** 3,
      usedBytes: 8 * 1024 ** 3,
      availableBytes: 24 * 1024 ** 3,
      cachedBytes: 4 * 1024 ** 3,
      buffersBytes: 512 * 1024 ** 2,
      usedPct: 25,
      swapTotalBytes: 0,
      swapUsedBytes: 0,
      swapPct: 0,
    },
    disks: [
      {
        device: "/dev/nvme0n1p1",
        mountPoint: "/",
        totalBytes: 500 * 1024 ** 3,
        usedBytes: 150 * 1024 ** 3,
        availableBytes: 350 * 1024 ** 3,
        usedPct: 30,
      },
    ],
    databases: {
      mainDbBytes: 1024 * 1024,
      mainWalBytes: 0,
      candleDbBytes: 4 * 1024 * 1024,
      candleWalBytes: 0,
      totalBytes: 5 * 1024 * 1024,
    },
    thermals: [{ label: "Package", zoneType: "x86_pkg_temp", tempC: 48 }],
    batteries: [],
    network: [
      {
        name: "eth0",
        rxBytes: 1000,
        txBytes: 500,
        rxBytesPerSec: 1200,
        txBytesPerSec: 400,
        rxErrors: 0,
        txErrors: 0,
        rxDrops: 0,
        txDrops: 0,
      },
    ],
    score: 96,
    status: "healthy",
    alerts: [],
    services: {
      mainDb: { ok: true, sizeBytes: 1024 * 1024 },
      candleDb: { ok: true, totalCandles: 1000, seriesCount: 4 },
      forexCache: { entries: 10, maxEntries: 512 },
      mt5: { connected: true, startupResolved: true, activeEndpoint: "local" },
      proprWs: { connected: true, trackedMarks: 5 },
      tts: { binaryReady: true, cachedClips: 2 },
      julia: { binaryReady: true, modelReady: true, cachedDecisions: 1 },
    },
    collectedAt: "2026-12-17T09:00:00Z",
    ...overrides,
  };
}

describe("lib/system/device-info", () => {
  it("formats bytes and uptimes cleanly including edge inputs", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1536 * 1024 * 1024)).toBe("1.50 GB");
    expect(formatBytes(null)).toBe("—");
    expect(formatBytes(undefined)).toBe("—");
    expect(formatBytes(-10)).toBe("—");
    expect(formatBytes(Number.NaN)).toBe("—");

    expect(formatUptime(0, "en")).toBe("0s");
    expect(formatUptime(45, "en")).toBe("45s");
    expect(formatUptime(3665, "en")).toBe("1h 1m");
    expect(formatUptime(90060, "vi")).toBe("1ng 1g 1p");
    expect(formatUptime(null, "vi")).toBe("—");
    expect(formatUptime(-5, "en")).toBe("—");

    expect(formatDpr(1.100000023841858)).toBe("1.1x");
    expect(formatDpr(2)).toBe("2x");
    expect(formatDpr(Number.NaN)).toBe("1x");
    expect(formatFreqMhz(2411.7239166666673)).toBe("2412 MHz");
    expect(formatFreqMhz(null)).toBeNull();
  });

  it("localizes host battery status strings cleanly and reads viewport metrics", () => {
    expect(formatBatteryStatus("Charging", true)).toBe("Đang sạc");
    expect(formatBatteryStatus("Discharging", true)).toBe("Đang xả");
    expect(formatBatteryStatus("Full", true)).toBe("Đầy pin");
    expect(formatBatteryStatus("Not charging", true)).toBe("Không sạc");
    expect(formatBatteryStatus("Charging", false)).toBe("Charging");
    expect(formatBatteryStatus("Not charging", false)).toBe("Not charging");

    Object.defineProperty(globalThis, "window", {
      value: { innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2 },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "screen", {
      value: { width: 2560, height: 1440, availWidth: 2560, availHeight: 1400 },
      configurable: true,
      writable: true,
    });
    expect(readViewportMetrics()).toEqual({
      viewport: { width: 1440, height: 900 },
      screen: { width: 2560, height: 1440, availWidth: 2560, availHeight: 1400 },
      devicePixelRatio: 2,
    });
  });

  it("maps utilization percentages to semantic PanelUI color roles", () => {
    expect(healthToneForPct(25)).toBe("success");
    expect(healthToneForPct(78)).toBe("warning");
    expect(healthToneForPct(94)).toBe("destructive");
    expect(healthToneForPct(55, 50, 80)).toBe("warning");
    expect(healthToneForPct(80, 50, 80)).toBe("destructive");
  });

  it("collectSyncDeviceSnapshot returns safe fallback values in SSR/headless environments", () => {
    const snap = collectSyncDeviceSnapshot();
    expect(typeof snap.platform).toBe("string");
    expect(typeof snap.timezone).toBe("string");
    expect(snap.webgl2).toBeDefined();
    expect(typeof snap.webgl2.supported).toBe("boolean");
    expect(snap.storage).toBeNull();
    expect(snap.battery).toBeNull();
  });

  it("probes WebGL2 renderer info and explicitly releases the context via WEBGL_lose_context", () => {
    const loseContext = mock(() => {});
    const fakeGl = {
      MAX_TEXTURE_SIZE: 0x0d33,
      getParameter: (param: number) => {
        if (param === 0x0d33) return 16384;
        if (param === 0x9245) return "Test Vendor";
        if (param === 0x9246) return "Test GPU";
        return null;
      },
      getExtension: (name: string) => {
        if (name === "WEBGL_debug_renderer_info") {
          return {
            UNMASKED_VENDOR_WEBGL: 0x9245,
            UNMASKED_RENDERER_WEBGL: 0x9246,
          };
        }
        if (name === "WEBGL_lose_context") {
          return { loseContext };
        }
        return null;
      },
    };

    Object.defineProperty(globalThis, "document", {
      value: {
        createElement: (tag: string) => {
          if (tag === "canvas") {
            return {
              getContext: (kind: string) => (kind === "webgl2" ? fakeGl : null),
            };
          }
          return null;
        },
      },
      configurable: true,
      writable: true,
    });

    const snap = collectSyncDeviceSnapshot();
    expect(snap.webgl2).toEqual({
      supported: true,
      vendor: "Test Vendor",
      renderer: "Test GPU",
      maxTextureSize: 16384,
    });
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it("probeAsyncDeviceCapabilities handles missing or failing storage and battery APIs safely", async () => {
    const base: DeviceSnapshot = collectSyncDeviceSnapshot();

    Object.defineProperty(globalThis, "navigator", {
      value: {
        storage: {
          estimate: async () => ({ quota: 1000, usage: 250 }),
        },
        getBattery: async () => {
          throw new Error("Blocked by permissions policy");
        },
      },
      configurable: true,
      writable: true,
    });

    const enriched = await probeAsyncDeviceCapabilities(base);
    expect(enriched.storage).toEqual({
      quotaBytes: 1000,
      usageBytes: 250,
      usedPct: 25,
    });
    expect(enriched.battery).toBeNull();
  });

  it("probeAsyncDeviceCapabilities reads battery state when navigator.getBattery succeeds", async () => {
    const base = collectSyncDeviceSnapshot();

    Object.defineProperty(globalThis, "navigator", {
      value: {
        getBattery: async () => ({
          charging: true,
          level: 0.84,
          chargingTime: 900,
          dischargingTime: Infinity,
        }),
      },
      configurable: true,
      writable: true,
    });

    const enriched = await probeAsyncDeviceCapabilities(base);
    expect(enriched.battery).toEqual({
      charging: true,
      levelPct: 84,
      chargingTimeSecs: 900,
      dischargingTimeSecs: null,
    });
  });

  it("buildRadarProfile returns 6 bounded [0, 100] axes even when telemetry is null", () => {
    const profileEn = buildRadarProfile(null, null, "en");
    expect(profileEn).toHaveLength(6);
    for (const row of profileEn) {
      expect(row.score).toBeGreaterThanOrEqual(0);
      expect(row.score).toBeLessThanOrEqual(100);
    }

    const profileVi = buildRadarProfile(createMinimalHealth(), collectSyncDeviceSnapshot(), "vi");
    expect(profileVi).toHaveLength(6);
    expect(profileVi.map((r) => r.axis)).toEqual([
      "CPU",
      "RAM",
      "Ổ đĩa",
      "Nhiệt độ",
      "Mạng",
      "Dịch vụ",
    ]);
    for (const row of profileVi) {
      expect(row.score).toBeGreaterThanOrEqual(0);
      expect(row.score).toBeLessThanOrEqual(100);
    }
  });
});
