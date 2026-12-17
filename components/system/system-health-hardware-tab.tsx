"use client";

import { useMemo } from "react";
import { Badge } from "@/components/panelui/badge";
import { BarChart } from "@/components/panelui/bar-chart";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { Progress } from "@/components/panelui/progress";
import { Table } from "@/components/panelui/table";
import { useI18n } from "@/lib/i18n";
import {
  formatBatteryStatus,
  formatBytes,
  formatFreqMhz,
  healthToneForPct,
} from "@/lib/system/device-info";
import type { SystemHealthResponse } from "@/lib/system/types";

export interface SystemHealthHardwareTabProps {
  health: SystemHealthResponse | null;
  loading: boolean;
}

/** Hardware tab: per-core CPU BarChart, Disk Mounts + SQLite footprints, Thermals/Power, and Network NICs. */
export function SystemHealthHardwareTab({
  health,
  loading,
}: SystemHealthHardwareTabProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const coreData = useMemo(
    () =>
      (health?.cpu.perCorePct ?? []).map((pct, index) => ({
        core: `C${index}`,
        usagePct: Number((Number.isFinite(pct) ? pct : 0).toFixed(1)),
      })),
    [health],
  );

  const cpuTone = health ? healthToneForPct(health.cpu.breakdown.usagePct, 75, 90) : "info";
  const cpuFreqLabel = formatFreqMhz(health?.cpu.freqMhz);
  const peakTempC =
    health && health.thermals.length > 0
      ? health.thermals.reduce((max, s) => (s.tempC > max ? s.tempC : max), 0)
      : null;

  return (
    <div className="flex flex-col gap-1.5 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      <div className="grid grid-cols-1 gap-1.5 lg:flex-[46_1_0%] lg:min-h-0 lg:grid-cols-12">
        <Card size="sm" className="lg:col-span-6 flex flex-col min-h-0">
          <Card.Header className="px-3 py-2">
            <Card.Title>
              {isVi ? "Mức tải từng nhân CPU" : "Per-Core CPU Utilization"}
            </Card.Title>
            <Card.Description>
              {health
                ? `${health.cpu.model} · ${health.cpu.physicalCores}C / ${health.cpu.logicalCores}T${cpuFreqLabel ? ` · ${cpuFreqLabel}` : ""}`
                : isVi
                  ? "Đang chờ dữ liệu CPU từ máy chủ"
                  : "Waiting for host CPU telemetry"}
            </Card.Description>
            <Card.Action>
              <Badge variant={health ? cpuTone : "secondary"} size="sm">
                {health ? `${health.cpu.breakdown.usagePct.toFixed(1)}%` : "—"}
              </Badge>
            </Card.Action>
          </Card.Header>
          <Card.Content className="px-3 pb-2">
            {!health || coreData.length === 0 ? (
              <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                {loading ? (
                  <Progress
                    indeterminate
                    size="xs"
                    color="info"
                    className="max-w-xs"
                    label={isVi ? "Đang lấy thông số từng nhân CPU..." : "Sampling CPU cores..."}
                  />
                ) : (
                  <span>
                    {isVi
                      ? "Không có dữ liệu phân bổ từng nhân CPU."
                      : "Per-core CPU telemetry unavailable."}
                  </span>
                )}
              </div>
            ) : (
              <BarChart
                data={coreData}
                xDataKey="core"
                yDomain={[0, 100]}
                aspectRatio={3.2}
                label={
                  isVi
                    ? "Biểu đồ cột hiệu suất từng nhân CPU"
                    : "Per-core CPU utilization bar chart"
                }
              >
                <BarChart.Grid rows={4} />
                <BarChart.Bar dataKey="usagePct" color="primary" cornerRadius={4} />
                <BarChart.XAxis ticks={Math.min(coreData.length, 12)} />
                <BarChart.YAxis ticks={4} format={(v) => `${Math.round(v)}%`} />
                <BarChart.Tooltip
                  labels={{ usagePct: isVi ? "Mức tải" : "Utilization" }}
                  formatValue={(v) => `${v.toFixed(1)}%`}
                />
              </BarChart>
            )}
          </Card.Content>
        </Card>

        <Frame className="lg:col-span-6 flex flex-col min-h-0">
          <Frame.Header className="px-3 py-1.5">
            <Frame.Title>
              {isVi ? "Phân vùng ổ đĩa" : "Disk Mounts"}
            </Frame.Title>
            <Frame.Description className="truncate text-xs">
              {isVi
                ? "Dung lượng đã sử dụng và khoảng trống còn lại"
                : "Mounted volume utilization & capacity"}
            </Frame.Description>
            <Frame.Action>
              <Badge variant="secondary" size="sm">
                {health ? health.disks.length : 0}
              </Badge>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {!health || health.disks.length === 0 ? (
              <div className="p-3 text-xs text-muted-foreground">
                {loading
                  ? isVi
                    ? "Đang quét phân vùng ổ đĩa..."
                    : "Scanning disk mounts..."
                  : isVi
                    ? "Không có phân vùng ổ đĩa được báo cáo."
                    : "No disk mounts reported."}
              </div>
            ) : (
              <Table
                framed
                density="compact"
                striped
                stickyHeader
                containerClassName="flex-1 min-h-0"
                aria-label={isVi ? "Bảng phân vùng ổ đĩa" : "Disk mounts table"}
              >
                <Table.Header>
                  <Table.Row>
                    <Table.Head>{isVi ? "Thiết bị" : "Device"}</Table.Head>
                    <Table.Head>{isVi ? "Điểm gắn" : "Mount"}</Table.Head>
                    <Table.Head align="end">{isVi ? "Đã dùng" : "Used"}</Table.Head>
                    <Table.Head align="end">{isVi ? "Còn trống" : "Avail"}</Table.Head>
                    <Table.Head align="end">{isVi ? "Tổng" : "Total"}</Table.Head>
                    <Table.Head align="end">{isVi ? "Tỷ lệ" : "Usage"}</Table.Head>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {health.disks.map((disk, idx) => (
                    <Table.Row key={`${disk.device}:${disk.mountPoint}:${idx}`}>
                      <Table.Cell className="font-mono text-xs whitespace-nowrap">
                        {disk.device}
                      </Table.Cell>
                      <Table.Cell className="font-mono text-xs text-muted-foreground truncate max-w-[180px]" title={disk.mountPoint}>
                        {disk.mountPoint}
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap font-mono text-xs">
                        {formatBytes(disk.usedBytes)}
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap font-mono text-xs">
                        {formatBytes(disk.availableBytes)}
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap font-mono text-xs">
                        {formatBytes(disk.totalBytes)}
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap">
                        <Badge
                          variant={healthToneForPct(disk.usedPct, 85, 93)}
                          size="sm"
                        >
                          {`${disk.usedPct.toFixed(1)}%`}
                        </Badge>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            )}
          </Frame.Panel>
        </Frame>
      </div>

      <div className="grid grid-cols-1 gap-1.5 lg:flex-[54_1_0%] lg:min-h-0 lg:grid-cols-12 lg:overflow-hidden">
        <Frame className="lg:col-span-4 flex flex-col min-h-0">
          <Frame.Header className="px-3 py-1.5">
            <Frame.Title>
              {isVi ? "Dung lượng CSDL SQLite" : "SQLite Database Footprints"}
            </Frame.Title>
            <Frame.Description className="truncate text-xs">
              {isVi
                ? "CSDL chính, nến & WAL"
                : "Main DB, candle store & WAL"}
            </Frame.Description>
            <Frame.Action>
              <Badge variant="info" size="sm">
                {health ? formatBytes(health.databases.totalBytes) : "—"}
              </Badge>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {!health ? (
              <div className="p-3 text-xs text-muted-foreground">
                {loading
                  ? isVi
                    ? "Đang đo dung lượng SQLite..."
                    : "Measuring SQLite footprint..."
                  : isVi
                    ? "Chưa có dữ liệu CSDL."
                    : "SQLite metrics unavailable."}
              </div>
            ) : (
              <>
                <Table
                  framed
                  density="compact"
                  striped
                  aria-label={isVi ? "Bảng dung lượng SQLite" : "SQLite database footprint table"}
                >
                  <Table.Header>
                    <Table.Row>
                      <Table.Head>{isVi ? "Tệp CSDL" : "Database"}</Table.Head>
                      <Table.Head align="end">{isVi ? "Dữ liệu" : "Main"}</Table.Head>
                      <Table.Head align="end">WAL</Table.Head>
                      <Table.Head align="end">{isVi ? "Trạng thái" : "State"}</Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    <Table.Row>
                      <Table.Cell className="font-mono text-xs whitespace-nowrap">
                        charterm.sqlite
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap font-mono text-xs">
                        {formatBytes(health.databases.mainDbBytes)}
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap font-mono text-xs">
                        {formatBytes(health.databases.mainWalBytes)}
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap">
                        <Badge
                          variant={health.services.mainDb.ok ? "success" : "destructive"}
                          size="sm"
                        >
                          {health.services.mainDb.ok ? "OK" : "ERR"}
                        </Badge>
                      </Table.Cell>
                    </Table.Row>
                    <Table.Row>
                      <Table.Cell className="font-mono text-xs whitespace-nowrap">
                        market-history.sqlite
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap font-mono text-xs">
                        {formatBytes(health.databases.candleDbBytes)}
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap font-mono text-xs">
                        {formatBytes(health.databases.candleWalBytes)}
                      </Table.Cell>
                      <Table.Cell align="end" className="whitespace-nowrap">
                        <Badge
                          variant={health.services.candleDb.ok ? "success" : "destructive"}
                          size="sm"
                        >
                          {health.services.candleDb.ok ? "OK" : "ERR"}
                        </Badge>
                      </Table.Cell>
                    </Table.Row>
                  </Table.Body>
                </Table>
                <div className="mt-auto grid grid-cols-2 gap-1.5 border-t border-border/70 p-2.5 text-xs">
                  <div className="flex flex-col gap-0.5 rounded-md border border-border/60 bg-background/60 px-2 py-1.5">
                    <span className="text-[11px] text-muted-foreground">
                      {isVi ? "Kho nến lịch sử" : "Historical Candles"}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-foreground">
                      {health.services.candleDb.totalCandles.toLocaleString(
                        isVi ? "vi-VN" : "en-US",
                      )}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {`${health.services.candleDb.seriesCount} ${isVi ? "chuỗi" : "series"}`}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5 rounded-md border border-border/60 bg-background/60 px-2 py-1.5">
                    <span className="text-[11px] text-muted-foreground">
                      {isVi ? "Cache & Swap" : "Cache & Swap"}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-foreground">
                      {`${health.services.forexCache.entries}/${health.services.forexCache.maxEntries}`}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {health.memory.swapTotalBytes > 0
                        ? `Swap ${formatBytes(health.memory.swapUsedBytes)}`
                        : isVi
                          ? "Swap tắt"
                          : "Swap off"}
                    </span>
                  </div>
                </div>
              </>
            )}
          </Frame.Panel>
        </Frame>

        <Frame className="lg:col-span-3 flex flex-col min-h-0">
          <Frame.Header className="px-3 py-1.5">
            <Frame.Title>
              {isVi ? "Cảm biến nhiệt & Nguồn" : "Thermals & Power"}
            </Frame.Title>
            <Frame.Description className="truncate text-xs">
              {isVi
                ? "Nhiệt độ & pin máy chủ"
                : "Host thermals & battery"}
            </Frame.Description>
            <Frame.Action>
              <Badge variant="secondary" size="sm">
                {health ? health.thermals.length + health.batteries.length : 0}
              </Badge>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {!health ||
            (health.thermals.length === 0 && health.batteries.length === 0) ? (
              <div className="p-3 text-xs text-muted-foreground">
                {loading
                  ? isVi
                    ? "Đang đọc cảm biến..."
                    : "Reading host sensors..."
                  : isVi
                    ? "Không phát hiện cảm biến nhiệt hoặc pin trên máy chủ."
                    : "No thermal zones or battery sensors exposed by host."}
              </div>
            ) : (
              <>
                <Table
                  framed
                  density="compact"
                  striped
                  stickyHeader
                  containerClassName="flex-1 min-h-0"
                  aria-label={isVi ? "Bảng cảm biến nhiệt độ và nguồn" : "Thermal and power sensors table"}
                >
                  <Table.Header>
                    <Table.Row>
                      <Table.Head>{isVi ? "Cảm biến" : "Sensor"}</Table.Head>
                      <Table.Head>{isVi ? "Trạng thái" : "State"}</Table.Head>
                      <Table.Head align="end">{isVi ? "Giá trị" : "Reading"}</Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {health.thermals.map((sensor, idx) => (
                      <Table.Row key={`${sensor.label}:${sensor.zoneType}:${idx}`}>
                        <Table.Cell className="font-medium whitespace-nowrap">
                          {sensor.label}
                        </Table.Cell>
                        <Table.Cell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {sensor.zoneType}
                        </Table.Cell>
                        <Table.Cell align="end" className="whitespace-nowrap">
                          <Badge
                            variant={healthToneForPct(sensor.tempC, 75, 85)}
                            size="sm"
                          >
                            {`${sensor.tempC.toFixed(1)}°C`}
                          </Badge>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                    {health.batteries.map((bat) => (
                      <Table.Row key={bat.name}>
                        <Table.Cell className="font-medium whitespace-nowrap">{bat.name}</Table.Cell>
                        <Table.Cell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatBatteryStatus(bat.status, isVi)}
                          {bat.powerWatts !== null ? ` · ${bat.powerWatts.toFixed(1)} W` : ""}
                        </Table.Cell>
                        <Table.Cell align="end" className="whitespace-nowrap">
                          <Badge
                            variant={bat.capacityPct < 20 ? "warning" : "success"}
                            size="sm"
                          >
                            {`${bat.capacityPct.toFixed(0)}%`}
                          </Badge>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table>
                {peakTempC !== null ? (
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/70 px-3 py-2 text-xs">
                    <span className="text-muted-foreground">
                      {isVi ? "Ngưỡng nhiệt cảnh báo" : "Thermal Headroom"}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-foreground">
                      {`${peakTempC.toFixed(1)}°C / 75°C`}
                    </span>
                  </div>
                ) : null}
              </>
            )}
          </Frame.Panel>
        </Frame>

        <Frame className="lg:col-span-5 flex flex-col min-h-0">
          <Frame.Header className="px-3 py-1.5">
            <Frame.Title>
              {isVi ? "Giao diện mạng" : "Network Interfaces"}
            </Frame.Title>
            <Frame.Description className="truncate text-xs">
              {isVi
                ? "Lưu lượng RX/TX, tốc độ & gói lỗi/rớt"
                : "RX/TX bytes, live throughput & error/drop"}
            </Frame.Description>
            <Frame.Action>
              <Badge variant="secondary" size="sm">
                {health ? health.network.length : 0}
              </Badge>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {!health || health.network.length === 0 ? (
              <div className="p-3 text-xs text-muted-foreground">
                {loading
                  ? isVi
                    ? "Đang quét giao diện mạng..."
                    : "Scanning network interfaces..."
                  : isVi
                    ? "Không tìm thấy giao diện mạng khả dụng."
                    : "No active network interfaces reported."}
              </div>
            ) : (
              <Table
                framed
                density="compact"
                striped
                stickyHeader
                containerClassName="flex-1 min-h-0"
                aria-label={isVi ? "Bảng giao diện mạng" : "Network interfaces table"}
              >
                <Table.Header>
                  <Table.Row>
                    <Table.Head>{isVi ? "Cổng" : "Interface"}</Table.Head>
                    <Table.Head align="end">RX / TX</Table.Head>
                    <Table.Head align="end">{isVi ? "Tốc độ" : "Rate (B/s)"}</Table.Head>
                    <Table.Head align="end">{isVi ? "Lỗi / Rớt" : "Err / Drop"}</Table.Head>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {health.network.map((nic) => {
                    const issues =
                      nic.rxErrors + nic.txErrors + nic.rxDrops + nic.txDrops;
                    return (
                      <Table.Row key={nic.name}>
                        <Table.Cell className="font-mono text-xs font-medium whitespace-nowrap">
                          {nic.name}
                        </Table.Cell>
                        <Table.Cell align="end" className="text-xs font-mono whitespace-nowrap">
                          {`${formatBytes(nic.rxBytes)} / ${formatBytes(nic.txBytes)}`}
                        </Table.Cell>
                        <Table.Cell align="end" className="text-xs font-mono whitespace-nowrap">
                          {`↓${formatBytes(nic.rxBytesPerSec)}/s · ↑${formatBytes(nic.txBytesPerSec)}/s`}
                        </Table.Cell>
                        <Table.Cell align="end" className="whitespace-nowrap">
                          <Badge
                            variant={issues > 0 ? "warning" : "success"}
                            size="sm"
                          >
                            {`${nic.rxErrors + nic.txErrors}/${nic.rxDrops + nic.txDrops}`}
                          </Badge>
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table>
            )}
          </Frame.Panel>
        </Frame>
      </div>
    </div>
  );
}
