"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIcon,
  CheckIcon,
  CopyIcon,
  CpuIcon,
  DatabaseIcon,
  GaugeIcon,
  GlobeIcon,
  ServerIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { useI18n } from "@/lib/i18n";
import { formatBytes, formatDpr, formatUptime } from "@/lib/system/device-info";
import type { DeviceSnapshot, SystemHealthResponse } from "@/lib/system/types";

export interface SystemHealthServicesTabProps {
  health: SystemHealthResponse | null;
  device: DeviceSnapshot;
  fps: number;
  frameTimeMs: number;
  apiLatencyMs: number | null;
}

interface ServiceRowSpec {
  id: string;
  name: string;
  description: string;
  badgeText: string;
  variant: BadgeVariant;
  dot: boolean;
  icon: typeof DatabaseIcon;
}

/** Services tab: backend subsystem statuses + sanitized diagnostics JSON clipboard export. */
export function SystemHealthServicesTab({
  health,
  device,
  fps,
  frameTimeMs,
  apiLatencyMs,
}: SystemHealthServicesTabProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const rows = useMemo<ServiceRowSpec[]>(() => {
    if (!health) return [];
    const s = health.services;
    return [
      {
        id: "mainDb",
        name: "MainDb",
        description: isVi
          ? `CSDL chính SQLite (charterm.sqlite) · Dung lượng ${formatBytes(s.mainDb.sizeBytes)}`
          : `Primary SQLite store (charterm.sqlite) · Size ${formatBytes(s.mainDb.sizeBytes)}`,
        badgeText: s.mainDb.ok
          ? isVi
            ? "Hoạt động"
            : "Healthy"
          : isVi
            ? "Lỗi"
            : "Error",
        variant: s.mainDb.ok ? "success" : "destructive",
        dot: true,
        icon: DatabaseIcon,
      },
      {
        id: "candleDb",
        name: "CandleDb",
        description: isVi
          ? `${s.candleDb.totalCandles.toLocaleString("vi-VN")} nến lịch sử · ${s.candleDb.seriesCount} chuỗi dữ liệu`
          : `${s.candleDb.totalCandles.toLocaleString("en-US")} historical candles · ${s.candleDb.seriesCount} series`,
        badgeText: s.candleDb.ok
          ? isVi
            ? "Hoạt động"
            : "Healthy"
          : isVi
            ? "Lỗi"
            : "Error",
        variant: s.candleDb.ok ? "success" : "destructive",
        dot: true,
        icon: DatabaseIcon,
      },
      {
        id: "forexCache",
        name: "ForexCache",
        description: isVi
          ? `Bộ nhớ đệm nến thời gian thực: ${s.forexCache.entries} / ${s.forexCache.maxEntries} mục`
          : `In-memory candle cache: ${s.forexCache.entries} / ${s.forexCache.maxEntries} entries`,
        badgeText: `${s.forexCache.entries}/${s.forexCache.maxEntries}`,
        variant: s.forexCache.maxEntries > 0 ? "info" : "warning",
        dot: false,
        icon: GaugeIcon,
      },
      {
        id: "mt5",
        name: "Mt5BackgroundWorker",
        description: s.mt5.connected
          ? isVi
            ? `Đã kết nối cầu nối MT5 (${s.mt5.activeEndpoint ?? "active"})`
            : `MT5 bridge connected (${s.mt5.activeEndpoint ?? "active"})`
          : s.mt5.startupResolved
            ? isVi
              ? "Đã kiểm tra lúc khởi động · Chưa kết nối MT5 (chạy chế độ fallback)"
              : "Startup resolved · MT5 disconnected (fallback active)"
            : isVi
              ? "Đang dò tìm điểm cuối MT5..."
              : "Probing MT5 endpoint...",
        badgeText: s.mt5.connected
          ? isVi
            ? "Đã kết nối"
            : "Connected"
          : s.mt5.startupResolved
            ? isVi
              ? "Ngoại tuyến"
              : "Standby"
            : isVi
              ? "Đang dò"
              : "Probing",
        variant: s.mt5.connected
          ? "success"
          : s.mt5.startupResolved
            ? "warning"
            : "info",
        dot: true,
        icon: ServerIcon,
      },
      {
        id: "proprWs",
        name: "ProprWsHub",
        description: isVi
          ? `Luồng WebSocket Propr.xyz · Đang theo dõi ${s.proprWs.trackedMarks} mã`
          : `Propr.xyz WebSocket hub · Tracking ${s.proprWs.trackedMarks} marks`,
        badgeText: s.proprWs.connected
          ? isVi
            ? "Trực tuyến"
            : "Connected"
          : isVi
            ? "Mất kết nối"
            : "Disconnected",
        variant: s.proprWs.connected ? "success" : "warning",
        dot: true,
        icon: GlobeIcon,
      },
      {
        id: "tts",
        name: "TtsManager",
        description: isVi
          ? `Kokoro / Piper neural TTS · ${s.tts.cachedClips} đoạn âm thanh trong cache`
          : `Kokoro / Piper neural TTS · ${s.tts.cachedClips} cached audio clips`,
        badgeText: s.tts.binaryReady
          ? isVi
            ? "Sẵn sàng"
            : "Ready"
          : isVi
            ? "Thiếu binary"
            : "Missing Binary",
        variant: s.tts.binaryReady ? "success" : "warning",
        dot: true,
        icon: ActivityIcon,
      },
      {
        id: "julia",
        name: "JuliaManager",
        description: isVi
          ? `Mô hình cục bộ Julia-1 · Binary: ${s.julia.binaryReady ? "Có" : "Không"} · Model: ${s.julia.modelReady ? "Có" : "Không"} · Cache: ${s.julia.cachedDecisions}`
          : `Local Julia-1 inference · Binary: ${s.julia.binaryReady ? "Yes" : "No"} · Model: ${s.julia.modelReady ? "Yes" : "No"} · Cached: ${s.julia.cachedDecisions}`,
        badgeText:
          s.julia.binaryReady && s.julia.modelReady
            ? isVi
              ? "Sẵn sàng"
              : "Ready"
            : s.julia.binaryReady
              ? isVi
                ? "Thiếu model"
                : "No Model"
              : isVi
                ? "Chưa cài đặt"
                : "Unavailable",
        variant:
          s.julia.binaryReady && s.julia.modelReady
            ? "success"
            : s.julia.binaryReady
              ? "warning"
              : "secondary",
        dot: true,
        icon: CpuIcon,
      },
    ];
  }, [health, isVi]);

  const handleCopyDiagnostics = useCallback(async () => {
    const sanitizedSnapshot = {
      exportedAt: new Date().toISOString(),
      host: health
        ? {
            hostname: health.host.hostname,
            osName: health.host.osName,
            osPlatform: health.host.osPlatform,
            kernelVersion: health.host.kernelVersion,
            arch: health.host.arch,
            systemUptimeSecs: health.host.systemUptimeSecs,
            serverUptimeSecs: health.host.serverUptimeSecs,
          }
        : null,
      health: health
        ? {
            score: health.score,
            status: health.status,
            collectedAt: health.collectedAt,
            cpu: health.cpu.breakdown,
            memoryUsedPct: health.memory.usedPct,
            alerts: health.alerts.map((a) => ({
              severity: a.severity,
              code: a.code,
              title: a.titleEn,
            })),
            services: health.services,
          }
        : null,
      client: {
        browserName: device.browserName,
        osName: device.osName,
        platform: device.platform,
        timezone: device.timezone,
        viewport: device.viewport,
        screen: device.screen,
        devicePixelRatio: device.devicePixelRatio,
        colorGamut: device.colorGamut,
        webgl2: device.webgl2,
        fps,
        frameTimeMs,
        apiLatencyMs,
      },
    };

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(
          JSON.stringify(sanitizedSnapshot, null, 2),
        );
        setCopied(true);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Clipboard API may be blocked in insecure or headless contexts
    }
  }, [health, device, fps, frameTimeMs, apiLatencyMs]);

  return (
    <div className="grid grid-cols-1 gap-1.5 lg:flex-1 lg:min-h-0 lg:grid-cols-12 lg:overflow-hidden">
      <Frame className="lg:col-span-7 flex flex-col min-h-0">
        <Frame.Header className="px-3 py-1.5">
          <Frame.Title>
            {isVi ? "Các dịch vụ & Worker nền" : "Backend Services & Workers"}
          </Frame.Title>
          <Frame.Description className="truncate text-xs">
            {isVi
              ? "Trạng thái 7 thành phần cốt lõi trong charterm_server"
              : "Live health of all 7 core charterm_server subsystems"}
          </Frame.Description>
          <Frame.Action>
            <Button
              variant="outline"
              size="xs"
              onClick={() => void handleCopyDiagnostics()}
            >
              {copied ? (
                <CheckIcon className="size-3.5" />
              ) : (
                <CopyIcon className="size-3.5" />
              )}
              <span>
                {copied
                  ? isVi
                    ? "Đã sao chép JSON"
                    : "Copied JSON"
                  : isVi
                    ? "Sao chép chẩn đoán JSON"
                    : "Copy Diagnostics JSON"}
              </span>
            </Button>
          </Frame.Action>
        </Frame.Header>
        <Frame.Panel className="flex-1 min-h-0 overflow-y-auto [&_[data-slot=frame-row]]:px-3 [&_[data-slot=frame-row]]:py-1.5">
          {rows.length === 0 ? (
            <div className="p-4 text-xs text-muted-foreground">
              {isVi
                ? "Đang chờ dữ liệu trạng thái dịch vụ từ máy chủ."
                : "Waiting for backend subsystem status."}
            </div>
          ) : (
            rows.map((row) => {
              const Icon = row.icon;
              return (
                <Frame.Row key={row.id}>
                  <Frame.Media>
                    <Icon className="size-4 text-muted-foreground" />
                  </Frame.Media>
                  <Frame.Content>
                    <Frame.Title as="p">{row.name}</Frame.Title>
                    <Frame.Description>{row.description}</Frame.Description>
                  </Frame.Content>
                  <Frame.Actions>
                    <Badge variant={row.variant} dot={row.dot} size="sm">
                      {row.badgeText}
                    </Badge>
                  </Frame.Actions>
                </Frame.Row>
              );
            })
          )}
        </Frame.Panel>
      </Frame>

      <Frame className="lg:col-span-5 flex flex-col min-h-0">
        <Frame.Header className="px-3 py-1.5">
          <Frame.Title>
            {isVi ? "Tóm tắt môi trường vận hành" : "Runtime Environment Summary"}
          </Frame.Title>
          <Frame.Description className="truncate text-xs">
            {isVi
              ? "Độ trễ API, thời gian hoạt động và thông số đồ hoạ phiên hiện tại"
              : "API latency, server uptime & active client session"}
          </Frame.Description>
          <Frame.Action>
            <Badge variant="outline" size="sm">
              {health ? health.host.arch : "—"}
            </Badge>
          </Frame.Action>
        </Frame.Header>
        <Frame.Panel className="flex-1 min-h-0 overflow-y-auto [&_[data-slot=frame-row]]:px-3 [&_[data-slot=frame-row]]:py-1.5">
          <Frame.Row>
            <Frame.Media>
              <ServerIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Máy chủ & Thời gian chạy" : "Host & Server Uptime"}
              </Frame.Title>
              <Frame.Description>
                {health
                  ? `${health.host.hostname} · ${health.host.osName} (${health.host.kernelVersion})`
                  : "—"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge variant="info" size="sm">
                {health
                  ? `${isVi ? "Server" : "Srv"} ${formatUptime(health.host.serverUptimeSecs, locale)}`
                  : "—"}
              </Badge>
            </Frame.Actions>
          </Frame.Row>

          <Frame.Row>
            <Frame.Media>
              <ActivityIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Thời gian chạy hệ thống & Tải" : "Host Uptime & Load"}
              </Frame.Title>
              <Frame.Description>
                {health
                  ? `${health.cpu.loadAvg1m.toFixed(2)} / ${health.cpu.loadAvg5m.toFixed(2)} / ${health.cpu.loadAvg15m.toFixed(2)} (1m/5m/15m)`
                  : "—"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge variant="secondary" size="sm">
                {health ? formatUptime(health.host.systemUptimeSecs, locale) : "—"}
              </Badge>
            </Frame.Actions>
          </Frame.Row>

          <Frame.Row>
            <Frame.Media>
              <GaugeIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Hiệu năng Client & Độ trễ API" : "Client Render & API RTT"}
              </Frame.Title>
              <Frame.Description>
                {`${fps} FPS (${frameTimeMs.toFixed(1)} ms/frame) · ${device.viewport.width}×${device.viewport.height} @ ${formatDpr(device.devicePixelRatio)}`}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge variant={apiLatencyMs !== null && apiLatencyMs > 400 ? "warning" : "success"} size="sm">
                {apiLatencyMs !== null ? `${apiLatencyMs} ms` : "—"}
              </Badge>
            </Frame.Actions>
          </Frame.Row>

          <Frame.Row>
            <Frame.Media>
              <CpuIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Trình duyệt & WebGL2 GPU" : "Browser & WebGL2 GPU"}
              </Frame.Title>
              <Frame.Description>
                {device.webgl2.renderer
                  ? `${device.browserName} · ${device.webgl2.renderer}`
                  : `${device.browserName} · ${device.osName}`}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge variant={device.webgl2.supported ? "success" : "warning"} size="sm">
                {device.webgl2.supported ? "GL2" : "2D"}
              </Badge>
            </Frame.Actions>
          </Frame.Row>

          <Frame.Row>
            <Frame.Media>
              <DatabaseIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Tổng dung lượng CSDL & Swap" : "SQLite Footprint & Swap"}
              </Frame.Title>
              <Frame.Description>
                {health
                  ? `SQLite ${formatBytes(health.databases.totalBytes)} · Swap ${health.memory.swapTotalBytes > 0 ? `${formatBytes(health.memory.swapUsedBytes)}/${formatBytes(health.memory.swapTotalBytes)}` : isVi ? "Tắt" : "Off"}`
                  : "—"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge variant="outline" size="sm">
                {health ? `${health.score}/100` : "—"}
              </Badge>
            </Frame.Actions>
          </Frame.Row>

          <Frame.Row>
            <Frame.Media>
              <ShieldCheckIcon className="size-4 text-muted-foreground" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p">
                {isVi ? "Kiểm tra cảnh báo vận hành" : "Active Health & Alert Check"}
              </Frame.Title>
              <Frame.Description>
                {health
                  ? health.alerts.length > 0
                    ? health.alerts.map((a) => (isVi ? a.titleVi : a.titleEn)).join(" · ")
                    : isVi
                      ? "Tất cả ngưỡng CPU, RAM, ổ đĩa và nhiệt độ đều an toàn"
                      : "All CPU, RAM, disk & thermal thresholds nominal"
                  : "—"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge
                variant={
                  !health
                    ? "secondary"
                    : health.alerts.some((a) => a.severity === "critical")
                      ? "destructive"
                      : health.alerts.length > 0
                        ? "warning"
                        : "success"
                }
                dot
                size="sm"
              >
                {!health
                  ? "—"
                  : health.alerts.length > 0
                    ? `${health.alerts.length} ${isVi ? "cảnh báo" : "alerts"}`
                    : isVi
                      ? "An toàn"
                      : "All Clear"}
              </Badge>
            </Frame.Actions>
          </Frame.Row>
        </Frame.Panel>
      </Frame>
    </div>
  );
}
