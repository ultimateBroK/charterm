"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface BorderBeamProps {
  className?: string;
  duration?: number;
  borderWidth?: number;
  colorFrom?: string;
  colorTo?: string;
  beamLength?: number; // percentage of border perimeter (e.g. 22%)
  rx?: number | string; // corner radius
}

export function BorderBeam({
  className,
  duration = 6,
  borderWidth = 1.5,
  colorFrom = "#f59e0b",
  colorTo,
  beamLength = 22,
  rx = 16,
}: BorderBeamProps) {
  const beamColor = colorFrom || colorTo || "#f59e0b";
  const dashArray = `${beamLength} ${100 - beamLength}`;

  return (
    <svg
      className={cn(
        "pointer-events-none absolute inset-0 size-full overflow-visible rounded-[inherit]",
        className
      )}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Soft Glow Trail on the exact border stroke */}
      <rect
        x="0"
        y="0"
        width="100%"
        height="100%"
        rx={rx}
        ry={rx}
        stroke={beamColor}
        strokeWidth={borderWidth + 2}
        strokeLinecap="round"
        strokeDasharray={dashArray}
        pathLength="100"
        className="animate-border-beam-svg opacity-60"
        style={{
          filter: "blur(2px)",
          animationDuration: `${duration}s`,
        }}
      />

      {/* Razor-sharp Core Border Beam - completely uniform brightness on all 4 sides */}
      <rect
        x="0"
        y="0"
        width="100%"
        height="100%"
        rx={rx}
        ry={rx}
        stroke={beamColor}
        strokeWidth={borderWidth}
        strokeLinecap="round"
        strokeDasharray={dashArray}
        pathLength="100"
        className="animate-border-beam-svg"
        style={{
          animationDuration: `${duration}s`,
        }}
      />
    </svg>
  );
}

export default BorderBeam;
