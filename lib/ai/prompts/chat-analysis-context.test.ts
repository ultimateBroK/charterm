import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extractSymbolFromText, buildChatAnalysisContext } from "./chat-analysis-context";

describe("extractSymbolFromText", () => {
  it("resolves direct symbols and aliases", () => {
    assert.equal(extractSymbolFromText("/plan-forecast XAUUSD"), "XAUUSD");
    assert.equal(extractSymbolFromText("/pf EURUSD H1"), "EURUSD");
    assert.equal(extractSymbolFromText("Phân tích giá vàng hôm nay"), "XAUUSD");
    assert.equal(extractSymbolFromText("Cho xin nhận định BTC"), "BTCUSD");
  });

  it("returns null when no symbol is found", () => {
    assert.equal(extractSymbolFromText("Hello world"), null);
    assert.equal(extractSymbolFromText("/session"), null);
  });
});

describe("buildChatAnalysisContext", () => {
  it("returns empty string for standalone slash command requesting usage help", async () => {
    const res = await buildChatAnalysisContext({
      userText: "/plan-forecast",
      supportsTools: false,
    });
    assert.equal(res, "");
  });

  it("returns empty string when input is empty", async () => {
    const res = await buildChatAnalysisContext({
      userText: "",
      supportsTools: false,
    });
    assert.equal(res, "");
  });

  it("returns empty string immediately when supportsTools is true (prevents dual-execution & latency)", async () => {
    const start = performance.now();
    const res = await buildChatAnalysisContext({
      userText: "/plan XAUUSD",
      supportsTools: true,
    });
    const duration = performance.now() - start;
    assert.equal(res, "");
    assert.ok(duration < 50, `Expected instant return (<50ms), got ${duration}ms`);

    const resNews = await buildChatAnalysisContext({
      userText: "/plan-news EURUSD",
      supportsTools: true,
    });
    assert.equal(resNews, "");
  });
});
