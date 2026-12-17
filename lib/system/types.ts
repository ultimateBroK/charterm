export type SystemHealthTab = "overview" | "device" | "hardware" | "services";

export type PollIntervalOption = 2000 | 5000 | 0;

export type SystemHealthStatus = "healthy" | "degraded" | "critical";

export type SemanticTone = "success" | "warning" | "destructive";

export interface HostIdentity {
  hostname: string;
  osName: string;
  osPlatform: string;
  kernelVersion: string;
  arch: string;
  systemUptimeSecs: number;
  serverUptimeSecs: number;
}

export interface CpuUsageBreakdown {
  usagePct: number;
  userPct: number;
  systemPct: number;
  iowaitPct: number;
  idlePct: number;
}

export interface CpuTelemetry {
  model: string;
  physicalCores: number;
  logicalCores: number;
  freqMhz: number | null;
  loadAvg1m: number;
  loadAvg5m: number;
  loadAvg15m: number;
  breakdown: CpuUsageBreakdown;
  perCorePct: number[];
}

export interface MemoryTelemetry {
  totalBytes: number;
  usedBytes: number;
  availableBytes: number;
  cachedBytes: number;
  buffersBytes: number;
  usedPct: number;
  swapTotalBytes: number;
  swapUsedBytes: number;
  swapPct: number;
}

export interface DiskMountTelemetry {
  device: string;
  mountPoint: string;
  totalBytes: number;
  usedBytes: number;
  availableBytes: number;
  usedPct: number;
}

export interface DatabaseFootprint {
  mainDbBytes: number;
  mainWalBytes: number;
  candleDbBytes: number;
  candleWalBytes: number;
  totalBytes: number;
}

export interface ThermalSensorTelemetry {
  label: string;
  zoneType: string;
  tempC: number;
}

export interface BatteryTelemetry {
  name: string;
  status: string;
  capacityPct: number;
  powerWatts: number | null;
}

export interface NetworkInterfaceTelemetry {
  name: string;
  rxBytes: number;
  txBytes: number;
  rxBytesPerSec: number;
  txBytesPerSec: number;
  rxErrors: number;
  txErrors: number;
  rxDrops: number;
  txDrops: number;
}

export interface SystemHealthAlert {
  severity: "warning" | "critical";
  code: string;
  titleEn: string;
  titleVi: string;
  detailEn: string;
  detailVi: string;
}

export interface SystemServicesStatus {
  mainDb: { ok: boolean; sizeBytes: number };
  candleDb: { ok: boolean; totalCandles: number; seriesCount: number };
  forexCache: { entries: number; maxEntries: number };
  mt5: { connected: boolean; startupResolved: boolean; activeEndpoint: string | null };
  proprWs: { connected: boolean; trackedMarks: number };
  tts: { binaryReady: boolean; cachedClips: number };
  julia: { binaryReady: boolean; modelReady: boolean; cachedDecisions: number };
}

export interface SystemHealthResponse {
  host: HostIdentity;
  cpu: CpuTelemetry;
  memory: MemoryTelemetry;
  disks: DiskMountTelemetry[];
  databases: DatabaseFootprint;
  thermals: ThermalSensorTelemetry[];
  batteries: BatteryTelemetry[];
  network: NetworkInterfaceTelemetry[];
  score: number;
  status: SystemHealthStatus;
  alerts: SystemHealthAlert[];
  services: SystemServicesStatus;
  collectedAt: string;
}

export interface Webgl2Capabilities {
  supported: boolean;
  vendor: string | null;
  renderer: string | null;
  maxTextureSize: number | null;
}

export interface BrowserStorageEstimate {
  quotaBytes: number | null;
  usageBytes: number | null;
  usedPct: number | null;
}

export interface BrowserConnectionInfo {
  effectiveType: string | null;
  downlinkMbps: number | null;
  rttMs: number | null;
  saveData: boolean;
}

export interface BrowserBatteryInfo {
  charging: boolean;
  levelPct: number;
  chargingTimeSecs: number | null;
  dischargingTimeSecs: number | null;
}

export interface BrowserJsHeapInfo {
  usedBytes: number;
  totalBytes: number;
  limitBytes: number;
}

export interface DeviceSnapshot {
  userAgent: string;
  browserName: string;
  osName: string;
  platform: string;
  language: string;
  languages: string[];
  timezone: string;
  online: boolean;
  cookiesEnabled: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
  maxTouchPoints: number;
  pointerType: "fine" | "coarse" | "none";
  viewport: { width: number; height: number };
  screen: { width: number; height: number; availWidth: number; availHeight: number };
  devicePixelRatio: number;
  colorDepth: number;
  colorGamut: "rec2020" | "p3" | "srgb" | "unknown";
  prefersReducedMotion: boolean;
  prefersColorScheme: "dark" | "light" | "no-preference";
  webgl2: Webgl2Capabilities;
  storage: BrowserStorageEstimate | null;
  connection: BrowserConnectionInfo | null;
  battery: BrowserBatteryInfo | null;
  jsHeap: BrowserJsHeapInfo | null;
}

export interface HealthHistoryPoint {
  collectedAt?: string;
  tsLabel: string;
  cpuPct: number;
  userPct: number;
  systemPct: number;
  iowaitPct: number;
  ramPct: number;
  fps: number;
  latencyMs: number;
}
