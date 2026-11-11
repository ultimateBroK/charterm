/**
 * Safe JSON parser with typed fallback.
 * Prevents SyntaxError crashes from malformed or corrupt localStorage data.
 */
export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== "string") {
    return fallback;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getBrowserStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * Read a localStorage value from `newKey`, transparently migrating from
 * `legacyKey` on first read so renaming storage prefixes preserves user state.
 */
export function getMigratedLocalStorageItem(
  newKey: string,
  legacyKey: string,
): string | null {
  if (typeof window === "undefined" && typeof localStorage === "undefined") {
    return null;
  }
  try {
    const storage = getBrowserStorage();
    if (!storage) return null;
    const current = storage.getItem(newKey);
    if (current !== null) return current;
    const legacy = storage.getItem(legacyKey);
    if (legacy !== null) {
      try {
        storage.setItem(newKey, legacy);
      } catch {
        /* ignore quota */
      }
      return legacy;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function removeMigratedLocalStorageItem(
  newKey: string,
  legacyKey: string,
): void {
  if (typeof window === "undefined" && typeof localStorage === "undefined") {
    return;
  }
  try {
    const storage = getBrowserStorage();
    if (!storage) return;
    storage.removeItem(newKey);
    storage.removeItem(legacyKey);
  } catch {
    /* ignore */
  }
}
