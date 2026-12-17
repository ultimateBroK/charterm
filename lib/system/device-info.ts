import type { Locale } from "@/lib/i18n/locale";
import type {
  BrowserBatteryInfo,
  BrowserConnectionInfo,
  BrowserJsHeapInfo,
  BrowserStorageEstimate,
  DeviceSnapshot,
  SemanticTone,
  SystemHealthResponse,
  Webgl2Capabilities,
} from "./types";

interface NavigatorBatteryManager {
  charging: boolean;
  level: number;
  chargingTime: number;
  dischargingTime: number;
}

interface NavigatorNetworkInformation {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
}

interface ExtendedNavigator extends Navigator {
  deviceMemory?: number;
  connection?: NavigatorNetworkInformation;
  getBattery?: () => Promise<NavigatorBatteryManager>;
}

interface PerformanceWithMemory extends Performance {
  memory?: {
    usedJSHeapSize?: number;
    totalJSHeapSize?: number;
    jsHeapSizeLimit?: number;
  };
}

const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function safeMatchMedia(query: string): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

function detectBrowserName(ua: string): string {
  if (!ua) return "Unknown";
  if (/Edg\//i.test(ua)) return "Edge";
  if (/OPR\//i.test(ua) || /Opera/i.test(ua)) return "Opera";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) return "Chrome";
  if (/Chromium\//i.test(ua)) return "Chromium";
  if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) return "Safari";
  if (/Bun\//i.test(ua)) return "Bun";
  return "Browser";
}

function detectClientOs(ua: string, platform: string): string {
  const source = `${ua} ${platform}`;
  if (/Windows/i.test(source)) return "Windows";
  if (/Android/i.test(source)) return "Android";
  if (/iPhone|iPad|iPod/i.test(source)) return "iOS";
  if (/Mac OS X|Macintosh|MacIntel/i.test(source)) return "macOS";
  if (/CrOS/i.test(source)) return "ChromeOS";
  if (/Linux/i.test(source)) return "Linux";
  return platform || "Unknown";
}

function probeWebgl2(): Webgl2Capabilities {
  const fallback: Webgl2Capabilities = {
    supported: false,
    vendor: null,
    renderer: null,
    maxTextureSize: null,
  };
  if (typeof document === "undefined" || typeof document.createElement !== "function") {
    return fallback;
  }

  let gl: WebGL2RenderingContext | null = null;
  try {
    const canvas = document.createElement("canvas");
    if (!canvas || typeof canvas.getContext !== "function") {
      return fallback;
    }
    gl = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
    if (!gl) {
      return fallback;
    }

    let vendor: string | null = null;
    let renderer: string | null = null;
    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    if (debugInfo) {
      const rawVendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
      const rawRenderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      vendor = typeof rawVendor === "string" ? rawVendor : null;
      renderer = typeof rawRenderer === "string" ? rawRenderer : null;
    }

    const rawMaxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const maxTextureSize =
      typeof rawMaxTex === "number" && Number.isFinite(rawMaxTex) ? rawMaxTex : null;

    return {
      supported: true,
      vendor,
      renderer,
      maxTextureSize,
    };
  } catch {
    return fallback;
  } finally {
    try {
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      // Ignore WebGL cleanup errors in restricted/headless contexts
    }
  }
}

function readConnectionInfo(nav: ExtendedNavigator | undefined): BrowserConnectionInfo | null {
  if (!nav) return null;
  try {
    const conn = nav.connection;
    if (!conn) return null;
    return {
      effectiveType: typeof conn.effectiveType === "string" ? conn.effectiveType : null,
      downlinkMbps:
        typeof conn.downlink === "number" && Number.isFinite(conn.downlink) ? conn.downlink : null,
      rttMs: typeof conn.rtt === "number" && Number.isFinite(conn.rtt) ? conn.rtt : null,
      saveData: Boolean(conn.saveData),
    };
  } catch {
    return null;
  }
}

function readJsHeapInfo(): BrowserJsHeapInfo | null {
  if (typeof performance === "undefined") return null;
  try {
    const mem = (performance as PerformanceWithMemory).memory;
    if (!mem) return null;
    if (
      typeof mem.usedJSHeapSize !== "number" ||
      typeof mem.totalJSHeapSize !== "number" ||
      typeof mem.jsHeapSizeLimit !== "number"
    ) {
      return null;
    }
    return {
      usedBytes: mem.usedJSHeapSize,
      totalBytes: mem.totalJSHeapSize,
      limitBytes: mem.jsHeapSizeLimit,
    };
  } catch {
    return null;
  }
}

function detectColorGamut(): DeviceSnapshot["colorGamut"] {
  if (safeMatchMedia("(color-gamut: rec2020)")) return "rec2020";
  if (safeMatchMedia("(color-gamut: p3)")) return "p3";
  if (safeMatchMedia("(color-gamut: srgb)")) return "srgb";
  return "unknown";
}

function detectPointerType(): DeviceSnapshot["pointerType"] {
  if (safeMatchMedia("(pointer: fine)")) return "fine";
  if (safeMatchMedia("(pointer: coarse)")) return "coarse";
  return "none";
}

function detectColorScheme(): DeviceSnapshot["prefersColorScheme"] {
  if (safeMatchMedia("(prefers-color-scheme: dark)")) return "dark";
  if (safeMatchMedia("(prefers-color-scheme: light)")) return "light";
  return "no-preference";
}

/** Viewport, screen geometry, and device pixel ratio snapshot. */
export interface ViewportMetrics {
  viewport: DeviceSnapshot["viewport"];
  screen: DeviceSnapshot["screen"];
  devicePixelRatio: number;
}

/** Reads viewport, physical screen dimensions, and devicePixelRatio without probing GPU. */
export function readViewportMetrics(): ViewportMetrics {
  const win = typeof window !== "undefined" ? window : undefined;
  const scr = typeof screen !== "undefined" ? screen : undefined;
  return {
    viewport: {
      width: win && typeof win.innerWidth === "number" ? win.innerWidth : 0,
      height: win && typeof win.innerHeight === "number" ? win.innerHeight : 0,
    },
    screen: {
      width: scr && typeof scr.width === "number" ? scr.width : 0,
      height: scr && typeof scr.height === "number" ? scr.height : 0,
      availWidth: scr && typeof scr.availWidth === "number" ? scr.availWidth : 0,
      availHeight: scr && typeof scr.availHeight === "number" ? scr.availHeight : 0,
    },
    devicePixelRatio:
      win && typeof win.devicePixelRatio === "number" && Number.isFinite(win.devicePixelRatio)
        ? win.devicePixelRatio
        : 1,
  };
}

/** Returns a deterministic SSR-safe baseline DeviceSnapshot before client hydration. */
export function createEmptyDeviceSnapshot(): DeviceSnapshot {
  return {
    userAgent: "",
    browserName: "Unknown",
    osName: "Unknown",
    platform: "unknown",
    language: "en",
    languages: [],
    timezone: "UTC",
    online: true,
    cookiesEnabled: false,
    hardwareConcurrency: null,
    deviceMemoryGb: null,
    maxTouchPoints: 0,
    pointerType: "none",
    viewport: { width: 0, height: 0 },
    screen: { width: 0, height: 0, availWidth: 0, availHeight: 0 },
    devicePixelRatio: 1,
    colorDepth: 24,
    colorGamut: "unknown",
    prefersReducedMotion: false,
    prefersColorScheme: "no-preference",
    webgl2: {
      supported: false,
      vendor: null,
      renderer: null,
      maxTextureSize: null,
    },
    storage: null,
    connection: null,
    battery: null,
    jsHeap: null,
  };
}

/** Collects synchronous browser/client device telemetry with full SSR and headless fallbacks. */
export function collectSyncDeviceSnapshot(): DeviceSnapshot {
  const base = createEmptyDeviceSnapshot();
  const nav =
    typeof navigator !== "undefined" ? (navigator as ExtendedNavigator) : undefined;
  const win = typeof window !== "undefined" ? window : undefined;
  const scr = typeof screen !== "undefined" ? screen : undefined;

  let userAgent = base.userAgent;
  let platform = base.platform;
  let language = base.language;
  let languages = base.languages;
  let online = base.online;
  let cookiesEnabled = base.cookiesEnabled;
  let hardwareConcurrency = base.hardwareConcurrency;
  let deviceMemoryGb = base.deviceMemoryGb;
  let maxTouchPoints = base.maxTouchPoints;

  if (nav) {
    try {
      userAgent = typeof nav.userAgent === "string" ? nav.userAgent : "";
      platform = typeof nav.platform === "string" && nav.platform ? nav.platform : "unknown";
      language = typeof nav.language === "string" && nav.language ? nav.language : "en";
      languages = Array.isArray(nav.languages) ? [...nav.languages] : [language];
      online = typeof nav.onLine === "boolean" ? nav.onLine : true;
      cookiesEnabled = typeof nav.cookieEnabled === "boolean" ? nav.cookieEnabled : false;
      hardwareConcurrency =
        typeof nav.hardwareConcurrency === "number" && Number.isFinite(nav.hardwareConcurrency)
          ? nav.hardwareConcurrency
          : null;
      deviceMemoryGb =
        typeof nav.deviceMemory === "number" && Number.isFinite(nav.deviceMemory)
          ? nav.deviceMemory
          : null;
      maxTouchPoints =
        typeof nav.maxTouchPoints === "number" && Number.isFinite(nav.maxTouchPoints)
          ? nav.maxTouchPoints
          : 0;
    } catch {
      // Ignore restricted navigator properties
    }
  }

  let timezone = base.timezone;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    timezone = "UTC";
  }

  const { viewport, screen: screenBox, devicePixelRatio } = readViewportMetrics();
  const colorDepth =
    scr && typeof scr.colorDepth === "number" && Number.isFinite(scr.colorDepth)
      ? scr.colorDepth
      : 24;

  return {
    userAgent,
    browserName: detectBrowserName(userAgent),
    osName: detectClientOs(userAgent, platform),
    platform,
    language,
    languages,
    timezone,
    online,
    cookiesEnabled,
    hardwareConcurrency,
    deviceMemoryGb,
    maxTouchPoints,
    pointerType: detectPointerType(),
    viewport,
    screen: screenBox,
    devicePixelRatio,
    colorDepth,
    colorGamut: detectColorGamut(),
    prefersReducedMotion: safeMatchMedia("(prefers-reduced-motion: reduce)"),
    prefersColorScheme: detectColorScheme(),
    webgl2: probeWebgl2(),
    storage: null,
    connection: readConnectionInfo(nav),
    battery: null,
    jsHeap: readJsHeapInfo(),
  };
}

/** Enriches a device snapshot with async StorageManager and Battery Status probes. */
export async function probeAsyncDeviceCapabilities(
  current: DeviceSnapshot,
): Promise<DeviceSnapshot> {
  const nav =
    typeof navigator !== "undefined" ? (navigator as ExtendedNavigator) : undefined;
  if (!nav) {
    return current;
  }

  let storage: BrowserStorageEstimate | null = current.storage;
  try {
    if (nav.storage && typeof nav.storage.estimate === "function") {
      const est = await nav.storage.estimate();
      const quotaBytes =
        typeof est?.quota === "number" && Number.isFinite(est.quota) ? est.quota : null;
      const usageBytes =
        typeof est?.usage === "number" && Number.isFinite(est.usage) ? est.usage : null;
      const usedPct =
        quotaBytes && quotaBytes > 0 && usageBytes !== null
          ? Number(((usageBytes / quotaBytes) * 100).toFixed(1))
          : null;
      storage = { quotaBytes, usageBytes, usedPct };
    }
  } catch {
    storage = current.storage;
  }

  let battery: BrowserBatteryInfo | null = current.battery;
  try {
    if (typeof nav.getBattery === "function") {
      const mgr = await nav.getBattery();
      if (mgr && typeof mgr.level === "number" && Number.isFinite(mgr.level)) {
        battery = {
          charging: Boolean(mgr.charging),
          levelPct: clampPct(mgr.level * 100),
          chargingTimeSecs:
            typeof mgr.chargingTime === "number" && Number.isFinite(mgr.chargingTime)
              ? Math.round(mgr.chargingTime)
              : null,
          dischargingTimeSecs:
            typeof mgr.dischargingTime === "number" && Number.isFinite(mgr.dischargingTime)
              ? Math.round(mgr.dischargingTime)
              : null,
        };
      }
    }
  } catch {
    battery = current.battery;
  }

  return {
    ...current,
    storage,
    battery,
    jsHeap: readJsHeapInfo() ?? current.jsHeap,
  };
}

/** Formats a byte count into human-readable units (B, KB, MB, GB, TB, PB). */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }
  if (bytes === 0) {
    return "0 B";
  }

  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < BYTE_UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const decimals = unitIndex === 0 ? 0 : unitIndex === 1 ? 1 : 2;
  return `${value.toFixed(decimals)} ${BYTE_UNITS[unitIndex]}`;
}

