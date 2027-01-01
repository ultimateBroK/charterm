"use client";

import type { ReactNode } from "react";
import { Gauge, GaugeArc, GaugeTicks, GaugeTrack } from "@/components/gauge";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";

export function MarginEquityGauge({
  ratio,
  children,
  gaugeColumnClass = "grid-cols-[31%_1fr]",
  className,
}: {
  ratio: number;
  children: ReactNode;
  gaugeColumnClass?: string;
  className?: string;
}) {
  const safeRatio = Number.isFinite(ratio) ? Math.max(0, ratio) : 0;
  const arcColor =
    safeRatio >= 150
      ? "var(--bear)"
      : safeRatio >= 100
        ? "var(--warn)"
        : "var(--bull)";

  return (
    <div
      className={cn(
        "grid items-center gap-2.5 rounded-xl p-2",
        gaugeColumnClass,
        FROSTED_PANEL_SUBCARD,
        className,
      )}
    >
      <div className="relative flex h-24 items-center justify-center">
        <Gauge
          value={Math.min(200, safeRatio)}
          min={0}
          max={200}
          startAngle={65}
          endAngle={295}
          className="size-full"
          aria-label="Margin / Equity"
        >
          <GaugeTrack
            width={13}
            color="var(--foreground)"
            opacity={0.1}
            cap="round"
          />
          <GaugeArc width={13} color={arcColor} cap="round" />
          <GaugeTicks
            count={20}
            length={6}
            width={2}
            offset={16}
            color="var(--muted-foreground)"
          />
        </Gauge>
        <span className="absolute text-center font-mono text-caption tabular-nums">
          {safeRatio.toFixed(1)}%
        </span>
      </div>
      {children}
    </div>
  );
}
