import { mkdirSync, readFileSync, existsSync, promises as fsPromises } from "node:fs";
import path from "node:path";

type CacheEntry<T> = {
  savedAt: number;
  ttlMs: number;
  value: T;
};

const MAX_MEMORY_ENTRIES = 500;
const memory = new Map<string, CacheEntry<unknown>>();

function cacheDir() {
  const dir = path.join(process.cwd(), ".cache", "dukascopy");
  if (!existsSync(dir)) {
    try {
      mkdirSync(dir, { recursive: true });
    } catch {
      /* ignore directory creation race */
    }
  }
  return dir;
}

function filePath(key: string) {
  const safe = key.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 180);
  return path.join(cacheDir(), `${safe}.json`);
}

function evictOldestIfNeeded() {
  if (memory.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = memory.keys().next().value;
    if (oldestKey !== undefined) {
      memory.delete(oldestKey);
    }
  }
}

export function cacheGet<T>(key: string): T | null {
  const now = Date.now();
  const mem = memory.get(key) as CacheEntry<T> | undefined;
  if (mem) {
    if (now - mem.savedAt < mem.ttlMs) {
      // LRU refresh: re-insert key to mark as recently used
      memory.delete(key);
      memory.set(key, mem);
      return mem.value;
    }
    // Expired entry
    memory.delete(key);
  }

  try {
    const fp = filePath(key);
    if (!existsSync(fp)) return null;
    const raw = readFileSync(fp, "utf8");
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (now - parsed.savedAt >= parsed.ttlMs) return null;
    
    memory.set(key, parsed);
    evictOldestIfNeeded();
    return parsed.value;
  } catch {
    return null;
  }
}

export function cacheSet<T>(key: string, value: T, ttlMs: number) {
  const entry: CacheEntry<T> = { savedAt: Date.now(), ttlMs, value };
  
  // Update LRU RAM cache
  memory.delete(key);
  memory.set(key, entry);
  evictOldestIfNeeded();

  // Non-blocking async disk persistence
  const fp = filePath(key);
  fsPromises.writeFile(fp, JSON.stringify(entry), "utf8").catch(() => {
    // optional disk cache error handling
  });
}

/** Period length in milliseconds for timeframes */
export function periodMsForTimeframe(timeframe: string): number {
  switch (timeframe) {
    case "m5":
      return 5 * 60 * 1000;
    case "m15":
      return 15 * 60 * 1000;
    case "m30":
      return 30 * 60 * 1000;
    case "h1":
      return 60 * 60 * 1000;
    case "h4":
      return 4 * 60 * 60 * 1000;
    case "d1":
      return 24 * 60 * 60 * 1000;
    default:
      return 60 * 60 * 1000;
  }
}

/** Normalize ISO date string to nearest timeframe bucket start */
export function normalizeBucketTime(date: Date, timeframe: string): string {
  const periodMs = periodMsForTimeframe(timeframe);
  const bucketMs = Math.floor(date.getTime() / periodMs) * periodMs;
  return new Date(bucketMs).toISOString();
}

/** TTL: shorter for intraday, longer for daily */
export function ttlForTimeframe(timeframe: string): number {
  switch (timeframe) {
    case "m5":
      return 60 * 1000;
    case "m15":
    case "m30":
      return 2 * 60 * 1000;
    case "h1":
      return 3 * 60 * 1000;
    case "h4":
      return 3 * 60 * 1000;
    case "d1":
      return 5 * 60 * 1000;
    default:
      return 3 * 60 * 1000;
  }
}

