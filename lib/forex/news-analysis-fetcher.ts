import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { cacheGet, cacheSet } from "./cache";

const execFileAsync = promisify(execFile);

export type WebArticle = {
  title: string;
  url: string;
  source: string;
  sourceKey: string;
  partition?: "analysis" | "hot_news";
  category: "technical" | "fundamental";
  symbol: string;
  snippet: string;
  fetchedAt: string;
};

export type SourceStatus = {
  sourceKey: string;
  name: string;
  partition?: "analysis" | "hot_news";
  status: "success" | "error";
  statusCode?: number;
  error?: string;
  articles?: WebArticle[];
};

export type WebAnalysisResult = {
  fetchedAt: string;
  partitionFilter?: string;
  totalArticles: number;
  activeSourcesCount: number;
  failedSourcesCount: number;
  cached?: boolean;
  articles: WebArticle[];
  sourceStatuses: SourceStatus[];
};

export type FetchWebAnalysisOptions = {
  partition?: "all" | "analysis" | "hot_news";
  sources?: string[];
  category?: "all" | "technical" | "fundamental";
  symbol?: string;
  keyword?: string;
  limit?: number;
  bypassCache?: boolean;
};

const TTL_MS = 15 * 60 * 1000; // 15 minutes cache

export async function fetchWebAnalysis(
  options?: FetchWebAnalysisOptions,
): Promise<WebAnalysisResult | { error: string }> {
  const partitionKey = options?.partition || "all";
  const sourcesKey = options?.sources?.join(",") || "all";
  const categoryKey = options?.category || "all";
  const symbolKey = options?.symbol?.toUpperCase() || "all";
  const keywordKey = options?.keyword?.toLowerCase() || "none";
  const limit = options?.limit ?? 25;

  const cacheKey = `web_analysis_v2:${partitionKey}:${sourcesKey}:${categoryKey}:${symbolKey}:${keywordKey}:${limit}`;

  if (!options?.bypassCache) {
    const hit = cacheGet<WebAnalysisResult>(cacheKey);
    if (hit) {
      return { ...hit, cached: true };
    }
  }

  const scriptPath = path.join(process.cwd(), "scripts", "fetch_forex_news.py");

  const args: string[] = [scriptPath];
  if (options?.partition && options.partition !== "all") {
    args.push("--partition", options.partition);
  }
  if (options?.sources && options.sources.length > 0) {
    args.push("--sources", options.sources.join(","));
  }
  if (options?.category && options.category !== "all") {
    args.push("--category", options.category);
  }
  if (options?.symbol) {
    args.push("--symbol", options.symbol);
  }
  if (options?.keyword) {
    args.push("--keyword", options.keyword);
  }
  if (limit) {
    args.push("--limit", String(limit));
  }

  try {
    let stdout: string;
    try {
      const res = await execFileAsync("pixi", ["run", "python", ...args], {
        cwd: process.cwd(),
        timeout: 25_000,
        maxBuffer: 10 * 1024 * 1024,
      });
      stdout = res.stdout;
    } catch {
      const res = await execFileAsync("python3", args, {
        cwd: process.cwd(),
        timeout: 25_000,
        maxBuffer: 10 * 1024 * 1024,
      });
      stdout = res.stdout;
    }

    const parsed = JSON.parse(stdout.trim()) as WebAnalysisResult;
    const result: WebAnalysisResult = {
      fetchedAt: parsed.fetchedAt || new Date().toISOString(),
      partitionFilter: parsed.partitionFilter || partitionKey,
      totalArticles: parsed.totalArticles || 0,
      activeSourcesCount: parsed.activeSourcesCount || 0,
      failedSourcesCount: parsed.failedSourcesCount || 0,
      cached: false,
      articles: parsed.articles || [],
      sourceStatuses: parsed.sourceStatuses || [],
    };

    cacheSet(cacheKey, result, TTL_MS);
    return result;
  } catch (err) {
    console.error("[news-analysis-fetcher] error executing python fetcher:", err);
    return {
      error:
        err instanceof Error
          ? `Lỗi cào dữ liệu tin tức Forex (Python/Scrapling): ${err.message}`
          : "Không thể lấy phân tích tin tức từ các trang web.",
    };
  }
}

export function buildWebAnalysisModelBrief(
  result: WebAnalysisResult,
  label?: string,
): string {
  const topArticles = result.articles.slice(0, 12);
  const headlines = topArticles.map(
    (a) => `[${a.source}] ${a.title} (Symbol: ${a.symbol}, Part: ${a.partition ?? "general"}) - ${a.url}`,
  );

  return [
    label ?? "Web Forex News & Analysis Summary",
    `Partition=${result.partitionFilter ?? "all"}`,
    `TotalArticles=${result.totalArticles}`,
    `ActiveSources=${result.activeSourcesCount}`,
    `FailedSources=${result.failedSourcesCount}`,
    ...headlines,
  ].join(" | ");
}
