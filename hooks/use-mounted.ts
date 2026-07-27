"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/**
 * Hydration-safe React hook to detect if component has mounted on the client.
 * Uses React 18/19's official `useSyncExternalStore` for zero-flicker, tear-free hydration safety.
 *
 * @returns `false` during SSR and initial hydration pass, `true` after client mounting.
 *
 * @example
 * ```tsx
 * const isMounted = useIsMounted();
 * if (!isMounted) return <FallbackSkeleton />;
 * return <div>{localStorage.getItem('theme')}</div>;
 * ```
 */
export function useIsMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}
