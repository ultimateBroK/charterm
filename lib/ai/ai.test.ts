import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  DEEPSEEK_MODEL,
  DEFAULT_REASONING_EFFORT,
  getChatModel,
  getDeepSeekProviderOptions,
  getModel,
  getProviderOptions,
  getReasoningEffort,
  type ReasoningEffort,
} from "./model";
import {
  PROVIDERS,
  PROVIDER_IDS,
  clearApiKeys,
  deleteApiKey,
  fetchProviderModels,
  getModelContextWindow,
  getProvider,
  isModelVisionCapable,
  loadApiKeys,
  saveApiKeys,
  type ProviderId,
} from "./providers";
import {
  KILLZONES,
  MAX_TOOL_STEPS,
  SYSTEM_CORE,
  SYSTEM_FORMATTING,
  SYSTEM_PROMPT,
  SYSTEM_STRUCTURE,
  SYSTEM_TRADING,
  TOOLS,
} from "./prompts";
import {
  SECTION_DIVIDER,
  killzoneLines,
  MT5_DST_TABLE,
} from "./prompts/constants";

// ── model.ts ─────────────────────────────────────────────────────

describe("getModel", () => {
  const cases: Array<[ProviderId, string]> = [
    ["deepseek", "deepseek-flash"],
    ["lmstudio", "local-model"],
  ];

  for (const [providerId, modelId] of cases) {
    it(`builds a model for ${providerId}`, () => {
      const model = getModel(providerId, modelId, "test-key");
      assert.ok(model);
    });

    it(`builds a model for ${providerId} with empty model id (uses default)`, () => {
      const model = getModel(providerId, "", "");
      assert.ok(model);
    });
  }

  it("throws for an unknown provider", () => {
    assert.throws(
      () => getModel("nope" as ProviderId, "m", "k"),
      /Unknown provider: nope/,
    );
  });
});

describe("legacy model helpers", () => {
  it("exposes a DeepSeek chat model and default model id", () => {
    assert.equal(typeof DEEPSEEK_MODEL, "string");
    assert.ok(getChatModel());
  });
});

describe("getReasoningEffort", () => {
  it("normalizes and maps overrides per DeepSeek thinking mode spec", () => {
    assert.equal(getReasoningEffort("minimal"), "low");
    assert.equal(getReasoningEffort("low"), "low");
    assert.equal(getReasoningEffort("medium"), "high");
    assert.equal(getReasoningEffort("  HIGH  "), "high");
    assert.equal(getReasoningEffort("xhigh"), "high");
    assert.equal(getReasoningEffort("max"), "max");
    assert.equal(getReasoningEffort("ultra"), "max");
  });

  it("falls back to the default for an invalid override", () => {
    assert.equal(getReasoningEffort("bogus"), DEFAULT_REASONING_EFFORT);
  });

  it("returns a canonical effort when no override is given", () => {
    const valid: ReasoningEffort[] = ["low", "high", "max"];
    assert.ok(valid.includes(getReasoningEffort()));
  });
});

describe("getDeepSeekProviderOptions", () => {
  it("enables thinking with reasoning effort when requested", () => {
    const opts = getDeepSeekProviderOptions(true) as {
      deepseek: { thinking: { type: string }; reasoningEffort?: string };
    };
    assert.equal(opts.deepseek.thinking.type, "enabled");
    assert.ok(opts.deepseek.reasoningEffort);
  });

  it("disables thinking and omits reasoning effort when off", () => {
    const opts = getDeepSeekProviderOptions(false) as {
      deepseek: { thinking: { type: string }; reasoningEffort?: string };
    };
    assert.equal(opts.deepseek.thinking.type, "disabled");
    assert.equal(opts.deepseek.reasoningEffort, undefined);
  });
});

describe("getProviderOptions", () => {
  it("returns DeepSeek thinking options when thinking is enabled", () => {
    const opts = getProviderOptions("deepseek", true) as {
      deepseek: { thinking: { type: string }; reasoningEffort: string };
    };
    assert.equal(opts.deepseek.thinking.type, "enabled");
    assert.ok(opts.deepseek.reasoningEffort);
  });

  it("returns disabled thinking options for DeepSeek when thinking is disabled", () => {
    const opts = getProviderOptions("deepseek", false) as {
      deepseek: { thinking: { type: string }; reasoningEffort?: string };
    };
    assert.equal(opts.deepseek.thinking.type, "disabled");
    assert.equal(opts.deepseek.reasoningEffort, undefined);
  });
});

// ── providers.ts ─────────────────────────────────────────────────

