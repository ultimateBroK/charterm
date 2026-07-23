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
  | "pulse"
  | "compile"
  | "verify"
  | "dock"
  | "handshake";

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

const COMPILE_KF = `
  0% { opacity: 0.08; }
  14% { opacity: 1; }
  72% { opacity: 0.95; }
  100% { opacity: 0.08; }
`;

/** Outer-ring sweep (loading spinner feel) */
const loadingDelays = (() => {
  const order: Array<[number, number]> = [
    [0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4],
    [4, 3], [4, 2], [4, 1], [4, 0], [3, 0], [2, 0], [1, 0],
    [0, 0], [0, 1],
  ];
  const delays = fill(() => 0.85);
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
  return 0.9;
});

/** Radar: center + perimeter phase */
const radarDelays = fill((r, c) => {
  const d = ring(r, c);
  if (d === 0) return 0;
  if (d === 1) return 0.35;
  const ang = Math.atan2(r - 2, c - 2);
  return 0.2 + ((ang + Math.PI) / (2 * Math.PI)) * 1.0;
});

/** Column scan L→R */
const scanDelays = fill((_r, c) => c * 0.14);

/** Stream: reading order */
const streamDelays = fill((r, c) => (r * N + c) * 0.045);

/** Soft whole-field breath with tiny phase by ring */
const pulseDelays = fill((r, c) => ring(r, c) * 0.06);

/** Compile: fill bottom-up */
const compileDelays = fill((r, c) => (4 - r) * 0.24 + c * 0.096);

/** Verify: checkmark pattern */
const verifyDelays = fill((r, c) => {
  if (r === 2 && c === 0) return 0;
  if (r === 3 && c === 1) return 0.2;
  if (r === 4 && c === 2) return 0.4;
  if (r === 3 && c === 3) return 0.6;
  if (r === 2 && c === 4) return 0.8;
  if (r === 1 && c === 4) return 1.0;
  if (r === 0 && c === 4) return 1.2;
  return 0.95;
});

/** Dock: bottom row fill bar */
const dockDelays = fill((r, c) => (r === 4 ? c * 0.333 : 0.9));

/** Handshake: diagonal meeting */
const handshakeDelays = fill((r, c) => (r === c ? (r <= 2 ? r * 0.333 : (4 - r) * 0.333) : 0.9));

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
    compile: {
      id: "compile",
      duration: 1.4,
      easing: "ease-in-out",
      delays: compileDelays,
      keyframes: COMPILE_KF,
    },
    verify: {
      id: "verify",
      duration: 1.4,
      easing: "cubic-bezier(0.25, 1, 0.5, 1)",
      delays: verifyDelays,
      keyframes: TRAIL_KF,
    },
    dock: {
      id: "dock",
      duration: 1.2,
      easing: "ease-in-out",
      delays: dockDelays,
      keyframes: COMPILE_KF,
    },
    handshake: {
      id: "handshake",
      duration: 1.2,
      easing: "ease-in-out",
      delays: handshakeDelays,
      keyframes: TRAIL_KF,
    },
  };

export const DEFAULT_DOT_PATTERN: DotMatrixPatternId = "loading";
