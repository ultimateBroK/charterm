import type { AsyncStorageLike } from "@assistant-ui/core/react";
import { getClientId } from "@/lib/chat/client-id";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";

/**
 * AsyncStorageLike adapter backed by SQLite database (/api/storage):
 * - Primary source of truth: SQLite DB on server (/api/storage).
 * - Client-side fallback / cache: localStorage + in-memory Map.
 * - Scoped per device via X-Client-ID header.
 */
const MAX_MEMORY_CACHE_ITEMS = 15;
const memoryCache = new Map<string, string | null>();
const dirtyKeys = new Set<string>();

export const STORAGE_SYNC_EVENT = "charterm:storage-sync";

export type StorageSyncEventDetail = {
  key: string;
  status: "saving" | "saved" | "error";
  error?: string;
};

function emitStorageSync(detail: StorageSyncEventDetail) {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") {
    return;
  }
  try {
    window.dispatchEvent(
      new CustomEvent<StorageSyncEventDetail>(STORAGE_SYNC_EVENT, { detail }),
    );
  } catch {
    /* ignore */
  }
}

export function hasPendingStorageSync(key?: string): boolean {
  return key ? dirtyKeys.has(key) : dirtyKeys.size > 0;
}

export function clearDirtyStorageKeysForTest(): void {
  dirtyKeys.clear();
  memoryCache.clear();
}

function setMemoryCache(key: string, value: string | null) {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MAX_MEMORY_CACHE_ITEMS) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, value);
}

function getMemoryCache(key: string): string | null | undefined {
  if (!memoryCache.has(key)) return undefined;
  const val = memoryCache.get(key) ?? null;
  memoryCache.delete(key);
  memoryCache.set(key, val);
  return val;
}

export function createSqliteApiStorage(
  fallbackPrefix = "charterm-fallback:",
): AsyncStorageLike {
  const legacyFallbackPrefix =
    fallbackPrefix === "charterm-fallback:" ? "chat-lab-fallback:" : null;

  return {
    async getItem(key) {
      const fullKey = fallbackPrefix + key;

      // 1. Primary check from SQLite DB server API (/api/storage)
      try {
        const res = await fetch(`/api/storage?key=${encodeURIComponent(key)}`, {
          cache: "no-store",
          headers: {
            "X-Client-ID": getClientId(),
          },
        });
        if (res.ok) {
          const data = (await res.json()) as { value: string | null };
          if (data.value != null) {
            setMemoryCache(key, data.value);
            try {
              localStorage.setItem(fullKey, data.value);
            } catch {
              /* ignore quota */
            }
            return data.value;
          } else if (dirtyKeys.has(key)) {
            // Preserve unsynced local writes if the server still reports null
            const memVal = getMemoryCache(key);
            if (memVal != null) return memVal;
            try {
              const localVal = legacyFallbackPrefix
                ? getMigratedLocalStorageItem(fullKey, legacyFallbackPrefix + key)
                : localStorage.getItem(fullKey);
              if (localVal != null) {
                setMemoryCache(key, localVal);
                return localVal;
              }
            } catch {
              /* ignore */
            }
            return null;
          } else {
            // Server API returned null; purge local cache for this key
            memoryCache.delete(key);
            try {
              localStorage.removeItem(fullKey);
              if (legacyFallbackPrefix) {
                localStorage.removeItem(legacyFallbackPrefix + key);
              }
            } catch {
              /* ignore */
            }
            return null;
          }
        }
      } catch {
        /* ignore network error, fallback below */
      }

      // 2. Fallback to memory cache
      const memVal = getMemoryCache(key);
      if (memVal !== undefined) {
        return memVal;
      }

      // 3. Fallback to localStorage
      try {
        const localValue = legacyFallbackPrefix
          ? getMigratedLocalStorageItem(fullKey, legacyFallbackPrefix + key)
          : localStorage.getItem(fullKey);
        if (localValue != null) {
          setMemoryCache(key, localValue);
          return localValue;
        }
      } catch {
        /* ignore */
      }

      return null;
    },

    async setItem(key, value) {
      const fullKey = fallbackPrefix + key;
      setMemoryCache(key, value);

      try {
        localStorage.setItem(fullKey, value);
      } catch {
        /* ignore quota */
      }

      dirtyKeys.add(key);
      emitStorageSync({ key, status: "saving" });
      try {
        const res = await fetch("/api/storage", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-Client-ID": getClientId(),
          },
          body: JSON.stringify({ key, value }),
        });
        if (!res.ok) {
          const msg = `HTTP ${res.status}`;
          emitStorageSync({ key, status: "error", error: msg });
          return;
        }
        dirtyKeys.delete(key);
        emitStorageSync({ key, status: "saved" });
      } catch (err) {
        /* local fallback written; keep key dirty so getItem won't wipe it */
        emitStorageSync({
          key,
          status: "error",
          error: err instanceof Error ? err.message : "Network error",
        });
      }
    },

    async removeItem(key) {
      const fullKey = fallbackPrefix + key;
      memoryCache.delete(key);
      dirtyKeys.delete(key);

      try {
        localStorage.removeItem(fullKey);
        if (legacyFallbackPrefix) {
          localStorage.removeItem(legacyFallbackPrefix + key);
        }
      } catch {
        /* ignore */
      }

      emitStorageSync({ key, status: "saving" });
      try {
        const res = await fetch(`/api/storage?key=${encodeURIComponent(key)}`, {
          method: "DELETE",
          headers: {
            "X-Client-ID": getClientId(),
          },
        });
        if (!res.ok) {
          emitStorageSync({ key, status: "error", error: `HTTP ${res.status}` });
          return;
        }
        emitStorageSync({ key, status: "saved" });
      } catch (err) {
        emitStorageSync({
          key,
          status: "error",
          error: err instanceof Error ? err.message : "Network error",
        });
      }
    },
  };
}
