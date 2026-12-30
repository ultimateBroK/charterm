"use client";

import { useState, useMemo } from "react";
import {
  ActivityIcon,
  Maximize2Icon,
  Minimize2Icon,
} from "lucide-react";
import { LineChart, type LineChartDatum } from "@/components/panelui/line-chart";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { IconMorph } from "@/components/ui/icon-morph";
import { formatUsdAxisTick } from "@charterm/ui/format";
import { formatCurrency } from "@/lib/mt5/format";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import { useI18n } from "@/lib/i18n";
import { formatToLocalDateTime, parseTimeToUtcMs } from "@/lib/telegram/formatters";
import { cn } from "@/lib/utils";

type AccountGrowthChartProps = {
  history: Mt5HistoryTrade[];
  account?: Mt5AccountSummary;
  serverOffsetHours?: number;
  compact?: boolean;
  className?: string;
};

type GrowthPoint = LineChartDatum & {
  index: number;
  label: string;
  shortLabel: string;
  tradePnl: number;
  cumulativePnl: number;
  equity: number;
  symbol: string;
  ticket: number;
  type: string;
};

function formatShortAxisDate(
  timeInput: string | undefined,
  sameDaySpan: boolean,
  serverOffsetHours?: number,
  fallbackIndex = 0,
): string {
  if (!timeInput) return `#${fallbackIndex}`;
  const full = formatToLocalDateTime(timeInput, false, serverOffsetHours);
  // formatToLocalDateTime returns "DD/MM/YYYY HH:mm:ss"
  if (full && full.length >= 16) {
    const dayMonth = full.slice(0, 5);
    const hm = full.slice(11, 16);
    return sameDaySpan ? hm : dayMonth;
  }
  return `#${fallbackIndex}`;
}

