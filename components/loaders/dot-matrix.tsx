import { cn } from "@/lib/utils";

type DotMatrixLoaderProps = {
  className?: string;
  /** Accessible label for screen readers */
  label?: string;
};

/**
 * Quiet CSS-only 3×3 dot-matrix loader (inspired by dot-matrix-animations).
 * Respects prefers-reduced-motion.
 */
export function DotMatrixLoader({
  className,
  label = "Loading",
}: DotMatrixLoaderProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("text-primary", className)}
      role="img"
      aria-label={label}
    >
      <style>{`
        @keyframes dm-pulse {
          0%, 100% { opacity: 0.22; }
          50% { opacity: 1; }
        }
        .dm-dot {
          fill: currentColor;
          animation: dm-pulse 1.15s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .dm-dot { animation: none; opacity: 0.7; }
        }
      `}</style>
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => (
          <circle
            key={`${row}-${col}`}
            className="dm-dot"
            cx={6 + col * 6}
            cy={6 + row * 6}
            r={1.55}
            style={{ animationDelay: `${(row * 3 + col) * 0.07}s` }}
          />
        )),
      )}
    </svg>
  );
}
