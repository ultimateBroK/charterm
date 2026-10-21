"use client";

import { useState } from "react";
import {
  TrendingUpIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ActivityIcon,
  LineChartIcon,
  ArrowLeftRightIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { DeskAdhdIndicators } from "@/lib/desk/types";

export function AdhdMtfHud({
  adhd,
  showMtfDash = true,
  className,
}: {
  adhd?: DeskAdhdIndicators;
  showMtfDash?: boolean;
  showPerfTable?: boolean; // kept for backwards compatibility
  className?: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [dockLeft, setDockLeft] = useState(false);

  if (!adhd || !showMtfDash || !adhd.mtfDashboard) {
    return null;
  }

  const mtf = adhd.mtfDashboard;
  const currentKz = adhd.killzones && adhd.killzones.length > 0
    ? adhd.killzones[adhd.killzones.length - 1]
    : null;

  const ema89 = mtf.ema89Trend;

  return (
    <div
      className={cn(
        "pointer-events-auto absolute z-20 flex flex-col gap-2 rounded-xl border border-border/60 bg-background/90 p-2.5 shadow-xl backdrop-blur-md transition-all duration-200 select-none",
        dockLeft
          ? "left-3 top-2 sm:left-4"
          : "right-[72px] sm:right-[76px] top-2",
        collapsed ? "w-auto" : "w-[270px] sm:w-[285px]",
        className
      )}
    >
      {/* Header bar with collapse & dock toggle */}
      <div className="flex items-center justify-between border-b border-border/40 pb-1.5 gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <ActivityIcon className="size-3.5 text-primary" />
          <span className="text-[11px] font-bold tracking-wide uppercase text-foreground">
            Đồng Thuận MTF
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span
            className="rounded px-1.5 py-0.5 text-[9.5px] font-bold leading-none shrink-0"
            style={{ backgroundColor: mtf.ratingBg, color: mtf.ratingColor }}
          >
            {mtf.ratingText}
          </span>
          <button
            type="button"
            onClick={() => setDockLeft((v) => !v)}
            className="flex size-5 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted/60 hover:text-foreground"
            title={dockLeft ? "Chuyển sang góc phải" : "Chuyển sang góc trái"}
            aria-label="Switch side"
          >
            <ArrowLeftRightIcon className="size-2.5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="flex size-5 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted/60 hover:text-foreground"
            title={collapsed ? "Mở rộng bảng" : "Thu gọn bảng"}
            aria-label={collapsed ? "Expand HUD" : "Collapse HUD"}
          >
            {collapsed ? <ChevronDownIcon className="size-3" /> : <ChevronUpIcon className="size-3" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="flex flex-col gap-2 pt-0.5 text-xs">
          {/* EMA 89 Trend Context */}
          {ema89 && (
            <div className="flex items-center justify-between rounded-lg border border-border/30 bg-muted/20 px-2 py-1.5 text-[10px]">
              <div className="flex items-center gap-1 text-muted-foreground">
                <LineChartIcon className="size-3 text-red-500" />
                <span className="font-semibold text-foreground">EMA 89:</span>
                <span className="font-mono">{ema89.emaValue}</span>
              </div>
              <div className="flex items-center gap-1 font-mono font-bold">
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[9px]",
                    ema89.isAbove
                      ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/40"
                      : "bg-rose-950/50 text-rose-400 border border-rose-800/40"
                  )}
                >
                  {ema89.isAbove ? "Trên EMA (+Bullish)" : "Dưới EMA (-Bearish)"}
                </span>
              </div>
            </div>
          )}

          {/* 10 Timeframe Badges Grid */}
          <div className="flex flex-col gap-1 rounded-lg border border-border/30 bg-muted/20 p-2">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground font-medium pb-1 border-b border-border/20">
              <span className="flex items-center gap-1">
                <TrendingUpIcon className="size-3 text-cyan-400" />
                10 Khung Thời Gian
              </span>
              <span className="font-mono font-bold text-foreground">
                {mtf.bullCount}/10 Tăng
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1 pt-1">
              {mtf.timeframes.map((t) => (
                <div
                  key={t.tf}
                  className={cn(
                    "flex flex-col items-center justify-center rounded py-0.5 text-[9px] font-mono font-bold leading-tight border",
                    t.isBull
                      ? "bg-emerald-950/40 text-emerald-400 border-emerald-800/40"
                      : "bg-rose-950/40 text-rose-400 border-rose-800/40"
                  )}
                >
                  <span>{t.name}</span>
                  <span className="text-[8px]">{t.isBull ? "🟢" : "🔴"}</span>
                </div>
              ))}
            </div>

            {/* Current Active Killzone */}
            {currentKz && (
              <div className="flex items-center justify-between text-[9.5px] text-muted-foreground/80 pt-1 border-t border-border/20">
                <span>Phiên ICT:</span>
                <span className="font-medium text-cyan-400 font-mono">
                  {currentKz.name} ({currentKz.range} giá)
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export const AdhdPerformanceHud = AdhdMtfHud;
