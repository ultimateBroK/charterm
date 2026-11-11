import { execFile } from "child_process";
import path from "path";
import { promisify } from "util";

import { cacheGet, cacheSet } from "../cache";
import type { EconomicCalendarResult } from "./ff-client";
import { normalizeImpact, type CalendarEvent } from "./schema";

const execFileAsync = promisify(execFile);
const SCRIPT_PATH = path.join(process.cwd(), "scripts", "fetch-ff-calendar.py");
export const FF_SCRAPLING_CACHE_KEY = "ff_scrapling_calendar_week_v1";
const TTL_MS = 10 * 60 * 1000; // 10 minutes
const SCRAPER_TIMEOUT_MS = 25_000;

/** Short, human-readable reason for an execFile failure (stderr is mostly scrapling log noise). */
export function describeScraperFailure(err: unknown): string {
  const e = (err ?? {}) as {
    killed?: boolean;
    stdout?: unknown;
    stderr?: unknown;
    message?: unknown;
  };
  if (e.killed) return `scraper timed out after ${SCRAPER_TIMEOUT_MS / 1000}s`;
  if (typeof e.stdout === "string" && e.stdout.trim()) {
    try {
      const parsed = JSON.parse(e.stdout) as { error?: unknown };
      if (typeof parsed.error === "string") return parsed.error;
    } catch {
      // not JSON; fall through
    }
  }
  if (typeof e.stderr === "string") {
    const line = e.stderr
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && l.includes("ERROR"))
      .pop();
    if (line) return line;
  }
  const msg = typeof e.message === "string" ? e.message : String(err);
  return msg.split("\n")[0];
}

let inflight: Promise<EconomicCalendarResult> | null = null;

function hasPendingRelease(events: CalendarEvent[]): boolean {
  const now = Date.now();
  return events.some((e) => {
    if (e.actual?.trim()) return false;
    const t = new Date(e.at).getTime();
    if (Number.isNaN(t)) return false;
    const elapsed = now - t;
    return elapsed >= 0 && elapsed <= 2 * 3600_000;
  });
}

export async function fetchForexFactoryScrapling(options?: {
  bypassCache?: boolean;
}): Promise<EconomicCalendarResult | { error: string }> {
  if (!options?.bypassCache) {
    const hit = cacheGet<EconomicCalendarResult>(FF_SCRAPLING_CACHE_KEY);
    if (hit && !hasPendingRelease(hit.events)) return { ...hit, cached: true };
  }

  if (inflight) {
    try {
      return await inflight;
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : "Scrapling FF fetch failed",
      };
    }
  }

  inflight = (async () => {
    let stdout: string;
    try {
      ({ stdout } = await execFileAsync("python3", [SCRIPT_PATH], {
        timeout: SCRAPER_TIMEOUT_MS,
        maxBuffer: 10 * 1024 * 1024,
      }));
    } catch (e) {
      throw new Error(describeScraperFailure(e));
    }

    const parsed = JSON.parse(stdout);
    if ("error" in parsed) {
      throw new Error(parsed.error);
    }

    const events: CalendarEvent[] = (parsed.events ?? []).map((e: any) => ({
      title: String(e.title || "").trim(),
      currency: String(e.currency || "").trim().toUpperCase(),
      at: String(e.at || ""),
      impact: normalizeImpact(e.impact),
      forecast: e.forecast ? String(e.forecast).trim() : undefined,
      previous: e.previous ? String(e.previous).trim() : undefined,
      actual: e.actual ? String(e.actual).trim() : undefined,
    }));

    const times = events.map((e) => e.at).filter(Boolean);
    const result: EconomicCalendarResult = {
      source: "forexfactory",
      fetchedAt: parsed.fetchedAt || new Date().toISOString(),
      cached: false,
      from: times[0] ?? new Date().toISOString(),
      to: times[times.length - 1] ?? new Date().toISOString(),
      events,
      totalRaw: parsed.totalRaw || events.length,
    };

    cacheSet(FF_SCRAPLING_CACHE_KEY, result, TTL_MS);
    return result;
  })();

  try {
    return await inflight;
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? `Lỗi Forex Factory Scrapling: ${e.message}`
          : "Không lấy được lịch Forex Factory.",
    };
  } finally {
    inflight = null;
  }
}
