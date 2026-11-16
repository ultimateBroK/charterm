import { afterEach, describe, expect, it } from "bun:test";
import { fetchMt5FromMcp } from "./mcp-client";
import { clearMcpSessionCache } from "./mcp-transport";
import { getOfflineBackoffMs } from "./background-worker";

describe("MT5 polling & backoff optimization", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearMcpSessionCache();
  });

  it("applies exponential offline backoff from 10s up to 60s max", () => {
    expect(getOfflineBackoffMs(0)).toBe(10_000);
    expect(getOfflineBackoffMs(2)).toBe(10_000);
    expect(getOfflineBackoffMs(3)).toBe(20_000);
    expect(getOfflineBackoffMs(6)).toBe(40_000);
    expect(getOfflineBackoffMs(9)).toBe(60_000);
    expect(getOfflineBackoffMs(30)).toBe(60_000);
  });

  it("omits get_trading_history_positions RPC when includeHistory is false", async () => {
    const calledTools: string[] = [];

    globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || "{}"));
      if (body.method === "initialize") {
        return new Response(JSON.stringify({ result: {} }), {
          headers: { "Mcp-Session-Id": "sess-opt" },
        });
      }
      if (body.method === "tools/call") {
        const name = String(body.params?.name || "");
        calledTools.push(name);
        if (name === "get_trading_account_info") {
          return new Response(
            JSON.stringify({
              result: {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify({
                      account: { login: 123, balance: 10000, equity: 10000, margin: 0, profit: 0 },
                    }),
                  },
                ],
              },
            }),
          );
        }
        if (name === "get_trading_open_positions") {
          return new Response(
            JSON.stringify({
              result: { content: [{ type: "text", text: JSON.stringify([]) }] },
            }),
          );
        }
        if (name === "get_trading_history_positions") {
          return new Response(
            JSON.stringify({
              result: { content: [{ type: "text", text: JSON.stringify([]) }] },
            }),
          );
        }
      }
      return new Response(JSON.stringify({ result: {} }));
    }) as typeof fetch;

    const lightRes = await fetchMt5FromMcp("http://127.0.0.1:22399/mcp", "", {
      includeHistory: false,
    });
    expect(lightRes.success).toBe(true);
    expect(lightRes.historyFetched).toBe(false);
    expect(calledTools).toEqual([
      "get_trading_account_info",
      "get_trading_open_positions",
    ]);

    calledTools.length = 0;
    const fullRes = await fetchMt5FromMcp("http://127.0.0.1:22399/mcp", "", {
      includeHistory: true,
    });
    expect(fullRes.success).toBe(true);
    expect(fullRes.historyFetched).toBe(true);
    expect(calledTools).toEqual([
      "get_trading_account_info",
      "get_trading_open_positions",
      "get_trading_history_positions",
    ]);
  });
});
