import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import { getClientId } from "./client-id";
import {
  clearDirtyStorageKeysForTest,
  createSqliteApiStorage,
  hasPendingStorageSync,
} from "./sqlite-storage";

// ── env plumbing ───────────────────────────────────────────────
type Globals = typeof globalThis & {
  window?: unknown;
  localStorage?: Storage;
  fetch?: typeof fetch;
};

const realFetch = globalThis.fetch;

function makeLocalStorage(): Storage & { _map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    _map: map,
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => void map.delete(k),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
  } as Storage & { _map: Map<string, string> };
}

function installBrowser(): Storage & { _map: Map<string, string> } {
  const g = globalThis as Globals;
  const ls = makeLocalStorage();
  g.window = {};
  g.localStorage = ls;
  return ls;
}

function clearBrowser() {
  const g = globalThis as Globals;
  delete g.window;
  delete g.localStorage;
}

type FetchCall = { url: string; init?: RequestInit };
function stubFetch(handler: (url: string, init?: RequestInit) => Response): FetchCall[] {
  const calls: FetchCall[] = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : String(input);
    calls.push({ url, init });
    return Promise.resolve(handler(url, init));
  }) as typeof fetch;
  return calls;
}

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, status: ok ? 200 : 500, json: async () => body } as unknown as Response;
}

let ls: Storage & { _map: Map<string, string> };
beforeEach(() => {
  ls = installBrowser();
  clearDirtyStorageKeysForTest();
});
afterEach(() => {
  clearBrowser();
  globalThis.fetch = realFetch;
});

// ── client-id.ts ───────────────────────────────────────────────
test("getClientId returns 'server' with no window", () => {
  clearBrowser();
  assert.equal(getClientId(), "server");
});

test("getClientId generates then reuses a stored id", () => {
  const first = getClientId();
  assert.ok(first.startsWith("client_"));
  const second = getClientId();
  assert.equal(second, first);
  // persisted to localStorage under the expected key
  assert.equal(ls.getItem("charterm:client-id"), first);
});

test("getClientId migrates legacy chat-lab:client-id", () => {
  ls.setItem("chat-lab:client-id", "client_legacy_123");
  const got = getClientId();
  assert.equal(got, "client_legacy_123");
  assert.equal(ls.getItem("charterm:client-id"), "client_legacy_123");
});

test("getClientId returns a fallback when localStorage throws", () => {
  (globalThis as Globals).localStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
    removeItem() {},
    clear() {},
    key: () => null,
    length: 0,
  } as unknown as Storage;
  assert.equal(getClientId(), "default_client");
});

// ── sqlite-storage.ts ──────────────────────────────────────────
test("getItem returns server value and caches it locally", async () => {
  const calls = stubFetch(() => jsonResponse({ value: "server-val" }));
  const store = createSqliteApiStorage();
  const got = await store.getItem("k-server");
  assert.equal(got, "server-val");
  assert.equal(ls.getItem("charterm-fallback:k-server"), "server-val");
  // request is scoped by client id header
  assert.ok(calls[0].url.includes("k-server"));
  const headers = calls[0].init?.headers as Record<string, string>;
  assert.ok(headers["X-Client-ID"]);
});

test("getItem purges local cache when server returns null", async () => {
  ls.setItem("charterm-fallback:k-null", "stale");
  ls.setItem("chat-lab-fallback:k-null", "stale-legacy");
  stubFetch(() => jsonResponse({ value: null }));
  const store = createSqliteApiStorage();
  const got = await store.getItem("k-null");
  assert.equal(got, null);
  assert.equal(ls.getItem("charterm-fallback:k-null"), null);
  assert.equal(ls.getItem("chat-lab-fallback:k-null"), null);
});

test("getItem falls back to localStorage when the network fails", async () => {
  ls.setItem("charterm-fallback:k-net", "cached-local");
  stubFetch(() => {
    throw new Error("offline");
  });
  const store = createSqliteApiStorage();
  const got = await store.getItem("k-net");
  assert.equal(got, "cached-local");
});

test("getItem migrates legacy chat-lab-fallback prefix when offline", async () => {
  ls.setItem("chat-lab-fallback:k-legacy-net", "cached-legacy");
  stubFetch(() => {
    throw new Error("offline");
  });
  const store = createSqliteApiStorage();
  const got = await store.getItem("k-legacy-net");
  assert.equal(got, "cached-legacy");
  assert.equal(ls.getItem("charterm-fallback:k-legacy-net"), "cached-legacy");
});

test("setItem writes local cache and PUTs to the server", async () => {
  const calls = stubFetch(() => jsonResponse({ ok: true }));
  const store = createSqliteApiStorage();
  await store.setItem("k-set", "payload");
  assert.equal(ls.getItem("charterm-fallback:k-set"), "payload");
  const put = calls.find((c) => c.init?.method === "PUT");
  assert.ok(put, "expected a PUT request");
  const body = JSON.parse(String(put!.init?.body));
  assert.deepEqual(body, { key: "k-set", value: "payload" });
});

test("setItem still caches locally when the server PUT fails", async () => {
  stubFetch(() => {
    throw new Error("offline");
  });
  const store = createSqliteApiStorage();
  await store.setItem("k-set-offline", "kept");
  assert.equal(ls.getItem("charterm-fallback:k-set-offline"), "kept");
});

test("removeItem clears local cache and DELETEs on the server", async () => {
  ls.setItem("charterm-fallback:k-del", "bye");
  ls.setItem("chat-lab-fallback:k-del", "bye-legacy");
  const calls = stubFetch(() => jsonResponse({ ok: true }));
  const store = createSqliteApiStorage();
  await store.removeItem("k-del");
  assert.equal(ls.getItem("charterm-fallback:k-del"), null);
  assert.equal(ls.getItem("chat-lab-fallback:k-del"), null);
  const del = calls.find((c) => c.init?.method === "DELETE");
  assert.ok(del, "expected a DELETE request");
  assert.ok(del!.url.includes("k-del"));
});

test("setItem keeps dirty key on HTTP 500 so getItem null will not wipe unsynced data", async () => {
  let mode: "put-fail" | "get-null" | "put-ok" = "put-fail";
  stubFetch((_url, init) => {
    if (init?.method === "PUT") {
      return mode === "put-fail"
        ? jsonResponse({ error: "db locked" }, false)
        : jsonResponse({ ok: true });
    }
    return jsonResponse({ value: null });
  });
  const store = createSqliteApiStorage();
  await store.setItem("k-dirty", "local-draft");
  assert.equal(hasPendingStorageSync("k-dirty"), true);
  assert.equal(ls.getItem("charterm-fallback:k-dirty"), "local-draft");

  mode = "get-null";
  const got = await store.getItem("k-dirty");
  assert.equal(got, "local-draft");
  assert.equal(ls.getItem("charterm-fallback:k-dirty"), "local-draft");

  mode = "put-ok";
  await store.setItem("k-dirty", "synced-draft");
  assert.equal(hasPendingStorageSync("k-dirty"), false);
});

test("respects a custom fallback prefix", async () => {
  stubFetch(() => jsonResponse({ ok: true }));
  const store = createSqliteApiStorage("custom-prefix:");
  await store.setItem("pk", "pv");
  assert.equal(ls.getItem("custom-prefix:pk"), "pv");
});
