import { describe, expect, it, beforeEach, afterEach } from "bun:test";
import {
  loadRiskGuardConfigFromStorage,
  saveRiskGuardConfigToStorage,
  saveRiskGuardConfigToServerDetailed,
  RISK_GUARD_CONFIG_CHANGED_EVENT,
  RISK_GUARD_STORAGE_KEY,
  type RiskGuardConfigChangedDetail,
} from "./risk-guard-storage";
import { RISK_GUARD_PRESETS, DEFAULT_RISK_GUARD_CONFIG } from "./risk-calc";

describe("risk-guard-storage", () => {
  const globalObj = globalThis as unknown as {
    window?: {
      localStorage: Storage;
      addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => void;
      removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => void;
      dispatchEvent: (event: Event) => boolean;
    };
    localStorage?: Storage;
  };

  const hadWindow = "window" in globalThis;
  const hadLocalStorage = "localStorage" in globalThis;
  let store: Map<string, string>;
  let listeners: Record<string, EventListener[]>;

  beforeEach(() => {
    store = new Map<string, string>();
    listeners = {};

    const mockStorage: Storage = {
      length: 0,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
      key: (index: number) => Array.from(store.keys())[index] ?? null,
    };

    const mockWindow = {
      localStorage: mockStorage,
      addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
        listeners[type] = listeners[type] || [];
        if (typeof fn === "function") {
          listeners[type].push(fn);
        }
      },
      removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
        if (listeners[type] && typeof fn === "function") {
          listeners[type] = listeners[type].filter((f) => f !== fn);
        }
      },
      dispatchEvent: (event: Event) => {
        const fns = listeners[event.type] || [];
        for (const fn of fns) fn(event);
        return true;
      },
    };

    globalObj.window = mockWindow;
    globalObj.localStorage = mockStorage;
  });

  afterEach(() => {
    if (!hadWindow) delete globalObj.window;
    if (!hadLocalStorage) delete globalObj.localStorage;
  });

  it("loads null when storage is empty", () => {
    const config = loadRiskGuardConfigFromStorage();
    expect(config).toBeNull();
  });

  it("saves config to localStorage and loads it back", () => {
    const newConfig = {
      ...DEFAULT_RISK_GUARD_CONFIG,
      phase: "phase2" as const,
      profitTargetPercent: 5,
      firm: "ftmo" as const,
    };

    saveRiskGuardConfigToStorage(newConfig, 123456);

    const raw = globalObj.localStorage?.getItem(RISK_GUARD_STORAGE_KEY);
    expect(raw).toBeTruthy();
    const loaded = loadRiskGuardConfigFromStorage();
    expect(loaded).not.toBeNull();
    expect(loaded?.phase).toBe("phase2");
    expect(loaded?.profitTargetPercent).toBe(5);
    expect(loaded?.firm).toBe("ftmo");
  });

  it("dispatches custom event on window when saving config", () => {
    let receivedEvent: RiskGuardConfigChangedDetail | null = null;

    const handler = (e: Event) => {
      const custom = e as CustomEvent<RiskGuardConfigChangedDetail>;
      receivedEvent = custom.detail;
    };

    globalObj.window?.addEventListener(RISK_GUARD_CONFIG_CHANGED_EVENT, handler);

    try {
      const configP2 = {
        ...RISK_GUARD_PRESETS.goat_p2,
        phase: "phase2" as const,
      };

      saveRiskGuardConfigToStorage(configP2, "999888");

      expect(receivedEvent).not.toBeNull();
      expect(receivedEvent?.config.phase).toBe("phase2");
      expect(receivedEvent?.config.firm).toBe("goat");
      expect(receivedEvent?.login).toBe("999888");
    } finally {
      globalObj.window?.removeEventListener(RISK_GUARD_CONFIG_CHANGED_EVENT, handler);
    }
  });

  it("returns detailed server error when POST /api/mt5/risk-guard fails", async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: false, error: "DB write failed" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof fetch;
    try {
      const res = await saveRiskGuardConfigToServerDetailed(
        { ...DEFAULT_RISK_GUARD_CONFIG, customProfitTargetAmount: null },
        "1001",
      );
      expect(res.ok).toBe(false);
      expect(res.error).toBe("DB write failed");
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
