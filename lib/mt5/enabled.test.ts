import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import {
  clearMt5PausedForPropr,
  isMt5Enabled,
  isMt5PausedForPropr,
  resetMt5EnabledForTest,
  setMt5Enabled,
  syncMt5ForTrackingMode,
} from "./enabled";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe("syncMt5ForTrackingMode", () => {
  const origWindow = globalThis.window;
  const origFetch = globalThis.fetch;
  let calls: Array<{ url: string; body: Record<string, unknown> }> = [];

  beforeEach(() => {
    calls = [];
    const localStorage = createMemoryStorage();
    globalThis.window = { localStorage } as unknown as Window & typeof globalThis;
    globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      calls.push({ url: String(url), body });
      return new Response(JSON.stringify({ ok: true, enabled: body.enabled }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof fetch;
    resetMt5EnabledForTest();
  });

  afterEach(() => {
    globalThis.window = origWindow;
    globalThis.fetch = origFetch;
  });

  it("pauses MT5 when switching to propr and resumes when switching back to mt5/auto", async () => {
    setMt5Enabled(true);

    const paused = await syncMt5ForTrackingMode("propr");
    expect(paused).toBe(true);
    expect(isMt5Enabled()).toBe(false);
    expect(isMt5PausedForPropr()).toBe(true);
    expect(calls).toEqual([{ url: "/api/mt5/config", body: { enabled: false } }]);

    const resumed = await syncMt5ForTrackingMode("auto");
    expect(resumed).toBe(true);
    expect(isMt5Enabled()).toBe(true);
    expect(isMt5PausedForPropr()).toBe(false);
    expect(calls[1]).toEqual({ url: "/api/mt5/config", body: { enabled: true } });
  });

  it("does not enable MT5 if user had it manually disabled", async () => {
    setMt5Enabled(false);

    expect(await syncMt5ForTrackingMode("propr")).toBe(false);
    expect(isMt5PausedForPropr()).toBe(false);
    expect(await syncMt5ForTrackingMode("mt5")).toBe(false);
    expect(isMt5Enabled()).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("respects manual MCP toggle clearing the pause flag", async () => {
    setMt5Enabled(true);
    await syncMt5ForTrackingMode("propr");
    clearMt5PausedForPropr();

    expect(await syncMt5ForTrackingMode("mt5")).toBe(false);
    expect(isMt5Enabled()).toBe(false);
    expect(calls).toHaveLength(1);
  });

  it("reverts local enabled state if disabling on server fails", async () => {
    setMt5Enabled(true);
    globalThis.fetch = mock(async () => new Response("error", { status: 500 })) as unknown as typeof fetch;

    expect(await syncMt5ForTrackingMode("propr")).toBe(false);
    expect(isMt5Enabled()).toBe(true);
    expect(isMt5PausedForPropr()).toBe(false);
  });

  it("does not let a stale disable failure overwrite a newer resume", async () => {
    setMt5Enabled(true);
    let rejectFirst: ((err: Error) => void) | undefined;
    let callCount = 0;
    globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
      callCount++;
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      if (callCount === 1) {
        return new Promise<Response>((_, reject) => {
          rejectFirst = reject;
        });
      }
      return new Response(JSON.stringify({ ok: true, enabled: body.enabled }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const pausePromise = syncMt5ForTrackingMode("propr");
    const resumePromise = syncMt5ForTrackingMode("mt5");
    expect(await resumePromise).toBe(true);
    expect(isMt5Enabled()).toBe(true);

    rejectFirst?.(new Error("timeout"));
    expect(await pausePromise).toBe(false);
    expect(isMt5Enabled()).toBe(true);
    expect(isMt5PausedForPropr()).toBe(false);
  });
});
