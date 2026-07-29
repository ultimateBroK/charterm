import type { AsyncStorageLike } from "@assistant-ui/core/react";

/**
 * AsyncStorageLike adapter backed by SQLite database (/api/storage):
 * - Primary source of truth: SQLite DB on server (/api/storage).
 * - Client-side fallback / cache: localStorage + in-memory Map.
 */
const memoryCache = new Map<string, string | null>();

export function createSqliteApiStorage(
  fallbackPrefix = "chat-lab-fallback:",
): AsyncStorageLike {
  return {
    async getItem(key) {
      const fullKey = fallbackPrefix + key;

      // 1. Primary check from SQLite DB server API (/api/storage)
      try {
        const res = await fetch(`/api/storage?key=${encodeURIComponent(key)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as { value: string | null };
          if (data.value != null) {
            memoryCache.set(key, data.value);
            try {
              localStorage.setItem(fullKey, data.value);
            } catch {
              /* ignore quota */
            }
            return data.value;
          } else {
            // Server API returned null — purge local cache for this key
            memoryCache.delete(key);
            try {
              localStorage.removeItem(fullKey);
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
      if (memoryCache.has(key)) {
        return memoryCache.get(key) ?? null;
      }

      // 3. Fallback to localStorage
      try {
        const localValue = localStorage.getItem(fullKey);
        if (localValue != null) {
          memoryCache.set(key, localValue);
          return localValue;
        }
      } catch {
        /* ignore */
      }

      return null;
    },

    async setItem(key, value) {
      const fullKey = fallbackPrefix + key;
      memoryCache.set(key, value);

      try {
        localStorage.setItem(fullKey, value);
      } catch {
        /* ignore quota */
      }

      try {
        await fetch("/api/storage", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, value }),
        });
      } catch {
        /* local fallback written */
      }
    },

    async removeItem(key) {
      const fullKey = fallbackPrefix + key;
      memoryCache.delete(key);

      try {
        localStorage.removeItem(fullKey);
      } catch {
        /* ignore */
      }

      try {
        await fetch(`/api/storage?key=${encodeURIComponent(key)}`, {
          method: "DELETE",
        });
      } catch {
        /* ignore */
      }
    },
  };
}
