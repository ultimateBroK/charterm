"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  CpuIcon,
  GaugeIcon,
  HardDriveIcon,
  MemoryStickIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Kpi, type KpiTone } from "@/components/panelui/kpi";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Tabs } from "@/components/panelui/tabs";
import { Tooltip } from "@/components/panelui/tooltip";
import { useSystemHealth } from "@/hooks/use-system-health";
import { useI18n } from "@/lib/i18n";
import { formatBytes, healthToneForPct } from "@/lib/system/device-info";
import type {
  DeviceSnapshot,
  HealthHistoryPoint,
  PollIntervalOption,
  SemanticTone,
  SystemHealthResponse,
  SystemHealthTab,
} from "@/lib/system/types";
import { SystemHealthDeviceTab } from "./system-health-device-tab";
import { SystemHealthHardwareTab } from "./system-health-hardware-tab";
import { SystemHealthOverviewTab } from "./system-health-overview-tab";
import { SystemHealthServicesTab } from "./system-health-services-tab";

export interface SystemHealthPageContentProps {
  health: SystemHealthResponse | null;
  device: DeviceSnapshot;
  history: HealthHistoryPoint[];
  fps: number;
  frameTimeMs: number;
  apiLatencyMs: number | null;
  loading: boolean;
  fetching: boolean;
  error: string | null;
  lastUpdatedAt?: number | null;
  pollIntervalMs: PollIntervalOption;
  onPollIntervalChange: (next: PollIntervalOption) => void;
  onRefetch: () => void;
  activeTab?: SystemHealthTab;
  onTabChange?: (tab: SystemHealthTab) => void;
}

const POLL_OPTIONS: readonly PollIntervalOption[] = [2000, 5000, 0];

function toKpiIconTone(tone: SemanticTone): KpiTone {
  if (tone === "success") return "good";
  if (tone === "destructive") return "bad";
  return "neutral";
}

function statusBadgeMeta(
  health: SystemHealthResponse | null,
  loading: boolean,
  error: string | null,
  isVi: boolean,
): { variant: BadgeVariant; label: string } {
  if (error && !health) {
    return { variant: "destructive", label: isVi ? "Mất kết nối" : "Offline" };
  }
  if (!health && loading) {
    return { variant: "info", label: isVi ? "Đang tải" : "Loading" };
  }
  if (health?.status === "critical") {
    return { variant: "destructive", label: isVi ? "Nguy cấp" : "Critical" };
  }
  if (health?.status === "degraded") {
    return { variant: "warning", label: isVi ? "Cảnh báo" : "Degraded" };
  }
  if (health?.status === "healthy") {
    return { variant: "success", label: isVi ? "Ổn định" : "Healthy" };
  }
  return { variant: "secondary", label: isVi ? "Chờ dữ liệu" : "Idle" };
}

function countReadyServices(health: SystemHealthResponse | null): number {
  if (!health) return 0;
  const s = health.services;
  return [
    s.mainDb.ok,
    s.candleDb.ok,
    s.forexCache.maxEntries > 0,
    s.mt5.connected,
    s.proprWs.connected,
    s.tts.binaryReady,
    s.julia.binaryReady && s.julia.modelReady,
  ].filter(Boolean).length;
}

