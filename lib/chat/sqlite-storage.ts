import type { AsyncStorageLike } from "@assistant-ui/core/react";

/**
 * High-Performance AsyncStorageLike adapter:
 * - Instant (0ms) read from localStorage / In-Memory cache (prevents UI freeze on mount).
 * - Background async sync with /api/storage (SQLite database on server).
 */
const memoryCache = new Map<string, string | null>();

export function createSqliteApiStorage(
  fallbackPrefix = "chat-lab-fallback:",
): AsyncStorageLike {
  return {
    async getItem(key) {
      const fullKey = fallbackPrefix + key;

      // 1. Instant check from memory cache
      if (memoryCache.has(key)) {
        return memoryCache.get(key) ?? null;
      }

      // 2. Instant check from localStorage (0ms synchronous read)
      let localValue: string | null = null;
      try {
        localValue = localStorage.getItem(fullKey);
        if (localValue != null) {
          memoryCache.set(key, localValue);
        }
      } catch {
        /* ignore */
      }

      // If local cache hit, return immediately (0ms blocking time for SDK)
      // and update silently in background from SQLite
      if (localValue != null) {
        void fetch(`/api/storage?key=${encodeURIComponent(key)}`, { cache: "no-store" })
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { value: string | null } | null) => {
            if (data?.value != null && data.value !== localValue) {
              memoryCache.set(key, data.value);
              try {
                localStorage.setItem(fullKey, data.value);
              } catch {
                /* ignore */
              }
            }
          })
          .catch(() => {
            /* ignore */
          });

        return localValue;
      }

      // 3. If cache miss, fetch from SQLite API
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
              /* ignore */
            }
            return data.value;
          }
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
        /* local fallback already written */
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
