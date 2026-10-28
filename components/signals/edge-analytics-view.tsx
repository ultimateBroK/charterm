"use client";

import { useMemo } from "react";
import {
  TrendingUpIcon,
  BarChart3Icon,
  LayersIcon,
  ActivityIcon,
  ShieldAlertIcon,
  PieChartIcon,
  AwardIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { cn } from "@/lib/utils";

type EquityPoint = {
  index: number;
  time: string;
  symbol: string;
  setup: string;
  stance: string;
  pnlPips: number;
  realizedRr: number;
  cumulativePips: number;
};

type EdgeAnalyticsViewProps = {
  metrics: {
    totalSignals: number;
    winCount: number;
    lossCount: number;
    winRate: number;
    averageRr: number;
    totalPips: number;
    profitFactor: number;
    avgMaePips: number;
    avgMfePips: number;
    bySetup: Record<string, { total: number; wins: number; losses: number; winRate: number; pips: number }>;
    byTimeframe: Record<string, { total: number; wins: number; losses: number; winRate: number; pips: number }>;
    equityCurve: EquityPoint[];
  };
};

export function EdgeAnalyticsView({ metrics }: EdgeAnalyticsViewProps) {
  const { equityCurve, bySetup, byTimeframe } = metrics;

  // Mathematical Expectancy: E = (WinRate * AvgWin) - (LossRate * AvgLoss)
  const stats = useMemo(() => {
    const closed = metrics.winCount + metrics.lossCount;
    if (closed === 0) {
      return {
        expectancyPips: 0,
        winLossRatio: 0,
        maxDrawdownPips: 0,
        sharpeRatio: 0,
      };
    }

    let grossWinPips = 0;
    let grossLossPips = 0;
    let peak = 0;
    let maxDd = 0;

    for (const pt of equityCurve) {
      if (pt.pnlPips > 0) grossWinPips += pt.pnlPips;
      else grossLossPips += Math.abs(pt.pnlPips);

      if (pt.cumulativePips > peak) peak = pt.cumulativePips;
      const dd = peak - pt.cumulativePips;
      if (dd > maxDd) maxDd = dd;
    }

    const avgWin = metrics.winCount > 0 ? grossWinPips / metrics.winCount : 0;
    const avgLoss = metrics.lossCount > 0 ? grossLossPips / metrics.lossCount : 0;
    const winRateDec = metrics.winRate / 100;
    const lossRateDec = 1 - winRateDec;
    const expectancy = winRateDec * avgWin - lossRateDec * avgLoss;
    const wlRatio = avgLoss > 0 ? Number((avgWin / avgLoss).toFixed(2)) : avgWin > 0 ? 99 : 1.0;

    // Sharpe ratio proxy
    const pnlList = equityCurve.map((p) => p.pnlPips);
    const mean = pnlList.length > 0 ? pnlList.reduce((a, b) => a + b, 0) / pnlList.length : 0;
    const variance =
      pnlList.length > 1
        ? pnlList.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (pnlList.length - 1)
        : 1;
    const stdDev = Math.sqrt(variance) || 1;
    const sharpe = Number(((mean / stdDev) * Math.sqrt(252)).toFixed(2));

    return {
      expectancyPips: Number(expectancy.toFixed(1)),
      winLossRatio: wlRatio,
      maxDrawdownPips: Number(maxDd.toFixed(1)),
      sharpeRatio: sharpe,
    };
  }, [equityCurve, metrics]);

  // Compute SVG coordinates for Equity Curve
  const svgData = useMemo(() => {
    if (!equityCurve || equityCurve.length < 2) return null;
    const width = 800;
    const height = 220;
    const padding = 20;

    const values = equityCurve.map((d) => d.cumulativePips);
    const minVal = Math.min(0, ...values);
    const maxVal = Math.max(10, ...values);
    const range = maxVal - minVal || 1;

    const points = equityCurve.map((d, i) => {
      const x = padding + (i / (equityCurve.length - 1)) * (width - 2 * padding);
      const y = height - padding - ((d.cumulativePips - minVal) / range) * (height - 2 * padding);
      return { x, y, pips: d.cumulativePips };
    });

    const pathD = points.reduce((acc, pt, idx) => {
      return idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
    }, "");

    const zeroY = height - padding - ((0 - minVal) / range) * (height - 2 * padding);

    return { pathD, points, width, height, zeroY, minVal, maxVal };
  }, [equityCurve]);

  return (
    <div className="flex flex-col gap-3">
      {/* Institutional Quant Header */}
      <LiquidGlass
        variant="hud"
        className="p-3.5 rounded-xl border border-border/40 flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center shrink-0">
            <AwardIcon className="w-5 h-5 text-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-foreground">
                Hiệu Suất Đối Soát Thực Tế (Forward-Tested Institutional Edge)
              </span>
              <Badge className="bg-primary/20 text-primary border-primary/40 text-[10px]">
                NO-REPAINT VERIFIED
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Đo lường kỳ vọng toán học và đường cong vốn thực tế dựa trên dữ liệu nến đóng đối soát từ SQLite.
            </p>
          </div>
        </div>
      </LiquidGlass>

      {/* 4 Quant Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="p-3 rounded-xl border border-border/30 bg-card/60">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
            Kỳ Vọng Toán Học (Expectancy)
          </span>
          <div
            className={cn(
              "text-xl font-bold font-mono mt-1",
              stats.expectancyPips >= 0 ? "text-emerald-400" : "text-rose-400"
            )}
          >
            {stats.expectancyPips >= 0 ? `+${stats.expectancyPips}` : stats.expectancyPips} pips / trade
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5 block">
            Lợi nhuận trung bình kỳ vọng
          </span>
        </Card>

        <Card className="p-3 rounded-xl border border-border/30 bg-card/60">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
            Tỷ Lệ Thắng/Thua (Win/Loss Ratio)
          </span>
          <div className="text-xl font-bold font-mono text-primary mt-1">
            {stats.winLossRatio}x
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5 block">
            Lãi TB / Lỗ TB mỗi lệnh
          </span>
        </Card>

        <Card className="p-3 rounded-xl border border-border/30 bg-card/60">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
            Maximum Drawdown (Pips)
          </span>
          <div className="text-xl font-bold font-mono text-amber-400 mt-1">
            -{stats.maxDrawdownPips} pips
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5 block">
            Sụt giảm tối đa từ đỉnh
          </span>
        </Card>

        <Card className="p-3 rounded-xl border border-border/30 bg-card/60">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
            Sharpe Ratio Ước Tính
          </span>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
            {stats.sharpeRatio}
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5 block">
            Tỷ số lợi nhuận trên biến động
          </span>
        </Card>
      </div>

      {/* Reconciled Equity Curve Chart */}
      <Card className="p-4 rounded-xl border border-border/30 bg-card/60">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <TrendingUpIcon className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-bold text-foreground">
              Đường Cong Vốn Đối Soát (Reconciled Cumulative Equity)
            </span>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-400">
            {metrics.totalPips >= 0 ? `+${metrics.totalPips}` : metrics.totalPips} pips
          </span>
        </div>

        {svgData ? (
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${svgData.width} ${svgData.height}`}
              className="w-full h-44 overflow-visible"
            >
              {/* Zero reference line */}
              <line
                x1="0"
                y1={svgData.zeroY}
                x2={svgData.width}
                y2={svgData.zeroY}
                stroke="var(--border)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />

              {/* Area under curve */}
              <path
                d={`${svgData.pathD} L ${svgData.width - 20} ${svgData.zeroY} L 20 ${svgData.zeroY} Z`}
                fill="url(#equityGrad)"
                opacity="0.25"
              />

              {/* Curve Line */}
              <path
                d={svgData.pathD}
                fill="none"
                stroke="var(--success, #10b981)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Points */}
              {svgData.points.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r="3"
                  fill="var(--background)"
                  stroke="var(--success, #10b981)"
                  strokeWidth="2"
                />
              ))}

              <defs>
                <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--success, #10b981)" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="var(--success, #10b981)" stopOpacity="0.0" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        ) : (
          <div className="py-12 text-center text-xs text-muted-foreground font-sans">
            Cần tối thiểu 2 lệnh đã đóng để dựng đường cong vốn tích lũy. Các lệnh đối soát sẽ tự động vẽ đồ thị tại đây.
          </div>
        )}
      </Card>

      {/* Breakdown by Setup & Timeframe */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Breakdown by Setup */}
        <Card className="p-3.5 rounded-xl border border-border/30 bg-card/60">
          <div className="flex items-center gap-2 mb-3">
            <LayersIcon className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-foreground">Hiệu Suất Theo Mẫu Hình (Setup)</span>
          </div>

          <div className="flex flex-col gap-2">
            {Object.keys(bySetup).length === 0 ? (
              <span className="text-xs text-muted-foreground py-4 text-center">Chưa có dữ liệu setup</span>
            ) : (
              Object.entries(bySetup).map(([setupKey, s]) => (
                <div key={setupKey} className="p-2 rounded-lg bg-background/50 border border-border/20 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-foreground uppercase tracking-tight">{setupKey}</span>
                    <span className="font-mono font-bold text-emerald-400">{s.winRate}% Thắng</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${s.winRate}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-muted-foreground mt-1 font-mono">
                    <span>{s.wins} Thắng / {s.losses} Thua ({s.total} tổng)</span>
                    <span className={s.pips >= 0 ? "text-emerald-400" : "text-rose-400"}>
                      {s.pips >= 0 ? `+${s.pips}` : s.pips} pips
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Breakdown by Timeframe */}
        <Card className="p-3.5 rounded-xl border border-border/30 bg-card/60">
          <div className="flex items-center gap-2 mb-3">
            <BarChart3Icon className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-foreground">Hiệu Suất Theo Khung Thời Gian (TF)</span>
          </div>

          <div className="flex flex-col gap-2">
            {Object.keys(byTimeframe).length === 0 ? (
              <span className="text-xs text-muted-foreground py-4 text-center">Chưa có dữ liệu khung</span>
            ) : (
              Object.entries(byTimeframe).map(([tfKey, tf]) => (
                <div key={tfKey} className="p-2 rounded-lg bg-background/50 border border-border/20 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-foreground uppercase">{tfKey}</span>
                    <span className="font-mono font-bold text-primary">{tf.winRate}% Thắng</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${tf.winRate}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-muted-foreground mt-1 font-mono">
                    <span>{tf.wins} Thắng / {tf.losses} Thua ({tf.total} tổng)</span>
                    <span className={tf.pips >= 0 ? "text-emerald-400" : "text-rose-400"}>
                      {tf.pips >= 0 ? `+${tf.pips}` : tf.pips} pips
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
