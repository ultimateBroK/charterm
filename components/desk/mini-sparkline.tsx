"use client";

import { cn } from "@/lib/utils";

/** Lightweight SVG sparkline — no recharts dependency for tables */
export function MiniSparkline({
  values,
  className,
  positive,
}: {
  values: number[];
  className?: string;
  positive?: boolean;
}) {
  if (!values.length) {
    return <div className={cn("h-8 w-20", className)} />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 80;
  const h = 28;
  const pad = 2;
  const pts = values
    .map((v, i) => {
      const x = pad + (i / Math.max(1, values.length - 1)) * (w - pad * 2);
      const y = h - pad - ((v - min) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const stroke =
    positive === undefined
      ? "currentColor"
      : positive
        ? "rgb(52 211 153)"
        : "rgb(248 113 113)";

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("h-7 w-20 text-muted-foreground", className)}
      aria-hidden
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={pts}
        opacity={0.9}
      />
    </svg>
  );
}
