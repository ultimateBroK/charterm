import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { cacheGet, cacheSet } from "@/lib/forex/cache";

import type {
  GeoRegion,
  GeopoliticalArticle,
  GeopoliticalResponse,
  GeoSourceStatus,
} from "./types";

const execFileAsync = promisify(execFile);
const SCRIPT_PATH = path.join(process.cwd(), "scripts", "fetch_geopolitical_news.py");
const CACHE_KEY_PREFIX = "geopolitical_news_v2";
const TTL_MS = 10 * 60 * 1000; // 10 phút

let inflight: Promise<GeopoliticalResponse> | null = null;

export const GEO_REGIONS: GeoRegion[] = ["us", "cn", "eu", "ru", "me", "global"];

export function parseGeoRegion(raw?: string | null): GeoRegion | "all" {
  const v = (raw ?? "all").toLowerCase().trim();
  return (GEO_REGIONS as string[]).includes(v) ? (v as GeoRegion) : "all";
}

function cacheKeyFor(options?: {
  region?: GeoRegion | "all";
  sources?: string[];
  keyword?: string;
  limit?: number;
}): string {
  const region = options?.region ?? "all";
  const limit = options?.limit ?? 80;
  const sources = options?.sources?.join(",") || "all";
  const keyword = options?.keyword?.toLowerCase().trim() || "none";
  return `${CACHE_KEY_PREFIX}:${region}:${sources}:${keyword}:${limit}`;
}

function normalizeArticle(raw: any): GeopoliticalArticle {
  return {
    id: String(raw.id ?? ""),
    title: String(raw.title ?? "").trim(),
    content: String(raw.content ?? "").trim(),
    url: String(raw.url ?? ""),
    source: String(raw.source ?? ""),
    sourceKey: String(raw.sourceKey ?? ""),
    region: (GEO_REGIONS as string[]).includes(raw.region)
      ? (raw.region as GeoRegion)
      : "global",
    importance:
      raw.importance === 2 || raw.importance === 1
        ? (raw.importance as 1 | 2)
        : 0,
    lang: raw.lang === "en" ? "en" : "zh",
    publishedAt: String(raw.publishedAt ?? ""),
    fetchedAt: String(raw.fetchedAt ?? ""),
  };
}

export async function fetchGeopoliticalNews(options?: {
  region?: GeoRegion | "all";
  sources?: string[];
  keyword?: string;
  maxAgeHours?: number;
  limit?: number;
  bypassCache?: boolean;
}): Promise<GeopoliticalResponse | { error: string }> {
  const region = options?.region ?? "all";
  const limit = options?.limit ?? 80;
  const cacheKey = cacheKeyFor(options);

  if (!options?.bypassCache) {
    const hit = cacheGet<GeopoliticalResponse>(cacheKey);
    if (hit) return { ...hit, cached: true };
  }

  if (inflight) {
    try {
      return await inflight;
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : "Geopolitical fetch failed",
      };
    }
  }

  inflight = (async () => {
    const args = [SCRIPT_PATH, "--limit", String(limit)];
    if (region !== "all") args.push("--region", region);
    if (options?.sources?.length) args.push("--sources", options.sources.join(","));
    if (options?.keyword) args.push("--keyword", options.keyword);
    if (options?.maxAgeHours) args.push("--max-age-hours", String(options.maxAgeHours));

    let stdout: string;
    try {
      // Ưu tiên pixi env (đã cài scrapling + patch browserforge),
      // fallback python3 hệ thống.
      const res = await execFileAsync("pixi", ["run", "python", ...args], {
        cwd: process.cwd(),
        timeout: 30_000,
        maxBuffer: 12 * 1024 * 1024,
      });
      stdout = res.stdout;
    } catch {
      const res = await execFileAsync("python3", args, {
        cwd: process.cwd(),
        timeout: 30_000,
        maxBuffer: 12 * 1024 * 1024,
      });
      stdout = res.stdout;
    }

    const parsed = JSON.parse(stdout.trim());
    if ("error" in parsed) {
      throw new Error(String(parsed.error));
    }

    const articles: GeopoliticalArticle[] = (parsed.articles ?? []).map(
      normalizeArticle,
    );
    const sourceStatuses: GeoSourceStatus[] = (parsed.sourceStatuses ?? []).map(
      (s: any) => ({
        sourceKey: String(s.sourceKey ?? ""),
        name: String(s.name ?? ""),
        status: s.status === "success" ? "success" : "error",
        statusCode: s.statusCode ? Number(s.statusCode) : undefined,
        error: s.error ? String(s.error) : undefined,
        articles: (s.articles ?? []).map(normalizeArticle),
      }),
    );

    const result: GeopoliticalResponse = {
      fetchedAt: parsed.fetchedAt || new Date().toISOString(),
      regionFilter: region,
      totalArticles: Number(parsed.totalArticles ?? articles.length),
      activeSourcesCount: Number(parsed.activeSourcesCount ?? 0),
      failedSourcesCount: Number(parsed.failedSourcesCount ?? 0),
      articles,
      sourceStatuses,
    };

    cacheSet(cacheKey, result, TTL_MS);
    return result;
  })();

  try {
    return await inflight;
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? `Lỗi cào tin địa chính trị: ${e.message}`
          : "Không lấy được tin địa chính trị.",
    };
  } finally {
    inflight = null;
  }
}
