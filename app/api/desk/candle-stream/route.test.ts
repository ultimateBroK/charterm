import { describe, expect, it } from "bun:test";
import { GET } from "./route";
import { getMarketFeedHub } from "@/lib/forex/market-feed-hub";

describe("GET /api/desk/candle-stream", () => {
  it("returns SSE stream response with appropriate headers and dispatches candle events", async () => {
    const hub = getMarketFeedHub();
    const abortController = new AbortController();

    const req = new Request("http://localhost:3000/api/desk/candle-stream?symbol=EURUSD&timeframe=m1", {
      signal: abortController.signal,
    });

    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/event-stream");
    expect(res.headers.get("Cache-Control")).toContain("no-cache");

    const reader = res.body?.getReader();
    expect(reader).toBeDefined();

    // Push candle into hub
    hub.handleIncomingM1Bar("EURUSD", {
      time: 1700000000,
      open: 1.08,
      high: 1.085,
      low: 1.079,
      close: 1.084,
      volume: 45,
      source: "mt5",
    });

    const decoder = new TextDecoder();
    const { value } = await reader!.read();
    const chunk = decoder.decode(value);

    expect(chunk).toContain("data: ");
    const jsonStr = chunk.replace(/^data:\s*/, "").trim();
    const parsed = JSON.parse(jsonStr);

    expect(parsed.symbol).toBe("EURUSD");
    expect(parsed.close).toBe(1.084);
    expect(parsed.source).toBe("mt5");

    // Abort client connection and verify cleanup
    abortController.abort();
  });
});
