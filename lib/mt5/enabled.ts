import { useSyncExternalStore } from "react";

// Unknown during boot. Never probe a broker before the server preference arrives.
let enabled: boolean | null = null;
const listeners = new Set<() => void>();

export function setMt5Enabled(next: boolean) {
  if (enabled === next) return;
  enabled = next;
  for (const listener of listeners) listener();
}

export function subscribeMt5Enabled(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const isMt5Enabled = () => enabled === true;
export const mt5PreferenceLoaded = () => enabled !== null;
export const useMt5Enabled = () => useSyncExternalStore(subscribeMt5Enabled, isMt5Enabled, () => false);
