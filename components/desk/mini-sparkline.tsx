"use client";

import { useId } from "react";

import { cn } from "@/lib/utils";

/** Lightweight SVG sparkline — optional area fill for hero / market board */
export function MiniSparkline({
  values,
  className,
  positive,
  width = 120,
  height = 40,
  strokeWidth = 2,
  fill = false,
}: {
  values: number[];
  className?: string;
  positive?: boolean;
  width?: number;
  height?: number;
  strokeWidth?: number;
  fill?: boolean;
}) {
  const gid = useId();
  if (!values || !values.length) {
    return <div className={cn("h-10 w-24 rounded bg-muted/10", className)} />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = width;
  const h = height;
  const pad = 3;
  const coords = values.map((v, i) => {
    const x = pad + (i / Math.max(1, values.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return { x, y };
  });
  const pts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const first = coords[0]!;
  const last = coords[coords.length - 1]!;
  const area =
    fill && coords.length
      ? `${linePath} L ${last.x.toFixed(1)} ${h} L ${first.x.toFixed(1)} ${h} Z`
      : null;

  const stroke =
    positive === undefined
      ? "var(--muted-foreground)"
      : positive
        ? "var(--bull)"
        : "var(--bear)";
  const fillTop =
    positive === undefined
      ? "color-mix(in oklab, var(--muted-foreground) 30%, transparent)"
      : positive
        ? "color-mix(in oklab, var(--bull) 38%, transparent)"
        : "color-mix(in oklab, var(--bear) 32%, transparent)";

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("h-10 w-24 text-muted-foreground overflow-visible", className)}
      preserveAspectRatio="none"
      aria-hidden
    >
      {fill && area ? (
        <>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={fillTop} />
              <stop offset="100%" stopColor="transparent" />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${gid})`} />
        </>
      ) : null}
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
        points={pts}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
