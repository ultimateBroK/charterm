"use client";

import { useMemo } from "react";
import { DownloadIcon, ShieldAlertIcon, TrendingUpIcon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { computeDemoAnalytics, exportDemoHistoryCsv } from "@/lib/gate/demo-analytics";
import type { Snapshot } from "@/lib/gate/demo";
import { deskToast } from "@/lib/ui/toaster";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

function formatSigned(val: number): string {
  if (Math.abs(val) < 0.005) return "$0.00";
  return val > 0 ? `+${usd.format(val)}` : usd.format(val);
}

function EquityCurveSvg({
  points,
  vi,
}: {
  points: { index: number; balanceUsd: number }[];
  vi: boolean;
}) {
  if (points.length < 2) {
    return (
      <div className="flex h-28 items-center justify-center rounded-xl border border-border/55 bg-muted/60 text-caption text-muted-foreground">
        {vi
          ? "Cần ít nhất 1 lệnh đã đóng để vẽ đường vốn."
          : "Need at least 1 closed trade to plot equity curve."}
      </div>
    );
  }
  const width = 460;
  const height = 112;
  const padX = 8;
  const padY = 10;
  const values = points.map((p) => p.balanceUsd);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(maxVal - minVal, 1);

  const coords = points.map((p, i) => {
    const x = padX + (i / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - ((p.balanceUsd - minVal) / span) * (height - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const isPositive = values[values.length - 1]! >= values[0]!;
  const stroke = isPositive ? "var(--bull)" : "var(--bear)";
  const startY =
    height - padY - ((values[0]! - minVal) / span) * (height - padY * 2);
  const areaPoints = [
    `${padX},${height - padY}`,
    ...coords,
    `${width - padX},${height - padY}`,
  ].join(" ");

  return (
    <div className="rounded-xl border border-border/60 bg-muted/20 dark:bg-white/[0.02] p-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-28 w-full overflow-visible"
        role="img"
        aria-label="Demo equity curve"
      >
        <line
          x1={padX}
          y1={startY}
          x2={width - padX}
          y2={startY}
          stroke="var(--border)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <polygon points={areaPoints} fill={stroke} opacity={0.12} />
        <polyline
          points={coords.join(" ")}
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <div className="mt-1 flex items-center justify-between font-mono text-micro tabular-nums text-muted-foreground">
        <span>Min {usd.format(minVal)}</span>
        <span>Max {usd.format(maxVal)}</span>
      </div>
    </div>
  );
}

export function DemoStatsDialog({
  open,
  onOpenChange,
  data,
  vi,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: Snapshot;
  vi: boolean;
}) {
  const stats = useMemo(
    () => computeDemoAnalytics(data.account),
    [data.account],
  );

  const handleExportCsv = () => {
    if (data.account.history.length === 0) return;
    const csv = exportDemoHistoryCsv(data.account.history);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `charterm-demo-history-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    deskToast.success(vi ? "Đã xuất tệp CSV demo." : "Demo CSV exported.");
  };

  const kpis: { label: string; value: string; tone?: string }[] = [
    {
      label: vi ? "Lãi/lỗ ròng" : "Net P&L",
      value: formatSigned(stats.netPnl),
      tone: stats.netPnl > 0 ? "text-bull" : stats.netPnl < 0 ? "text-bear" : "",
    },
    {
      label: vi ? "Tỷ lệ thắng" : "Win Rate",
      value: `${stats.winRate.toFixed(1)}%`,
      tone: stats.winRate >= 50 ? "text-bull" : "",
    },
    {
      label: "Profit Factor",
      value: stats.profitFactor === null ? (stats.winCount > 0 ? "∞" : "—") : stats.profitFactor.toFixed(2),
    },
    {
      label: "Max Drawdown",
      value: `${usd.format(stats.maxDrawdownUsd)} (${stats.maxDrawdownPct.toFixed(1)}%)`,
      tone: stats.maxDrawdownUsd > 0 ? "text-bear" : "",
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        variant="inset"
        size="md"
        aria-label={vi ? "Thống kê & Shadow Audit Demo" : "Demo Analytics & Shadow Audit"}
        className="sm:max-w-[520px]"
      >
        <Dialog.Header
          title={
            <span className="inline-flex items-center gap-2">
              <TrendingUpIcon className="size-4" />
              <span>{vi ? "Thống kê & Shadow Audit Demo" : "Demo Analytics & Shadow Audit"}</span>
            </span>
          }
          description={
            vi
              ? `${stats.totalTrades} lệnh đã đóng (${stats.winCount} thắng, ${stats.lossCount} thua, ${stats.beCount} hoà)`
              : `${stats.totalTrades} closed trades (${stats.winCount}W, ${stats.lossCount}L, ${stats.beCount} BE)`
          }
        />

        <Dialog.Body>
          <div className="grid grid-cols-2 gap-2">
            {kpis.map((item) => (
              <div
                key={item.label}
                className="flex flex-col gap-0.5 rounded-xl border border-border/60 bg-muted/65 px-3 py-2 min-w-0"
              >
                <span className="text-micro text-muted-foreground">{item.label}</span>
                <strong className={`font-mono text-caption font-semibold tabular-nums ${item.tone ?? "text-foreground"}`}>
                  {item.value}
                </strong>
              </div>
            ))}
          </div>

          <EquityCurveSvg points={stats.equityCurve} vi={vi} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 rounded-xl border border-border/50 px-3 py-2 text-micro">
            <span className="text-muted-foreground">{vi ? "Kỳ vọng/lệnh" : "Expectancy"}</span>
            <span className="text-right font-mono tabular-nums text-foreground">{formatSigned(stats.expectancyUsd)}</span>
            <span className="text-muted-foreground">{vi ? "TB Thắng" : "Avg Win"}</span>
            <span className="text-right font-mono tabular-nums text-bull">{usd.format(stats.avgWinUsd)}</span>
            <span className="text-muted-foreground">{vi ? "TB Thua" : "Avg Loss"}</span>
            <span className="text-right font-mono tabular-nums text-bear">
              {stats.avgLossUsd > 0 ? `-${usd.format(stats.avgLossUsd)}` : "$0.00"}
            </span>
            <span className="text-muted-foreground">{vi ? "Phí + Swap" : "Fees + Swap"}</span>
            <span className="text-right font-mono tabular-nums text-foreground">
              {formatSigned(stats.totalSwap - stats.totalFees)}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-foreground">
                <ShieldAlertIcon className="size-3.5" />
                {vi ? "Cảnh báo hành vi (Shadow Audit)" : "Behavior Audit (Shadow)"}
              </span>
              <Badge variant={stats.biases.length > 0 ? "warning" : "success"} size="sm">
                {stats.biases.length > 0
                  ? `${stats.biases.length} ${vi ? "cảnh báo" : "flag(s)"}`
                  : vi
                    ? "Sạch"
                    : "Clean"}
              </Badge>
            </div>
            {stats.biases.length === 0 ? (
              <Alert tone="info" variant="plain">
                <Alert.Description className="text-caption">
                  {stats.totalTrades === 0
                    ? vi
                      ? "Đóng ít nhất 1 lệnh demo để bắt đầu phân tích."
                      : "Close at least 1 demo trade to start auditing."
                    : vi
                      ? "Chưa phát hiện lỗi tâm lý (không SL, trả thù, chốt non, gồng lỗ)."
                      : "No behavioral biases detected (no SL, revenge, early exit, disposition)."}
                </Alert.Description>
              </Alert>
            ) : (
              <div className="space-y-1.5">
                {stats.biases.map((b) => (
                  <div
                    key={b.kind}
                    className="flex items-start justify-between gap-2 rounded-lg border border-warn/30 bg-warn/8 px-2.5 py-1.5 text-micro"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">
                        {vi ? b.labelVi : b.labelEn}
                      </p>
                      <p className="text-muted-foreground">
                        {vi ? b.detailVi : b.detailEn}
                      </p>
                    </div>
                    <Badge variant="outline" size="sm" className="shrink-0 font-mono tabular-nums">
                      {b.count}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Dialog.Body>

        <Dialog.Footer>
          <Button
            type="button"
            variant="outline"
            disabled={stats.totalTrades === 0}
            onClick={handleExportCsv}
            className="gap-1.5"
          >
            <DownloadIcon className="size-3.5" />
            <span>{vi ? "Xuất CSV" : "Export CSV"}</span>
          </Button>
          <Dialog.Close render={<Button variant="secondary" />}>
            {vi ? "Đóng" : "Close"}
          </Dialog.Close>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
