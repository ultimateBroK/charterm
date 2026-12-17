"use client";

import {
  BatteryChargingIcon,
  CpuIcon,
  DatabaseIcon,
  GaugeIcon,
  GlobeIcon,
  HardDriveIcon,
  LayersIcon,
  MonitorIcon,
  ServerIcon,
  WifiIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Frame } from "@/components/panelui/frame";
import { Progress } from "@/components/panelui/progress";
import { useI18n } from "@/lib/i18n";
import {
  formatBatteryStatus,
  formatBytes,
  formatDpr,
  formatUptime,
  healthToneForPct,
} from "@/lib/system/device-info";
import type { DeviceSnapshot, SystemHealthResponse } from "@/lib/system/types";
import { SystemHealthServicesTab } from "./system-health-services-tab";

const POINTER_LABELS: Record<DeviceSnapshot["pointerType"], { vi: string; en: string }> = {
  fine: { vi: "Chuột chính xác", en: "Mouse (Fine)" },
  coarse: { vi: "Cảm ứng", en: "Touch" },
  none: { vi: "Không", en: "None" },
};

const COLOR_SCHEME_LABELS: Record<
  DeviceSnapshot["prefersColorScheme"],
  { vi: string; en: string }
> = {
  dark: { vi: "Tối", en: "Dark" },
  light: { vi: "Sáng", en: "Light" },
  "no-preference": { vi: "Mặc định", en: "System" },
};

export interface SystemHealthDeviceTabProps {
  health: SystemHealthResponse | null;
  device: DeviceSnapshot;
  fps: number;
  frameTimeMs: number;
  apiLatencyMs: number | null;
}

