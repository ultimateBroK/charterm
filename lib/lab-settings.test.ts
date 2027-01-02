import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import {
  DEFAULT_LAB_SETTINGS,
  DEFAULT_TRACKING_ACCOUNT,
  DEFAULT_TRADING_SOUND_SETTINGS,
  LAB_SETTINGS_KEY,
  fetchServerDataSource,
  isTradingSoundAudible,
  loadLabSettings,
  persistDataSourceToServer,
  saveLabSettings,
  toggleTradingSoundMute,
  type LabSettings,
} from "./lab-settings";

type Globals = Record<string, unknown>;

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
      provider: "google",
      modelId: "gemini-3.8-flash",
    }),
  );
  ls.setItem("charterm:api-keys", JSON.stringify({ google: "AIza-test" }));

  const s = loadLabSettings();
  assert.equal(s.thinking, false);
  assert.equal(s.locale, "en");
  assert.equal(s.dataSource, "gate");
  assert.equal(s.provider, "google");
  assert.equal(s.modelId, "gemini-3.8-flash");
  assert.deepEqual(s.apiKeys, { google: "AIza-test" });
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
  assert.equal(s.modelId, "deepseek-flash");
});

test("saveLabSettings persists settings and separates api keys", () => {
  const settings: LabSettings = {
    thinking: false,
    locale: "en",
    dataSource: "gate",
    provider: "deepseek",
    modelId: "deepseek-flash",
    apiKeys: { deepseek: "sk-ds" },
  };
  saveLabSettings(settings);

  const stored = JSON.parse(ls.getItem(LAB_SETTINGS_KEY)!);
  // api keys are stored separately, not in the main blob
  assert.equal(stored.apiKeys, undefined);
  assert.equal(stored.provider, "deepseek");
  assert.deepEqual(JSON.parse(ls.getItem("charterm:api-keys")!), { deepseek: "sk-ds" });
  // locale is persisted for first-paint detection
  assert.equal(ls.getItem("charterm:locale"), "en");
});

test("loadLabSettings migrates legacy chat-lab keys transparently", () => {
  ls.setItem(
    "chat-lab:settings",
    JSON.stringify({
      thinking: false,
      locale: "en",
      dataSource: "mt5",
      provider: "google",
      modelId: "gemini-4-neon",
    }),
  );
  ls.setItem("chat-lab:api-keys", JSON.stringify({ google: "AIza-migrated" }));

  const s = loadLabSettings();
  assert.equal(s.thinking, false);
  assert.equal(s.locale, "en");
  assert.equal(s.dataSource, "mt5");
  assert.equal(s.provider, "google");
  assert.equal(s.modelId, "gemini-4-neon");
  assert.deepEqual(s.apiKeys, { google: "AIza-migrated" });
  assert.ok(ls.getItem(LAB_SETTINGS_KEY));
});

test("save then load round-trips the settings", () => {
  const settings: LabSettings = {
    thinking: true,
    locale: "vi",
    dataSource: "gate",
    provider: "google",
    modelId: "gemini-4-hydrogen",
    apiKeys: { google: "AIza-roundtrip" },
  };
  saveLabSettings(settings);
  assert.deepEqual(loadLabSettings(), {
    ...settings,
    aiOutputLocale: "auto",
    trackingAccount: DEFAULT_TRACKING_ACCOUNT,
    textScale: DEFAULT_LAB_SETTINGS.textScale,
    colorPalette: DEFAULT_LAB_SETTINGS.colorPalette,
    displayTimezone: DEFAULT_LAB_SETTINGS.displayTimezone,
    tradingSounds: DEFAULT_TRADING_SOUND_SETTINGS,
  });
  saveLabSettings({ ...settings, displayTimezone: "utc" });
  assert.equal(loadLabSettings().displayTimezone, "utc");
});