describe("provider registry", () => {
  it("exposes all provider ids consistently", () => {
    assert.deepEqual(new Set(PROVIDER_IDS), new Set(Object.keys(PROVIDERS)));
    assert.equal(PROVIDER_IDS.length, 2);
  });

  it("looks up a provider by id", () => {
    assert.equal(getProvider("deepseek")?.name, "DeepSeek");
    assert.equal(getProvider("lmstudio")?.name, "LM Studio");
  });

  it("returns undefined for an unknown provider id", () => {
    assert.equal(getProvider("mystery"), undefined);
  });

  it("reports vision capability and context window accurately", () => {
    assert.equal(isModelVisionCapable("deepseek", "deepseek-flash"), true);
    assert.equal(isModelVisionCapable("deepseek", "deepseek-chat"), false);
    assert.equal(isModelVisionCapable("lmstudio", "qwen2.5-vl-7b"), true);
    assert.equal(isModelVisionCapable("lmstudio", "llama-3-8b"), false);
    assert.equal(getModelContextWindow("deepseek", "deepseek-flash"), 1_000_000);
    assert.equal(getModelContextWindow("lmstudio", "local-model"), 32_768);
  });
});

describe("fetchProviderModels", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("returns the curated list when the provider has no models endpoint", async () => {
    const models = await fetchProviderModels("deepseek", "key");
    assert.deepEqual(models, PROVIDERS.deepseek.models);
  });

  it("fetches models without api key for lmstudio local provider", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          data: [{ id: "loaded-llama-3" }, { id: "text-embedding-3" }],
        }),
        { status: 200 },
      )) as typeof fetch;

    const models = await fetchProviderModels("lmstudio", "");
    assert.deepEqual(models, [
      { id: "loaded-llama-3", name: "loaded-llama-3", reasoning: false, tools: true },
    ]);
  });

  it("fetches and filters chat models, excluding embeddings/audio", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          data: [
            { id: "my-custom-model" },
            { id: "text-embedding-3-large" },
            { id: "whisper-1" },
            { id: "dall-e-3" },
            { id: "local-qwen-7b" },
          ],
        }),
        { status: 200 },
      )) as typeof fetch;

    const models = await fetchProviderModels("lmstudio", "");
    const ids = models.map((m) => m.id);
    assert.ok(ids.includes("my-custom-model"));
    assert.ok(ids.includes("local-qwen-7b"));
    assert.ok(!ids.some((id) => id.includes("embedding")));
    assert.ok(!ids.includes("whisper-1"));
  });

  it("falls back to curated list when the response is not ok", async () => {
    globalThis.fetch = (async () =>
      new Response("", { status: 500 })) as typeof fetch;
    const models = await fetchProviderModels("lmstudio", "");
    assert.deepEqual(models, PROVIDERS.lmstudio.models);
  });

  it("falls back to curated list when data.data is not an array", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ data: null }), { status: 200 })) as typeof fetch;
    const models = await fetchProviderModels("lmstudio", "");
    assert.deepEqual(models, PROVIDERS.lmstudio.models);
  });

  it("falls back to curated list when all models are filtered out", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ data: [{ id: "text-embedding-3" }, { id: "whisper-1" }] }),
        { status: 200 },
      )) as typeof fetch;
    const models = await fetchProviderModels("lmstudio", "");
    assert.deepEqual(models, PROVIDERS.lmstudio.models);
  });

  it("falls back to curated list when fetch throws", async () => {
    globalThis.fetch = (async () => {
      throw new Error("network down");
    }) as typeof fetch;
    const models = await fetchProviderModels("lmstudio", "");
    assert.deepEqual(models, PROVIDERS.lmstudio.models);
  });
});

