import { cn } from "@/lib/utils";

import {
  DEFAULT_DOT_PATTERN,
  DOT_MATRIX_PATTERNS,
  type DotMatrixPatternId,
} from "./patterns";

const GRID = 5;
const VIEW = 24;
const PAD = 3.2;
const STEP = (VIEW - PAD * 2) / (GRID - 1);
const RADIUS = 1.35;

export type DotMatrixCoreProps = {
  pattern?: DotMatrixPatternId;
  className?: string;
  label?: string;
  /** CSS size via className preferred; width/height attrs follow size */
  size?: number;
};

/**
 * 5×5 CSS-only dot-matrix loader (currentColor).
 * Respects prefers-reduced-motion via embedded media query.
 */
export function DotMatrixCore({
  pattern = DEFAULT_DOT_PATTERN,
  className,
  label = "Loading",
  size = 28,
}: DotMatrixCoreProps) {
  const p = DOT_MATRIX_PATTERNS[pattern] ?? DOT_MATRIX_PATTERNS.loading;
  const animName = `dm5-${p.id}`;

  return (
    <svg
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      width={size}
      height={size}
      className={cn("shrink-0 text-emerald-400", className)}
      role="img"
      aria-label={label}
    >
      <style>{`
        @keyframes ${animName} {
          ${p.keyframes}
        }
        .dm5-${p.id} {
          fill: currentColor;
          animation: ${animName} ${p.duration}s ${p.easing} infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .dm5-${p.id} {
            animation: none;
            opacity: 0.55;
          }
        }
      `}</style>
      {Array.from({ length: GRID * GRID }, (_, i) => {
        const r = Math.floor(i / GRID);
        const c = i % GRID;
        const cx = PAD + c * STEP;
        const cy = PAD + r * STEP;
        const delay = p.delays[i] ?? 0;
        return (
          <circle
            key={i}
            className={`dm5-${p.id}`}
            cx={cx}
            cy={cy}
            r={RADIUS}
            style={{ animationDelay: `${delay}s` }}
          />
        );
      })}
    </svg>
  );
}
