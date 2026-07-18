import type { AsyncStorageLike } from "@assistant-ui/core/react";

/**
 * Browser AsyncStorageLike that persists via /api/storage (SQLite on server).
 * Falls back to localStorage if API fails (offline resilience).
 */
export function createSqliteApiStorage(
  fallbackPrefix = "chat-lab-fallback:",
): AsyncStorageLike {
  return {
    async getItem(key) {
      try {
        const res = await fetch(
          `/api/storage?key=${encodeURIComponent(key)}`,
          { cache: "no-store" },
        );
        if (res.ok) {
          const data = (await res.json()) as { value: string | null };
          if (data.value != null) return data.value;
        }
      } catch {
        /* fall through */
      }
      try {
        return localStorage.getItem(fallbackPrefix + key);
      } catch {
        return null;
      }
    },
    async setItem(key, value) {
      try {
        localStorage.setItem(fallbackPrefix + key, value);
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
      try {
        localStorage.removeItem(fallbackPrefix + key);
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
