import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { test } from "bun:test";
import { evaluateJevSignal, evaluateJuliaSignal, queryJevApi } from "./jev-bridge";

const juliaModelPath = path.join(process.cwd(), "models", "julia-1", "model.safetensors");
const juliaBinName = process.platform === "win32" ? "charterm_julia.exe" : "charterm_julia";
const hasLocalJuliaArtifacts =
  existsSync(juliaModelPath) &&
  (existsSync(path.join(process.cwd(), "target", "release", juliaBinName)) ||
    existsSync(path.join(process.cwd(), "target", "debug", juliaBinName)));

describe("Decision AI Bridge (Julia 1 Local & Jev TypeSafe AI)", () => {
  it("gracefully falls back when TYPESAFE_API_KEY is not set for Jev provider", async () => {
    const originalProvider = process.env.DECISION_PROVIDER;
    const originalKey = process.env.TYPESAFE_API_KEY;
    process.env.DECISION_PROVIDER = "jev";
    delete process.env.TYPESAFE_API_KEY;

    try {
      const result = await evaluateJevSignal({
        symbol: "EURUSD",
        timeframe: "m15",
        stance: "buy",
        lastPrice: 1.0850,
      });

      assert.strictEqual(result.available, false);
      assert.strictEqual(result.decision, null);
      assert.strictEqual(result.reason, "TYPESAFE_API_KEY is not configured");
    } finally {
      if (originalKey) {
        process.env.TYPESAFE_API_KEY = originalKey;
      }
      if (originalProvider) {
        process.env.DECISION_PROVIDER = originalProvider;
      } else {
        delete process.env.DECISION_PROVIDER;
      }
    }
  });

  it("handles timeout or script errors without throwing uncaught exceptions", async () => {
    const originalProvider = process.env.DECISION_PROVIDER;
    const originalKey = process.env.TYPESAFE_API_KEY;
    process.env.DECISION_PROVIDER = "jev";
    process.env.TYPESAFE_API_KEY = "dummy-test-key";

    try {
      // Very short timeout (1ms) to test timeout handling
      const result = await evaluateJevSignal(
        {
          symbol: "BTCUSDT",
          timeframe: "15m",
          stance: "sell",
          lastPrice: 65000,
        },
        1,
      );

      assert.strictEqual(result.available, false);
      assert.strictEqual(result.decision, null);
      assert.ok(
        result.reason?.includes("timed out") ||
          result.reason?.includes("exited") ||
          result.reason?.includes("Jev API"),
      );
    } finally {
      if (originalKey === undefined) delete process.env.TYPESAFE_API_KEY;
      else process.env.TYPESAFE_API_KEY = originalKey;
      if (originalProvider === undefined) delete process.env.DECISION_PROVIDER;
      else process.env.DECISION_PROVIDER = originalProvider;
    }
  });
  it("returns disabled fast when ENABLE_LOCAL_JULIA_INFERENCE is not set", async () => {
    const originalEnable = process.env.ENABLE_LOCAL_JULIA_INFERENCE;
    delete process.env.ENABLE_LOCAL_JULIA_INFERENCE;
    try {
      const result = await evaluateJuliaSignal({
        symbol: "XAUUSD",
        timeframe: "m15",
        stance: "buy",
        lastPrice: 2685.5,
      });
      assert.strictEqual(result.available, false);
      assert.ok(result.reason?.includes("disabled"));
    } finally {
      if (originalEnable) {
        process.env.ENABLE_LOCAL_JULIA_INFERENCE = originalEnable;
      }
    }
  });

  test.skipIf(!hasLocalJuliaArtifacts)(
    "executes local Julia 1 decision model successfully without any API key when enabled",
    { timeout: 30000 },
    async () => {
    const originalProvider = process.env.DECISION_PROVIDER;
    const originalEnable = process.env.ENABLE_LOCAL_JULIA_INFERENCE;
    process.env.DECISION_PROVIDER = "julia";
    process.env.ENABLE_LOCAL_JULIA_INFERENCE = "true";

    try {
      const result = await evaluateJuliaSignal(
        {
          symbol: "XAUUSD",
          timeframe: "m15",
          stance: "buy",
          lastPrice: 2685.5,
          confluenceScore: 78,
        },
        25000,
      );

      assert.strictEqual(result.available, true);
      assert.strictEqual(typeof result.decision, "boolean");
      assert.strictEqual(typeof result.winProbability, "number");
      assert.strictEqual(typeof result.regime, "string");
      assert.strictEqual(typeof result.qualityScore, "number");
      assert.strictEqual(result.model, "Julia-1-144M-Local");
    } finally {
      if (originalEnable) {
        process.env.ENABLE_LOCAL_JULIA_INFERENCE = originalEnable;
      } else {
        delete process.env.ENABLE_LOCAL_JULIA_INFERENCE;
      }
      if (originalProvider) {
        process.env.DECISION_PROVIDER = originalProvider;
      } else {
        delete process.env.DECISION_PROVIDER;
      }
    }
  });

  it("queryJevApi sends TypeSafe /v1/systemone payload and maps answers cleanly", async () => {
    let seenAuth = "";
    let seenPath = "";
    let seenBody: any = null;
    const mockFetch = (async (url: string | URL, init?: RequestInit) => {
      seenPath = new URL(String(url)).pathname;
      const headers = new Headers(init?.headers);
      seenAuth = headers.get("authorization") ?? "";
      seenBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response(
        JSON.stringify({
          model: "jev-latest",
          usage: { input_tokens: 10, output_tokens: 5 },
          answers: {
            should_dispatch: { type: "noul", noul: 0.78 },
            regime: { type: "choice", choice: "TRENDING", confidence: 0.91 },
            quality_score: { type: "score", score: 3.2 },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const res = await queryJevApi(
      { symbol: "XAUUSD", timeframe: "m15", stance: "buy", lastPrice: 2650 },
      "test-secret-key",
      2000,
      "https://api.typesafe.ai/",
      mockFetch,
    );

    assert.strictEqual(seenPath, "/v1/systemone");
    assert.strictEqual(seenAuth, "Bearer test-secret-key");
    assert.strictEqual(seenBody.state.symbol, "XAUUSD");
    assert.strictEqual(res.available, true);
    assert.strictEqual(res.decision, true);
    assert.strictEqual(res.winProbability, 0.78);
    assert.strictEqual(res.regime, "TRENDING");
    assert.strictEqual(res.regimeConfidence, 0.91);
    assert.strictEqual(res.qualityScore, 80);
    assert.strictEqual(res.model, "jev-latest");
  });

  it("queryJevApi returns available=false on HTTP error status or malformed JSON without throwing", async () => {
    const mockFetch500 = (async () =>
      new Response("upstream error", { status: 500 })) as unknown as typeof fetch;

    const res = await queryJevApi(
      { symbol: "EURUSD", timeframe: "m15", stance: "sell", lastPrice: 1.08 },
      "test-key",
      2000,
      "https://api.typesafe.ai",
      mockFetch500,
    );
    assert.strictEqual(res.available, false);
    assert.strictEqual(res.decision, null);
    assert.ok(res.reason?.includes("500"));

    const mockFetchBadJson = (async () =>
      new Response("{invalid-json", { status: 200 })) as unknown as typeof fetch;
    const badRes = await queryJevApi(
      { symbol: "EURUSD", timeframe: "m15", stance: "sell", lastPrice: 1.08 },
      "test-key",
      2000,
      "https://api.typesafe.ai",
      mockFetchBadJson,
    );
    assert.strictEqual(badRes.available, false);
    assert.strictEqual(badRes.decision, null);
    assert.ok(badRes.reason?.includes("Jev API call error"));
  });

  it("queryJevApi aborts via AbortController when timeoutMs expires", async () => {
    const slowFetch = ((_url: string | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      })) as unknown as typeof fetch;

    const res = await queryJevApi(
      { symbol: "XAUUSD", timeframe: "m15", stance: "buy", lastPrice: 2650 },
      "test-key",
      15,
      "https://api.typesafe.ai",
      slowFetch,
    );
    assert.strictEqual(res.available, false);
    assert.strictEqual(res.decision, null);
    assert.strictEqual(res.reason, "Execution timed out (>15ms)");
  });

  it("calls live Jev API successfully when valid key is provided", async () => {
    if (!process.env.TYPESAFE_API_KEY) {
      return; // Skip if no key
    }

    process.env.DECISION_PROVIDER = "jev";
    try {
      const result = await evaluateJevSignal(
        {
          symbol: "XAUUSD",
          timeframe: "m15",
          stance: "buy",
          lastPrice: 2685.5,
          confluenceScore: 78,
        },
        8000,
      );

      assert.strictEqual(result.available, true);
      assert.strictEqual(typeof result.winProbability, "number");
      assert.strictEqual(typeof result.regime, "string");
      assert.strictEqual(typeof result.qualityScore, "number");
    } finally {
      delete process.env.DECISION_PROVIDER;
    }
  });
});
