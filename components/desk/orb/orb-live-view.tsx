"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2Icon,
  ClockIcon,
  CrosshairIcon,
  LayersIcon,
  ShieldCheckIcon,
  TargetIcon,
} from "lucide-react";
import type { OhlcBar } from "@/lib/forex/analyze";
import { toUnixSeconds } from "@/lib/forex/candle";
import type { TradingBox, TradingCandle, TradingLevel, TradingMarker } from "@/lib/charts/types";
import { chartDensity, type ChartDensity } from "@/lib/desk/chart-viewport";
import {
  getNyCalendarParts,
  ORB_SYMBOL_CONFIG,
  type OrbGateCheck,
  type OrbLiveState,
  type OrbPortfolioStats,
  type OrbSignalRecord,
  type OrbSymbol,
} from "@/lib/orb/orb-engine";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { AuroraChart } from "@/components/charts/aurora-chart";
import type { ChartDrawingTool } from "@/components/charts/aurora/drawings";
import { DeskChartFrame } from "@/components/charts/desk-chart-frame";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Inspector } from "@/components/panelui/inspector";
import { orbStatusBadgeVariant, orbStatusLabel, type OrbRiskPreset } from "./orb-command-deck";

export interface OrbLiveViewProps {
  symbol: OrbSymbol;
  timeframe: "m5" | "m15";
  candles: OhlcBar[];
  liveState: OrbLiveState;
  liveClock?: { nyTime: string; vnTime: string } | null;
  latestSignal: OrbSignalRecord | null;
  stats: OrbPortfolioStats;
  riskPercent: OrbRiskPreset;
  isLive: boolean;
  isVi: boolean;
  onSelectSymbol: (next: OrbSymbol) => void;
  onOpenHistory: () => void;
}

const GATE_ICONS = [
  ClockIcon,
  LayersIcon,
  TargetIcon,
  CrosshairIcon,
  ShieldCheckIcon,
] as const;

const DENSITY_BARS: Record<ChartDensity, { visibleBars: number; extraRightBars: number }> = {
  phone: { visibleBars: 52, extraRightBars: 14 },
  tablet: { visibleBars: 80, extraRightBars: 22 },
  desk: { visibleBars: 96, extraRightBars: 28 },
};

function clampPct(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, v));
}

