import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  DEFAULT_LOCALE,
  LOCALES,
  LOCALE_LABEL,
  LOCALE_STORAGE_KEY,
  detectLocale,
  isLocale,
  persistLocale,
} from "./locale";
import { MESSAGES, type Messages, fill, localizeBias, localizeError } from "./messages";
import * as i18nIndex from "./index";

// ── Minimal browser env stubs ──────────────────────────────────
type Globals = typeof globalThis & {
  window?: unknown;
  localStorage?: Storage;
  navigator?: { language?: string };
};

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

function stubBrowser(opts: { stored?: string; lang?: string } = {}) {
  const ls = makeLocalStorage();
  if (opts.stored) ls.setItem(LOCALE_STORAGE_KEY, opts.stored);
  defineGlobal("window", {});
  defineGlobal("localStorage", ls);
  defineGlobal("navigator", { language: opts.lang ?? "" });
  return ls;
}

function clearBrowser() {
  const g = globalThis as Globals;
  delete g.window;
  delete g.localStorage;
  delete g.navigator;
}

afterEach(clearBrowser);

// ── locale.ts ──────────────────────────────────────────────────
test("isLocale narrows only known locales", () => {
  assert.equal(isLocale("en"), true);
  assert.equal(isLocale("vi"), true);
  assert.equal(isLocale("fr"), false);
  assert.equal(isLocale(null), false);
  assert.equal(isLocale(123), false);
});

test("LOCALES and LOCALE_LABEL stay in sync", () => {
  assert.deepEqual(LOCALES, ["en", "vi"]);
  for (const l of LOCALES) assert.equal(typeof LOCALE_LABEL[l], "string");
  assert.ok(isLocale(DEFAULT_LOCALE));
});

test("detectLocale returns default on the server (no window)", () => {
  clearBrowser();
  assert.equal(detectLocale(), DEFAULT_LOCALE);
});

test("detectLocale prefers a valid stored locale", () => {
  stubBrowser({ stored: "en", lang: "vi-VN" });
  assert.equal(detectLocale(), "en");
});

test("detectLocale falls back to browser language", () => {
  stubBrowser({ lang: "en-US" });
  assert.equal(detectLocale(), "en");
  stubBrowser({ lang: "vi-VN" });
  assert.equal(detectLocale(), "vi");
});

test("detectLocale falls back to default for unknown language", () => {
  stubBrowser({ lang: "fr-FR" });
  assert.equal(detectLocale(), DEFAULT_LOCALE);
});

test("persistLocale writes to localStorage and is server-safe", () => {
  const ls = stubBrowser();
  persistLocale("en");
  assert.equal(ls.getItem(LOCALE_STORAGE_KEY), "en");
  // On the server there is no localStorage → must not throw
  clearBrowser();
  assert.doesNotThrow(() => persistLocale("vi"));
});

// ── messages.ts ────────────────────────────────────────────────
function collectKeyPaths(obj: Record<string, unknown>, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") out.push(...collectKeyPaths(v as Record<string, unknown>, path));
    else out.push(path);
  }
  return out;
}

test("MESSAGES exposes both locales", () => {
  assert.deepEqual(Object.keys(MESSAGES).sort(), ["en", "vi"]);
});

test("en and vi share identical key structures", () => {
  const enKeys = collectKeyPaths(MESSAGES.en as unknown as Record<string, unknown>).sort();
  const viKeys = collectKeyPaths(MESSAGES.vi as unknown as Record<string, unknown>).sort();
  assert.deepEqual(viKeys, enKeys);
});

test("every leaf message is a non-empty string", () => {
  for (const locale of LOCALES) {
    for (const path of collectKeyPaths(MESSAGES[locale] as unknown as Record<string, unknown>)) {
      const value = path
        .split(".")
        .reduce<unknown>((acc, key) => (acc as Record<string, unknown>)[key], MESSAGES[locale]);
      assert.equal(typeof value, "string", `${locale}.${path} should be a string`);
      assert.ok((value as string).length > 0, `${locale}.${path} should not be empty`);
    }
  }
});

test("fill interpolates named tokens and preserves unknowns", () => {
  assert.equal(fill("In {n}m", { n: 5 }), "In 5m");
  assert.equal(fill("{h}h {m}m", { h: 2, m: 30 }), "2h 30m");
  assert.equal(fill("no tokens", {}), "no tokens");
  // Unmatched tokens are left intact
  assert.equal(fill("hi {name}", {}), "hi {name}");
});

test("localizeBias maps confluence and bias tokens", () => {
  const bias: Messages["bias"] = MESSAGES.en.bias;
  assert.equal(localizeBias("aligned bullish", bias), `${bias.aligned} · ${bias.bullish}`);
  assert.equal(localizeBias("ALIGNED BEAR", bias), `${bias.aligned} · ${bias.bearish}`);
  assert.equal(localizeBias("mixed", bias), bias.mixed);
  assert.equal(localizeBias("strong bull", bias), bias.bullish);
  assert.equal(localizeBias("bearish", bias), bias.bearish);
  assert.equal(localizeBias("neutral", bias), bias.neutral);
  // machine dumps are hidden as neutral
  assert.equal(localizeBias("ema=1|rsi=2", bias), bias.neutral);
  // untouched free text passes through
  assert.equal(localizeBias("Whatever", bias), "Whatever");
});

test("localizeError localizes known error classes per locale", () => {
  assert.equal(localizeError("", "en"), "");
  assert.equal(localizeError(null, "vi"), "");
  assert.ok(localizeError("Status 429 rate limit", "en").includes("429"));
  assert.ok(localizeError("Status 429", "vi").includes("429"));
  assert.ok(localizeError("No market data", "en").toLowerCase().includes("no market data"));
  assert.ok(localizeError("Unsupported pair", "vi").length > 0);
  assert.ok(localizeError("Invalid fromDate", "en").toLowerCase().includes("date"));
  // Correlation error localization
  assert.ok(
    localizeError("Cần ≥2 series với ≥5 nến timestamp chung để tính correlation (align theo thời gian).", "en")
      .toLowerCase()
      .includes("need ≥2 series"),
  );
  assert.ok(
    localizeError("Need ≥2 series with ≥5 common timestamp bars to compute correlation.", "vi")
      .includes("Cần ≥2 series"),
  );
  assert.ok(
    localizeError("Forex Factory calendar HTTP 500", "en")
      .toLowerCase()
      .includes("calendar"),
  );
  assert.ok(
    localizeError("Forex Factory calendar HTTP 500", "vi")
      .includes("lịch kinh tế"),
  );
  // unknown error returns the raw message
  assert.equal(localizeError("boom", "en"), "boom");
});

// ── index.ts barrel ────────────────────────────────────────────
test("index re-exports the public surface", () => {
  assert.equal(i18nIndex.DEFAULT_LOCALE, DEFAULT_LOCALE);
  assert.equal(typeof i18nIndex.detectLocale, "function");
  assert.equal(typeof i18nIndex.fill, "function");
  assert.equal(i18nIndex.MESSAGES, MESSAGES);
  assert.equal(typeof i18nIndex.I18nProvider, "function");
  assert.equal(typeof i18nIndex.useI18n, "function");
});
