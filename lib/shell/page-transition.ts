import { SHELL_HUBS, type ShellHubKey } from "./nav";

export type TransitionDirection = "forward" | "backward" | "none";

export const HUB_TRANSITION_DURATION_MS = 200;
export const SUBTAB_TRANSITION_DURATION_MS = 170;

const HUB_INDEX_MAP: Record<ShellHubKey, number> = SHELL_HUBS.reduce(
  (acc, hub, idx) => {
    acc[hub.key] = idx;
    return acc;
  },
  {} as Record<ShellHubKey, number>,
);

function stripQueryAndHash(rawPath: string): string {
  const qIdx = rawPath.indexOf("?");
  const hIdx = rawPath.indexOf("#");
  let end = rawPath.length;
  if (qIdx !== -1 && qIdx < end) end = qIdx;
  if (hIdx !== -1 && hIdx < end) end = hIdx;
  return rawPath.slice(0, end) || "/";
}

/**
 * Maps any route pathname to its canonical top-level hub key.
 * Search params and `/chat/$threadId` subpaths stay on the same hub key so
 * switching symbols/timeframes or chat threads never remounts the stage.
 */
export function resolveHubKey(pathname: string): ShellHubKey {
  const clean = stripQueryAndHash(pathname);
  for (const hub of SHELL_HUBS) {
    if (hub.href === "/") {
      if (clean === "/") return hub.key;
    } else if (clean === hub.href || clean.startsWith(`${hub.href}/`)) {
      return hub.key;
    }
  }
  return "terminal";
}

/** Resolves the 0-based dock order index for a given route pathname. */
export function resolveHubIndex(pathname: string): number {
  return HUB_INDEX_MAP[resolveHubKey(pathname)] ?? 0;
}

/** Computes spatial forward/backward transition direction between two hubs. */
export function computeHubDirection(
  prevKey: ShellHubKey,
  nextKey: ShellHubKey,
): TransitionDirection {
  if (prevKey === nextKey) return "none";
  const prevIdx = HUB_INDEX_MAP[prevKey] ?? 0;
  const nextIdx = HUB_INDEX_MAP[nextKey] ?? 0;
  return nextIdx > prevIdx ? "forward" : "backward";
}

/** Computes directional transition along an ordered list of subtab identifiers. */
export function resolveSubtabDirection(
  order: readonly string[],
  prevTab: string,
  nextTab: string,
): TransitionDirection {
  if (prevTab === nextTab) return "none";
  const prevIdx = order.indexOf(prevTab);
  const nextIdx = order.indexOf(nextTab);
  if (prevIdx === -1 || nextIdx === -1) return "none";
  return nextIdx > prevIdx ? "forward" : "backward";
}
