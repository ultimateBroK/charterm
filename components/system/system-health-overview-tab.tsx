"use client";

import { useMemo } from "react";
import { ActivityIcon, CpuIcon, HardDriveIcon, MemoryStickIcon, ThermometerIcon } from "lucide-react";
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

/** Overview tab: live threshold meters, 6-axis health radar, CPU timeline, and RAM donut. */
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
    <div className="flex flex-col gap-4">
      <Frame variant="band">
        <Frame.Header>
          <Frame.Title>
            {isVi ? "Biên độ tải trực tiếp" : "Live Utilization Thresholds"}
          </Frame.Title>
          <Frame.Description>
            {isVi
              ? "Đọc theo thời gian thực theo ngưỡng cảnh báo & nguy cấp của máy chủ"
              : "Real-time hardware readings mapped to host warning & critical thresholds"}
          </Frame.Description>
          <Frame.Action>
            <Badge
              variant={health ? statusBadgeVariant(health.status) : "secondary"}
              dot={Boolean(health)}
              size="sm"
            >
              {health
                ? `${isVi ? "Điểm" : "Score"} ${health.score}/100`
                : isVi
                  ? "Đang chờ"
                  : "Pending"}
            </Badge>
          </Frame.Action>
        </Frame.Header>
        <Frame.Panel>
          <div className="grid grid-cols-1 gap-5 p-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <RangeMeter.Label className="flex items-baseline justify-between gap-2">
                <span>{isVi ? "Tải CPU" : "CPU Load"}</span>
                {health ? (
                  <span className="font-mono text-xs font-normal text-muted-foreground">
                    {`${health.cpu.logicalCores}T`}
                  </span>
                ) : null}
              </RangeMeter.Label>
              <RangeMeter
                min={0}
                max={100}
                value={cpuPct}
                marker={75}
                ticks={31}
                size="compact"
                color={health ? healthToneForPct(cpuPct, 75, 90) : "info"}
                formatValue={(v) => (health ? `${v.toFixed(1)}%` : "—")}
                label={isVi ? "Mức tải CPU" : "CPU Load"}
                valueText={
                  health
                    ? `${cpuPct.toFixed(1)}%`
                    : isVi
                      ? "Không khả dụng"
                      : "Unavailable"
                }
              >
                <CpuIcon />
              </RangeMeter>
              <RangeMeter.Scale start="0%" end="100%" />
            </div>

            <div className="flex flex-col gap-1.5">
              <RangeMeter.Label className="flex items-baseline justify-between gap-2">
                <span>{isVi ? "Bộ nhớ RAM" : "RAM Usage"}</span>
                {health ? (
                  <span className="font-mono text-xs font-normal text-muted-foreground">
                    {formatBytes(health.memory.totalBytes)}
                  </span>
                ) : null}
              </RangeMeter.Label>
              <RangeMeter
                min={0}
                max={100}
                value={ramPct}
                marker={80}
                ticks={31}
                size="compact"
                color={health ? healthToneForPct(ramPct, 80, 92) : "info"}
                formatValue={(v) => (health ? `${v.toFixed(1)}%` : "—")}
                label={isVi ? "Mức sử dụng RAM" : "RAM Usage"}
                valueText={
                  health
                    ? `${formatBytes(health.memory.usedBytes)} / ${formatBytes(health.memory.totalBytes)}`
                    : isVi
                      ? "Không khả dụng"
                      : "Unavailable"
                }
              >
                <MemoryStickIcon />
              </RangeMeter>
              <RangeMeter.Scale start="0%" end="100%" />
            </div>

            <div className="flex flex-col gap-1.5">
              <RangeMeter.Label className="flex items-baseline justify-between gap-2">
                <span>{isVi ? "Ổ đĩa cao nhất" : "Disk Peak"}</span>
                {peakDisk ? (
                  <span className="truncate font-mono text-xs font-normal text-muted-foreground">
                    {peakDisk.mountPoint}
                  </span>
                ) : null}
              </RangeMeter.Label>
              <RangeMeter
                min={0}
                max={100}
                value={diskPeakPct}
                marker={85}
                ticks={31}
                size="compact"
                color={peakDisk ? healthToneForPct(diskPeakPct, 85, 93) : "info"}
                formatValue={(v) => (peakDisk ? `${v.toFixed(1)}%` : "—")}
                label={isVi ? "Dung lượng ổ đĩa cao nhất" : "Peak Disk Usage"}
                valueText={
                  peakDisk
                    ? `${peakDisk.mountPoint} ${diskPeakPct.toFixed(1)}%`
                    : isVi
                      ? "Không khả dụng"
                      : "Unavailable"
                }
              >
                <HardDriveIcon />
              </RangeMeter>
              <RangeMeter.Scale start="0%" end="100%" />
            </div>

            <div className="flex flex-col gap-1.5">
              <RangeMeter.Label className="flex items-baseline justify-between gap-2">
                <span>{isVi ? "Nhiệt độ đỉnh" : "Thermal Peak"}</span>
                {peakThermal ? (
                  <span className="truncate font-mono text-xs font-normal text-muted-foreground">
                    {peakThermal.label}
                  </span>
                ) : null}
              </RangeMeter.Label>
              <RangeMeter
                min={20}
                max={105}
                value={thermalMeterVal}
                marker={75}
                ticks={31}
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <Card.Header>
            <Card.Title>
              {isVi ? "Hồ sơ cân bằng hệ thống" : "System Balance Profile"}
            </Card.Title>
            <Card.Description>
              {isVi
                ? "Điểm sức khoẻ 6 trục [0–100]"
                : "6-axis composite health score [0–100]"}
            </Card.Description>
            <Card.Action>
              <Badge variant="outline" size="sm">
                {health ? `${health.score}/100` : "—"}
              </Badge>
            </Card.Action>
          </Card.Header>
          <Card.Content className="flex flex-1 items-center justify-center">
            {!health && !loading ? (
              <div className="flex min-h-[220px] items-center justify-center text-center text-xs text-muted-foreground">
                {isVi
                  ? "Không thể tải hồ sơ radar khi thiếu dữ liệu máy chủ."
                  : "Radar profile unavailable without host telemetry."}
              </div>
            ) : (
              <RadarChart
                data={radarData}
                axisKey="axis"
                domain={[0, 100]}
                size={185}
                status={loading || !health ? "loading" : "ready"}
                label={
                  isVi
                    ? "Biểu đồ radar 6 trục sức khoẻ hệ thống"
                    : "6-axis system health radar chart"
                }
              >
                <RadarChart.Grid circular rings={4} />
                <RadarChart.Axis fontSize={11} />
                <RadarChart.Series
                  dataKey="score"
                  name={isVi ? "Điểm" : "Score"}
                  color="primary"
                  showDots
                />
                <RadarChart.Tooltip formatValue={(v) => `${Math.round(v)}/100`} />
              </RadarChart>
            )}
          </Card.Content>
        </Card>

        <Card className="lg:col-span-7">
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
          <Card.Content>
            {history.length < 2 ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-center">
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
                height={220}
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
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <Card.Header>
            <Card.Title>
              {isVi ? "Phân bổ bộ nhớ RAM" : "Memory Allocation"}
            </Card.Title>
            <Card.Description>
              {isVi
                ? "Đang sử dụng thực tế · Bộ nhớ đệm · Dung lượng trống"
                : "Active working set · Reclaimable cache/buffers · Free headroom"}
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
          <Card.Content>
            {!health || ramSlices.length === 0 ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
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
                innerRadius={0.62}
                size={200}
                label={
                  isVi
                    ? "Biểu đồ phân bổ bộ nhớ RAM"
                    : "Memory allocation breakdown chart"
                }
              >
                <PieChart.Header
                  title={isVi ? "Đang dùng thực tế" : "Active Used"}
                  value={formatBytes(health.memory.usedBytes)}
                  caption={
                    isVi
                      ? `Tổng ${formatBytes(health.memory.totalBytes)} · Khả dụng ${formatBytes(health.memory.availableBytes)}`
                      : `Total ${formatBytes(health.memory.totalBytes)} · Available ${formatBytes(health.memory.availableBytes)}`
                  }
                />
                <PieChart.Slices cornerRadius={3} />
                <PieChart.Center
                  defaultLabel={isVi ? "Tổng RAM" : "Total RAM"}
                  formatValue={(v) => formatBytes(v)}
                />
                <PieChart.Legend />
              </PieChart>
            )}
          </Card.Content>
        </Card>

        <Frame className="lg:col-span-6">
          <Frame.Header>
            <Frame.Title>
              {isVi ? "Tóm tắt máy chủ & Swap" : "Host Summary & Swap"}
            </Frame.Title>
            <Frame.Action>
              <Badge variant="outline" size="sm">
                {health ? health.host.arch : "—"}
              </Badge>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel>
            <Frame.Row>
              <Frame.Media>
                <ActivityIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Máy chủ & Nhân hệ điều hành" : "Hostname & Kernel"}
                </Frame.Title>
                <Frame.Description>
                  {health
                    ? `${health.host.hostname} · ${health.host.osName} (${health.host.kernelVersion})`
                    : "—"}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge variant="secondary" size="sm">
                  {health ? health.host.osPlatform : "—"}
                </Badge>
              </Frame.Actions>
            </Frame.Row>

            <Frame.Row>
              <Frame.Media>
                <CpuIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Tải trung bình & Thời gian chạy" : "Load Average & Uptime"}
                </Frame.Title>
                <Frame.Description>
                  {health
                    ? `${health.cpu.loadAvg1m.toFixed(2)} / ${health.cpu.loadAvg5m.toFixed(2)} / ${health.cpu.loadAvg15m.toFixed(2)} (1m/5m/15m)`
                    : "—"}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Badge variant="info" size="sm">
                  {health
                    ? `${isVi ? "Máy" : "Host"} ${formatUptime(health.host.systemUptimeSecs, locale)} · ${isVi ? "Server" : "Srv"} ${formatUptime(health.host.serverUptimeSecs, locale)}`
                    : "—"}
                </Badge>
              </Frame.Actions>
            </Frame.Row>

            <Frame.Row>
              <Frame.Media>
                <MemoryStickIcon className="size-4 text-muted-foreground" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title as="p">
                  {isVi ? "Bộ nhớ ảo (Swap)" : "Swap Space"}
                </Frame.Title>
                <Frame.Description>
                  {health && health.memory.swapTotalBytes > 0
                    ? `${formatBytes(health.memory.swapUsedBytes)} / ${formatBytes(health.memory.swapTotalBytes)}`
                    : isVi
                      ? "Không cấu hình hoặc chưa dùng Swap"
                      : "No swap configured or zero swap active"}
                </Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <div className="w-28 sm:w-36">
                  <Progress
                    value={health ? health.memory.swapPct : 0}
                    maxValue={100}
                    color={
                      health
                        ? healthToneForPct(health.memory.swapPct, 70, 90)
                        : "muted"
                    }
                    size="sm"
                    showValueLabel
                    label={isVi ? "Swap" : "Swap"}
                  />
                </div>
              </Frame.Actions>
            </Frame.Row>
          </Frame.Panel>
        </Frame>
      </div>
    </div>
  );
}
