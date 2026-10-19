/**
 * Dot-matrix loader — ánh xạ 10 pattern lịch sử sang state của
 * component chính thức `@assistant-ui/dot-matrix` (20 state).
 */
import type { DotMatrixState } from "@/components/assistant-ui/dot-matrix";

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

/** Ánh xạ pattern cũ → state của DotMatrix chính thức */
export const PATTERN_TO_STATE: Record<DotMatrixPatternId, DotMatrixState> = {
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

export const DEFAULT_DOT_PATTERN: DotMatrixPatternId = "loading";
