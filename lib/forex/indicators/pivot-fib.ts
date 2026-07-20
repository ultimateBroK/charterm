/**
 * Backward-compatible re-exports.
 * Prefer `computePivotPoints` from `./pivot-points` (AIO default = traditional).
 */
export {
  computePivotFib,
  computePivotPoints,
  type PivotFibResult,
  type PivotMethod,
  type PivotPointsResult,
} from "./pivot-points";
