import { memo, useId, useMemo } from "react";

import { cn } from "@/lib/utils";

export type MiniSparklineProps = {
  values?: number[];
  className?: string;
  positive?: boolean;
  width?: number;
  height?: number;
  strokeWidth?: number;
  fill?: boolean;
};

/** Lightweight SVG sparkline — optional area fill for hero / market board */
export const MiniSparkline = memo(
  function MiniSparkline({
    values,
    className,
    positive,
    width = 120,
    height = 40,
    strokeWidth = 2,
    fill = false,
  }: MiniSparklineProps) {
    const gid = useId();

    const geometry = useMemo(() => {
      if (!values || values.length === 0) return null;

      let min = values[0]!;
      let max = values[0]!;
      for (let i = 1; i < values.length; i++) {
        const v = values[i]!;
        if (v < min) min = v;
        if (v > max) max = v;
      }

      const span = max - min || 1;
      const w = width;
      const h = height;
      const pad = 3;
      const len = values.length;
      const divisor = Math.max(1, len - 1);
      const innerW = w - pad * 2;
      const innerH = h - pad * 2;

      let pts = "";
      let linePath = "";
      let firstX = 0;
      let lastX = 0;

      for (let i = 0; i < len; i++) {
        const x = Number((pad + (i / divisor) * innerW).toFixed(1));
        const y = Number((h - pad - ((values[i]! - min) / span) * innerH).toFixed(1));

        if (i === 0) {
          pts += `${x},${y}`;
          linePath += `M ${x} ${y}`;
          firstX = x;
        } else {
          pts += ` ${x},${y}`;
          linePath += ` L ${x} ${y}`;
        }
        if (i === len - 1) {
          lastX = x;
        }
      }

      const area = fill ? `${linePath} L ${lastX} ${h} L ${firstX} ${h} Z` : null;

      return { pts, area };
    }, [values, width, height, fill]);

    if (!values || !values.length || !geometry) {
      return <div className={cn("h-10 w-24 rounded bg-muted/10", className)} />;
    }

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
        viewBox={`0 0 ${width} ${height}`}
        className={cn("h-10 w-24 text-muted-foreground overflow-visible", className)}
        preserveAspectRatio="none"
        aria-hidden
      >
        {fill && geometry.area ? (
          <>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={fillTop} />
                <stop offset="100%" stopColor="transparent" />
              </linearGradient>
            </defs>
            <path d={geometry.area} fill={`url(#${gid})`} />
          </>
        ) : null}
        <polyline
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
          points={geometry.pts}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  },
  (prev, next) => {
    if (
      prev.positive !== next.positive ||
      prev.className !== next.className ||
      prev.width !== next.width ||
      prev.height !== next.height ||
      prev.strokeWidth !== next.strokeWidth ||
      prev.fill !== next.fill
    ) {
      return false;
    }
    if (prev.values === next.values) return true;
    if (!prev.values || !next.values) return prev.values === next.values;
    if (prev.values.length !== next.values.length) return false;
    // Fast comparison of key elements
    const len = prev.values.length;
    if (len === 0) return true;
    if (
      prev.values[0] !== next.values[0] ||
      prev.values[len - 1] !== next.values[len - 1] ||
      prev.values[Math.floor(len / 2)] !== next.values[Math.floor(len / 2)]
    ) {
      return false;
    }
    for (let i = 0; i < len; i++) {
      if (prev.values[i] !== next.values[i]) return false;
    }
    return true;
  },
);
