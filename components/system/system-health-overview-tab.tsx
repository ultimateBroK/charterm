"use client";

import { useMemo } from "react";
import { CpuIcon, HardDriveIcon, MemoryStickIcon, ThermometerIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { PieChart, type PieDatum } from "@/components/panelui/pie-chart";
import { Progress } from "@/components/panelui/progress";
import { RadarChart } from "@/components/panelui/radar-chart";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { RangeMeter } from "@/components/panelui/range-meter";
import { useI18n } from "@/lib/i18n";
import {
  buildRadarProfile,
  formatBytes,
  formatFreqMhz,
  formatUptime,
  healthToneForPct,
} from "@/lib/system/device-info";
import type {
  DeviceSnapshot,
  HealthHistoryPoint,
  SystemHealthResponse,
  SystemHealthStatus,
} from "@/lib/system/types";

export interface SystemHealthOverviewTabProps {
  health: SystemHealthResponse | null;
  device: DeviceSnapshot;
  history: HealthHistoryPoint[];
  loading: boolean;
  paused?: boolean;
}

function clampBetween(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function statusBadgeVariant(status: SystemHealthStatus): "success" | "warning" | "destructive" {
  if (status === "critical") return "destructive";
  if (status === "degraded") return "warning";
  return "success";
}

/** Overview tab: compact 2-row AMOLED fit — threshold meters on top, 3-column charts + summary below. */
export function SystemHealthOverviewTab({
  health,
  device,
  history,
  loading,
  paused = false,
}: SystemHealthOverviewTabProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const radarData = useMemo(
    () => buildRadarProfile(health, device, locale),
    [health, device, locale],
  );

  const cpuPct = clampBetween(health?.cpu.breakdown.usagePct ?? 0, 0, 100);
  const ramPct = clampBetween(health?.memory.usedPct ?? 0, 0, 100);

  const peakDisk = useMemo(() => {
    if (!health || health.disks.length === 0) return null;
    return health.disks.reduce((peak, disk) =>
      disk.usedPct > peak.usedPct ? disk : peak,
    );
  }, [health]);
  const diskPeakPct = clampBetween(peakDisk?.usedPct ?? 0, 0, 100);

  const peakThermal = useMemo(() => {
    if (!health || health.thermals.length === 0) return null;
    return health.thermals.reduce((peak, sensor) =>
      sensor.tempC > peak.tempC ? sensor : peak,
    );
  }, [health]);
  const thermalTempC = peakThermal?.tempC ?? 0;
  const thermalMeterVal = clampBetween(peakThermal ? thermalTempC : 20, 20, 105);
  const cpuFreqLabel = formatFreqMhz(health?.cpu.freqMhz);

  const ramSlices = useMemo<PieDatum[]>(() => {
    if (!health || health.memory.totalBytes <= 0) return [];
    const { usedBytes, availableBytes, cachedBytes, buffersBytes } = health.memory;
    const cacheAndBuffers = Math.min(availableBytes, cachedBytes + buffersBytes);
    const freeBytes = Math.max(0, availableBytes - cacheAndBuffers);
    return [
      {
        label: isVi ? "Đang dùng" : "Active Used",
        value: usedBytes,
        color: "primary",
      },
      {
        label: isVi ? "Đệm & Cache" : "Cached & Buffers",
        value: cacheAndBuffers,
        color: "info",
      },
      {
        label: isVi ? "Còn trống" : "Free",
        value: freeBytes,
        color: "warning",
      },
    ];
  }, [health, isVi]);

  const cpuSeriesLabels = useMemo(
    () => ({
      userPct: isVi ? "Người dùng" : "User",
      systemPct: isVi ? "Hệ thống" : "System",
      iowaitPct: isVi ? "Chờ I/O" : "I/O Wait",
    }),
    [isVi],
  );

  const areaChartData = useMemo<AreaChartDatum[]>(
    () =>
      history.map((point) => ({
        tsLabel: point.tsLabel,
        userPct: point.userPct,
        systemPct: point.systemPct,
        iowaitPct: point.iowaitPct,
      })),
    [history],
  );

  return (
    <div className="flex flex-col gap-1.5 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* Row 1: Compact Live Utilization Thresholds */}
      <Frame variant="band" className="shrink-0">
        <Frame.Header className="px-2.5 pt-1 pb-1.5">
          <Frame.Title className="text-xs">
            {isVi ? "Biên độ tải trực tiếp" : "Live Utilization Thresholds"}
          </Frame.Title>
          <Frame.Action>
            <Badge
              variant={health ? statusBadgeVariant(health.status) : "secondary"}
              dot
              size="sm"
            >
              {health
                ? `${isVi ? "Điểm" : "Score"} ${health.score}/100`
                : isVi
                  ? "Đang chờ"
                  : "Waiting"}
            </Badge>
          </Frame.Action>
        </Frame.Header>
        <Frame.Panel className="p-2.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <RangeMeter.Label className="text-xs">
                  {health
                    ? `${isVi ? "Tải CPU" : "CPU Load"} (${health.cpu.logicalCores}T)`
                    : isVi
                      ? "Tải CPU"
                      : "CPU Load"}
                </RangeMeter.Label>
              </div>
              <RangeMeter
                min={0}
                max={100}
                value={cpuPct}
                marker={75}
                ticks={29}
                size="compact"
                color={health ? healthToneForPct(cpuPct, 75, 90) : "primary"}
                formatValue={(v) => `${v.toFixed(1)}%`}
                label={isVi ? "Tỷ lệ sử dụng CPU" : "Host CPU Utilization"}
                valueText={`${cpuPct.toFixed(1)}%`}
              >
                <CpuIcon />
              </RangeMeter>
              <RangeMeter.Scale start="0%" end="100%" />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <RangeMeter.Label className="text-xs">
                  {health
                    ? `${isVi ? "Mức dùng RAM" : "RAM Usage"} (${formatBytes(health.memory.totalBytes)})`
                    : isVi
                      ? "Mức dùng RAM"
                      : "RAM Usage"}
                </RangeMeter.Label>
              </div>
              <RangeMeter
                min={0}
                max={100}
                value={ramPct}
                marker={80}
                ticks={29}
                size="compact"
                color={health ? healthToneForPct(ramPct, 80, 92) : "primary"}
                formatValue={(v) => `${v.toFixed(1)}%`}
                label={isVi ? "Áp lực bộ nhớ RAM" : "Host RAM Pressure"}
                valueText={`${ramPct.toFixed(1)}%`}
              >
                <MemoryStickIcon />
              </RangeMeter>
              <RangeMeter.Scale start="0%" end="100%" />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <RangeMeter.Label className="truncate text-xs">
                  {peakDisk
                    ? `${isVi ? "Ổ đĩa cao nhất" : "Disk Peak"} (${peakDisk.mountPoint})`
                    : isVi
                      ? "Ổ đĩa cao nhất"
                      : "Disk Peak"}
                </RangeMeter.Label>
              </div>
              <RangeMeter
                min={0}
                max={100}
                value={diskPeakPct}
                marker={85}
                ticks={29}
                size="compact"
                color={peakDisk ? healthToneForPct(diskPeakPct, 85, 93) : "primary"}
                formatValue={(v) => `${v.toFixed(1)}%`}
                label={isVi ? "Dung lượng phân vùng cao nhất" : "Highest Disk Mount Usage"}
                valueText={`${diskPeakPct.toFixed(1)}%`}
              >
                <HardDriveIcon />
              </RangeMeter>
              <RangeMeter.Scale start="0%" end="100%" />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <RangeMeter.Label className="truncate text-xs">
                  {peakThermal
                    ? `${isVi ? "Nhiệt độ cao nhất" : "Thermal Peak"} (${peakThermal.label})`
                    : isVi
                      ? "Nhiệt độ cao nhất"
                      : "Thermal Peak"}
                </RangeMeter.Label>
              </div>
              <RangeMeter
                min={20}
                max={105}
                value={thermalMeterVal}
                marker={75}
                ticks={29}
                size="compact"
                color={peakThermal ? healthToneForPct(thermalTempC, 75, 85) : "info"}
                formatValue={() => (peakThermal ? `${thermalTempC.toFixed(1)}°C` : "—")}
                label={isVi ? "Nhiệt độ cảm biến cao nhất" : "Peak Thermal Sensor"}
                valueText={
                  peakThermal
                    ? `${peakThermal.label} ${thermalTempC.toFixed(1)}°C`
                    : isVi
                      ? "Không có cảm biến"
                      : "No sensor"
                }
              >
                <ThermometerIcon />
              </RangeMeter>
              <RangeMeter.Scale start="20°C" end="105°C" />
            </div>
          </div>
        </Frame.Panel>
      </Frame>

      {/* Row 2: 3-Column Analytical Grid filling remaining desktop viewport height */}
      <div className="grid grid-cols-1 gap-1.5 lg:flex-1 lg:min-h-0 lg:grid-cols-12 lg:overflow-hidden">
        {/* Col 1: 6-Axis Radar + Host Identity / Uptime Footer */}
        <Card size="sm" className="lg:col-span-3 flex flex-col min-h-0">
          <Card.Header>
            <Card.Title>
              {isVi ? "Hồ sơ cân bằng hệ thống" : "System Balance Profile"}
            </Card.Title>
            <Card.Description>
              {isVi
                ? "Điểm sức khoẻ 6 trục [0–100]"
                : "6-axis composite health [0–100]"}
            </Card.Description>
            <Card.Action>
              <Badge variant="outline" size="sm">
                {health ? `${health.score}/100` : "—"}
              </Badge>
            </Card.Action>
          </Card.Header>
          <Card.Content className="flex flex-1 min-h-0 flex-col items-center justify-between gap-2 py-2">
            {!health && !loading ? (
              <div className="flex min-h-[160px] flex-1 items-center justify-center text-center text-xs text-muted-foreground">
                {isVi
                  ? "Không thể tải hồ sơ radar khi thiếu dữ liệu máy chủ."
                  : "Radar profile unavailable without host telemetry."}
              </div>
            ) : (
              <>
                <div className="flex flex-1 min-h-0 items-center justify-center">
                  <RadarChart
                    data={radarData}
                    axisKey="axis"
                    domain={[0, 100]}
                    size={184}
                    status={loading || !health ? "loading" : "ready"}
                    label={
                      isVi
                        ? "Biểu đồ radar 6 trục sức khoẻ hệ thống"
                        : "6-axis system health radar chart"
                    }
                  >
                    <RadarChart.Grid circular rings={4} />
                    <RadarChart.Axis fontSize={10} />
                    <RadarChart.Series
                      dataKey="score"
                      name={isVi ? "Điểm" : "Score"}
                      color="primary"
                      showDots
                    />
                    <RadarChart.Tooltip formatValue={(v) => `${Math.round(v)}/100`} />
                  </RadarChart>
                </div>
                <div className="grid w-full shrink-0 grid-cols-3 gap-1">
                  {radarData.map((axis) => (
                    <div
                      key={axis.axis}
                      className="flex items-center justify-between gap-1 rounded-md border border-border/60 bg-background/60 px-2 py-1 text-[11px] tabular-nums"
                    >
                      <span className="truncate text-muted-foreground">{axis.axis}</span>
                      <span className="font-mono font-semibold text-foreground">
                        {Math.round(axis.score)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card.Content>
          <Card.Footer variant="panel" className="flex-col items-stretch gap-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-muted-foreground">
                {health ? `${health.host.hostname} · ${health.host.arch}` : "—"}
              </span>
              <span className="shrink-0 font-mono text-foreground">
                {health
                  ? `${health.cpu.loadAvg1m.toFixed(2)}/${health.cpu.loadAvg5m.toFixed(2)}/${health.cpu.loadAvg15m.toFixed(2)}`
                  : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-muted-foreground">
              <span className="truncate">
                {health ? health.host.kernelVersion : "—"}
              </span>
              <span className="shrink-0 font-mono">
                {health
                  ? `${isVi ? "Máy" : "Host"} ${formatUptime(health.host.systemUptimeSecs, locale)}`
                  : "—"}
              </span>
            </div>
          </Card.Footer>
        </Card>

        {/* Col 2: Stacked CPU Breakdown AreaChart */}
        <Card size="sm" className="lg:col-span-5 flex flex-col min-h-0">
          <Card.Header>
            <Card.Title>
              {isVi ? "Phân bổ CPU theo thời gian" : "CPU Breakdown Over Time"}
            </Card.Title>
            <Card.Description>
              {isVi
                ? "Người dùng · Hệ thống · Chờ I/O (tối đa 30 mẫu)"
                : "User · System · I/O Wait (up to 30 rolling samples)"}
            </Card.Description>
            <Card.Action>
              <Badge variant="secondary" size="sm">
                {`${history.length}/30`}
              </Badge>
            </Card.Action>
          </Card.Header>
          <Card.Content className="flex flex-1 min-h-0 flex-col justify-center">
            {history.length < 2 ? (
              <div className="flex min-h-[180px] flex-col items-center justify-center gap-2.5 text-center">
                {paused ? (
                  <>
                    <Badge variant="secondary">
                      {isVi
                        ? `Đã tạm dừng lấy mẫu (${history.length}/2)`
                        : `Polling paused (${history.length}/2)`}
                    </Badge>
                    <p className="text-xs text-muted-foreground">
                      {isVi
                        ? "Bật lại chu kỳ lấy mẫu hoặc bấm Làm mới để thu thập thêm mẫu biểu đồ."
                        : "Resume polling or press Refresh to collect another timeline sample."}
                    </p>
                    {history[0] ? (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {`${history[0].tsLabel} — ${cpuSeriesLabels.userPct}: ${history[0].userPct.toFixed(1)}% · ${cpuSeriesLabels.systemPct}: ${history[0].systemPct.toFixed(1)}% · ${cpuSeriesLabels.iowaitPct}: ${history[0].iowaitPct.toFixed(1)}%`}
                      </p>
                    ) : null}
                  </>
                ) : loading || history.length === 1 ? (
                  <>
                    <Badge variant="info" dot="pulse">
                      {isVi
                        ? `Đang thu thập mẫu chuỗi thời gian (${history.length}/2)`
                        : `Collecting timeline samples (${history.length}/2)`}
                    </Badge>
                    <Progress
                      indeterminate
                      size="xs"
                      color="info"
                      className="max-w-xs"
                      label={
                        isVi
                          ? "Đang chờ chu kỳ lấy mẫu tiếp theo"
                          : "Waiting for next poll sample"
                      }
                    />
                    {history[0] ? (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {`${history[0].tsLabel} — ${cpuSeriesLabels.userPct}: ${history[0].userPct.toFixed(1)}% · ${cpuSeriesLabels.systemPct}: ${history[0].systemPct.toFixed(1)}% · ${cpuSeriesLabels.iowaitPct}: ${history[0].iowaitPct.toFixed(1)}%`}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {isVi
                      ? "Chưa có dữ liệu chuỗi thời gian CPU."
                      : "No CPU timeline samples collected yet."}
                  </p>
                )}
              </div>
            ) : (
              <AreaChart
                data={areaChartData}
                xDataKey="tsLabel"
                stacked
                yDomain={[0, 100]}
                aspectRatio={1.95}
                label={
                  isVi
                    ? "Biểu đồ miền phân bổ tải CPU theo thời gian"
                    : "Stacked CPU utilization timeline"
                }
              >
                <AreaChart.Header legend labels={cpuSeriesLabels} />
                <AreaChart.Grid rows={4} />
                <AreaChart.Area dataKey="userPct" color="primary" />
                <AreaChart.Area dataKey="systemPct" color="info" />
                <AreaChart.Area dataKey="iowaitPct" color="warning" />
                <AreaChart.XAxis ticks={5} />
                <AreaChart.YAxis ticks={4} format={(v) => `${Math.round(v)}%`} />
                <AreaChart.Tooltip
                  labels={cpuSeriesLabels}
                  formatValue={(v) => `${v.toFixed(1)}%`}
                />
              </AreaChart>
            )}
          </Card.Content>
          <Card.Footer variant="panel" className="flex-col items-stretch gap-1 text-xs">
            <div className="flex items-center justify-between gap-2 tabular-nums">
              <span className="truncate text-muted-foreground">
                {health
                  ? `${cpuSeriesLabels.userPct} ${health.cpu.breakdown.userPct.toFixed(1)}% · ${cpuSeriesLabels.systemPct} ${health.cpu.breakdown.systemPct.toFixed(1)}% · ${cpuSeriesLabels.iowaitPct} ${health.cpu.breakdown.iowaitPct.toFixed(1)}%`
                  : "—"}
              </span>
              <span className="shrink-0 font-mono text-foreground">
                {health
                  ? `${isVi ? "Rảnh" : "Idle"} ${health.cpu.breakdown.idlePct.toFixed(1)}%`
                  : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-muted-foreground">
              <span className="truncate">
                {health ? health.cpu.model : "—"}
              </span>
              <span className="shrink-0 font-mono tabular-nums">
                {health
                  ? `${health.cpu.physicalCores}C/${health.cpu.logicalCores}T${cpuFreqLabel ? ` · ${cpuFreqLabel}` : ""}`
                  : "—"}
              </span>
            </div>
          </Card.Footer>
        </Card>

        {/* Col 3: Memory Allocation PieChart + Swap Progress Footer */}
        <Card size="sm" className="lg:col-span-4 flex flex-col min-h-0">
          <Card.Header>
            <Card.Title>
              {isVi ? "Phân bổ bộ nhớ RAM" : "Memory Allocation"}
            </Card.Title>
            <Card.Description>
              {isVi
                ? "Đang dùng thực tế · Cache · Trống"
                : "Working set · Cache/buffers · Free"}
            </Card.Description>
            <Card.Action>
              <Badge
                variant={health ? healthToneForPct(ramPct, 80, 92) : "secondary"}
                size="sm"
              >
                {health ? `${ramPct.toFixed(1)}%` : "—"}
              </Badge>
            </Card.Action>
          </Card.Header>
          <Card.Content className="flex flex-1 min-h-0 items-center justify-center py-1">
            {!health || ramSlices.length === 0 ? (
              <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                {loading ? (
                  <Progress
                    indeterminate
                    size="xs"
                    color="info"
                    className="max-w-xs"
                    label={isVi ? "Đang đọc bộ nhớ..." : "Reading memory allocation..."}
                  />
                ) : (
                  <span>
                    {isVi
                      ? "Không có thông số bộ nhớ máy chủ."
                      : "Host memory breakdown unavailable."}
                  </span>
                )}
              </div>
            ) : (
              <PieChart
                data={ramSlices}
                innerRadius={0.68}
                size={186}
                label={
                  isVi
                    ? "Biểu đồ phân bổ bộ nhớ RAM"
                    : "Memory allocation breakdown chart"
                }
              >
                <PieChart.Slices cornerRadius={3} />
                <PieChart.Center>
                  {(slice) => (
                    <div className="flex flex-col items-center text-center leading-tight">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {slice ? slice.label : isVi ? "Đang dùng" : "Used"}
                      </span>
                      <span className="text-base font-mono font-semibold tabular-nums whitespace-nowrap text-foreground">
                        {formatBytes(slice ? slice.value : health.memory.usedBytes)}
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-muted-foreground">
                        {slice
                          ? `${Math.round((slice.value / Math.max(health.memory.totalBytes, 1)) * 100)}%`
                          : `${ramPct.toFixed(1)}% / ${formatBytes(health.memory.totalBytes)}`}
                      </span>
                    </div>
                  )}
                </PieChart.Center>
                <PieChart.Legend />
              </PieChart>
            )}
          </Card.Content>
          <Card.Footer variant="panel" className="flex-col items-stretch gap-1 text-xs">
            <Progress
              value={health ? health.memory.swapPct : 0}
              maxValue={100}
              color={
                health ? healthToneForPct(health.memory.swapPct, 70, 90) : "muted"
              }
              size="xs"
              showValueLabel
              label={
                health && health.memory.swapTotalBytes > 0
                  ? `${isVi ? "Swap" : "Swap"} (${formatBytes(health.memory.swapUsedBytes)} / ${formatBytes(health.memory.swapTotalBytes)})`
                  : isVi
                    ? "Bộ nhớ ảo (Swap)"
                    : "Swap Space"
              }
            />
          </Card.Footer>
        </Card>
      </div>
    </div>
  );
}
