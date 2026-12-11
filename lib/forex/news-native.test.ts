import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { promisify } from "node:util";

import {
  fetchWebAnalysis,
  resolveNewsScraperCommands,
  type WebAnalysisResult,
} from "./news-analysis-fetcher";

const execFileAsync = promisify(execFile);

let server: http.Server;
let baseUrl = "";
let sourcesFilePath = "";

describe("Rust charterm_news native integration", () => {
  before(async () => {
    const nowIso = new Date().toISOString();
    const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <item>
      <title><![CDATA[Gold XAUUSD surges past resistance on Fed rate pause - Kitco News]]></title>
      <link>{{BASE}}/article/1</link>
      <pubDate>${new Date().toUTCString()}</pubDate>
      <description><![CDATA[Gold rally brief description exceeding thirty chars.]]></description>
    </item>
    <item>
      <title><![CDATA[Gold XAUUSD surges past resistance on Fed rate pause today]]></title>
      <link>{{BASE}}/article/1-dup</link>
      <pubDate>${new Date(Date.now() - 120_000).toUTCString()}</pubDate>
      <description><![CDATA[Duplicate story title exceeding 0.60 Jaccard similarity threshold.]]></description>
    </item>
    <item>
      <title><![CDATA[EUR/USD holds steady ahead of CPI release]]></title>
      <link>{{BASE}}/article/2</link>
      <pubDate>${new Date(Date.now() - 240_000).toUTCString()}</pubDate>
      <description><![CDATA[Euro consolidation summary before US macro CPI inflation data release.]]></description>
    </item>
  </channel>
</rss>`;

    const telegramHtml = `
<div class="tgme_widget_message wrap" data-post="vnwallstreet/900">
  <div class="tgme_widget_message_text">Tin nóng vàng &amp; USD: CPI Mỹ hạ nhiệt hỗ trợ đà tăng XAUUSD.</div>
  <time datetime="${nowIso}"></time>
</div>`;

    const fastbullHtml = `
<div class="news-list">
  <span>09:30:00 Chia sẻ </span>
  <a>BoJ signals policy normalization pressure on USD/JPY crosses in Tokyo session.</a>
</div>`;

    const articleHtml = `
<html><body>
  <p>Subscribe now for unlimited market coverage.</p>
  <p>Spot gold climbed decisively above key psychological resistance after softer US core inflation surprised bond markets.</p>
  <p>Treasury yields tumbled across the curve while traders repriced earlier monetary easing odds for upcoming meetings.</p>
</body></html>`;

    server = http.createServer((req, res) => {
      if (req.url === "/rss") {
        res.writeHead(200, { "content-type": "application/xml; charset=utf-8" });
        res.end(rssXml.replaceAll("{{BASE}}", baseUrl));
        return;
      }
      if (req.url === "/telegram") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(telegramHtml);
        return;
      }
      if (req.url === "/fastbull") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(fastbullHtml);
        return;
      }
      if (req.url === "/fail") {
        res.writeHead(500, { "content-type": "text/plain" });
        res.end("upstream error");
        return;
      }
      if (req.url?.startsWith("/article/")) {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(articleHtml);
        return;
      }
      res.writeHead(404);
      res.end("not found");
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (addr && typeof addr !== "string") {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    sourcesFilePath = path.join(os.tmpdir(), `charterm-news-test-${process.pid}.json`);
    fs.writeFileSync(
      sourcesFilePath,
      JSON.stringify([
        {
          key: "mock_rss",
          name: "Mock RSS",
          url: `${baseUrl}/rss`,
          type: "rss",
          partition: "analysis",
          category: "fundamental",
          defaultSymbol: "XAUUSD",
        },
        {
          key: "mock_telegram",
          name: "Mock Telegram",
          url: `${baseUrl}/telegram`,
          type: "telegram",
          partition: "hot_news",
          category: "fundamental",
          defaultSymbol: "FOREX",
        },
        {
          key: "mock_fastbull",
          name: "Mock Fastbull",
          url: `${baseUrl}/fastbull`,
          type: "fastbull",
          partition: "hot_news",
          category: "fundamental",
          defaultSymbol: "FOREX",
        },
        {
          key: "mock_fail",
          name: "Mock Error Source",
          url: `${baseUrl}/fail`,
          type: "rss",
          partition: "analysis",
          category: "technical",
          defaultSymbol: "FOREX",
        },
      ]),
    );
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    try {
      fs.unlinkSync(sourcesFilePath);
    } catch {
      // ignore cleanup error
    }
  });

  it("prefers compiled charterm_news Rust binary when available and falls back cleanly when missing", () => {
    const cmds = resolveNewsScraperCommands();
    assert.ok(cmds.length >= 1);
    assert.equal(cmds[0]?.kind, "rust");
    assert.equal(fs.existsSync(cmds[0]!.cmd), true);

    const missingRootCmds = resolveNewsScraperCommands("/nonexistent/charterm-root-missing");
    assert.deepEqual(missingRootCmds, []);

    const prevForce = process.env.CHARTERM_NEWS_FORCE_PYTHON;
    process.env.CHARTERM_NEWS_FORCE_PYTHON = "1";
    try {
      const forcedCmds = resolveNewsScraperCommands();
      assert.equal(
        forcedCmds.some((c) => c.kind === "rust"),
        false,
      );
      assert.deepEqual(
        forcedCmds.map((c) => c.kind),
        ["pixi", "python"],
      );
    } finally {
      if (prevForce === undefined) delete process.env.CHARTERM_NEWS_FORCE_PYTHON;
      else process.env.CHARTERM_NEWS_FORCE_PYTHON = prevForce;
    }
  });

  it("executes charterm_news directly against mock HTTP feeds with enrichment, dedup, and filters", async () => {
    const cmds = resolveNewsScraperCommands();
    const rustBin = cmds.find((c) => c.kind === "rust")?.cmd;
    assert.ok(rustBin, "Rust charterm_news binary must be compiled");

    const { stdout } = await execFileAsync(
      rustBin,
      ["--sources-file", sourcesFilePath, "--limit", "10"],
      { timeout: 10_000 },
    );
    const parsed = JSON.parse(stdout) as WebAnalysisResult;
    assert.equal(parsed.activeSourcesCount, 3);
    assert.equal(parsed.failedSourcesCount, 1);
    // 5 raw items - 1 Jaccard duplicate on gold title = 4 unique articles
    assert.equal(parsed.totalArticles, 4);
    assert.ok(parsed.articles.some((a) => a.sourceKey === "mock_telegram" && a.url === "https://t.me/vnwallstreet/900"));
    assert.ok(parsed.articles.some((a) => a.sourceKey === "mock_fastbull" && a.symbol === "USDJPY"));

    const enrichedGold = parsed.articles.find((a) => a.url.endsWith("/article/1"));
    assert.ok(enrichedGold);
    assert.ok(enrichedGold!.snippet.includes("Spot gold climbed decisively"));

    const { stdout: kwStdout } = await execFileAsync(
      rustBin,
      ["--sources-file", sourcesFilePath, "--keyword", "fed pause", "--symbol", "XAUUSD"],
      { timeout: 10_000 },
    );
    const kwParsed = JSON.parse(kwStdout) as WebAnalysisResult;
    assert.equal(kwParsed.totalArticles, 1);
    assert.equal(kwParsed.articles[0]?.symbol, "XAUUSD");

    const { stdout: zeroLimitStdout } = await execFileAsync(
      rustBin,
      ["--sources-file", sourcesFilePath, "--partition", "hot_news", "--limit", "0", "--no-enrich"],
      { timeout: 10_000 },
    );
    const zeroParsed = JSON.parse(zeroLimitStdout) as WebAnalysisResult;
    assert.equal(zeroParsed.partitionFilter, "hot_news");
    assert.equal(zeroParsed.totalArticles, 0);
    assert.equal(zeroParsed.activeSourcesCount, 2);

    const { stdout: helpStdout } = await execFileAsync(rustBin, ["--help"], { timeout: 5_000 });
    assert.ok(helpStdout.includes("Usage: charterm_news"));
  });

  it("wires fetchWebAnalysis through native Rust binary and caches repeated queries", async () => {
    const prevEnv = process.env.CHARTERM_NEWS_SOURCES_FILE;
    process.env.CHARTERM_NEWS_SOURCES_FILE = sourcesFilePath;
    try {
      const first = await fetchWebAnalysis({
        bypassCache: true,
        sources: ["mock_rss", "mock_telegram", "mock_fastbull"],
        limit: 10,
      });
      assert.ok(!("error" in first));
      if ("error" in first) return;
      assert.equal(first.cached, false);
      assert.equal(first.activeSourcesCount, 3);
      assert.equal(first.failedSourcesCount, 0);
      assert.ok(first.totalArticles >= 3);

      const second = await fetchWebAnalysis({
        sources: ["mock_rss", "mock_telegram", "mock_fastbull"],
        limit: 10,
      });
      assert.ok(!("error" in second));
      if ("error" in second) return;
      assert.equal(second.cached, true);
      assert.equal(second.totalArticles, first.totalArticles);
    } finally {
      if (prevEnv === undefined) delete process.env.CHARTERM_NEWS_SOURCES_FILE;
      else process.env.CHARTERM_NEWS_SOURCES_FILE = prevEnv;
    }
  });
});
