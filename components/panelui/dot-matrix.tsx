import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";

const GRID = 5;
const CENTER = (GRID - 1) / 2;
const DOT_INDEXES = Array.from({ length: GRID * GRID }, (_, i) => i);

/* Deterministic bit-mixing hash so server and client render identical markup. */
const hash = (n: number, salt: number, range: number) => {
  let h = (Math.imul(n, 374761393) + Math.imul(salt, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) % range) / 1000;
};

const glyph = (dots: [number, number][]) =>
  new Set(dots.map(([row, col]) => row * GRID + col));

const CHECK = glyph([
  [1, 4],
  [2, 3],
  [3, 0],
  [3, 2],
  [4, 1],
]);
const CROSS = glyph([
  [0, 0],
  [0, 4],
  [1, 1],
  [1, 3],
  [2, 2],
  [3, 1],
  [3, 3],
  [4, 0],
  [4, 4],
]);
const BANG = glyph([
  [0, 2],
  [1, 2],
  [2, 2],
  [4, 2],
]);
const INFO = glyph([
  [0, 2],
  [2, 2],
  [3, 2],
  [4, 2],
]);
const PAUSE = glyph([
  [1, 1],
  [2, 1],
  [3, 1],
  [1, 3],
  [2, 3],
  [3, 3],
]);
const STOP = glyph([
  [1, 1],
  [1, 2],
  [1, 3],
  [2, 1],
  [2, 2],
  [2, 3],
  [3, 1],
  [3, 2],
  [3, 3],
]);
const RECORD = glyph([
  [1, 2],
  [2, 1],
  [2, 2],
  [2, 3],
  [3, 2],
]);
const ELLIPSIS = glyph([
  [2, 0],
  [2, 2],
  [2, 4],
]);

type Blink = { duration: number; delay: number; lo: number };

type StateConfig = {
  color?: string;
  glyph?: Set<number>;
  base?: number;
  dim?: number;
  blink?: (i: number, row: number, col: number) => Blink;
};

const STATES = {
  idle: { color: "text-muted-foreground", base: 0.3 },
  loading: {
    blink: (i) => ({
      duration: 0.9 + hash(i, 2, 700),
      delay: -hash(i, 1, 1200),
      lo: 0.15,
    }),
  },
  thinking: {
    blink: (_i, row, col) => ({
      duration: 1.2,
      delay: -(row + col) * 0.09,
      lo: 0.2,
    }),
  },
  streaming: {
    blink: (_i, row, col) => ({
      duration: 0.9,
      delay: -(row * 0.12 + hash(col, 3, 900)),
      lo: 0.15,
    }),
  },
  searching: {
    blink: (_i, _row, col) => ({ duration: 1.1, delay: -col * 0.12, lo: 0.2 }),
  },
  syncing: {
    blink: (_i, row, col) => {
      const turn =
        (Math.atan2(row - CENTER, col - CENTER) + Math.PI) / (2 * Math.PI);
      return { duration: 1.3, delay: -turn * 1.3, lo: 0.2 };
    },
  },
  connecting: {
    blink: (_i, row, col) => ({
      duration: 1.4,
      delay: -Math.max(Math.abs(row - CENTER), Math.abs(col - CENTER)) * 0.18,
      lo: 0.15,
    }),
  },
  waiting: {
    glyph: ELLIPSIS,
    blink: (_i, _row, col) => ({
      duration: 1.2,
      delay: -col * 0.09,
      lo: 0.2,
    }),
  },
  uploading: {
    blink: (_i, row) => ({
      duration: 1,
      delay: -(GRID - 1 - row) * 0.12,
      lo: 0.2,
    }),
  },
  downloading: {
    blink: (_i, row) => ({ duration: 1, delay: -row * 0.12, lo: 0.2 }),
  },
  listening: {
    blink: (_i, _row, col) => ({
      duration: 0.7 + hash(col, 4, 500),
      delay: -hash(col, 5, 900),
      lo: 0.25,
    }),
  },
  speaking: {
    blink: (_i, _row, col) => ({
      duration: 0.4 + hash(col, 6, 350),
      delay: -hash(col, 7, 700),
      lo: 0.2,
    }),
  },
  recording: {
    color: "text-bear",
    glyph: RECORD,
    dim: 0.12,
    blink: () => ({ duration: 1.4, delay: 0, lo: 0.3 }),
  },
  success: { color: "text-bull", glyph: CHECK },
  error: {
    color: "text-bear",
    glyph: CROSS,
    blink: () => ({ duration: 1.1, delay: 0, lo: 0.4 }),
  },
  warning: {
    color: "text-warn",
    glyph: BANG,
    blink: () => ({ duration: 1.6, delay: 0, lo: 0.45 }),
  },
  info: { color: "text-info", glyph: INFO },
  paused: { color: "text-muted-foreground", glyph: PAUSE },
  stopped: { color: "text-muted-foreground", glyph: STOP },
  offline: { color: "text-muted-foreground", base: 0.15 },
} satisfies Record<string, StateConfig>;

