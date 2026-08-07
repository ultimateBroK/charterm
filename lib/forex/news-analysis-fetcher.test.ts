import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cacheSet } from "./cache";
import {
  buildWebAnalysisModelBrief,
  fetchWebAnalysis,
  type WebAnalysisResult,
  type WebArticle,
} from "./news-analysis-fetcher";

function article(overrides: Partial<WebArticle> = {}): WebArticle {
  return {
    title: "Title",
    url: "https://example.com/a",
    source: "SrcName",
    sourceKey: "src",
    category: "fundamental",
    symbol: "EURUSD",
    snippet: "snippet",
    fetchedAt: "2026-01-05T10:00:00.000Z",
    ...overrides,
  };
}

function result(articles: WebArticle[]): WebAnalysisResult {
  return {
    fetchedAt: "2026-01-05T10:00:00.000Z",
    partitionFilter: "analysis",
    totalArticles: articles.length,
    activeSourcesCount: 2,
    failedSourcesCount: 1,
    articles,
    sourceStatuses: [],
  };
}

describe("buildWebAnalysisModelBrief", () => {
  it("emits header fields and a formatted date for a valid fetchedAt", () => {
    const brief = buildWebAnalysisModelBrief(result([article()]), "My Label");
    assert.match(brief, /^My Label/);
    assert.match(brief, /Partition=analysis/);
    assert.match(brief, /TotalArticles=1/);
    assert.match(brief, /ActiveSources=2/);
    assert.match(brief, /FailedSources=1/);
    // valid date → DD/MM/YYYY (HH:MM UTC+7)
    assert.match(brief, /\d{2}\/\d{2}\/\d{4}/);
    assert.match(brief, /UTC\+7/);
  });

  it("falls back to 'recent' when fetchedAt is missing", () => {
    const brief = buildWebAnalysisModelBrief(
      result([article({ fetchedAt: "" })]),
    );
    assert.match(brief, /recent/);
    // default label used
    assert.match(brief, /Web Forex News/);
  });

  it("truncates a long snippet to 500 chars for the first 5 articles", () => {
    const long = "x".repeat(600);
    const brief = buildWebAnalysisModelBrief(result([article({ snippet: long })]));
    assert.match(brief, /x{500}\.\.\./);
    assert.doesNotMatch(brief, /x{501}/);
  });

  it("truncates to 300 chars for articles beyond the 5th", () => {
    const long = "y".repeat(400);
    const arts = [
      ...Array.from({ length: 5 }, (_, i) =>
        article({ snippet: "short", title: `T${i}` }),
      ),
      article({ snippet: long, title: "Sixth" }),
    ];
    const brief = buildWebAnalysisModelBrief(result(arts));
    assert.match(brief, /y{300}\.\.\./);
    assert.doesNotMatch(brief, /y{301}/);
  });

  it("uses the title as the snippet when snippet is empty", () => {
    const brief = buildWebAnalysisModelBrief(
      result([article({ snippet: "", title: "Fallback Title" })]),
    );
    assert.match(brief, /Key Excerpt \(Trích đoạn bài báo\): "Fallback Title"/);
  });

  it("caps the article list at 10 entries", () => {
    const arts = Array.from({ length: 15 }, (_, i) =>
      article({ title: `Art${i}` }),
    );
    const brief = buildWebAnalysisModelBrief(result(arts));
    assert.match(brief, /#10/);
    assert.doesNotMatch(brief, /#11/);
  });
});

describe("fetchWebAnalysis (cache-hit path)", () => {
  it("returns the cached result without invoking the scraper", async () => {
    const cacheKey = "web_analysis_v3:all:all:all:all:none:48:25";
    cacheSet(cacheKey, result([article({ title: "Cached" })]), 60_000);
    const r = await fetchWebAnalysis();
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.cached, true);
    assert.equal(r.articles[0]!.title, "Cached");
  });
});
