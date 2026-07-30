import { mkdirSync, readFileSync, existsSync, readdirSync, unlinkSync, promises as fsPromises } from "node:fs";
import path from "node:path";

type CacheEntry<T> = {
  savedAt: number;
  ttlMs: number;
  value: T;
};

const MAX_MEMORY_ENTRIES = 500;
const memory = new Map<string, CacheEntry<unknown>>();

function cacheDir() {
  const dir = path.join(process.cwd(), ".cache", "forex");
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
  } catch (readErr) {
    console.warn(`[cache] disk read fail for ${key.slice(0, 80)}:`, readErr);
    return null;
  }
}

export function cacheGetStale<T>(key: string): T | null {
  const mem = memory.get(key) as CacheEntry<T> | undefined;
  if (mem) {
    return mem.value;
  }

  try {
    const fp = filePath(key);
    if (!existsSync(fp)) return null;
    const raw = readFileSync(fp, "utf8");
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    memory.set(key, parsed);
    evictOldestIfNeeded();
    return parsed.value;
  } catch (staleErr) {
    console.warn(`[cache] stale read fail for ${key.slice(0, 80)}:`, staleErr);
    return null;
  }
}

/**
 * Get value from cache with Stale-While-Revalidate.
 * Returns stale value immediately if present, and invokes revalidateFn if expired or missing.
 */
export async function cacheGetWithSwr<T>(
  key: string,
  revalidateFn: () => Promise<T>,
  ttlMs: number,
): Promise<{ value: T; isStale: boolean }> {
  const hit = cacheGet<T>(key);
  if (hit !== null) {
    return { value: hit, isStale: false };
  }

  const stale = cacheGetStale<T>(key);
  if (stale !== null) {
    // Revalidate in background asynchronously
    revalidateFn()
      .then((fresh) => cacheSet(key, fresh, ttlMs))
      .catch((err) => console.warn(`[cache] SWR revalidate failed for ${key}:`, err));
    return { value: stale, isStale: true };
  }

  // Fetch fresh synchronously if no cache hit
  const fresh = await revalidateFn();
  cacheSet(key, fresh, ttlMs);
  return { value: fresh, isStale: false };
}


const latestSeriesMap = new Map<string, CacheEntry<unknown>>();

export function cacheFindLatest<T>(
  instrument: string,
  timeframe: string,
  priceType: string,
): T | null {
  const mapKey = `${instrument}:${timeframe}:${priceType}`;
  const entry = latestSeriesMap.get(mapKey) as CacheEntry<T> | undefined;
  if (entry) return entry.value;
  return null;
}

export function cacheSet<T>(key: string, value: T, ttlMs: number) {
  const entry: CacheEntry<T> = { savedAt: Date.now(), ttlMs, value };
  
  // Update LRU RAM cache
  memory.delete(key);
  memory.set(key, entry);
  evictOldestIfNeeded();

  const parts = key.split(":");
  if (parts.length >= 6 && parts[0] === "duka") {
    // parts: ["duka", instrument, timeframe, normFrom, normTo, priceType, ...]
    const mapKey = `${parts[1]}:${parts[2]}:${parts[5]}`;
    latestSeriesMap.set(mapKey, entry);
  }

  // Non-blocking async disk persistence
  const fp = filePath(key);
  fsPromises.writeFile(fp, JSON.stringify(entry), "utf8").catch((writeErr) => {
    console.warn(`[cache] disk write fail for ${key.slice(0, 80)}:`, writeErr);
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
    case "h2":
      return 2 * 60 * 60 * 1000;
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

const MAX_DISK_ENTRIES = 200;

export async function cleanupDiskCache(): Promise<{ removed: number }> {
  const dir = cacheDir();
  let removed = 0;
  try {
    const files = (await fsPromises.readdir(dir)).filter((f) => f.endsWith(".json"));
    if (files.length <= MAX_DISK_ENTRIES) {
      // Only check expired; skip purge if under limit
      for (const f of files) {
        try {
          const fp = path.join(dir, f);
          const raw = await fsPromises.readFile(fp, "utf8");
          const entry = JSON.parse(raw) as CacheEntry<unknown>;
          if (Date.now() - entry.savedAt >= entry.ttlMs) {
            await fsPromises.unlink(fp);
            removed++;
          }
        } catch {
          // Corrupt or unparseable — delete
          try { await fsPromises.unlink(path.join(dir, f)); removed++; } catch { /* ignore */ }
        }
      }
    } else {
      // Over limit: sort by savedAt and delete oldest
      const entries = await Promise.all(
        files.map(async (f) => {
          try {
            const fp = path.join(dir, f);
            const raw = await fsPromises.readFile(fp, "utf8");
            const entry = JSON.parse(raw) as CacheEntry<unknown>;
            return { file: f, savedAt: entry.savedAt, ttlMs: entry.ttlMs };
          } catch {
            return { file: f, savedAt: 0, ttlMs: 0 };
          }
        }),
      );
      const withMtime = entries.sort((a, b) => a.savedAt - b.savedAt);
      const toDelete = withMtime.slice(0, withMtime.length - MAX_DISK_ENTRIES);
      for (const d of toDelete) {
        try {
          await fsPromises.unlink(path.join(dir, d.file));
          removed++;
        } catch { /* ignore */ }
      }
    }
  } catch { /* directory may not exist yet */ }
  return { removed };
}

// Run disk cleanup on module load (fire-and-forget async)
cleanupDiskCache().catch(() => {});

/** TTL: shorter for intraday, longer for daily */
export function ttlForTimeframe(timeframe: string): number {
  switch (timeframe) {
    case "m5":
      return 2 * 60 * 1000;   // 2 min — M5 candles release with ~1-2 min delay
    case "m15":
    case "m30":
      return 2 * 60 * 1000;
    case "h1":
    case "h2":
    case "h4":
      return 3 * 60 * 1000;
    case "d1":
      return 5 * 60 * 1000;
    default:
      return 3 * 60 * 1000;
  }
}

