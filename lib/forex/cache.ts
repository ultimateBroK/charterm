import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";

type CacheEntry<T> = {
  savedAt: number;
  ttlMs: number;
  value: T;
};

const memory = new Map<string, CacheEntry<unknown>>();

function cacheDir() {
  const dir = path.join(process.cwd(), ".cache", "dukascopy");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function filePath(key: string) {
  const safe = key.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 180);
  return path.join(cacheDir(), `${safe}.json`);
}

export function cacheGet<T>(key: string): T | null {
  const now = Date.now();
  const mem = memory.get(key) as CacheEntry<T> | undefined;
  if (mem && now - mem.savedAt < mem.ttlMs) {
    return mem.value;
  }

  try {
    const fp = filePath(key);
    if (!existsSync(fp)) return null;
    const raw = readFileSync(fp, "utf8");
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (now - parsed.savedAt >= parsed.ttlMs) return null;
    memory.set(key, parsed);
    return parsed.value;
  } catch {
    return null;
  }
}

export function cacheSet<T>(key: string, value: T, ttlMs: number) {
  const entry: CacheEntry<T> = { savedAt: Date.now(), ttlMs, value };
  memory.set(key, entry);
  try {
    writeFileSync(filePath(key), JSON.stringify(entry), "utf8");
  } catch {
    // disk cache optional — memory still works
  }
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
      return 5 * 60 * 1000;
    case "h4":
      return 15 * 60 * 1000;
    case "d1":
      return 60 * 60 * 1000;
    default:
      return 5 * 60 * 1000;
  }
}