function GateTelemetryVisual({
  gate,
  liveState,
  latestSignal,
  symbol,
  riskPercent,
  liveClock,
  isVi,
}: {
  gate: OrbGateCheck;
  liveState: OrbLiveState;
  latestSignal: OrbSignalRecord | null;
  symbol: OrbSymbol;
  riskPercent: OrbRiskPreset;
  liveClock?: { nyTime: string; vnTime: string } | null;
  isVi: boolean;
}) {
  const cfg = ORB_SYMBOL_CONFIG[symbol];
  const dec = cfg.decimals;
  const sig = liveState.todayCandidateSignal ?? (latestSignal?.symbol === symbol ? latestSignal : null);

  if (gate.id === "ny_window") {
    // Timeline from 09:30 (570m) to 12:30 (750m) => 180m span. OR ends at 10:00 (600m => 16.7%).
    const mins = liveState.nyMinutes;
    const progressPct = mins < 570 ? 0 : mins > 750 ? 100 : ((mins - 570) / 180) * 100;
    const nyTime = liveClock?.nyTime ?? liveState.nyTimeFormatted;
    const vnTime = liveClock?.vnTime ?? liveState.vnTimeFormatted;

    return (
      <div className="rounded-xl border border-border/70 bg-muted/20 p-2.5 space-y-2">
        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
          <span className="text-muted-foreground">{isVi ? "Tiến độ phiên NY" : "NY Window Progress"}</span>
          <span className="font-semibold text-foreground">{nyTime} · VN {vnTime}</span>
        </div>
        <div className="relative h-2 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-warn/35"
            style={{ width: "16.7%" }}
            aria-hidden="true"
          />
          <div
            className={cn(
              "absolute inset-y-0 left-0 rounded-full transition-all",
              liveState.phase === "scanning_fvg"
                ? "bg-bull"
                : liveState.phase === "forming_or"
                  ? "bg-warn"
                  : "bg-muted-foreground/45",
            )}
            style={{ width: `${clampPct(progressPct)}%` }}
          />
        </div>
        <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground tabular-nums">
          <span>09:30 OR</span>
          <span>10:00 FVG</span>
          <span>12:30 {isVi ? "Đóng cổng" : "Cutoff"}</span>
        </div>
      </div>
    );
  }

  if (gate.id === "opening_range") {
    const hasOr = Boolean(liveState.orHigh && liveState.orLow && liveState.orRange && liveState.orRange > 0);
    if (!hasOr) {
      return (
        <div className="rounded-xl border border-border/70 bg-muted/20 p-2.5 text-[11px] text-muted-foreground">
          {isVi
            ? "Chưa hình thành biên độ 30 phút (09:30–10:00 NY). Khung hộp vàng sẽ tự khóa khi đóng nến 10:00 NY."
            : "30m Opening Range (09:30–10:00 NY) has not closed yet. Box locks at 10:00 NY."}
        </div>
      );
    }
    const low = liveState.orLow!;
    const high = liveState.orHigh!;
    const mid = liveState.orMid ?? (low + high) / 2;
    const range = high - low;
    const relPos = ((liveState.latestPrice - low) / range) * 100;
    const clampedPos = clampPct(relPos);
    const positionTag =
      liveState.latestPrice > high
        ? isVi
          ? "Phá lên trên ORH"
          : "Above ORH"
        : liveState.latestPrice < low
          ? isVi
            ? "Phá xuống dưới ORL"
            : "Below ORL"
          : isVi
            ? "Trong hộp OR 30m"
            : "Inside 30m OR";

    return (
      <div className="rounded-xl border border-border/70 bg-muted/20 p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">{isVi ? "Vị trí giá so với OR" : "Price vs Opening Range"}</span>
          <Badge
            variant={liveState.latestPrice > high ? "success" : liveState.latestPrice < low ? "destructive" : "warning"}
            size="sm"
            className="text-[10px]"
          >
            {positionTag}
          </Badge>
        </div>
        <div className="relative h-2.5 w-full rounded-full bg-warn/20 border border-warn/40">
          <div className="absolute inset-y-0 left-1/2 w-px bg-warn/70" aria-hidden="true" />
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-3 rounded-full border-2 border-card bg-foreground shadow-sm"
            style={{ left: `${clampedPos}%` }}
            aria-hidden="true"
          />
        </div>
        <div className="grid grid-cols-3 font-mono text-[10px] tabular-nums">
          <span className="text-warn">L {low.toFixed(dec)}</span>
          <span className="text-center text-muted-foreground">M {mid.toFixed(dec)}</span>
          <span className="text-right text-warn">H {high.toFixed(dec)}</span>
        </div>
      </div>
    );
  }

  if (gate.id === "break_fvg") {
    if (sig) {
      const gapWidth = Math.abs(sig.fvgTop - sig.fvgBottom);
      const atrRatio = liveState.atr14 > 0 ? (gapWidth / liveState.atr14) * 100 : 0;
      const isBuy = sig.stance === "buy";
      return (
        <div className="rounded-xl border border-border/70 bg-muted/20 p-2.5 space-y-1.5 font-mono text-[11px] tabular-nums">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{isVi ? "Vùng mất cân bằng FVG" : "FVG Imbalance Zone"}</span>
            <Badge variant={isBuy ? "success" : "destructive"} size="sm" className="text-[10px]">
              {isBuy ? "BULL FVG" : "BEAR FVG"}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-1 text-foreground">
            <span>{isVi ? "Đáy FVG:" : "FVG Low:"} <strong>{sig.fvgBottom.toFixed(dec)}</strong></span>
            <span className="text-right">{isVi ? "Đỉnh FVG:" : "FVG High:"} <strong>{sig.fvgTop.toFixed(dec)}</strong></span>
            <span className="text-muted-foreground">{isVi ? "Độ rộng:" : "Width:"} {gapWidth.toFixed(dec)}</span>
            <span className="text-right text-muted-foreground">{atrRatio.toFixed(0)}% ATR(14)</span>
          </div>
        </div>
      );
    }

    const distOrh = liveState.orHigh ? liveState.orHigh - liveState.latestPrice : null;
    const distOrl = liveState.orLow ? liveState.latestPrice - liveState.orLow : null;
    return (
      <div className="rounded-xl border border-border/70 bg-muted/20 p-2.5 space-y-1 font-mono text-[11px] tabular-nums">
        <div className="text-muted-foreground">
          {isVi ? "Khoảng cách tới điểm phá vỡ OR:" : "Distance to OR breakout:"}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-bull">
            ↑ ORH: {distOrh !== null ? (distOrh > 0 ? `+${distOrh.toFixed(dec)}` : isVi ? "Đã vượt" : "Broken") : "—"}
          </span>
          <span className="text-bear">
            ↓ ORL: {distOrl !== null ? (distOrl > 0 ? `-${distOrl.toFixed(dec)}` : isVi ? "Đã thủng" : "Broken") : "—"}
          </span>
        </div>
      </div>
    );
  }

  if (gate.id === "atr_sl_guard") {
    const maxAllowed = liveState.atr14 * 4.5;
    const slDist = sig ? Math.abs(sig.entryPrice - sig.stopLoss) : null;
    const slMultiple = slDist !== null && liveState.atr14 > 0 ? slDist / liveState.atr14 : null;
    const fillPct = slDist !== null && maxAllowed > 0 ? clampPct((slDist / maxAllowed) * 100) : 0;

    return (
      <div className="rounded-xl border border-border/70 bg-muted/20 p-2.5 space-y-2 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">{isVi ? "Thước đo SL / ATR(14)" : "SL Distance vs ATR(14)"}</span>
          <span className="font-semibold text-foreground">
            {slMultiple !== null ? `${slMultiple.toFixed(2)}x ATR` : `ATR ${liveState.atr14.toFixed(dec)}`}
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all",
              slMultiple !== null && slMultiple <= 4.5 ? "bg-bull" : "bg-primary/60",
            )}
            style={{ width: `${slDist !== null ? Math.max(8, fillPct) : 22}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span>Min {cfg.minRisk.toFixed(dec)}</span>
          <span>{slDist !== null ? `SL ${slDist.toFixed(dec)}` : isVi ? "Chưa có SL" : "No SL yet"}</span>
          <span>Max {maxAllowed.toFixed(dec)} (4.5x)</span>
        </div>
      </div>
    );
  }

  // Gate 05: risk_cap
  const riskUsd = Number(((10_000 * riskPercent) / 100).toFixed(2));
  const rewardUsd = Number((riskUsd * 2).toFixed(2));
  return (
    <div className="rounded-xl border border-border/70 bg-muted/20 p-2.5 space-y-1.5 font-mono text-[11px] tabular-nums">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{isVi ? "Khung quản trị vốn $10K" : "$10K Risk Envelope"}</span>
        <span className="font-semibold text-primary">
          {riskPercent === 0.5 ? "0.5%" : "1.0%"} / {isVi ? "lệnh" : "trade"}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1.5 pt-0.5">
        <div className="rounded-lg bg-card/80 border border-border/60 px-2 py-1">
          <div className="text-[10px] text-muted-foreground">Risk (1R)</div>
          <div className="font-semibold text-bear">-${riskUsd}</div>
        </div>
        <div className="rounded-lg bg-card/80 border border-border/60 px-2 py-1">
          <div className="text-[10px] text-muted-foreground">TP (2R)</div>
          <div className="font-semibold text-bull">+${rewardUsd}</div>
        </div>
        <div className="rounded-lg bg-card/80 border border-border/60 px-2 py-1">
          <div className="text-[10px] text-muted-foreground">TTL</div>
          <div className="font-semibold text-foreground">10 {isVi ? "nến" : "bars"}</div>
        </div>
      </div>
    </div>
  );
}

export function OrbLiveView({
  symbol,
  timeframe,
  candles,
  liveState,
  liveClock,
  latestSignal,
  stats,
  riskPercent,
  isLive,
  isVi,
  onSelectSymbol,
  onOpenHistory,
}: OrbLiveViewProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";
  const cfg = ORB_SYMBOL_CONFIG[symbol];
  const [selectedStep, setSelectedStep] = useState<string>("1");
  const [expanded, setExpanded] = useState(false);
  const [drawingOpen, setDrawingOpen] = useState(false);
  const [drawingTool, setDrawingTool] = useState<ChartDrawingTool>("cursor");
  const [drawingCount, setDrawingCount] = useState(0);
  const [measureActive, setMeasureActive] = useState(false);
  const [density, setDensity] = useState<ChartDensity>("desk");
  const chartWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = chartWrapRef.current;
    if (!el || typeof window === "undefined") return;
    const sync = () => {
      const w = el.clientWidth || window.innerWidth;
      setDensity(chartDensity(w));
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const slicedBars = useMemo(() => candles.slice(-160), [candles]);

  const tradingCandles: TradingCandle[] = useMemo(() => {
    return slicedBars.map((c) => ({
      time: toUnixSeconds(c.timestamp),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume ?? 0,
    }));
  }, [slicedBars]);

  const overlays = useMemo(() => {
    const levels: TradingLevel[] = [];
    const boxes: TradingBox[] = [];
    const markers: TradingMarker[] = [];

    if (liveState.orHigh && liveState.orLow) {
      levels.push({
        id: "orb-orh",
        price: liveState.orHigh,
        title: `ORH ${liveState.orHigh.toFixed(cfg.decimals)}`,
        color: "#f59e0b",
        dashed: true,
        lineStyle: "dashed",
      });
      levels.push({
        id: "orb-orl",
        price: liveState.orLow,
        title: `ORL ${liveState.orLow.toFixed(cfg.decimals)}`,
        color: "#f59e0b",
        dashed: true,
        lineStyle: "dashed",
      });

      // Anchor the 30m OR box to the actual 09:30 NY bar of the active NY session
      // instead of spanning across yesterday's pre-market candles.
      let orStartBar: OhlcBar | undefined = slicedBars.find((b) => {
        const parts = getNyCalendarParts(b.timestamp);
        return parts.nyDate === liveState.nyDate && parts.minutesSinceMidnight >= 570;
      });
      if (!orStartBar) {
        // Fallback: anchor to the most recent session's 09:30 NY bar inside the slice
        let latestSessionDate = "";
        for (const b of slicedBars) {
          const parts = getNyCalendarParts(b.timestamp);
          if (parts.minutesSinceMidnight >= 570 && parts.nyDate >= latestSessionDate) {
            if (parts.nyDate > latestSessionDate) {
              latestSessionDate = parts.nyDate;
              orStartBar = b;
            }
          }
        }
      }
      const startTs = orStartBar ? toUnixSeconds(orStartBar.timestamp) : tradingCandles[0]?.time;
      const lastTs = tradingCandles.at(-1)?.time;
      if (startTs && lastTs && lastTs >= startTs) {
        boxes.push({
          id: "orb-range-box",
          top: liveState.orHigh,
          bottom: liveState.orLow,
          startTime: startTs,
          endTime: lastTs,
          color: "rgba(245, 158, 11, 0.08)",
          borderColor: "rgba(245, 158, 11, 0.35)",
          borderStyle: "dashed",
          label: "NY 30m OR",
          compactLabel: "OR30",
        });
      }
    }

    if (latestSignal && latestSignal.symbol === symbol) {
      const isBuy = latestSignal.stance === "buy";
      levels.push({
        id: "orb-entry",
        price: latestSignal.entryPrice,
        title: `Limit ${latestSignal.entryPrice.toFixed(cfg.decimals)}`,
        color: "#3b82f6",
        lineStyle: "solid",
      });
      levels.push({
        id: "orb-sl",
        price: latestSignal.stopLoss,
        title: `SL ${latestSignal.stopLoss.toFixed(cfg.decimals)}`,
        color: "#ef4444",
        lineStyle: "dashed",
      });
      levels.push({
        id: "orb-tp",
        price: latestSignal.takeProfit,
        title: `TP 2R ${latestSignal.takeProfit.toFixed(cfg.decimals)}`,
        color: "#10b981",
        lineStyle: "solid",
      });

      const sigTime = toUnixSeconds(latestSignal.confirmedBarTime);
      const lastTime = tradingCandles.at(-1)?.time ?? sigTime;
      if (tradingCandles.some((c) => c.time >= sigTime)) {
        boxes.push({
          id: "orb-fvg-box",
          top: latestSignal.fvgTop,
          bottom: latestSignal.fvgBottom,
          startTime: sigTime,
          endTime: lastTime,
          color: isBuy ? "rgba(16, 185, 129, 0.16)" : "rgba(239, 68, 68, 0.16)",
          borderColor: isBuy ? "rgba(16, 185, 129, 0.65)" : "rgba(239, 68, 68, 0.65)",
          label: "FVG Imbalance",
          compactLabel: "FVG",
        });
        markers.push({
          time: sigTime,
          position: isBuy ? "belowBar" : "aboveBar",
          color: isBuy ? "#10b981" : "#ef4444",
          shape: isBuy ? "arrowUp" : "arrowDown",
          text: isBuy ? "ORB+FVG BUY" : "ORB+FVG SELL",
          kind: "playbook",
          priority: 10,
        });
      }
    }

    return { levels, boxes, markers };
  }, [cfg.decimals, latestSignal, liveState.nyDate, liveState.orHigh, liveState.orLow, slicedBars, symbol, tradingCandles]);

  const activeGate =
    liveState.gates.find((g) => String(g.step) === selectedStep) ?? liveState.gates[0]!;
  const passedCount = liveState.gates.filter((g) => g.passed).length;
  const barCounts = DENSITY_BARS[density];
  const nyFooterClock = liveClock?.nyTime ?? liveState.nyTimeFormatted;
  const vnFooterClock = liveClock?.vnTime ?? liveState.vnTimeFormatted;

  return (
    <div
      className={cn(
        "min-h-0 flex-1 grid gap-1.5",
        expanded ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px]",
      )}
    >
      <DeskChartFrame
        isVi={isVi}
        expanded={expanded}
        onToggleExpand={() => setExpanded((v) => !v)}
        drawingOpen={drawingOpen}
        drawingActive={drawingTool !== "cursor"}
        drawingCount={drawingCount}
        onToggleDrawing={() => setDrawingOpen((v) => !v)}
        measureActive={measureActive}
        onToggleMeasure={() => setMeasureActive((v) => !v)}
        leftSlot={
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-xs font-bold text-foreground">{symbol}</span>
            <Badge variant="outline" size="sm" className="font-mono text-[10px]">
              {timeframe.toUpperCase()} · CME Proxy: {cfg.cmeProxy}
            </Badge>
            <span className="hidden sm:inline font-mono text-xs text-muted-foreground tabular-nums">
              {liveState.latestPrice.toFixed(cfg.decimals)}
            </span>
          </div>
        }
        controlsSlot={
          <div className="flex items-center gap-1.5">
            <Badge variant="outline" size="sm" className="font-mono text-[10px]">
              ATR(14): {liveState.atr14.toFixed(cfg.decimals)}
            </Badge>
          </div>
        }
        footerSlot={
          <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-card/75 px-2.5 py-1 min-h-8 text-[11px]">
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span className="text-muted-foreground">09:30–10:00 NY OR:</span>
              <span className="text-warn font-semibold">
                {liveState.orLow && liveState.orHigh
                  ? `${liveState.orLow.toFixed(cfg.decimals)} – ${liveState.orHigh.toFixed(cfg.decimals)}`
                  : isVi
                    ? "Chờ phiên"
                    : "Waiting"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant={isLive ? "success" : "outline"} size="sm" dot={isLive ? "pulse" : false}>
                {isLive ? "LIVE" : "GATE"}
              </Badge>
              <span className="font-mono text-muted-foreground tabular-nums">
                VN {vnFooterClock} · NY {nyFooterClock}
              </span>
            </div>
          </footer>
        }
      >
        <div
          ref={chartWrapRef}
          className="relative h-[clamp(300px,46dvh,420px)] sm:h-[420px] lg:flex-1 lg:min-h-0"
        >
          {tradingCandles.length > 0 ? (
            <AuroraChart
              candles={tradingCandles}
              symbol={symbol}
              timeframe={timeframe}
              enableDrawingTools={true}
              hideFloatingDrawingTriggers={true}
              drawingToolbarOpen={drawingOpen}
              onDrawingToolbarOpenChange={setDrawingOpen}
              activeDrawingTool={drawingTool}
              onActiveDrawingToolChange={setDrawingTool}
              onDrawingCountChange={setDrawingCount}
              boxes={overlays.boxes}
              levels={overlays.levels}
              markers={overlays.markers}
              fitContainerHeight={true}
              height={480}
              visibleBars={barCounts.visibleBars}
              extraRightBars={barCounts.extraRightBars}
              decimals={cfg.decimals}
              isDark={isDark}
              paneId={`orb-${symbol}-${timeframe}`}
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-4 text-xs text-muted-foreground">
              {isVi ? "Chưa có dữ liệu nến." : "No candles loaded."}
            </div>
          )}
        </div>
      </DeskChartFrame>

      {!expanded ? (
        <aside className="min-h-0 min-w-0 w-full lg:h-full flex flex-col gap-1.5 overflow-hidden">
          <Inspector
            value={selectedStep}
            onValueChange={setSelectedStep}
            className="flex-1 min-h-0 w-full flex-col items-stretch gap-1.5"
          >
            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card">
              {/* Top dynamic Gate Inspector panel (only gate-specific content changes on tab switch) */}
              <Inspector.Panel className="shrink-0 min-w-0 w-auto flex flex-col rounded-none border-0 bg-transparent shadow-none ring-0">
                {liveState.gates.map((gate) => {
                  const GateIcon = GATE_ICONS[gate.step - 1] ?? CheckCircle2Icon;
                  return (
                    <Inspector.Page
                      key={gate.id}
                      value={String(gate.step)}
                      scrollable={false}
                      className="flex flex-col"
                      contentClassName="flex flex-col justify-start gap-2 px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <GateIcon className="size-3.5 text-primary" aria-hidden="true" />
                          <span className="font-mono text-xs font-bold text-primary">
                            0{gate.step}
                          </span>
                          <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                            {isVi ? "Cổng ORB+FVG" : "ORB+FVG Gate"}
                          </span>
                        </div>
                        <Badge variant={gate.passed ? "success" : "outline"} size="sm">
                          {isVi ? gate.statusLabelVi : gate.statusLabelEn}
                        </Badge>
                      </div>

                      <h2 className="text-sm font-semibold text-foreground leading-snug">
                        {isVi ? gate.titleVi : gate.titleEn}
                      </h2>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {isVi ? gate.detailVi : gate.detailEn}
                      </p>

                      <GateTelemetryVisual
                        gate={gate}
                        liveState={liveState}
                        latestSignal={latestSignal}
                        symbol={symbol}
                        riskPercent={riskPercent}
                        liveClock={liveClock}
                        isVi={isVi}
                      />
                    </Inspector.Page>
                  );
                })}
              </Inspector.Panel>

              {/* Shared pinned lower section: 4-Symbol Radar + Latest Signal (rendered once, not 5x) */}
              <div className="flex-1 min-h-0 overflow-y-auto border-t border-border/60 px-3.5 py-2.5 space-y-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {isVi ? "Radar 4 Mã ($10K Tracking)" : "4-Symbol Live Radar"}
                    </span>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={onOpenHistory}
                      className="h-7 px-2 text-[11px] touch-manipulation"
                    >
                      {isVi ? "Xem lịch sử →" : "Full Ledger →"}
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {stats.bySymbol.map((row) => {
                      const selected = row.symbol === symbol;
                      return (
                        <button
                          key={row.symbol}
                          type="button"
                          onClick={() => onSelectSymbol(row.symbol)}
                          className={cn(
                            "text-left rounded-xl border px-2.5 py-2 touch-manipulation transition-colors",
                            selected
                              ? "border-primary/60 bg-primary/8"
                              : "border-border/70 bg-muted/20 hover:border-border",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold text-foreground">
                              {row.symbol}
                            </span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {row.timeframe.toUpperCase()}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between font-mono text-[11px] tabular-nums">
                            <span className={row.totalPnlR >= 0 ? "text-bull font-semibold" : "text-bear"}>
                              {row.totalPnlR >= 0 ? `+${row.totalPnlR}R` : `${row.totalPnlR}R`}
                            </span>
                            <span className="text-muted-foreground">
                              PF {row.profitFactor}
                            </span>
                          </div>
                          {(row.pendingCount > 0 || row.openCount > 0) ? (
                            <div className="mt-1">
                              <Badge variant="warning" size="sm" className="text-[10px]">
                                {row.openCount > 0 ? "ACTIVE" : "PENDING"}
                              </Badge>
                            </div>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {latestSignal ? (
                  <div className="rounded-xl border border-border/70 bg-muted/25 p-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {isVi ? "Tín hiệu gần nhất" : "Latest Tracked Signal"}
                      </span>
                      <Badge variant={orbStatusBadgeVariant(latestSignal.status)} size="sm">
                        {orbStatusLabel(latestSignal, isVi)}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-1 font-mono text-[11px] tabular-nums">
                      <span className="text-muted-foreground">Phiên NY: {latestSignal.sessionDate}</span>
                      <span className="text-right">
                        {latestSignal.stance === "buy" ? "BUY LIMIT" : "SELL LIMIT"}
                      </span>
                      <span>Entry: {latestSignal.entryPrice.toFixed(cfg.decimals)}</span>
                      <span className="text-right">Lot: {latestSignal.lotSize} (${latestSignal.riskUsd})</span>
                      <span className="text-bear">SL: {latestSignal.stopLoss.toFixed(cfg.decimals)}</span>
                      <span className="text-bull text-right">TP: {latestSignal.takeProfit.toFixed(cfg.decimals)}</span>
                    </div>
                    {latestSignal.realizedRr !== null ? (
                      <div className="pt-1 border-t border-border/50 flex justify-between font-mono text-[11px] font-semibold">
                        <span>{isVi ? "Kết quả:" : "Outcome:"}</span>
                        <span className={(latestSignal.pnlUsd ?? 0) >= 0 ? "text-bull" : "text-bear"}>
                          {latestSignal.realizedRr >= 0 ? `+${latestSignal.realizedRr}R` : `${latestSignal.realizedRr}R`} (
                          {(latestSignal.pnlUsd ?? 0) >= 0 ? `+$${latestSignal.pnlUsd}` : `-$${Math.abs(latestSignal.pnlUsd ?? 0)}`}
                          )
                        </span>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <footer className="shrink-0 flex items-center justify-between gap-2 border-t border-border/60 bg-muted/20 px-3 py-2">
                <Badge variant={passedCount >= 4 ? "success" : "outline"} size="sm">
                  {isVi ? `Đạt ${passedCount}/${liveState.gates.length} cổng` : `${passedCount}/${liveState.gates.length} Passed`}
                </Badge>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {activeGate.step}/5 · 1 {isVi ? "lệnh/ngày" : "trade/day"}
                </span>
              </footer>
            </div>

            <Inspector.Rail className="w-full flex-row justify-between rounded-2xl border border-border/80 bg-card shadow-none ring-0 px-1.5 py-1.5 gap-1">
              {liveState.gates.map((gate) => {
                const GateIcon = GATE_ICONS[gate.step - 1] ?? CheckCircle2Icon;
                const active = String(gate.step) === selectedStep;
                return (
                  <Inspector.Tab
                    key={gate.id}
                    value={String(gate.step)}
                    label={`0${gate.step} ${isVi ? gate.titleVi : gate.titleEn}`}
                    className={cn(
                      "flex-1 min-w-0 justify-center rounded-xl py-2 sm:py-1.5 px-1 text-[11px] gap-1 touch-manipulation",
                      active && "bg-primary/12 text-primary font-semibold",
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full shrink-0",
                        gate.passed ? "bg-bull" : "bg-muted-foreground/40",
                      )}
                      aria-hidden="true"
                    />
                    <GateIcon className="size-3 shrink-0" aria-hidden="true" />
                    <span className="font-mono text-[10px]">0{gate.step}</span>
                  </Inspector.Tab>
                );
              })}
            </Inspector.Rail>
          </Inspector>
        </aside>
      ) : null}
    </div>
  );
}