/** Pure presentational system health & device diagnostics surface composed with PanelUI. */
export function SystemHealthPageContent({
  health,
  device,
  history,
  fps,
  frameTimeMs,
  apiLatencyMs,
  loading,
  fetching,
  error,
  lastUpdatedAt = null,
  pollIntervalMs,
  onPollIntervalChange,
  onRefetch,
  activeTab,
  onTabChange,
}: SystemHealthPageContentProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [internalTab, setInternalTab] = useState<SystemHealthTab>("overview");
  const currentTab = activeTab ?? internalTab;

  const handleTabChange = (next: unknown) => {
    const tab = String(next) as SystemHealthTab;
    if (activeTab === undefined) setInternalTab(tab);
    onTabChange?.(tab);
  };

  const cpuSeries = useMemo(() => history.map((p) => p.cpuPct), [history]);
  const ramSeries = useMemo(() => history.map((p) => p.ramPct), [history]);
  const fpsSeries = useMemo(() => history.map((p) => p.fps), [history]);

  const cpuDelta = useMemo(() => {
    if (cpuSeries.length < 2) return null;
    const prev = cpuSeries[cpuSeries.length - 2]!;
    const curr = cpuSeries[cpuSeries.length - 1]!;
    return Number((curr - prev).toFixed(1));
  }, [cpuSeries]);

  const peakDisk = useMemo(() => {
    if (!health || health.disks.length === 0) return null;
    return health.disks.reduce((peak, d) => (d.usedPct > peak.usedPct ? d : peak));
  }, [health]);

  const cpuPct = health?.cpu.breakdown.usagePct ?? 0;
  const ramPct = health?.memory.usedPct ?? 0;
  const diskPct = peakDisk?.usedPct ?? 0;

  const cpuTone = health ? healthToneForPct(cpuPct, 75, 90) : "success";
  const ramTone = health ? healthToneForPct(ramPct, 80, 92) : "success";
  const diskTone = peakDisk ? healthToneForPct(diskPct, 85, 93) : "success";
  const fpsHealthy = fps >= 45 && (apiLatencyMs ?? 0) < 300;

  const statusMeta = statusBadgeMeta(health, loading, error, isVi);
  const alerts = health?.alerts ?? [];
  const hasDiagnosticsBanner = Boolean(error) || alerts.length > 0;
  const alertTone =
    error || alerts.some((a) => a.severity === "critical")
      ? "destructive"
      : "warning";

  const readyServiceCount = useMemo(() => countReadyServices(health), [health]);
  const lastUpdatedText = useMemo(() => {
    if (!lastUpdatedAt) return isVi ? "Chưa đồng bộ" : "Not synced yet";
    return new Date(lastUpdatedAt).toLocaleTimeString(
      locale === "vi" ? "vi-VN" : "en-US",
      { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" },
    );
  }, [lastUpdatedAt, isVi, locale]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-2 sm:p-3">
      <header className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/45 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <ActivityIcon className="size-4 shrink-0 text-primary" />
            <h1 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {isVi ? "Sức khoẻ hệ thống" : "System Health"}
            </h1>
            <Badge
              variant={statusMeta.variant}
              dot={pollIntervalMs > 0 && !error ? "pulse" : true}
              size="sm"
            >
              {statusMeta.label}
            </Badge>
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {health
              ? `${health.host.hostname} · ${health.host.osName} · ${health.cpu.model}`
              : isVi
                ? "Đang kết nối telemetry máy chủ..."
                : "Connecting to host telemetry..."}
            {` · ${isVi ? "Thiết bị hiện tại" : "Current Device"}: ${device.browserName} (${device.osName})`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1.5 rounded-xl border border-border/75 bg-card/82 px-3 py-1.5 text-xs font-medium text-muted-foreground"
            aria-label={isVi ? "Điểm sức khoẻ tổng hợp" : "Composite health score"}
          >
            <span>{isVi ? "Điểm" : "Score"}</span>
            <RollingNumber
              value={health ? health.score : Number.NaN}
              format={{ maximumFractionDigits: 0 }}
              locales={locale === "vi" ? "vi-VN" : "en-US"}
              className="text-sm font-semibold text-foreground"
            />
            <span className="text-muted-foreground">/100</span>
          </div>

          <ButtonGroup
            aria-label={isVi ? "Tần suất cập nhật" : "Polling interval"}
          >
            {POLL_OPTIONS.map((opt) => {
              const active = pollIntervalMs === opt;
              const label =
                opt === 0
                  ? isVi
                    ? "Tạm dừng"
                    : "Pause"
                  : `${opt / 1000}s`;
              return (
                <Button
                  key={opt}
                  variant="outline"
                  size="sm"
                  aria-pressed={active}
                  data-active={active ? "true" : undefined}
                  onClick={() => onPollIntervalChange(opt)}
                >
                  {label}
                </Button>
              );
            })}
          </ButtonGroup>

          <Tooltip>
            <Tooltip.Trigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  loading={fetching}
                  onClick={onRefetch}
                  aria-label={isVi ? "Làm mới dữ liệu" : "Refresh telemetry"}
                />
              }
            >
              <RefreshCwIcon className="size-3.5" />
              <span>{isVi ? "Làm mới" : "Refresh"}</span>
            </Tooltip.Trigger>
            <Tooltip.Content variant="outline">
              {isVi
                ? `Cập nhật gần nhất: ${lastUpdatedText}`
                : `Last updated: ${lastUpdatedText}`}
            </Tooltip.Content>
          </Tooltip>
        </div>
      </header>

      {hasDiagnosticsBanner ? (
        <Alert tone={alertTone} variant="default">
          <Alert.Icon />
          <Alert.Title>
            {error
              ? isVi
                ? "Lỗi thu thập telemetry máy chủ"
                : "Host telemetry collection error"
              : isVi
                ? `Phát hiện ${alerts.length} cảnh báo hiệu năng hệ thống`
                : `${alerts.length} system diagnostic alert${alerts.length === 1 ? "" : "s"} active`}
          </Alert.Title>
          <Alert.Description>
            {error
              ? error
              : isVi
                ? "Kiểm tra các mục chi tiết bên dưới để xử lý tài nguyên đang vượt ngưỡng."
                : "Review the active threshold advisories below to resolve resource pressure."}
          </Alert.Description>
          {alerts.length > 0 ? (
            <Alert.Details
              label={
                isVi
                  ? `Chi tiết chẩn đoán (${alerts.length})`
                  : `View diagnostics (${alerts.length})`
              }
              defaultOpen
            >
              {alerts.map((item) => (
                <Alert.Item key={item.code}>
                  <span className="font-medium text-foreground">
                    {isVi ? item.titleVi : item.titleEn}
                  </span>
                  {` — ${isVi ? item.detailVi : item.detailEn}`}
                </Alert.Item>
              ))}
            </Alert.Details>
          ) : null}
          <Alert.Actions>
            <Button
              variant="outline"
              size="sm"
              loading={fetching}
              onClick={onRefetch}
            >
              {isVi ? "Kiểm tra lại" : "Re-check"}
            </Button>
          </Alert.Actions>
        </Alert>
      ) : null}

      <section
        aria-label={isVi ? "Chỉ số sức khoẻ chính" : "Primary health KPIs"}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Kpi surface>
          <Kpi.Header>
            <Kpi.Icon tone={health ? toKpiIconTone(cpuTone) : "neutral"}>
              <CpuIcon />
            </Kpi.Icon>
            <Kpi.Title>{isVi ? "CPU Máy chủ" : "Host CPU"}</Kpi.Title>
            <Kpi.Actions>
              <Badge variant={health ? cpuTone : "secondary"} size="sm">
                {health
                  ? `${health.cpu.physicalCores}C/${health.cpu.logicalCores}T`
                  : "—"}
              </Badge>
            </Kpi.Actions>
          </Kpi.Header>
          <Kpi.Content>
            <Kpi.Stat>
              <Kpi.Value>
                {health ? `${cpuPct.toFixed(1)}%` : "—"}
              </Kpi.Value>
              {cpuDelta !== null ? (
                <Kpi.Trend
                  value={cpuDelta}
                  goodDirection="down"
                  caption={isVi ? "so với mẫu trước" : "vs prev sample"}
                />
              ) : null}
            </Kpi.Stat>
          </Kpi.Content>
          {cpuSeries.length >= 2 ? (
            <Kpi.Chart
              data={cpuSeries}
              color={cpuTone}
              filled
              height={44}
              label={isVi ? "Xu hướng sử dụng CPU" : "CPU usage trend"}
            />
          ) : null}
          <Kpi.Footer>
            <span className="truncate">
              {health
                ? `${health.cpu.model} · ${isVi ? "Tải" : "Load"} ${health.cpu.loadAvg1m.toFixed(2)}`
                : isVi
                  ? "Đang chờ dữ liệu CPU"
                  : "Waiting for CPU telemetry"}
            </span>
          </Kpi.Footer>
        </Kpi>

        <Kpi surface>
          <Kpi.Header>
            <Kpi.Icon tone={health ? toKpiIconTone(ramTone) : "neutral"}>
              <MemoryStickIcon />
            </Kpi.Icon>
            <Kpi.Title>{isVi ? "Bộ nhớ RAM" : "Memory (RAM)"}</Kpi.Title>
            <Kpi.Actions>
              <Badge variant={health ? ramTone : "secondary"} size="sm">
                {health ? `${ramPct.toFixed(1)}%` : "—"}
              </Badge>
            </Kpi.Actions>
          </Kpi.Header>
          <Kpi.Content>
            <Kpi.Stat>
              <Kpi.Value>
                {health ? formatBytes(health.memory.usedBytes) : "—"}
              </Kpi.Value>
            </Kpi.Stat>
          </Kpi.Content>
          {ramSeries.length >= 2 ? (
            <Kpi.Chart
              data={ramSeries}
              color={ramTone}
              filled
              height={44}
              label={isVi ? "Xu hướng sử dụng RAM" : "RAM usage trend"}
            />
          ) : null}
          <Kpi.Footer>
            <span className="truncate">
              {health
                ? `${isVi ? "Tổng" : "Total"} ${formatBytes(health.memory.totalBytes)} · ${isVi ? "Khả dụng" : "Avail"} ${formatBytes(health.memory.availableBytes)}`
                : isVi
                  ? "Đang chờ dữ liệu bộ nhớ"
                  : "Waiting for memory telemetry"}
            </span>
          </Kpi.Footer>
        </Kpi>

        <Kpi surface>
          <Kpi.Header>
            <Kpi.Icon tone={peakDisk ? toKpiIconTone(diskTone) : "neutral"}>
              <HardDriveIcon />
            </Kpi.Icon>
            <Kpi.Title>
              {isVi ? "Ổ đĩa & SQLite" : "Storage & DB"}
            </Kpi.Title>
            <Kpi.Actions>
              <Badge variant={peakDisk ? diskTone : "secondary"} size="sm">
                {peakDisk ? `${diskPct.toFixed(1)}%` : "—"}
              </Badge>
            </Kpi.Actions>
          </Kpi.Header>
          <Kpi.Content>
            <Kpi.Stat>
              <Kpi.Value>
                {health ? formatBytes(health.databases.totalBytes) : "—"}
              </Kpi.Value>
            </Kpi.Stat>
          </Kpi.Content>
          <Kpi.Progress
            value={diskPct}
            maxValue={100}
            color={peakDisk ? diskTone : "primary"}
            size="sm"
            label={peakDisk ? peakDisk.mountPoint : "/"}
            showValueLabel
            valueLabel={peakDisk ? undefined : "—"}
          />
          <Kpi.Footer>
            <span className="truncate">
              {peakDisk
                ? `${formatBytes(peakDisk.usedBytes)} / ${formatBytes(peakDisk.totalBytes)}`
                : isVi
                  ? "Chưa có dữ liệu ổ đĩa"
                  : "Waiting for disk telemetry"}
            </span>
          </Kpi.Footer>
        </Kpi>

        <Kpi surface>
          <Kpi.Header>
            <Kpi.Icon tone={fpsHealthy ? "good" : "neutral"}>
              <GaugeIcon />
            </Kpi.Icon>
            <Kpi.Title>
              {isVi ? "Client FPS & Độ trễ" : "Client FPS & RTT"}
            </Kpi.Title>
            <Kpi.Actions>
              <Badge
                variant={
                  apiLatencyMs !== null && apiLatencyMs > 400 ? "warning" : "info"
                }
                size="sm"
              >
                {apiLatencyMs !== null ? `${apiLatencyMs} ms` : "—"}
              </Badge>
            </Kpi.Actions>
          </Kpi.Header>
          <Kpi.Content>
            <Kpi.Stat>
              <Kpi.Value>{`${fps} FPS`}</Kpi.Value>
            </Kpi.Stat>
          </Kpi.Content>
          {fpsSeries.length >= 2 ? (
            <Kpi.Chart
              data={fpsSeries}
              color="info"
              filled
              height={44}
              label={isVi ? "Xu hướng FPS trình duyệt" : "Client FPS trend"}
            />
          ) : null}
          <Kpi.Footer>
            <span className="truncate">
              {`${frameTimeMs.toFixed(1)} ms/frame · ${device.viewport.width > 0 ? `${device.viewport.width}×${device.viewport.height}` : "—"}`}
            </span>
          </Kpi.Footer>
        </Kpi>
      </section>

      <Tabs
        variant="segmented"
        value={currentTab}
        onValueChange={handleTabChange}
      >
        <Tabs.List
          aria-label={
            isVi ? "Các mục chẩn đoán hệ thống" : "System diagnostics sections"
          }
        >
          <Tabs.Trigger value="overview">
            <span>{isVi ? "Tổng quan" : "Overview"}</span>
            <Tabs.Badge>
              {alerts.length > 0
                ? alerts.length
                : health
                  ? `${health.score}%`
                  : "—"}
            </Tabs.Badge>
          </Tabs.Trigger>
          <Tabs.Trigger value="device">
            <span>{isVi ? "Thiết bị hiện tại" : "Current Device"}</span>
            <Tabs.Badge>{device.webgl2.supported ? "GL2" : "2D"}</Tabs.Badge>
          </Tabs.Trigger>
          <Tabs.Trigger value="hardware">
            <span>{isVi ? "Phần cứng & Lưu trữ" : "Hardware & Storage"}</span>
            <Tabs.Badge>
              {health ? health.cpu.logicalCores : "—"}
            </Tabs.Badge>
          </Tabs.Trigger>
          <Tabs.Trigger value="services">
            <span>{isVi ? "Dịch vụ & Tiện ích" : "Services & Diagnostics"}</span>
            <Tabs.Badge>{health ? `${readyServiceCount}/7` : "—"}</Tabs.Badge>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="overview">
          <SystemHealthOverviewTab
            health={health}
            device={device}
            history={history}
            loading={loading}
            paused={pollIntervalMs === 0}
          />
        </Tabs.Content>

        <Tabs.Content value="device">
          <SystemHealthDeviceTab health={health} device={device} />
        </Tabs.Content>

        <Tabs.Content value="hardware">
          <SystemHealthHardwareTab health={health} loading={loading} />
        </Tabs.Content>

        <Tabs.Content value="services">
          <SystemHealthServicesTab
            health={health}
            device={device}
            fps={fps}
            frameTimeMs={frameTimeMs}
            apiLatencyMs={apiLatencyMs}
          />
        </Tabs.Content>
      </Tabs>
    </div>
  );
}

/** Stateful /system page shell connected to live polling hook useSystemHealth. */
export function SystemHealthPage() {
  const [pollIntervalMs, setPollIntervalMs] =
    useState<PollIntervalOption>(2000);
  const {
    health,
    device,
    history,
    fps,
    frameTimeMs,
    apiLatencyMs,
    loading,
    fetching,
    error,
    lastUpdatedAt,
    refetch,
  } = useSystemHealth(pollIntervalMs);

  return (
    <SystemHealthPageContent
      health={health}
      device={device}
      history={history}
      fps={fps}
      frameTimeMs={frameTimeMs}
      apiLatencyMs={apiLatencyMs}
      loading={loading}
      fetching={fetching}
      error={error}
      lastUpdatedAt={lastUpdatedAt}
      pollIntervalMs={pollIntervalMs}
      onPollIntervalChange={setPollIntervalMs}
      onRefetch={refetch}
    />
  );
}
