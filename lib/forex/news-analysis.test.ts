import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildWebAnalysisModelBrief,
  fetchWebAnalysis,
  type WebAnalysisResult,
} from "./news-analysis-fetcher";

test("buildWebAnalysisModelBrief formats brief string correctly", () => {
  const mockResult: WebAnalysisResult = {
    fetchedAt: "2026-07-26T12:00:00Z",
    totalArticles: 2,
    activeSourcesCount: 2,
    failedSourcesCount: 0,
    articles: [
      {
        title: "Gold rally continues near $4,000",
        url: "https://www.kitco.com/news/article/1",
        source: "Kitco News",
        sourceKey: "kitco",
        category: "fundamental",
        symbol: "XAUUSD",
        snippet: "Gold rally continues near $4,000",
        fetchedAt: "2026-07-26T12:00:00Z",
      },
      {
        title: "EURUSD Technical Outlook: Key Support at 1.0800",
        url: "https://www.dailyforex.com/article/2",
        source: "DailyForex Technical",
        sourceKey: "dailyforex",
        category: "technical",
        symbol: "EURUSD",
        snippet: "EURUSD Technical Outlook: Key Support at 1.0800",
        fetchedAt: "2026-07-26T12:00:00Z",
      },
    ],
    sourceStatuses: [
      { sourceKey: "kitco", name: "Kitco News", status: "success", statusCode: 200 },
      { sourceKey: "dailyforex", name: "DailyForex Technical", status: "success", statusCode: 200 },
    ],
  };

  const brief = buildWebAnalysisModelBrief(mockResult, "Test Brief");
  assert.ok(brief.includes("Test Brief"));
  assert.ok(brief.includes("TotalArticles=2"));
  assert.ok(brief.includes("Kitco News"));
  assert.ok(brief.includes("Gold rally continues near $4,000"));
  assert.ok(brief.includes("DailyForex Technical"));
  assert.ok(brief.includes("EURUSD Technical Outlook"));
});

test("fetchWebAnalysis returns valid structure or graceful error", { timeout: 15000 }, async () => {
  const result = await fetchWebAnalysis({
    sources: ["kitco", "economies_gold"],
    symbol: "XAUUSD",
    limit: 5,
  });

  if ("error" in result) {
    assert.match(result.error, /Lỗi|Không thể/);
  } else {
    assert.equal(typeof result.totalArticles, "number");
    assert.equal(typeof result.activeSourcesCount, "number");
    assert.ok(Array.isArray(result.articles));
    assert.ok(Array.isArray(result.sourceStatuses));
  }
});
