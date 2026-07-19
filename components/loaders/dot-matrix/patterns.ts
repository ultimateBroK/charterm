/**
 * 5×5 quiet loaders — patterns inspired by
 * https://dot-matrix-animations.vercel.app/ (MIT, icantcodefyi/dot-matrix-animations).
 * Vendor subset: delay maps + keyframe recipes, no remote fetch.
 */

export type DotMatrixPatternId =
  | "loading"
  | "thinking"
  | "radar"
  | "scan"
  | "stream"
  | "pulse";

export type DotMatrixPattern = {
  id: DotMatrixPatternId;
  /** Seconds */
  duration: number;
  easing: string;
  /** Per-cell delay in seconds (25 values, row-major) */
  delays: number[];
  /** CSS keyframes body (for opacity 0–1) */
  keyframes: string;
};

const N = 5;

function idx(r: number, c: number) {
  return r * N + c;
}

function fill(fn: (r: number, c: number) => number): number[] {
  const out = new Array<number>(N * N);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      out[idx(r, c)] = fn(r, c);
    }
  }
  return out;
}

/** Chebyshev ring distance from center (2,2) */
function ring(r: number, c: number) {
  return Math.max(Math.abs(r - 2), Math.abs(c - 2));
}

const PULSE_KF = `
  0%, 100% { opacity: 0.18; }
  50% { opacity: 1; }
`;

const TRAIL_KF = `
  0% { opacity: 0.12; }
  15% { opacity: 1; }
  40%, 100% { opacity: 0.15; }
`;

const BREATH_KF = `
  0%, 100% { opacity: 0.22; }
  50% { opacity: 0.95; }
`;

/** Outer-ring sweep (loading spinner feel) */
const loadingDelays = (() => {
  // Perimeter order clockwise from top-center
  const order: Array<[number, number]> = [
    [0, 2],
    [0, 3],
    [0, 4],
    [1, 4],
    [2, 4],
    [3, 4],
    [4, 4],
    [4, 3],
    [4, 2],
    [4, 1],
    [4, 0],
    [3, 0],
    [2, 0],
    [1, 0],
    [0, 0],
    [0, 1],
  ];
  const delays = fill(() => 0.85); // dim inner
  order.forEach(([r, c], i) => {
    delays[idx(r, c)] = (i / order.length) * 1.1;
  });
  delays[idx(2, 2)] = 0;
  return delays;
})();

/** Inner 3×3 thinking cluster */
const thinkingDelays = fill((r, c) => {
  const d = ring(r, c);
  if (d === 0) return 0;
  if (d === 1) return 0.08 * ((r + c) % 4);
  return 0.9; // outer quiet
});

/** Radar: center + perimeter phase */
const radarDelays = fill((r, c) => {
  const d = ring(r, c);
  if (d === 0) return 0;
  if (d === 1) return 0.35;
  // perimeter angle-ish
  const ang = Math.atan2(r - 2, c - 2);
  return 0.2 + ((ang + Math.PI) / (2 * Math.PI)) * 1.0;
});

/** Column scan L→R */
const scanDelays = fill((_r, c) => c * 0.14);

/** Stream: reading order */
const streamDelays = fill((r, c) => (r * N + c) * 0.045);

/** Soft whole-field breath with tiny phase by ring */
const pulseDelays = fill((r, c) => ring(r, c) * 0.06);

export const DOT_MATRIX_PATTERNS: Record<DotMatrixPatternId, DotMatrixPattern> =
  {
    loading: {
      id: "loading",
      duration: 1.15,
      easing: "ease-in-out",
      delays: loadingDelays,
      keyframes: TRAIL_KF,
    },
    thinking: {
      id: "thinking",
      duration: 1.05,
      easing: "ease-in-out",
      delays: thinkingDelays,
      keyframes: PULSE_KF,
    },
    radar: {
      id: "radar",
      duration: 1.4,
      easing: "linear",
      delays: radarDelays,
      keyframes: TRAIL_KF,
    },
    scan: {
      id: "scan",
      duration: 1.0,
      easing: "ease-in-out",
      delays: scanDelays,
      keyframes: PULSE_KF,
    },
    stream: {
      id: "stream",
      duration: 1.2,
      easing: "ease-in-out",
      delays: streamDelays,
      keyframes: TRAIL_KF,
    },
    pulse: {
      id: "pulse",
      duration: 1.2,
      easing: "ease-in-out",
      delays: pulseDelays,
      keyframes: BREATH_KF,
    },
  };

export const DEFAULT_DOT_PATTERN: DotMatrixPatternId = "loading";