describe("api key storage helpers", () => {
  const hadWindow = "window" in globalThis;
  const hadLocalStorage = "localStorage" in globalThis;

  function installLocalStorage() {
    const store = new Map<string, string>();
    const ls = {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    };
    (globalThis as Record<string, unknown>).window = { localStorage: ls };
    (globalThis as Record<string, unknown>).localStorage = ls;
    return store;
  }

  function cleanup() {
    if (!hadWindow) delete (globalThis as Record<string, unknown>).window;
    if (!hadLocalStorage) delete (globalThis as Record<string, unknown>).localStorage;
  }

  afterEach(cleanup);

  it("returns an empty object on the server (no window)", () => {
    cleanup();
    assert.deepEqual(loadApiKeys(), {});
  });

  it("round-trips keys through localStorage", () => {
    installLocalStorage();
    saveApiKeys({ openai: "sk-1", deepseek: "sk-2" });
    assert.deepEqual(loadApiKeys(), { openai: "sk-1", deepseek: "sk-2" });
    clearApiKeys();
  });

  it("returns an empty object when stored value is missing", () => {
    installLocalStorage();
    assert.deepEqual(loadApiKeys(), {});
  });

  it("returns an empty object when stored JSON is corrupt", () => {
    const store = installLocalStorage();
    store.set("charterm:api-keys", "{not json");
    assert.deepEqual(loadApiKeys(), {});
  });

  it("reads and merges legacy chat-lab:api-keys transparently", () => {
    const store = installLocalStorage();
    store.set("chat-lab:api-keys", JSON.stringify({ deepseek: "sk-legacy" }));
    assert.deepEqual(loadApiKeys(), { deepseek: "sk-legacy" });
    saveApiKeys({ qwen: "sk-qwen" });
    assert.deepEqual(JSON.parse(store.get("charterm:api-keys")!), {
      deepseek: "sk-legacy",
      qwen: "sk-qwen",
    });
    clearApiKeys();
    assert.equal(store.get("chat-lab:api-keys"), undefined);
  });

  it("clears stored keys", () => {
    installLocalStorage();
    saveApiKeys({ openai: "sk-1" });
    clearApiKeys();
    assert.deepEqual(loadApiKeys(), {});
  });

  it("merges multiple provider keys without deleting existing ones", () => {
    installLocalStorage();
    saveApiKeys({ deepseek: "sk-ds" });
    assert.deepEqual(loadApiKeys(), { deepseek: "sk-ds" });
    saveApiKeys({ qwen: "sk-qwen" });
    assert.deepEqual(loadApiKeys(), { deepseek: "sk-ds", qwen: "sk-qwen" });
    deleteApiKey("deepseek");
    assert.deepEqual(loadApiKeys(), { qwen: "sk-qwen" });
    clearApiKeys();
  });

  it("saveApiKeys/clearApiKeys swallow errors when localStorage is absent", () => {
    cleanup();
    assert.doesNotThrow(() => saveApiKeys({ openai: "x" }));
    assert.doesNotThrow(() => clearApiKeys());
    assert.doesNotThrow(() => deleteApiKey("openai"));
  });

  it("deleteApiKey and clearApiKeys also purge embedded apiKeys in settings entries", () => {
    const store = installLocalStorage();
    store.set("charterm:settings", JSON.stringify({ provider: "deepseek", apiKeys: { deepseek: "sk-old" } }));
    store.set("chat-lab:settings", JSON.stringify({ provider: "deepseek", apiKeys: { deepseek: "sk-legacy" } }));
    assert.equal(loadApiKeys().deepseek, "sk-old");

    deleteApiKey("deepseek");
    assert.equal(loadApiKeys().deepseek, undefined);

    store.set("charterm:settings", JSON.stringify({ provider: "deepseek", apiKeys: { deepseek: "sk-old2" } }));
    clearApiKeys();
    assert.equal(loadApiKeys().deepseek, undefined);
  });
});

// ── prompts ──────────────────────────────────────────────────────

describe("prompt constants", () => {
  it("exposes the tool id registry and step limit", () => {
    assert.equal(TOOLS.marketAnalyze, "market_analyze");
    assert.equal(TOOLS.proprAccount, "propr_account");
    assert.equal(MAX_TOOL_STEPS, 8);
  });

  it("renders killzone lines for every killzone", () => {
    assert.equal(KILLZONES.length, 8);
    for (const kz of KILLZONES) {
      assert.ok(killzoneLines.includes(kz.label));
    }
  });

  it("exposes the MT5 DST table and a section divider", () => {
    assert.ok(MT5_DST_TABLE.includes("Offset MT5"));
    assert.ok(SECTION_DIVIDER.length > 0);
  });
});

describe("composed system prompt", () => {
  it("each section is a non-empty string", () => {
    for (const section of [
      SYSTEM_CORE,
      SYSTEM_TRADING,
      SYSTEM_FORMATTING,
      SYSTEM_STRUCTURE,
    ]) {
      assert.equal(typeof section, "string");
      assert.ok(section.length > 0);
    }
  });

  it("concatenates every section separated by the divider", () => {
    assert.ok(SYSTEM_PROMPT.includes(SYSTEM_CORE));
    assert.ok(SYSTEM_PROMPT.includes(SYSTEM_TRADING));
    assert.ok(SYSTEM_PROMPT.includes(SYSTEM_FORMATTING));
    assert.ok(SYSTEM_PROMPT.includes(SYSTEM_STRUCTURE));
    assert.ok(SYSTEM_PROMPT.includes(SECTION_DIVIDER));
    // core comes before structure in the composed order
    assert.ok(
      SYSTEM_PROMPT.indexOf(SYSTEM_CORE) < SYSTEM_PROMPT.indexOf(SYSTEM_STRUCTURE),
    );
  });
});
