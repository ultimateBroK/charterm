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
  maxAgeHours?: number;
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
  const maxAgeHours = options?.maxAgeHours ?? 48;
  const limit = options?.limit ?? 25;

  const cacheKey = `web_analysis_v3:${partitionKey}:${sourcesKey}:${categoryKey}:${symbolKey}:${keywordKey}:${maxAgeHours}:${limit}`;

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
  if (maxAgeHours) {
    args.push("--max-age-hours", String(maxAgeHours));
  }
  if (limit) {
    args.push("--limit", String(limit));
  }

  try {
    let stdout: string;
    try {
      const res = await execFileAsync("pixi", ["run", "python", ...args], {
        cwd: process.cwd(),
        timeout: 35_000,
        maxBuffer: 10 * 1024 * 1024,
      });
      stdout = res.stdout;
    } catch {
      const res = await execFileAsync("python3", args, {
        cwd: process.cwd(),
        timeout: 35_000,
        maxBuffer: 10 * 1024 * 1024,
      });
      stdout = res.stdout;
    }

    const jsonStart = stdout.indexOf("{");
    const jsonEnd = stdout.lastIndexOf("}");
    if (jsonStart === -1 || jsonEnd === -1) {
      throw new Error(`Invalid non-JSON output from fetch_forex_news.py: ${stdout.slice(0, 200)}`);
    }

    const jsonStr = stdout.slice(jsonStart, jsonEnd + 1);
    const parsed = JSON.parse(jsonStr) as WebAnalysisResult;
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

function formatRelativeTime(dateStr?: string): string {
  if (!dateStr) return "recent";
  try {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    if (diffMs < 0) return "just now";
    const diffHours = Math.floor(diffMs / (3600 * 1000));
    if (diffHours < 1) {
      const diffMins = Math.max(1, Math.floor(diffMs / (60 * 1000)));
      return `${diffMins}m ago`;
    }
    if (diffHours < 48) {
      return `${diffHours}h ago`;
    }
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  } catch {
    return "recent";
  }
}

export function buildWebAnalysisModelBrief(
  result: WebAnalysisResult,
  label?: string,
): string {
  const articles = result.articles || [];
  const topArticles = articles.slice(0, 10);

  const formattedArticles = topArticles.map((a, index) => {
    const timeAgo = formatRelativeTime(a.fetchedAt);
    const title = a.title.trim();
    const rawSnippet = (a.snippet || title).trim();

    let dateDDMMYYYY = "";
    let time7Str = "";
    if (a.fetchedAt) {
      try {
        const d = new Date(a.fetchedAt);
        if (!isNaN(d.getTime())) {
          const parts7 = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Ho_Chi_Minh",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).formatToParts(d);
          const day = parts7.find((p) => p.type === "day")?.value;
          const month = parts7.find((p) => p.type === "month")?.value;
          const year = parts7.find((p) => p.type === "year")?.value;
          const hour = parts7.find((p) => p.type === "hour")?.value;
          const minute = parts7.find((p) => p.type === "minute")?.value;
          dateDDMMYYYY = `${day}/${month}/${year}`;
          time7Str = ` (${hour}:${minute} UTC+7)`;
        }
      } catch {
        /* fallback */
      }
    }

    const timeLabel = dateDDMMYYYY ? `${dateDDMMYYYY}${time7Str}` : timeAgo;

    // Inverted pyramid snippet: limit snippet size dynamically to save tokens while keeping content rich
    const maxSnippetLen = index < 5 ? 500 : 300;
    const snippet =
      rawSnippet.length > maxSnippetLen
        ? `${rawSnippet.slice(0, maxSnippetLen)}...`
        : rawSnippet;

    return `[#${index + 1} ${a.source} | ${timeLabel} | ${a.symbol}] Title: ${title} => Key Excerpt (Trích đoạn bài báo): "${snippet}" (${a.url})`;
  });

  if (articles.length === 0) {
    return [
      label ?? "Web Forex News & Deep Analysis Summary (48h Filter)",
      `[NO_DATA_WARNING] Không tìm thấy bài viết nào phù hợp (TotalArticles=0).`,
      `Partition=${result.partitionFilter ?? "all"}`,
      `FailedSources=${result.failedSourcesCount}`,
      `BẮT BUỘC KHÔNG ĐƯỢC BỊA BÀI BÁO HOẶC TIÊU ĐỀ NGUỒN NGOÀI! Thông báo rõ cho người dùng không lấy được dữ liệu tin tức.`,
    ].join(" \n ");
  }

  return [
    label ?? "Web Forex News & Deep Analysis Summary (48h Filter)",
    `Partition=${result.partitionFilter ?? "all"}`,
    `TotalArticles=${result.totalArticles}`,
    `ActiveSources=${result.activeSourcesCount}`,
    `FailedSources=${result.failedSourcesCount}`,
    ...formattedArticles,
  ].join(" \n ");
}
