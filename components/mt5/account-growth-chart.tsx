"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  ActivityIcon,
  Maximize2Icon,
  Minimize2Icon,
} from "lucide-react";
import { AreaChart } from "@/components/panelui/area-chart";
import { Button } from "@/components/panelui/button";
import { NumberFlow } from "@/components/ui/number-flow";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type AccountGrowthChartProps = {
  history: Mt5HistoryTrade[];
  account?: Mt5AccountSummary;
  compact?: boolean;
  className?: string;
};

export function AccountGrowthChart({
  history,
  account,
  compact = false,
  className,
}: AccountGrowthChartProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [mode, setMode] = useState<"pnl" | "equity">("pnl");
  const [isExpanded, setIsExpanded] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const chartBoxRef = useRef<HTMLDivElement>(null);
  const [chartBoxSize, setChartBoxSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!compact || !isMounted) return;
    const node = chartBoxRef.current;
    if (!node) return;
    const measure = () => {
      const w = node.clientWidth;
      const h = Math.max(0, node.clientHeight - 2);
      setChartBoxSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [compact, isMounted]);

  // Compute cumulative growth curve from closed trade history
  const chartData = useMemo(() => {
    if (!history || history.length === 0) {
      return [
        {
          index: 0,
          label: isVi ? "Bắt đầu" : "Start",
          tradePnl: 0,
          cumulativePnl: 0,
          equity: account?.initialBalance || account?.balance || 10000,
          symbol: "",
          type: "",
        },
      ];
    }

    // Chronological order (oldest -> newest)
    const sorted = [...history].sort((a, b) => {
      const timeA = new Date(a.closeTime || a.openTime || 0).getTime();
      const timeB = new Date(b.closeTime || b.openTime || 0).getTime();
      return timeA - timeB;
    });

    const initialBal =
      account?.initialBalance ||
      (account
        ? account.balance -
          history.reduce(
            (s, h) => s + (Number(h.profit) || 0) + (Number(h.swap) || 0) + (Number(h.commission) || 0),
            0
          )
        : 10000);

    let runningPnl = 0;
    const points = [
      {
        index: 0,
        label: isVi ? "Bắt đầu" : "Start",
        tradePnl: 0,
        cumulativePnl: 0,
        equity: Math.round(initialBal * 100) / 100,
        symbol: "",
        ticket: 0,
        type: "",
      },
    ];

    sorted.forEach((h, idx) => {
      const netPnl = (Number(h.profit) || 0) + (Number(h.swap) || 0) + (Number(h.commission) || 0);
      runningPnl += netPnl;

      let dateLabel = `Lệnh #${idx + 1}`;
      if (h.closeTime) {
        try {
          const d = new Date(h.closeTime);
          const day = String(d.getDate()).padStart(2, "0");
          const month = String(d.getMonth() + 1).padStart(2, "0");
          const hours = String(d.getHours()).padStart(2, "0");
          const mins = String(d.getMinutes()).padStart(2, "0");
          dateLabel = `${day}/${month} ${hours}:${mins}`;
        } catch {
          dateLabel = h.closeTime.substring(5, 16);
        }
      }

      points.push({
        index: idx + 1,
        label: dateLabel,
        tradePnl: Math.round(netPnl * 100) / 100,
        cumulativePnl: Math.round(runningPnl * 100) / 100,
        equity: Math.round((initialBal + runningPnl) * 100) / 100,
        symbol: h.symbol,
        ticket: h.ticket,
        type: h.type,
      });
    });

    return points;
  }, [history, account, isVi]);

  // Key metrics calculation
  const currentNetPnl = chartData[chartData.length - 1]?.cumulativePnl ?? 0;
  const isPositive = currentNetPnl >= 0;

  // Series color follows the account's net direction — green when in profit, red in drawdown
  const seriesKey = mode === "pnl" ? "cumulativePnl" : "equity";
  const seriesLabel = mode === "pnl"
    ? (isVi ? "Lợi nhuận tích lũy" : "Cumulative PnL")
    : (isVi ? "Tài sản" : "Equity");

  // Base starting balance for percentage calculation
  const baseBalance = useMemo(() => {
    const calcBase = account?.initialBalance || (account ? account.balance - currentNetPnl : 0);
    return calcBase > 0 ? calcBase : (account?.balance || 10000);
  }, [account, currentNetPnl]);

  const netPnlPct = (currentNetPnl / baseBalance) * 100;

  const peakPnl = useMemo(() => {
    return Math.max(...chartData.map((d) => d.cumulativePnl));
  }, [chartData]);
  const peakPnlPct = (peakPnl / baseBalance) * 100;

  const troughPnl = useMemo(() => {
    return Math.min(...chartData.map((d) => d.cumulativePnl));
  }, [chartData]);
  const troughPnlPct = (troughPnl / baseBalance) * 100;

  // Max drawdown calculation
  const maxDrawdown = useMemo(() => {
    let peak = -Infinity;
    let maxDd = 0;
    chartData.forEach((d) => {
      if (d.cumulativePnl > peak) peak = d.cumulativePnl;
      const dd = peak - d.cumulativePnl;
      if (dd > maxDd) maxDd = dd;
    });
    return Math.round(maxDd * 100) / 100;
  }, [chartData]);
  const maxDrawdownPct = (maxDrawdown / baseBalance) * 100;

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

  // Dynamic Y-Axis Domain & Ticks calculation based on active mode
  const { yDomain, yTicks } = useMemo(() => {
    if (!chartData || chartData.length === 0) {
      return { yDomain: undefined as [number, number] | undefined, yTicks: [] as number[] };
    }

    const dataKey = mode === "pnl" ? "cumulativePnl" : "equity";
    const vals = chartData.map((d) => (d[dataKey] as number) ?? 0);
    let minVal = Math.min(...vals);
    let maxVal = Math.max(...vals);

    if (mode === "pnl") {
      // Ensure zero is included in PnL mode so the break-even baseline is properly centered/anchored
      minVal = Math.min(minVal, 0);
      maxVal = Math.max(maxVal, 0);
    }

    if (minVal === maxVal) {
      minVal -= 50;
      maxVal += 50;
    }

    const diff = maxVal - minVal;
    let step: number;
    if (diff > 1000) step = 200;
    else if (diff > 350) step = 100;
    else if (diff > 150) step = 50;
    else if (diff > 60) step = 25;
    else if (diff > 20) step = 10;
    else step = 5;

    let floorMin = Math.floor(minVal / step) * step;
    let ceilMax = Math.ceil(maxVal / step) * step;

    if (minVal - floorMin < step * 0.15 && (mode !== "pnl" || minVal !== 0)) {
      floorMin -= step;
    }
    if (ceilMax - maxVal < step * 0.15 && (mode !== "pnl" || maxVal !== 0)) {
      ceilMax += step;
    }

    const ticks: number[] = [];
    for (let v = floorMin; v <= ceilMax + step * 0.001; v += step) {
      ticks.push(Math.round(v * 100) / 100);
    }

    return {
      yDomain: [floorMin, ceilMax] as [number, number],
      yTicks: ticks,
    };
  }, [chartData, mode]);

  const tickFormatter = (val: number) => {
    if (mode === "pnl") {
      if (val === 0) return "$0";
      const isNegative = val < 0;
      const absVal = Math.abs(val);
      const formattedNum = absVal % 1 !== 0 ? absVal.toFixed(2) : absVal.toFixed(0);
      return isNegative ? `-$${formattedNum}` : `$${formattedNum}`;
    }
    // Equity mode: uniform k-notation across $1k+ so ticks stay consistent width
    if (Math.abs(val) >= 1000) {
      const kVal = val / 1000;
      const decimals = Math.abs(kVal * 10 - Math.round(kVal * 10)) > 0.05 ? 2 : 1;
      return `$${kVal.toFixed(decimals)}k`;
    }
    return `$${val.toFixed(0)}`;
  };

  const tooltipValueFormatter = (val: number) => {
    if (mode === "pnl") {
      const sign = val > 0 ? "+" : val < 0 ? "-" : "";
      return `${sign}$${Math.abs(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const compactHeight = chartBoxSize.h > 140 ? chartBoxSize.h : 280;

  if (compact) {
    return (
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl border border-border bg-card flex flex-col lg:min-h-0",
          className,
        )}
      >
        {/* Synced Header Bar matching Trade History Workbench */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/60 bg-muted/15 min-h-[42px] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ActivityIcon className={cn("size-3.5 shrink-0", isPositive ? "text-bull" : "text-bear")} />
            <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-foreground truncate">
              {isVi ? "Đường Tăng Trưởng" : "Growth Curve"}
            </h3>
            <span
              className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold",
                isPositive ? "bg-bull/12 text-bull" : "bg-bear/12 text-bear",
              )}
            >
              {isPositive ? "+" : "-"}${Math.abs(currentNetPnl).toFixed(2)}
              <span className="opacity-80">({isPositive ? "+" : ""}{netPnlPct.toFixed(1)}%)</span>
            </span>
          </div>

          <div className="flex items-center bg-muted/40 p-0.5 rounded-lg border border-border/70 text-[11px] font-medium shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMode("pnl")}
              className={cn(
                "h-6 px-2.5 py-0 rounded-md text-[11px]",
                mode === "pnl"
                  ? "bg-card text-foreground shadow-2xs font-semibold border-border/70 hover:not-disabled:bg-card"
                  : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground shadow-none",
              )}
            >
              PnL
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMode("equity")}
              className={cn(
                "h-6 px-2.5 py-0 rounded-md text-[11px]",
                mode === "equity"
                  ? "bg-card text-foreground shadow-2xs font-semibold border-border/70 hover:not-disabled:bg-card"
                  : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground shadow-none",
              )}
            >
              Equity
            </Button>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col gap-2.5 p-2.5">
          {/* Hairline 2x3 Metric Matrix matching AccountSpine */}
          <div className="grid grid-cols-3 gap-px bg-border border border-border rounded-xl overflow-hidden shrink-0">
            <div className="bg-card/85 px-2.5 py-1.5 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
                {isVi ? "Lợi nhuận" : "Net PnL"}
              </div>
              <div className={cn("text-xs font-bold font-mono tabular-nums truncate mt-0.5", isPositive ? "text-bull" : "text-bear")}>
                {isPositive ? "+" : "-"}${Math.abs(currentNetPnl).toFixed(2)}
              </div>
            </div>

            <div className="bg-card/85 px-2.5 py-1.5 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
                {isVi ? "Tỷ lệ thắng" : "Win Rate"}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-bull truncate mt-0.5 flex items-baseline gap-1">
                <NumberFlow
                  value={winRate}
                  format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                  suffix="%"
                  className="font-mono"
                />
                <span className="text-[10px] font-normal text-muted-foreground">
                  ({winCount}/{totalTrades})
                </span>
              </div>
            </div>

            <div className="bg-card/85 px-2.5 py-1.5 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
                {isVi ? "Tổng lệnh" : "Trades"}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-foreground truncate mt-0.5">
                <NumberFlow value={totalTrades} format={{ maximumFractionDigits: 0 }} className="font-mono" />
              </div>
            </div>

            <div className="bg-card/85 px-2.5 py-1.5 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
                {isVi ? "Đỉnh lãi" : "Peak"}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-bull truncate mt-0.5">
                +${peakPnl.toFixed(2)}
              </div>
            </div>

            <div className="bg-card/85 px-2.5 py-1.5 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
                {isVi ? "Đáy thấp" : "Lowest"}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-bear truncate mt-0.5">
                {troughPnl < 0 ? `-$${Math.abs(troughPnl).toFixed(2)}` : troughPnl > 0 ? `+$${troughPnl.toFixed(2)}` : "$0.00"}
              </div>
            </div>

            <div className="bg-card/85 px-2.5 py-1.5 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
                Max DD
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-warn truncate mt-0.5">
                -${maxDrawdown.toFixed(2)}
                <span className="text-[10px] opacity-80 ml-1">(-{maxDrawdownPct.toFixed(1)}%)</span>
              </div>
            </div>
          </div>

          {/* Growth Curve Chart filling 100% of remaining panel height */}
          <div ref={chartBoxRef} className="relative w-full flex-1 min-h-[190px] overflow-hidden">
            {isMounted ? (
              <div className="absolute inset-0">
                <AreaChart
                  key={`growth-chart-compact-${mode}-${chartData.length}`}
                  data={chartData}
                  xDataKey="label"
                  yDomain={yDomain}
                  curve="monotone"
                  height={compactHeight}
                  label={seriesLabel}
                  aria-label={seriesLabel}
                >
                  <AreaChart.Grid opacity={0.35} />
                  <AreaChart.XAxis ticks={4} />
                  <AreaChart.YAxis ticks={Math.min(5, Math.max(3, yTicks.length))} format={tickFormatter} />
                  <AreaChart.ReferenceLine y={mode === "pnl" ? 0 : baseBalance} color="var(--muted-foreground)" />
                  <AreaChart.Area
                    dataKey={seriesKey}
                    color={isPositive ? "var(--bull)" : "var(--bear)"}
                    strokeWidth={2}
                  />
                  <AreaChart.Tooltip
                    labels={{ [seriesKey]: seriesLabel }}
                    formatValue={tooltipValueFormatter}
                  />
                </AreaChart>
              </div>
            ) : (
              <div className="flex h-full min-h-[190px] w-full items-center justify-center rounded-xl bg-muted/20 text-xs text-muted-foreground">
                ...
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-card p-5 space-y-4",
        className
      )}
    >
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/40">
        <div className="flex items-center gap-3">
          <div className={cn("rounded-xl p-2.5 border transition-colors", isPositive ? "bg-bull/10 text-bull border-bull/20" : "bg-bear/10 text-bear border-bear/20")}>
            <ActivityIcon className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-foreground">
                {isVi ? "Đường Tăng Trưởng Tài Khoản" : "Account Growth Curve"}
              </h3>
              <div className={cn("inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border", isPositive ? "bg-bull/10 text-bull border-bull/20" : "bg-bear/10 text-bear border-bear/20")}>
                <span>{isPositive ? "+" : ""}${currentNetPnl.toFixed(2)} USD</span>
                <span className="font-mono">({isPositive ? "+" : ""}{netPnlPct.toFixed(2)}%)</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isVi ? "Biến động lợi nhuận & tài sản tích lũy qua các lịch sử giao dịch" : "Cumulative equity & PnL trajectory across trading history"}
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          {/* Mode Switcher */}
          <div className="flex items-center bg-muted/30 p-1 rounded-xl border border-border/80 text-xs font-medium">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMode("pnl")}
              className={cn(
                "h-auto px-3 py-1 rounded-lg",
                mode === "pnl"
                  ? "bg-card text-foreground shadow-xs font-bold border-border/50 hover:not-disabled:bg-card"
                  : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground shadow-none"
              )}
            >
              {isVi ? "Lợi Nhuận ($)" : "PnL ($)"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMode("equity")}
              className={cn(
                "h-auto px-3 py-1 rounded-lg",
                mode === "equity"
                  ? "bg-card text-foreground shadow-xs font-bold border-border/50 hover:not-disabled:bg-card"
                  : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground shadow-none"
              )}
            >
              {isVi ? "Tài Sản (Equity)" : "Equity ($)"}
            </Button>
          </div>

          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="size-8 p-2 rounded-xl border-border/80 bg-card/40 hover:not-disabled:bg-muted/40 text-muted-foreground hover:not-disabled:text-foreground"
            title={isExpanded ? (isVi ? "Thu nhỏ" : "Collapse") : (isVi ? "Mở rộng" : "Expand")}
          >
            {isExpanded ? <Minimize2Icon className="size-4" /> : <Maximize2Icon className="size-4" />}
          </Button>
        </div>
      </div>

      {/* 4 Synchronized Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Net PnL */}
        <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {isVi ? "LỢI NHUẬN RÒNG" : "NET PNL"}
            </span>
            <div className={cn("rounded-lg p-1.5 border", isPositive ? "bg-bull/10 text-bull border-bull/20" : "bg-bear/10 text-bear border-bear/20")}>
              {isPositive ? (
                <TrendingUpIcon className="size-3.5" />
              ) : (
                <TrendingDownIcon className="size-3.5" />
              )}
            </div>
          </div>
          <div className={cn("mt-2 text-lg font-bold font-mono tracking-tight flex items-baseline justify-between", isPositive ? "text-bull" : "text-bear")}>
            <span>{isPositive ? "+" : ""}${currentNetPnl.toFixed(2)}</span>
            <span className="text-xs font-semibold opacity-90">({isPositive ? "+" : ""}{netPnlPct.toFixed(2)}%)</span>
          </div>
        </div>

        {/* Card 2: Peak Profit */}
        <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {isVi ? "ĐỈNH LỢI NHUẬN" : "PEAK PROFIT"}
            </span>
            <div className="rounded-lg p-1.5 bg-bull/10 border border-bull/20 text-bull">
              <TrendingUpIcon className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 text-lg font-bold font-mono tracking-tight text-bull flex items-baseline justify-between">
            <span>+${peakPnl.toFixed(2)}</span>
            <span className="text-xs font-semibold opacity-90">(+${peakPnlPct.toFixed(2)}%)</span>
          </div>
        </div>

        {/* Card 3: Lowest Point */}
        <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {isVi ? "ĐÁY THẤP NHẤT" : "LOWEST POINT"}
            </span>
            <div className="rounded-lg p-1.5 bg-bear/10 border border-bear/20 text-bear">
              <TrendingDownIcon className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 text-lg font-bold font-mono tracking-tight text-bear flex items-baseline justify-between">
            <span>{troughPnl < 0 ? `-$${Math.abs(troughPnl).toFixed(2)}` : (troughPnl > 0 ? `+$${troughPnl.toFixed(2)}` : "$0.00")}</span>
            <span className="text-xs font-semibold opacity-90">({troughPnl >= 0 ? "+" : ""}{troughPnlPct.toFixed(2)}%)</span>
          </div>
        </div>

        {/* Card 4: Max Drawdown */}
        <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {isVi ? "SỤT GIẢM TỐI ĐA" : "MAX DRAWDOWN"}
            </span>
            <div className="rounded-lg p-1.5 bg-warn/10 border border-warn/20 text-warn">
              <TrendingDownIcon className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 text-lg font-bold font-mono tracking-tight text-warn flex items-baseline justify-between">
            <span>-${maxDrawdown.toFixed(2)}</span>
            <span className="text-xs font-semibold opacity-90">(-{maxDrawdownPct.toFixed(2)}%)</span>
          </div>
        </div>
      </div>

      <div className="w-full pt-2">
        {isMounted ? (
          <AreaChart
            key={`growth-chart-${mode}-${chartData.length}`}
            data={chartData}
            xDataKey="label"
            yDomain={yDomain}
            curve="monotone"
            aspectRatio={isExpanded ? 2.6 : 3.6}
            label={seriesLabel}
            aria-label={seriesLabel}
          >
            <AreaChart.Grid opacity={0.35} />
            <AreaChart.XAxis ticks={6} />
            <AreaChart.YAxis ticks={Math.min(6, Math.max(2, yTicks.length))} format={tickFormatter} />
            <AreaChart.ReferenceLine y={mode === "pnl" ? 0 : baseBalance} color="var(--muted-foreground)" />
            <AreaChart.Area
              dataKey={seriesKey}
              color={isPositive ? "var(--bull)" : "var(--bear)"}
              strokeWidth={2}
            />
            <AreaChart.Tooltip
              labels={{ [seriesKey]: seriesLabel }}
              formatValue={(value) => tickFormatter(value)}
            />
          </AreaChart>
        ) : (
          <div className="flex h-56 w-full items-center justify-center rounded-xl bg-muted/30 text-xs text-muted-foreground">
            ...
          </div>
        )}
      </div>
    </div>
  );
}