export type DotMatrixState = keyof typeof STATES;

const dotMatrixStates = Object.keys(STATES) as readonly DotMatrixState[];

export type DotMatrixProps = Omit<ComponentProps<"span">, "children"> & {
  state?: DotMatrixState;
  label?: string;
};

const DOT_MATRIX_CSS =
  '@property --aui-dot-matrix-hi{syntax:"<number>";inherits:false;initial-value:1}@property --aui-dot-matrix-lo{syntax:"<number>";inherits:false;initial-value:0.15}@keyframes aui-dot-matrix-blink{0%,100%{opacity:var(--aui-dot-matrix-hi,1)}50%{opacity:var(--aui-dot-matrix-lo,0.15)}}';

/**
 * Tiny 5x5 dot-matrix status indicator with 20 built-in states.
 */
function DotMatrix({
  className,
  state = "loading",
  label,
  ...props
}: DotMatrixProps) {
  const config: StateConfig = STATES[state];
  return (
    <span
      data-slot="dot-matrix"
      data-state={state}
      role="status"
      className={cn("inline-block size-4 shrink-0", config.color, className)}
      {...props}
    >
      <span className="sr-only">{label ?? state}</span>
      <style href="aui-dot-matrix" precedence="low">
        {DOT_MATRIX_CSS}
      </style>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        fill="currentColor"
        className="size-full"
      >
        {DOT_INDEXES.map((i) => {
          const row = Math.floor(i / GRID);
          const col = i % GRID;
          const on = !config.glyph || config.glyph.has(i);
          const hi = on ? (config.base ?? 1) : (config.dim ?? 0.15);
          const blink = on ? config.blink?.(i, row, col) : undefined;
          return (
            <circle
              key={i}
              data-slot="dot-matrix-dot"
              cx={2 + col * 4}
              cy={2 + row * 4}
              r={1.3}
              className="[transition-property:--aui-dot-matrix-hi,--aui-dot-matrix-lo,opacity] duration-300 [animation-iteration-count:infinite] [animation-name:aui-dot-matrix-blink] [animation-timing-function:ease-in-out] motion-reduce:[animation-name:none]"
              style={
                {
                  opacity: hi,
                  animationDuration: `${blink?.duration ?? 1}s`,
                  animationDelay: `${blink?.delay ?? 0}s`,
                  "--aui-dot-matrix-hi": hi,
                  "--aui-dot-matrix-lo": blink?.lo ?? hi,
                } as CSSProperties
              }
            />
          );
        })}
      </svg>
    </span>
  );
}

export type DotMatrixPatternId =
  | "loading"
  | "thinking"
  | "radar"
  | "scan"
  | "stream"
  | "pulse"
  | "compile"
  | "verify"
  | "dock"
  | "handshake";

const PATTERN_TO_STATE: Record<DotMatrixPatternId, DotMatrixState> = {
  loading: "loading",
  thinking: "thinking",
  stream: "streaming",
  radar: "searching",
  scan: "searching",
  pulse: "connecting",
  compile: "syncing",
  verify: "syncing",
  dock: "downloading",
  handshake: "connecting",
};

export type DotMatrixLoaderProps = {
  pattern?: DotMatrixPatternId;
  className?: string;
  label?: string;
  size?: number;
};

export function DotMatrixLoader({
  pattern = "loading",
  className,
  label = "Loading",
  size = 28,
}: DotMatrixLoaderProps) {
  return (
    <DotMatrix
      state={PATTERN_TO_STATE[pattern] ?? "loading"}
      label={label}
      className={cn("text-bull", className)}
      style={{ width: size, height: size } as CSSProperties}
    />
  );
}

export function DeskLoadingState({
  label = "Loading workspace…",
  pattern = "loading",
  className,
  size = 40,
}: {
  label?: string;
  pattern?: DotMatrixPatternId;
  className?: string;
  size?: number;
}) {
  return (
    <div
      className={cn(
        "flex min-h-48 flex-col items-center justify-center gap-3.5 rounded-2xl p-8 transition-colors duration-150",
        FROSTED_CARD_SURFACE,
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div className="p-3 rounded-2xl bg-primary/10 border border-primary/15 shadow-inner">
        <DotMatrixLoader pattern={pattern} size={size} className="text-primary" label={label} />
      </div>
      <p className="text-xs font-medium text-muted-foreground tracking-wide">{label}</p>
    </div>
  );
}

export { DotMatrix, dotMatrixStates };
