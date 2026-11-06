import { mkdirSync, readFileSync, existsSync, readdirSync, unlinkSync, promises as fsPromises } from "node:fs";
import path from "node:path";

type CacheEntry<T> = {
  savedAt: number;
  ttlMs: number;
  value: T;
};

const MAX_MEMORY_ENTRIES = 64;
const memory = new Map<string, CacheEntry<unknown>>();

function isTestEnvironment(): boolean {
  return (
    process.env.NODE_ENV === "test" ||
    process.env.DENO_TESTING === "true" ||
    typeof (globalThis as Record<string, unknown>).Deno !== "undefined"
  );
}

function cacheDir() {
  const isTest = isTestEnvironment();
  const dir = isTest
    ? path.join(process.cwd(), ".cache", "forex", "test")
    : path.join(process.cwd(), ".cache", "forex");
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

const MAX_MARKET_DATA_TTL_MS = 5 * 60 * 1000; // 5 min hard limit for market data

/** Sanity check to prevent corrupt or non-finite prices from polluting cache */
function isValidCacheEntry<T>(key: string, value: T): boolean {
  if (isTestEnvironment()) return true;
  if (!value || typeof value !== "object") return true;
  const val = value as { analysis?: { last?: number }; bars?: Array<{ close?: number }> };
  const lastPrice =
    val.analysis?.last ??
    (val.bars && val.bars.length > 0 ? val.bars[val.bars.length - 1]?.close : undefined);

  if (typeof lastPrice === "number") {
    if (!Number.isFinite(lastPrice) || lastPrice <= 0) {
      return false;
    }
  }
  return true;
}

export function cacheGet<T>(key: string): T | null {
  const now = Date.now();
  const mem = memory.get(key) as CacheEntry<T> | undefined;
  if (mem) {
    const effectiveTtl = Math.min(mem.ttlMs ?? MAX_MARKET_DATA_TTL_MS, MAX_MARKET_DATA_TTL_MS);
    if (now - mem.savedAt < effectiveTtl && isValidCacheEntry(key, mem.value)) {
      // LRU refresh: re-insert key to mark as recently used
      memory.delete(key);
      memory.set(key, mem);
      return mem.value;
    }
    // Expired or invalid entry
    memory.delete(key);
  }

  try {
    const fp = filePath(key);
    if (!existsSync(fp)) return null;
    const raw = readFileSync(fp, "utf8");
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    const effectiveTtl = Math.min(parsed.ttlMs ?? MAX_MARKET_DATA_TTL_MS, MAX_MARKET_DATA_TTL_MS);
    // Poisoned entry (fake/stale price) — purge so it can never be served, even stale.
    if (!isValidCacheEntry(key, parsed.value)) {
      try { unlinkSync(fp); } catch { /* ignore */ }
      return null;
    }
    // Expired but kept on disk so cacheGetStale/SWR can still serve it.
    if (now - parsed.savedAt >= effectiveTtl) return null;

    memory.set(key, parsed);
    evictOldestIfNeeded();
    return parsed.value;
  } catch {
    // Corrupt or 0-byte file — purge immediately to prevent log spam & return null
    try {
      const fp = filePath(key);
      if (existsSync(fp)) unlinkSync(fp);
    } catch {
      /* ignore unlink failure */
    }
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
  } catch {
    try {
      const fp = filePath(key);
      if (existsSync(fp)) unlinkSync(fp);
    } catch {
      /* ignore unlink failure */
    }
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


const MAX_LATEST_SERIES_ENTRIES = 32;
const latestSeriesMap = new Map<string, CacheEntry<unknown>>();

export function pruneExpiredMemoryCache(): number {
  const now = Date.now();
  let pruned = 0;
  for (const [key, entry] of memory.entries()) {
    const effectiveTtl = Math.min(entry.ttlMs ?? MAX_MARKET_DATA_TTL_MS, MAX_MARKET_DATA_TTL_MS);
    if (now - entry.savedAt >= effectiveTtl) {
      memory.delete(key);
      pruned++;
    }
  }
  for (const [key, entry] of latestSeriesMap.entries()) {
    const effectiveTtl = Math.min(entry.ttlMs ?? MAX_MARKET_DATA_TTL_MS, MAX_MARKET_DATA_TTL_MS);
    if (now - entry.savedAt >= effectiveTtl) {
      latestSeriesMap.delete(key);
    }
  }
  return pruned;
}
export function getMemoryCacheStats(): { memorySize: number; latestSeriesSize: number } {
  return {
    memorySize: memory.size,
    latestSeriesSize: latestSeriesMap.size,
  };
}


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
    latestSeriesMap.delete(mapKey);
    latestSeriesMap.set(mapKey, entry);
    if (latestSeriesMap.size > MAX_LATEST_SERIES_ENTRIES) {
      const oldest = latestSeriesMap.keys().next().value;
      if (oldest !== undefined) latestSeriesMap.delete(oldest);
    }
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
  pruneExpiredMemoryCache();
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
    case "m1":
    case "m2":
      return 15_000;          // 15 sec
    case "m3":
      return 30_000;          // 30 sec for M3
    case "m5":
    case "m10":
    case "m15":
    case "m30":
    case "m45":
      return 2 * 60 * 1000;
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h8":
    case "h12":
      return 3 * 60 * 1000;
    case "d1":
    case "w1":
    case "mn":
      return 5 * 60 * 1000;
    default:
      return 3 * 60 * 1000;
  }
}

/** Purge both memory and disk cache completely */
export function cacheClearAll(): { memoryCleared: number; diskCleared: number } {
  const memoryCleared = memory.size;
  memory.clear();
  latestSeriesMap.clear();

  let diskCleared = 0;
  try {
    const dir = cacheDir();
    if (existsSync(dir)) {
      const files = readdirSync(dir);
      for (const file of files) {
        if (file.endsWith(".json")) {
          try {
            unlinkSync(path.join(dir, file));
            diskCleared++;
          } catch {
            /* ignore */
          }
        }
      }
    }
  } catch {
    /* ignore */
  }

  return { memoryCleared, diskCleared };
}


