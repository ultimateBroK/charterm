import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateJevSignal, evaluateJuliaSignal } from "./jev-bridge";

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
      assert.ok(result.reason?.includes("timed out") || result.reason?.includes("exited"));
    } finally {
      delete process.env.TYPESAFE_API_KEY;
      delete process.env.DECISION_PROVIDER;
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

  it("executes local Julia 1 decision model successfully without any API key when enabled", { timeout: 30000 }, async () => {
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
        12000,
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