/** Device & Services tab: Client hardware/GPU telemetry on top, backend services & diagnostics below. */
export function SystemHealthDeviceTab({
  health,
  device,
  fps,
  frameTimeMs,
  apiLatencyMs,
}: SystemHealthDeviceTabProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const storageQuota = device.storage?.quotaBytes ?? null;
  const storageUsage = device.storage?.usageBytes ?? null;
  const storagePct =
    device.storage?.usedPct ??
    (storageQuota && storageQuota > 0 && storageUsage !== null
      ? Number(((storageUsage / storageQuota) * 100).toFixed(1))
      : null);

  const heapPct =
    device.jsHeap && device.jsHeap.limitBytes > 0
      ? Number(
          ((device.jsHeap.usedBytes / device.jsHeap.limitBytes) * 100).toFixed(1),
        )
      : null;

  const hostBattery = health?.batteries[0] ?? null;

  return (
    <div className="flex flex-col gap-1.5 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      <div className="grid grid-cols-1 gap-1.5 shrink-0 lg:grid-cols-3">
        <Frame className="flex flex-col min-h-0">
        <Frame.Header className="px-3 py-1.5">
          <Frame.Title>
            {isVi ? "Hệ điều hành Máy chủ & Trình duyệt" : "Host & Client OS"}
          </Frame.Title>
          <Frame.Description className="truncate text-xs">
            {isVi
              ? "Định danh phần cứng, ngôn ngữ và múi giờ"
              : "Device identity, threads & locale"}
          </Frame.Description>
          <Frame.Action>
            <Badge
              variant={device.online ? "success" : "destructive"}
              dot
              size="sm"
            >
              {device.online
                ? isVi
                  ? "Trực tuyến"
                  : "Online"
                : isVi
                  ? "Ngoại tuyến"
                  : "Offline"}
            </Badge>
          </Frame.Action>
        </Frame.Header>
        <Frame.Panel className="overflow-y-auto [&_[data-slot=frame-row]]:px-3 [&_[data-slot=frame-row]]:py-1.5">
            <Frame.Row>
              <Frame.Media>
                <GlobeIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Trình duyệt & Hệ điều hành Client" : "Client Browser & OS"}
                </Frame.Title>
                <Frame.Description>
                  {`${device.browserName} · ${device.osName} (${device.platform})`}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge variant="outline" size="sm">
                  {POINTER_LABELS[device.pointerType][isVi ? "vi" : "en"]}
                </Badge>
              </Frame.Actions>
            </Frame.Row>

            <Frame.Row>
              <Frame.Media>
                <ServerIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Máy chủ cục bộ (Host)" : "Local Host Identity"}
                </Frame.Title>
                <Frame.Description>
                  {health
                    ? `${health.host.hostname} · ${health.host.osName} · Kernel ${health.host.kernelVersion}`
                    : isVi
                      ? "Đang chờ phản hồi máy chủ"
                      : "Waiting for host telemetry"}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge variant="secondary" size="sm">
                  {health
                    ? formatUptime(health.host.systemUptimeSecs, locale)
                    : "—"}
                </Badge>
              </Frame.Actions>
            </Frame.Row>

            <Frame.Row>
              <Frame.Media>
                <CpuIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Luồng phần cứng & Bộ nhớ trình duyệt" : "Client Hardware Hints"}
                </Frame.Title>
                <Frame.Description>
                  {`${device.hardwareConcurrency ?? "—"} ${isVi ? "luồng logic" : "logical threads"} · ${device.deviceMemoryGb !== null ? `${device.deviceMemoryGb} GB RAM` : isVi ? "RAM ẩn" : "RAM masked"} · ${device.maxTouchPoints} ${isVi ? "điểm chạm" : "touch pts"}`}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge variant="info" size="sm">
                  {device.cookiesEnabled
                    ? isVi
                      ? "Cookies Bật"
                      : "Cookies On"
                    : isVi
                      ? "Cookies Tắt"
                      : "Cookies Off"}
                </Badge>
              </Frame.Actions>
            </Frame.Row>

            <Frame.Row>
              <Frame.Media>
                <LayersIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Ngôn ngữ, Múi giờ & User-Agent" : "Locale, Timezone & User-Agent"}
                </Frame.Title>
                <Frame.Description title={device.userAgent || undefined}>
                  {`${device.timezone} · ${device.language}${device.userAgent ? ` · ${device.userAgent}` : ""}`}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge variant="outline" size="sm">
                  {device.languages.length || 1}
                </Badge>
              </Frame.Actions>
            </Frame.Row>
          </Frame.Panel>
        </Frame>

        <Frame className="flex flex-col min-h-0">
          <Frame.Header className="px-3 py-1.5">
            <Frame.Title>
              {isVi ? "Màn hình & GPU WebGL2" : "Display & WebGL2 GPU"}
            </Frame.Title>
            <Frame.Description className="truncate text-xs">
              {isVi
                ? "Hiển thị, dải màu & bộ tăng tốc AuroraChart"
                : "Viewport, color gamut & AuroraChart GPU"}
            </Frame.Description>
            <Frame.Action>
              <Badge
                variant={device.webgl2.supported ? "success" : "warning"}
                dot
                size="sm"
              >
                {device.webgl2.supported
                  ? isVi
                    ? "WebGL2 Sẵn sàng"
                    : "WebGL2 Ready"
                  : isVi
                    ? "Không có WebGL2"
                    : "WebGL2 Unavailable"}
              </Badge>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="overflow-y-auto [&_[data-slot=frame-row]]:px-3 [&_[data-slot=frame-row]]:py-1.5">
            <Frame.Row>
              <Frame.Media>
                <MonitorIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Khung nhìn & Màn hình vật lý" : "Viewport & Physical Screen"}
                </Frame.Title>
                <Frame.Description>
                  {`${isVi ? "Khung nhìn" : "Viewport"} ${device.viewport.width}×${device.viewport.height} · ${isVi ? "Màn hình" : "Screen"} ${device.screen.width}×${device.screen.height} (${isVi ? "khả dụng" : "avail"} ${device.screen.availWidth}×${device.screen.availHeight})`}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge variant="info" size="sm">
                  {`${formatDpr(device.devicePixelRatio)} DPR`}
                </Badge>
              </Frame.Actions>
            </Frame.Row>

            <Frame.Row>
              <Frame.Media>
                <LayersIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Dải màu, Độ sâu & Giao diện" : "Color Gamut, Depth & Theme"}
                </Frame.Title>
                <Frame.Description>
                  {`${device.colorGamut.toUpperCase()} · ${device.colorDepth}-bit · ${isVi ? "Chế độ ưa thích" : "Prefers"} ${COLOR_SCHEME_LABELS[device.prefersColorScheme][isVi ? "vi" : "en"]}`}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge
                  variant={device.prefersReducedMotion ? "warning" : "secondary"}
                  size="sm"
                >
                  {device.prefersReducedMotion
                    ? isVi
                      ? "Giảm chuyển động"
                      : "Reduced Motion"
                    : isVi
                      ? "Chuyển động đầy đủ"
                      : "Full Motion"}
                </Badge>
              </Frame.Actions>
            </Frame.Row>

            <Frame.Row>
              <Frame.Media>
                <CpuIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Bộ kết xuất GPU WebGL2" : "WebGL2 GPU Renderer"}
                </Frame.Title>
                <Frame.Description title={device.webgl2.renderer ?? undefined}>
                  {device.webgl2.renderer
                    ? `${device.webgl2.vendor ? `${device.webgl2.vendor} · ` : ""}${device.webgl2.renderer}`
                    : device.webgl2.supported
                      ? isVi
                        ? "WebGL2 sẵn sàng (tên GPU bị trình duyệt ẩn)"
                        : "WebGL2 supported (renderer masked by browser)"
                      : isVi
                        ? "Trình duyệt không hỗ trợ WebGL2"
                        : "WebGL2 unsupported in this browser"}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge variant="outline" size="sm">
                  {device.webgl2.maxTextureSize
                    ? `${device.webgl2.maxTextureSize}px`
                    : "—"}
                </Badge>
              </Frame.Actions>
            </Frame.Row>

            <Frame.Row>
              <Frame.Media>
                <GaugeIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Nhịp khung hình & Độ trễ API" : "Render Cadence & API RTT"}
                </Frame.Title>
                <Frame.Description>
                  {`${fps} FPS (${frameTimeMs.toFixed(1)} ms/frame) · ${apiLatencyMs !== null ? `RTT ${apiLatencyMs} ms` : isVi ? "Chưa đo RTT" : "RTT pending"}`}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge
                  variant={
                    fps >= 45 && (apiLatencyMs ?? 0) < 300 ? "success" : "warning"
                  }
                  size="sm"
                >
                  {`${fps} FPS`}
                </Badge>
              </Frame.Actions>
            </Frame.Row>
          </Frame.Panel>
        </Frame>

      <Frame className="flex flex-col min-h-0">
        <Frame.Header className="px-3 py-1.5">
          <Frame.Title>
            {isVi
              ? "Lưu trữ trình duyệt, Nguồn & Mạng"
              : "Browser Storage, Power & Network"}
          </Frame.Title>
          <Frame.Description className="truncate text-xs">
            {isVi
              ? "Origin quota, JS Heap, pin và băng thông"
              : "Origin quota, JS Heap, battery & downlink"}
          </Frame.Description>
          <Frame.Action>
            <Badge
              variant={device.connection?.saveData ? "warning" : "info"}
              size="sm"
            >
              {device.connection?.effectiveType
                ? device.connection.effectiveType.toUpperCase()
                : isVi
                  ? "Kết nối chuẩn"
                  : "Standard Link"}
            </Badge>
          </Frame.Action>
        </Frame.Header>
        <Frame.Panel className="overflow-y-auto [&_[data-slot=frame-row]]:px-3 [&_[data-slot=frame-row]]:py-1.5">
          <Frame.Row>
            <Frame.Media>
              <HardDriveIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Hạn mức lưu trữ Origin" : "Origin Storage Quota"}
              </Frame.Title>
              <Frame.Description>
                {device.storage
                  ? `${formatBytes(storageUsage)} / ${formatBytes(storageQuota)}`
                  : isVi
                    ? "Trình duyệt không hỗ trợ StorageManager"
                    : "StorageManager estimate unavailable"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              {storagePct !== null ? (
                <div className="w-36 sm:w-48">
                  <Progress
                    value={storagePct}
                    maxValue={100}
                    color={healthToneForPct(storagePct)}
                    size="sm"
                    showValueLabel
                    valueLabel={`${storagePct.toFixed(1)}%`}
                    label={isVi ? "Đã dùng" : "Used"}
                  />
                </div>
              ) : (
                <Badge variant="secondary" size="sm">
                  {isVi ? "Không khả dụng" : "Unavailable"}
                </Badge>
              )}
            </Frame.Actions>
          </Frame.Row>

          <Frame.Row>
            <Frame.Media>
              <DatabaseIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Bộ nhớ JS Heap (Trình duyệt)" : "Browser JS Heap Memory"}
              </Frame.Title>
              <Frame.Description>
                {device.jsHeap
                  ? `${formatBytes(device.jsHeap.usedBytes)} / ${formatBytes(device.jsHeap.totalBytes)} (${isVi ? "Giới hạn" : "Limit"} ${formatBytes(device.jsHeap.limitBytes)})`
                  : isVi
                    ? "Chỉ hỗ trợ trên nhân Chromium (performance.memory)"
                    : "Chromium-only performance.memory metric"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              {heapPct !== null ? (
                <div className="w-36 sm:w-48">
                  <Progress
                    value={heapPct}
                    maxValue={100}
                    color={healthToneForPct(heapPct)}
                    size="sm"
                    showValueLabel
                    valueLabel={`${heapPct.toFixed(1)}%`}
                    label="JS Heap"
                  />
                </div>
              ) : (
                <Badge variant="secondary" size="sm">
                  {isVi ? "Không khả dụng" : "Unavailable"}
                </Badge>
              )}
            </Frame.Actions>
          </Frame.Row>

          <Frame.Row>
            <Frame.Media>
              <WifiIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Mạng kết nối Client" : "Client Network Connection"}
              </Frame.Title>
              <Frame.Description>
                {device.connection
                  ? `${device.connection.effectiveType?.toUpperCase() ?? "—"} · ${device.connection.downlinkMbps !== null ? `${device.connection.downlinkMbps} Mbps` : "—"} · RTT ${device.connection.rttMs !== null ? `${device.connection.rttMs} ms` : "—"}`
                  : isVi
                    ? "Network Information API không khả dụng trên trình duyệt này"
                    : "Network Information API unavailable in this browser"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge
                variant={device.connection?.saveData ? "warning" : "outline"}
                size="sm"
              >
                {device.connection?.saveData
                  ? isVi
                    ? "Tiết kiệm dữ liệu"
                    : "Save-Data On"
                  : isVi
                    ? "Băng thông đầy đủ"
                    : "Unmetered"}
              </Badge>
            </Frame.Actions>
          </Frame.Row>

          <Frame.Row>
            <Frame.Media>
              <BatteryChargingIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Nguồn điện & Pin thiết bị" : "Power & Battery State"}
              </Frame.Title>
              <Frame.Description>
                {device.battery
                  ? `${device.battery.levelPct}% · ${device.battery.charging ? (isVi ? "Đang sạc" : "Charging") : isVi ? "Đang xả" : "Discharging"}`
                  : hostBattery
                    ? `${hostBattery.name} · ${hostBattery.capacityPct.toFixed(0)}% (${formatBatteryStatus(hostBattery.status, isVi)})${hostBattery.powerWatts !== null ? ` · ${hostBattery.powerWatts.toFixed(1)} W` : ""}`
                    : isVi
                      ? "Nguồn điện trực tiếp (AC) hoặc trình duyệt ẩn Battery API"
                      : "AC powered or Battery Status API restricted"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge
                variant={
                  device.battery
                    ? device.battery.levelPct < 20
                      ? "warning"
                      : "success"
                    : "secondary"
                }
                size="sm"
              >
                {device.battery
                  ? `${device.battery.levelPct}%`
                  : hostBattery
                    ? `${hostBattery.capacityPct.toFixed(0)}%`
                    : "AC"}
              </Badge>
            </Frame.Actions>
          </Frame.Row>
        </Frame.Panel>
      </Frame>
      </div>

      <SystemHealthServicesTab
        health={health}
        device={device}
        fps={fps}
        frameTimeMs={frameTimeMs}
        apiLatencyMs={apiLatencyMs}
      />
    </div>
  );
}
