import { execFile } from "child_process";
import path from "path";
import { promisify } from "util";

import { cacheGet, cacheSet } from "../cache";
import type { EconomicCalendarResult } from "./ff-client";
import { hasPendingRelease, normalizeImpact, type CalendarEvent } from "./schema";
import { resolveCalendarWeekWindow } from "./week-window";

const execFileAsync = promisify(execFile);
const SCRIPT_PATH = path.join(process.cwd(), "scripts", "fetch-ff-calendar.py");
export const FF_SCRAPLING_CACHE_KEY = "ff_scrapling_calendar_week_v1";
const TTL_MS = 10 * 60 * 1000; // 10 minutes
const PAST_WEEK_TTL_MS = 6 * 3600 * 1000; // 6 hours for historical weeks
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

const inflightMap = new Map<string, Promise<EconomicCalendarResult>>();

export async function fetchForexFactoryScrapling(options?: {
  bypassCache?: boolean;
  weekOffset?: number;
}): Promise<EconomicCalendarResult | { error: string }> {
  const win = resolveCalendarWeekWindow(options?.weekOffset ?? 0);
  const cacheKey = win.isCurrentWeek
    ? FF_SCRAPLING_CACHE_KEY
    : `${FF_SCRAPLING_CACHE_KEY}:${win.cacheSuffix}`;

  if (!options?.bypassCache) {
    const hit = cacheGet<EconomicCalendarResult>(cacheKey);
    if (hit && (win.isPastWeek || !hasPendingRelease(hit.events))) {
      return { ...hit, cached: true };
    }
  }

  const existingInflight = inflightMap.get(cacheKey);
  if (existingInflight) {
    try {
      return await existingInflight;
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : "Scrapling FF fetch failed",
      };
    }
  }

  const scriptArgs = win.isCurrentWeek
    ? [SCRIPT_PATH]
    : [SCRIPT_PATH, "--week", win.ffWeekParam, "--ref-date", win.refDate];

  const promise = (async () => {
    let stdout: string;
    try {
      try {
        ({ stdout } = await execFileAsync("pixi", ["run", "python", ...scriptArgs], {
          timeout: SCRAPER_TIMEOUT_MS,
          maxBuffer: 10 * 1024 * 1024,
        }));
      } catch {
        ({ stdout } = await execFileAsync("python3", scriptArgs, {
          timeout: SCRAPER_TIMEOUT_MS,
          maxBuffer: 10 * 1024 * 1024,
        }));
      }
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
      from: times[0] ?? `${win.dateFrom}T00:00:00.000Z`,
      to: times[times.length - 1] ?? `${win.dateTo}T23:59:59.000Z`,
      events,
      totalRaw: parsed.totalRaw || events.length,
    };

    cacheSet(cacheKey, result, win.isPastWeek ? PAST_WEEK_TTL_MS : TTL_MS);
    return result;
  })();

  inflightMap.set(cacheKey, promise);
  try {
    return await promise;
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? `Lỗi Forex Factory Scrapling: ${e.message}`
          : "Không lấy được lịch Forex Factory.",
    };
  } finally {
    inflightMap.delete(cacheKey);
  }
}
