import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import {
  DEFAULT_LAB_SETTINGS,
  LAB_SETTINGS_KEY,
  fetchServerDataSource,
  loadLabSettings,
  persistDataSourceToServer,
  saveLabSettings,
  type LabSettings,
} from "./lab-settings";

type Globals = typeof globalThis & {
  window?: unknown;
  localStorage?: Storage;
  navigator?: { language?: string };
};

const realFetch = globalThis.fetch;

function makeLocalStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => void map.delete(k),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
  } as Storage;
}

function defineGlobal(name: string, value: unknown) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

function installBrowser(): Storage {
  const ls = makeLocalStorage();
  defineGlobal("window", {});
  defineGlobal("localStorage", ls);
  defineGlobal("navigator", { language: "en-US" });
  return ls;
}

function clearBrowser() {
  const g = globalThis as Globals;
  delete g.window;
  delete g.localStorage;
  delete g.navigator;
}

let ls: Storage;
beforeEach(() => {
  ls = installBrowser();
});
afterEach(() => {
  clearBrowser();
  globalThis.fetch = realFetch;
});

test("loadLabSettings returns defaults on the server", () => {
  clearBrowser();
  assert.deepEqual(loadLabSettings(), DEFAULT_LAB_SETTINGS);
});

test("loadLabSettings returns sane defaults when nothing is stored", () => {
  const s = loadLabSettings();
  assert.equal(s.thinking, DEFAULT_LAB_SETTINGS.thinking);
  assert.equal(s.dataSource, DEFAULT_LAB_SETTINGS.dataSource);
  assert.equal(s.provider, DEFAULT_LAB_SETTINGS.provider);
  assert.deepEqual(s.apiKeys, {});
});

test("loadLabSettings merges a stored partial payload", () => {
  ls.setItem(
    LAB_SETTINGS_KEY,
    JSON.stringify({
      thinking: false,
      locale: "en",
      dataSource: "gate",
      provider: "openai",
      modelId: "gpt-4o",
      customEndpoint: "https://example.test",
    }),
  );
  ls.setItem("chat-lab:api-keys", JSON.stringify({ openai: "sk-test" }));

  const s = loadLabSettings();
  assert.equal(s.thinking, false);
  assert.equal(s.locale, "en");
  assert.equal(s.dataSource, "gate");
  assert.equal(s.provider, "openai");
  assert.equal(s.modelId, "gpt-4o");
  assert.equal(s.customEndpoint, "https://example.test");
  assert.deepEqual(s.apiKeys, { openai: "sk-test" });
});

test("loadLabSettings ignores malformed JSON", () => {
  ls.setItem(LAB_SETTINGS_KEY, "{not json");
  const s = loadLabSettings();
  assert.equal(s.provider, DEFAULT_LAB_SETTINGS.provider);
});

test("loadLabSettings resets modelId if it does not belong to selected preset provider", () => {
  ls.setItem(
    LAB_SETTINGS_KEY,
    JSON.stringify({
      provider: "deepseek",
      modelId: "qwen3.8-max",
    }),
  );
  const s = loadLabSettings();
  assert.equal(s.provider, "deepseek");
  assert.equal(s.modelId, "deepseek-v4-pro");
});

test("saveLabSettings persists settings and separates api keys", () => {
  const settings: LabSettings = {
    thinking: false,
    locale: "en",
    dataSource: "gate",
    provider: "anthropic",
    modelId: "claude-sonnet-5-20250630",
    customEndpoint: "",
    apiKeys: { anthropic: "sk-a" },
  };
  saveLabSettings(settings);

  const stored = JSON.parse(ls.getItem(LAB_SETTINGS_KEY)!);
  // api keys are stored separately, not in the main blob
  assert.equal(stored.apiKeys, undefined);
  assert.equal(stored.provider, "anthropic");
  assert.deepEqual(JSON.parse(ls.getItem("chat-lab:api-keys")!), { anthropic: "sk-a" });
  // locale is persisted for first-paint detection
  assert.equal(ls.getItem("chat-lab:locale"), "en");
});

test("save then load round-trips the settings", () => {
  const settings: LabSettings = {
    thinking: true,
    locale: "vi",
    dataSource: "gate",
    provider: "google",
    modelId: "gemini-3.6-flash",
    customEndpoint: "https://c",
    apiKeys: { google: "g-key" },
  };
  saveLabSettings(settings);
  assert.deepEqual(loadLabSettings(), settings);
});

test("persistDataSourceToServer PUTs and resolves on ok", async () => {
  const calls: RequestInit[] = [];
  globalThis.fetch = ((_url: RequestInfo | URL, init?: RequestInit) => {
    calls.push(init!);
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ dataSource: "gate" }) } as Response);
  }) as typeof fetch;
  await persistDataSourceToServer("gate");
  assert.equal(calls[0].method, "PUT");
  assert.deepEqual(JSON.parse(String(calls[0].body)), { dataSource: "gate" });
});

test("persistDataSourceToServer throws on a non-ok response", async () => {
  globalThis.fetch = (() =>
    Promise.resolve({
      ok: false,
      status: 400,
      json: async () => ({ error: "bad source" }),
    } as Response)) as typeof fetch;
  await assert.rejects(() => persistDataSourceToServer("gate"), /bad source/);
});

test("fetchServerDataSource returns the server value when valid", async () => {
  globalThis.fetch = (() =>
    Promise.resolve({ ok: true, status: 200, json: async () => ({ dataSource: "gate" }) } as Response)) as typeof fetch;
  assert.equal(await fetchServerDataSource(), "gate");
});

test("fetchServerDataSource falls back to default on error or bad body", async () => {
  globalThis.fetch = (() => Promise.reject(new Error("offline"))) as typeof fetch;
  assert.equal(await fetchServerDataSource(), DEFAULT_LAB_SETTINGS.dataSource);

  globalThis.fetch = (() =>
    Promise.resolve({ ok: false, status: 500, json: async () => ({}) } as Response)) as typeof fetch;
  assert.equal(await fetchServerDataSource(), DEFAULT_LAB_SETTINGS.dataSource);
});