export function AccountGrowthChart({
  history,
  account,
  serverOffsetHours,
  compact = false,
  className,
}: AccountGrowthChartProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [mode, setMode] = useState<"pnl" | "equity">("pnl");
  const [isExpanded, setIsExpanded] = useState(false);

  // Compute cumulative growth curve from closed trade history
  const chartData = useMemo<GrowthPoint[]>(() => {
    const startLabel = isVi ? "Bắt đầu" : "Start";
    const fallbackEq = account?.initialBalance || account?.balance || 10000;

    if (!history || history.length === 0) {
      return [
        {
          index: 0,
          label: startLabel,
          shortLabel: startLabel,
          tradePnl: 0,
          cumulativePnl: 0,
          equity: fallbackEq,
          symbol: "",
          ticket: 0,
          type: "",
        },
      ];
    }

    const withTimes = history.map((h) => {
      const raw = h.closeTime || h.openTime || "";
      const ms = raw ? parseTimeToUtcMs(raw, serverOffsetHours) : 0;
      return { trade: h, ms: Number.isFinite(ms) ? ms : 0 };
    });

    withTimes.sort((a, b) => a.ms - b.ms);

    const validTimes = withTimes.map((item) => item.ms).filter((ms) => ms > 0);
    const minMs = validTimes.length > 0 ? Math.min(...validTimes) : 0;
    const maxMs = validTimes.length > 0 ? Math.max(...validTimes) : 0;
    const sameDaySpan = maxMs - minMs <= 36 * 60 * 60 * 1000;

    const totalNet = withTimes.reduce(
      (s, { trade: h }) => s + (Number(h.profit) || 0) + (Number(h.swap) || 0) + (Number(h.commission) || 0),
      0,
    );

    const initialBal =
      account?.initialBalance ||
      (account ? account.balance - totalNet : 10000);

    let runningPnl = 0;
    const points: GrowthPoint[] = [
      {
        index: 0,
        label: startLabel,
        shortLabel: startLabel,
        tradePnl: 0,
        cumulativePnl: 0,
        equity: Math.round(initialBal * 100) / 100,
        symbol: "",
        ticket: 0,
        type: "",
      },
    ];

    withTimes.forEach(({ trade: h }, idx) => {
      const netPnl = (Number(h.profit) || 0) + (Number(h.swap) || 0) + (Number(h.commission) || 0);
      runningPnl += netPnl;

      const rawTime = h.closeTime || h.openTime;
      const formatted = rawTime
        ? formatToLocalDateTime(rawTime, false, serverOffsetHours)
        : "";
      const dateLabel = formatted || `${isVi ? "Lệnh" : "Trade"} #${idx + 1}`;
      const shortLabel = formatShortAxisDate(rawTime, sameDaySpan, serverOffsetHours, idx + 1);

      points.push({
        index: idx + 1,
        label: dateLabel,
        shortLabel,
        tradePnl: Math.round(netPnl * 100) / 100,
        cumulativePnl: Math.round(runningPnl * 100) / 100,
        equity: Math.round((initialBal + runningPnl) * 100) / 100,
        symbol: h.symbol,
        ticket: h.ticket,
        type: h.type,
      });
    });

    return points;
  }, [history, account, serverOffsetHours, isVi]);

  const currentNetPnl = chartData[chartData.length - 1]?.cumulativePnl ?? 0;
  const isPositive = currentNetPnl >= 0;

  const seriesKey = mode === "pnl" ? "cumulativePnl" : "equity";
  const seriesLabel = mode === "pnl"
    ? (isVi ? "Lợi nhuận tích lũy" : "Cumulative PnL")
    : (isVi ? "Tài sản (Equity)" : "Equity");

  const baseBalance = useMemo(() => {
    const calcBase = account?.initialBalance || (account ? account.balance - currentNetPnl : 0);
    return calcBase > 0 ? calcBase : (account?.balance || 10000);
  }, [account, currentNetPnl]);

  const netPnlPct = baseBalance > 0 ? (currentNetPnl / baseBalance) * 100 : 0;
  const formattedNetPnlPct =
    Math.abs(netPnlPct) < 0.005
      ? "0.0%"
      : Math.abs(netPnlPct) < 1
        ? `${netPnlPct > 0 ? "+" : ""}${netPnlPct.toFixed(2)}%`
        : `${netPnlPct > 0 ? "+" : ""}${netPnlPct.toFixed(1)}%`;

  const peakPnl = useMemo(
    () => Math.max(...chartData.map((d) => d.cumulativePnl)),
    [chartData],
  );

  const troughPnl = useMemo(
    () => Math.min(...chartData.map((d) => d.cumulativePnl)),
    [chartData],
  );

  const maxDrawdown = useMemo(() => {
    let peak = -Infinity;
    let maxDd = 0;
    for (const d of chartData) {
      if (d.cumulativePnl > peak) peak = d.cumulativePnl;
      const dd = peak - d.cumulativePnl;
      if (dd > maxDd) maxDd = dd;
    }
    return Math.round(maxDd * 100) / 100;
  }, [chartData]);
  const maxDrawdownPct = baseBalance > 0 ? (maxDrawdown / baseBalance) * 100 : 0;
  const formattedMaxDdPct =
    maxDrawdownPct < 0.005
      ? "0.0%"
      : maxDrawdownPct < 1
        ? `-${maxDrawdownPct.toFixed(2)}%`
        : `-${maxDrawdownPct.toFixed(1)}%`;

  const { totalTrades, winCount, winRate } = useMemo(() => {
    const total = history?.length ?? 0;
    let wins = 0;
    for (const h of history ?? []) {
      const net = (Number(h.profit) || 0) + (Number(h.swap) || 0) + (Number(h.commission) || 0);
      if (net >= 0) wins++;
    }
    return {
      totalTrades: total,
      winCount: wins,
      winRate: total > 0 ? (wins / total) * 100 : 0,
    };
  }, [history]);

  const equityBounds = useMemo(() => {
    const vals = chartData.map((d) => d.equity).filter(Number.isFinite);
    if (baseBalance > 0) vals.push(baseBalance);
    if (vals.length === 0) return { min: 0, max: 1, span: 1 };
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    return { min, max, span: max - min };
  }, [chartData, baseBalance]);

  const pnlSpan = useMemo(() => {
    const min = Math.min(0, troughPnl);
    const max = Math.max(0, peakPnl);
    return max - min;
  }, [peakPnl, troughPnl]);

  const tickFormatter = (val: number) =>
    formatUsdAxisTick(val, {
      span: mode === "pnl" ? pnlSpan : equityBounds.span,
      ticks: 4,
    });

  const tooltipValueFormatter = (val: number) =>
    formatCurrency(val, {
      showSign: mode === "pnl",
      currencySymbol: "$",
    });

  const chartHeight = compact ? 145 : isExpanded ? 245 : 150;
  const hasTrades = (history?.length ?? 0) > 0;

  return (
    <Frame variant="band" className={cn("min-w-0", className)}>
      <Frame.Header className="!flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <ActivityIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Frame.Title className="text-xs font-bold text-foreground">
            {isVi ? "Đường tăng trưởng" : "Growth Curve"}
          </Frame.Title>
          <span
            className={cn(
              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-micro font-mono font-semibold tabular-nums",
              isPositive ? "bg-bull/12 text-bull" : "bg-bear/12 text-bear",
            )}
          >
            {formatCurrency(currentNetPnl, { showSign: true, currencySymbol: "$" })}
            <span className="opacity-80">
              ({formattedNetPnlPct})
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <ButtonGroup aria-label={isVi ? "Chế độ biểu đồ" : "Chart mode"}>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={mode === "pnl"}
              onClick={() => setMode("pnl")}
              className="h-6 px-2.5 text-micro font-medium"
            >
              {isVi ? "Lợi nhuận" : "Profit"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={mode === "equity"}
              onClick={() => setMode("equity")}
              className="h-6 px-2.5 text-micro font-medium"
            >
              Equity
            </Button>
          </ButtonGroup>

          {!compact && hasTrades && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-pressed={isExpanded}
              onClick={() => setIsExpanded((prev) => !prev)}
              className="size-6 text-muted-foreground hover:not-disabled:text-foreground"
              title={
                isExpanded
                  ? isVi
                    ? "Thu gọn chiều cao biểu đồ"
                    : "Compact chart height"
                  : isVi
                    ? "Mở rộng chiều cao biểu đồ"
                    : "Expand chart height"
              }
              aria-label={
                isExpanded
                  ? isVi
                    ? "Thu gọn chiều cao biểu đồ"
                    : "Compact chart height"
                  : isVi
                    ? "Mở rộng chiều cao biểu đồ"
                    : "Expand chart height"
              }
            >
              <IconMorph
                active={isExpanded}
                iconOn={<Minimize2Icon className="size-3.5" aria-hidden="true" />}
                iconOff={<Maximize2Icon className="size-3.5" aria-hidden="true" />}
              />
            </Button>
          )}
        </div>
      </Frame.Header>

      <Frame.Panel className="overflow-visible">
        {/* Responsive 6-Cell Hairline Metric Strip: 2x3 mobile -> 3x2 tablet -> 6x1 desktop */}
        <div
          className={cn(
            "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
            "border-b border-border/60 bg-muted/15 dark:bg-white/[0.015]",
            "[&>*]:px-3.5 [&>*]:py-2 [&>*]:min-w-0",
            "[&>*]:border-border/50",
            "[&>*:nth-child(n+3)]:border-t sm:[&>*:nth-child(n+3)]:border-t-0",
            "sm:[&>*:nth-child(n+4)]:border-t lg:[&>*:nth-child(n+4)]:border-t-0",
            "[&>*:nth-child(odd)]:border-r sm:[&>*:nth-child(odd)]:border-r-0",
            "sm:[&>*:not(:nth-child(3n))]:border-r lg:[&>*:not(:nth-child(3n))]:border-r-0",
            "lg:[&>*:not(:last-child)]:border-r",
          )}
        >
          <div>
            <div className="text-micro font-semibold text-muted-foreground truncate">
              {isVi ? "Lợi nhuận ròng" : "Net Profit"}
            </div>
            <div
              className={cn(
                "text-xs sm:text-sm font-bold font-mono tabular-nums mt-0.5 truncate",
                isPositive ? "text-bull" : "text-bear",
              )}
              title={formatCurrency(currentNetPnl, { showSign: true, currencySymbol: "$" })}
            >
              {formatCurrency(currentNetPnl, { showSign: true, currencySymbol: "$" })}
            </div>
          </div>

          <div>
            <div className="text-micro font-semibold text-muted-foreground truncate">
              {isVi ? "Tỷ lệ thắng" : "Win Rate"}
            </div>
            <div className="text-xs sm:text-sm font-bold font-mono tabular-nums text-bull mt-0.5 flex items-baseline gap-1 min-w-0">
              <RollingNumber
                value={winRate / 100}
                format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                className="font-mono shrink-0"
              />
              <span className="text-micro font-normal text-muted-foreground truncate">
                ({winCount}/{totalTrades})
              </span>
            </div>
          </div>

          <div>
            <div className="text-micro font-semibold text-muted-foreground truncate">
              {isVi ? "Tổng lệnh" : "Trades"}
            </div>
            <div className="text-xs sm:text-sm font-bold font-mono tabular-nums text-foreground mt-0.5 truncate">
              <RollingNumber
                value={totalTrades}
                format={{ maximumFractionDigits: 0 }}
                className="font-mono"
              />
            </div>
          </div>

          <div>
            <div className="text-micro font-semibold text-muted-foreground truncate">
              {isVi ? "Đỉnh lãi" : "Peak"}
            </div>
            <div
              className="text-xs sm:text-sm font-bold font-mono tabular-nums text-bull mt-0.5 truncate"
              title={formatCurrency(peakPnl, { showSign: true, currencySymbol: "$" })}
            >
              {formatCurrency(peakPnl, { showSign: true, currencySymbol: "$" })}
            </div>
          </div>

          <div>
            <div className="text-micro font-semibold text-muted-foreground truncate">
              {isVi ? "Đáy thấp" : "Lowest"}
            </div>
            <div
              className="text-xs sm:text-sm font-bold font-mono tabular-nums text-bear mt-0.5 truncate"
              title={formatCurrency(troughPnl, { showSign: true, currencySymbol: "$" })}
            >
              {formatCurrency(troughPnl, { showSign: true, currencySymbol: "$" })}
            </div>
          </div>

          <div>
            <div className="text-micro font-semibold text-muted-foreground truncate">
              {isVi ? "Sụt giảm tối đa" : "Max Drawdown"}
            </div>
            <div
              className="text-xs sm:text-sm font-bold font-mono tabular-nums text-warn mt-0.5 truncate"
              title={formatCurrency(maxDrawdown > 0 ? -maxDrawdown : 0, { currencySymbol: "$" })}
            >
              {formatCurrency(maxDrawdown > 0 ? -maxDrawdown : 0, { currencySymbol: "$" })}
              <span className="text-micro opacity-80 ml-1">({formattedMaxDdPct})</span>
            </div>
          </div>
        </div>

        {/* Full-width horizontal trajectory plot */}
        <div className="px-3.5 pt-2.5 pb-2">
          {hasTrades ? (
            <LineChart
              data={chartData}
              xDataKey="label"
              height={chartHeight}
              curve="monotone"
              label={seriesLabel}
              aria-label={seriesLabel}
              className="w-full"
            >
              <LineChart.Grid rows={4} opacity={0.35} />
              <LineChart.Area
                dataKey={seriesKey}
                color={isPositive ? "success" : "destructive"}
                opacity={0.18}
              />
              <LineChart.Line
                dataKey={seriesKey}
                color={isPositive ? "success" : "destructive"}
                strokeWidth={2}
              />
              <LineChart.ReferenceLine
                y={mode === "pnl" ? 0 : baseBalance}
                color="muted-foreground"
                dashArray="3 4"
              />
              <LineChart.XAxis
                ticks={5}
                format={(datum) => String(datum.shortLabel ?? datum.label ?? "")}
              />
              <LineChart.YAxis ticks={4} format={tickFormatter} />
              <LineChart.Tooltip
                labels={{ [seriesKey]: seriesLabel }}
                formatX={(datum) =>
                  datum.symbol ? `${datum.label} (${datum.symbol})` : String(datum.label ?? "")
                }
                formatValue={tooltipValueFormatter}
              />
            </LineChart>
          ) : (
            <div className="py-8 text-center text-xs text-muted-foreground">
              {isVi
                ? "Chưa có lệnh đã đóng để hiển thị đường tăng trưởng."
                : "No closed trades yet to plot the growth curve."}
            </div>
          )}
        </div>
      </Frame.Panel>
    </Frame>
  );
}
