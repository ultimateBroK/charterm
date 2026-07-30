import type { AsyncStorageLike } from "@assistant-ui/core/react";
import { getClientId } from "@/lib/chat/client-id";

/**
 * AsyncStorageLike adapter backed by SQLite database (/api/storage):
 * - Primary source of truth: SQLite DB on server (/api/storage).
 * - Client-side fallback / cache: localStorage + in-memory Map.
 * - Scoped per device via X-Client-ID header.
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
          headers: {
            "X-Client-ID": getClientId(),
          },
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
          headers: {
            "Content-Type": "application/json",
            "X-Client-ID": getClientId(),
          },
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
          headers: {
            "X-Client-ID": getClientId(),
          },
        });
      } catch {
        /* ignore */
      }
    },
  };
}