/** Formats a duration in seconds into compact bilingual uptime strings. */
export function formatUptime(seconds: number | null | undefined, locale: Locale): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return "—";
  }

  const total = Math.floor(seconds);
  if (total < 60) {
    return `${total}s`;
  }

  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const units =
    locale === "vi"
      ? { d: "ng", h: "g", m: "p", s: "s" }
      : { d: "d", h: "h", m: "m", s: "s" };

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}${units.d}`);
  if (hours > 0) parts.push(`${hours}${units.h}`);
  if (mins > 0) parts.push(`${mins}${units.m}`);
  if (days === 0 && hours === 0 && secs > 0) parts.push(`${secs}${units.s}`);

  return parts.join(" ") || `0${units.s}`;
}

const BATTERY_STATUS_LABELS: Record<string, { vi: string; en: string }> = {
  charging: { vi: "Đang sạc", en: "Charging" },
  discharging: { vi: "Đang xả", en: "Discharging" },
  full: { vi: "Đầy pin", en: "Full" },
  "not charging": { vi: "Không sạc", en: "Not charging" },
  unknown: { vi: "Không rõ", en: "Unknown" },
};

/** Localizes host battery status strings from sysfs/OS power telemetry. */
export function formatBatteryStatus(status: string, isVi: boolean): string {
  const entry = BATTERY_STATUS_LABELS[status.trim().toLowerCase()];
  if (entry) return isVi ? entry.vi : entry.en;
  return status;
}

/** Formats devicePixelRatio to a clean human-readable scale string (e.g. "1.1x", "2x"). */
export function formatDpr(dpr: number | null | undefined): string {
  if (dpr === null || dpr === undefined || !Number.isFinite(dpr) || dpr <= 0) {
    return "1x";
  }
  return `${Number(dpr.toFixed(2))}x`;
}

/** Formats CPU clock speed in MHz cleanly rounded to nearest integer. */
export function formatFreqMhz(freqMhz: number | null | undefined): string | null {
  if (freqMhz === null || freqMhz === undefined || !Number.isFinite(freqMhz) || freqMhz <= 0) {
    return null;
  }
  return `${Math.round(freqMhz)} MHz`;
}

/** Maps a utilization percentage to PanelUI semantic status colors. */
export function healthToneForPct(
  pct: number,
  warnAt = 75,
  critAt = 90,
): SemanticTone {
  if (!Number.isFinite(pct)) return "success";
  if (pct >= critAt) return "destructive";
  if (pct >= warnAt) return "warning";
  return "success";
}

function computeServicesScore(health: SystemHealthResponse): number {
  const { services } = health;
  const checks = [
    services.mainDb.ok,
    services.candleDb.ok,
    services.forexCache.maxEntries > 0,
    services.mt5.connected || services.mt5.startupResolved,
    services.proprWs.connected,
    services.tts.binaryReady,
    services.julia.binaryReady && services.julia.modelReady,
  ];
  const ready = checks.filter(Boolean).length;
  return clampPct((ready / checks.length) * 100);
}

/** Builds a 6-axis [0, 100] health radar profile from host telemetry and browser state. */
export function buildRadarProfile(
  health: SystemHealthResponse | null,
  device: DeviceSnapshot | null,
  locale: Locale,
): Array<{ axis: string; score: number }> {
  const labels =
    locale === "vi"
      ? {
          cpu: "CPU",
          ram: "RAM",
          disk: "Ổ đĩa",
          thermal: "Nhiệt độ",
          network: "Mạng",
          services: "Dịch vụ",
        }
      : {
          cpu: "CPU",
          ram: "RAM",
          disk: "Disk",
          thermal: "Thermal",
          network: "Network",
          services: "Services",
        };

  if (!health) {
    const netScore = device?.online === false ? 0 : 50;
    return [
      { axis: labels.cpu, score: 0 },
      { axis: labels.ram, score: 0 },
      { axis: labels.disk, score: 0 },
      { axis: labels.thermal, score: 0 },
      { axis: labels.network, score: netScore },
      { axis: labels.services, score: 0 },
    ];
  }

  const cpuScore = clampPct(100 - health.cpu.breakdown.usagePct);
  const ramScore = clampPct(100 - health.memory.usedPct);

  const maxDiskUsedPct = health.disks.reduce(
    (max, disk) => (disk.usedPct > max ? disk.usedPct : max),
    0,
  );
  const diskScore = clampPct(100 - maxDiskUsedPct);

  const maxTempC = health.thermals.reduce(
    (max, sensor) => (sensor.tempC > max ? sensor.tempC : max),
    0,
  );
  const thermalScore =
    health.thermals.length === 0
      ? 100
      : clampPct(100 - Math.max(0, maxTempC - 45) * 2);

  const packetIssues = health.network.reduce(
    (sum, nic) => sum + nic.rxErrors + nic.txErrors + nic.rxDrops + nic.txDrops,
    0,
  );
  const baseNet = device?.online === false ? 20 : 100;
  const networkScore = clampPct(baseNet - Math.min(80, packetIssues * 5));

  const servicesScore = computeServicesScore(health);

  return [
    { axis: labels.cpu, score: cpuScore },
    { axis: labels.ram, score: ramScore },
    { axis: labels.disk, score: diskScore },
    { axis: labels.thermal, score: thermalScore },
    { axis: labels.network, score: networkScore },
    { axis: labels.services, score: servicesScore },
  ];
}
