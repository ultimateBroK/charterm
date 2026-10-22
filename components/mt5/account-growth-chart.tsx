"use client";

import { useState, useMemo, useEffect } from "react";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  ActivityIcon,
  Maximize2Icon,
  Minimize2Icon,
} from "lucide-react";
import { Tooltip, ReferenceLine } from "recharts";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type AccountGrowthChartProps = {
  history: Mt5HistoryTrade[];
  account?: Mt5AccountSummary;
  className?: string;
};

export function AccountGrowthChart({ history, account, className }: AccountGrowthChartProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [mode, setMode] = useState<"pnl" | "equity">("pnl");
  const [isExpanded, setIsExpanded] = useState(true);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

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
  const GROWTH_CONFIG = {
    cumulativePnl: {
      label: isVi ? "Lợi nhuận tích lũy" : "Cumulative PnL",
      color: isPositive ? "#00df81" : "#f43f5e",
    },
    equity: {
      label: isVi ? "Tài sản" : "Equity",
      color: isPositive ? "#00df81" : "#f43f5e",
    },
  };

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

  // Dynamic Y-Axis Domain & Ticks calculation based on active mode
  const { yDomain, yTicks } = useMemo(() => {
    if (!chartData || chartData.length === 0) {
      return { yDomain: undefined, yTicks: undefined };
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
    // Equity mode
    if (val >= 10000) {
      const kVal = val / 1000;
      return `$${kVal % 1 === 0 ? kVal.toFixed(0) : kVal.toFixed(1)}k`;
    }
    return `$${val}`;
  };

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border/40 bg-card/40 backdrop-blur-xl p-5 shadow-xs transition-all duration-300 hover:border-border/80 hover:bg-card/60 space-y-4",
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
          <div className="flex items-center bg-muted/30 p-1 rounded-xl border border-border/40 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode("pnl")}
              className={cn(
                "px-3 py-1 rounded-lg transition-all cursor-pointer",
                mode === "pnl" ? "bg-card text-foreground shadow-xs font-bold border border-border/50" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {isVi ? "Lợi Nhuận ($)" : "PnL ($)"}
            </button>
            <button
              type="button"
              onClick={() => setMode("equity")}
              className={cn(
                "px-3 py-1 rounded-lg transition-all cursor-pointer",
                mode === "equity" ? "bg-card text-foreground shadow-xs font-bold border border-border/50" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {isVi ? "Tài Sản (Equity)" : "Equity ($)"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 rounded-xl border border-border/40 bg-card/40 hover:bg-muted/40 text-muted-foreground hover:text-foreground transition-all cursor-pointer"
            title={isExpanded ? (isVi ? "Thu nhỏ" : "Collapse") : (isVi ? "Mở rộng" : "Expand")}
          >
            {isExpanded ? <Minimize2Icon className="size-4" /> : <Maximize2Icon className="size-4" />}
          </button>
        </div>
      </div>

      {/* 4 Synchronized Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Net PnL */}
        <div className="rounded-xl border border-border/40 bg-muted/20 p-3.5 flex flex-col justify-between">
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
        <div className="rounded-xl border border-border/40 bg-muted/20 p-3.5 flex flex-col justify-between">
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
        <div className="rounded-xl border border-border/40 bg-muted/20 p-3.5 flex flex-col justify-between">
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
        <div className="rounded-xl border border-border/40 bg-muted/20 p-3.5 flex flex-col justify-between">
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

      {/* EvilCharts Area Container */}
      <div className={cn("w-full transition-all duration-300 pt-2", isExpanded ? "h-80" : "h-56")}>
        {isMounted ? (
          <EvilAreaChart
            key={`growth-chart-${mode}-${chartData.length > 1 ? "data" : "empty"}`}
            data={chartData}
            config={GROWTH_CONFIG}
            className="h-full w-full [&>div]:h-full"
            curveType="monotone"
            chartProps={{ margin: { top: 10, right: 15, left: 0, bottom: 0 } }}
          >
            <EvilAreaChart.Grid stroke="rgba(255,255,255,0.05)" />
            <EvilAreaChart.XAxis
              dataKey="label"
              stroke="#6b7280"
              fontSize={10}
              minTickGap={24}
              axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
            />
            <EvilAreaChart.YAxis
              domain={yDomain}
              ticks={yTicks}
              width={52}
              stroke="#6b7280"
              fontSize={10}
              axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
              tickFormatter={tickFormatter}
            />
            <Tooltip
              isAnimationActive={true}
              animationDuration={200}
              animationEasing="ease-out"
              content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const data = payload[0].payload;
                  const ptPct = (data.cumulativePnl / baseBalance) * 100;
                  const tradePct = (data.tradePnl / baseBalance) * 100;

                  return (
                    <div className="rounded-xl border border-border/80 bg-card/95 backdrop-blur-xl p-3 shadow-[var(--glass-shadow-elevated)] text-xs space-y-1.5 min-w-[190px]">
                      <div className="font-bold text-foreground flex items-center justify-between gap-2 border-b border-border/40 pb-1">
                        <span>{data.label}</span>
                        {data.ticket ? <span className="text-[10px] text-muted-foreground font-mono">#{data.ticket}</span> : null}
                      </div>
                      {data.symbol && (
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-muted-foreground">{isVi ? "Cặp / Hướng:" : "Symbol / Type:"}</span>
                          <span className="font-semibold text-foreground">
                            {data.symbol} ({data.type})
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-muted-foreground">{isVi ? "Lợi nhuận lệnh:" : "Trade PnL:"}</span>
                        <span className={cn("font-bold font-mono", data.tradePnl >= 0 ? "text-bull" : "text-bear")}>
                          {data.tradePnl < 0 ? `-$${Math.abs(data.tradePnl).toFixed(2)}` : `+$${data.tradePnl.toFixed(2)}`} ({data.tradePnl >= 0 ? "+" : ""}{tradePct.toFixed(2)}%)
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-border/30">
                        <span className="text-muted-foreground">{isVi ? "Tích lũy (Cumulative):" : "Cumulative PnL:"}</span>
                        <span className={cn("font-bold font-mono", data.cumulativePnl >= 0 ? "text-bull" : "text-bear")}>
                          {data.cumulativePnl < 0 ? `-$${Math.abs(data.cumulativePnl).toFixed(2)}` : `+$${data.cumulativePnl.toFixed(2)}`} ({data.cumulativePnl >= 0 ? "+" : ""}{ptPct.toFixed(2)}%)
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-muted-foreground">{isVi ? "Tài sản (Equity):" : "Equity:"}</span>
                        <span className="font-bold font-mono text-info">
                          ${data.equity.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />

              {/* Zero Break-even Reference Line */}
              {mode === "pnl" && (
                <ReferenceLine y={0} stroke="#4b5563" strokeDasharray="3 3" strokeWidth={1} />
              )}

              <EvilAreaChart.Area
                dataKey={mode === "pnl" ? "cumulativePnl" : "equity"}
                variant="gradient"
                strokeVariant="solid"
                strokeWidth={2.5}
              />
            </EvilAreaChart>
        ) : (
          <div className="w-full h-full rounded-xl bg-muted/5 animate-pulse flex items-center justify-center text-xs text-muted-foreground/50">
            ...
          </div>
        )}
      </div>

      <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-primary/[0.02] blur-3xl pointer-events-none" />
    </div>
  );
}