test("saveLabSettings and loadLabSettings round-trip textScale and migrate legacy chart textScale", () => {
  ls.setItem(
    "desk_chart_appearance_v1",
    JSON.stringify({ textScale: "large", showGrid: true }),
  );
  assert.equal(loadLabSettings().textScale, "large");

  const next: LabSettings = {
    ...DEFAULT_LAB_SETTINGS,
    textScale: "compact",
  };
  saveLabSettings(next);
  assert.equal(loadLabSettings().textScale, "compact");
});

test("saveLabSettings and loadLabSettings round-trip propr dataSource and trackingAccount", () => {
  const settings: LabSettings = {
    ...DEFAULT_LAB_SETTINGS,
    dataSource: "propr",
    trackingAccount: {
      mode: "propr",
      proprAccountId: "urn:prp-account:EVHany1w7hCy",
    },
  };
  saveLabSettings(settings);
  const loaded = loadLabSettings();
  assert.equal(loaded.dataSource, "propr");
  assert.deepEqual(loaded.trackingAccount, {
    mode: "propr",
    proprAccountId: "urn:prp-account:EVHany1w7hCy",
  });
});

test("saveLabSettings and loadLabSettings round-trip tradingSounds configuration", () => {
  const settings: LabSettings = {
    thinking: true,
    locale: "vi",
    dataSource: "mt5",
    provider: "deepseek",
    modelId: "deepseek-flash",
    apiKeys: {},
    tradingSounds: {
      enabled: true,
      volume: 0.65,
      pack: "mt5",
      voiceLang: "vi",
      ttsEngine: "kokoro",
      ttsVoiceEn: "am_michael",
      ttsVoiceVi: "vi_VN-vais1000-medium",
      ttsSpeed: 1.1,
      voiceAfterSound: true,
      voiceIncludePrice: true,
      voiceIncludeProfit: true,
      voiceAnnounceOrderType: true,
      onOrderOpen: true,
      onPendingOrder: true,
      onTpHit: true,
      onSlHit: true,
      onManualCloseProfit: true,
      onManualCloseLoss: false,
      onManualCloseBe: false,
      onPartialClose: true,
      onSlTpModify: false,
    },
  };
  saveLabSettings(settings);
  const loaded = loadLabSettings();
  assert.deepEqual(loaded.tradingSounds, settings.tradingSounds);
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

test("toggleTradingSoundMute toggles mute and restores non-zero volume when volume is 0", () => {
  // Audible -> muted, preserving volume
  const audible = { ...DEFAULT_TRADING_SOUND_SETTINGS, enabled: true, volume: 0.7 };
  assert.equal(isTradingSoundAudible(audible), true);
  const muted = toggleTradingSoundMute(audible);
  assert.equal(muted.enabled, false);
  assert.equal(muted.volume, 0.7);
  assert.equal(isTradingSoundAudible(muted), false);

  // Muted with non-zero volume -> unmuted, keeping volume
  const unmuted = toggleTradingSoundMute(muted);
  assert.equal(unmuted.enabled, true);
  assert.equal(unmuted.volume, 0.7);
  assert.equal(isTradingSoundAudible(unmuted), true);

  // Enabled but volume === 0 (silent) -> unmuted with restored non-zero volume
  const silentEnabled = { ...DEFAULT_TRADING_SOUND_SETTINGS, enabled: true, volume: 0 };
  assert.equal(isTradingSoundAudible(silentEnabled), false);
  const restoredDefault = toggleTradingSoundMute(silentEnabled);
  assert.equal(restoredDefault.enabled, true);
  assert.equal(restoredDefault.volume, DEFAULT_TRADING_SOUND_SETTINGS.volume);
  assert.equal(isTradingSoundAudible(restoredDefault), true);

  // Disabled and volume === 0 -> unmuted with explicit restoreVolume
  const mutedZero = { ...DEFAULT_TRADING_SOUND_SETTINGS, enabled: false, volume: 0 };
  const restoredCustom = toggleTradingSoundMute(mutedZero, 0.45);
  assert.equal(restoredCustom.enabled, true);
  assert.equal(restoredCustom.volume, 0.45);
  assert.equal(isTradingSoundAudible(restoredCustom), true);
});
