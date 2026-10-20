import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  INDICATOR_KEYS,
  DEFAULT_INDICATORS,
  PRESETS,
  IND_PREF_KEY,
  sanitizeVisibility,
  detectPreset,
  loadIndicatorPrefs,
  saveIndicatorPrefs,
  type IndicatorVisibility,
} from "./indicator-profiles";

// ── Map-backed localStorage polyfill ──────────────────────────────────────
class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.has(k) ? (this.m.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

const g = globalThis as any;

function installBrowserEnv() {
  const storage = new MemoryStorage();
  g.localStorage = storage;
  g.window = { localStorage: storage };
  return storage;
}

beforeEach(() => installBrowserEnv());
afterEach(() => {
  delete g.window;
  delete g.localStorage;
});

describe("presets & constants", () => {
  it("PRESETS cover every indicator key", () => {
    assert.ok(INDICATOR_KEYS.includes("structure"));
    assert.equal(DEFAULT_INDICATORS.structure, true);
    assert.equal(IND_PREF_KEY, "desk:analyze:indicators:v16");
    for (const id of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      for (const k of INDICATOR_KEYS) {
        assert.equal(typeof PRESETS[id][k], "boolean");
      }
    }
  });
  it("clean = all off, full = all on", () => {
    assert.ok(INDICATOR_KEYS.every((k) => PRESETS.clean[k] === false));
    assert.ok(INDICATOR_KEYS.every((k) => PRESETS.full[k] === true));
  });
  it("smc preset enables core PA plus fvg and ob", () => {
    assert.equal(PRESETS.smc.structure, true);
    assert.equal(PRESETS.smc.sr, true);
    assert.equal(PRESETS.smc.range, true);
    assert.equal(PRESETS.smc.liq, true);
    assert.equal(PRESETS.smc.fvg, true);
    assert.equal(PRESETS.smc.ob, true);
    assert.equal(PRESETS.smc.pivot, false);
    assert.equal(PRESETS.smc.atr, false);
  });
});

describe("sanitizeVisibility", () => {
  it("returns defaults for non-object input", () => {
    assert.deepEqual(sanitizeVisibility(null), DEFAULT_INDICATORS);
    assert.deepEqual(sanitizeVisibility("nope"), DEFAULT_INDICATORS);
  });
  it("overlays only boolean keys onto the defaults", () => {
    const out = sanitizeVisibility({ atr: true, junk: 5 });
    assert.equal(out.atr, true);
    // untouched key keeps its default
    assert.equal(out.sr, DEFAULT_INDICATORS.sr);
    assert.ok(!("junk" in out));
  });
});

describe("detectPreset", () => {
  it("matches a known preset exactly", () => {
    assert.equal(detectPreset(PRESETS.levels), "levels");
    assert.equal(detectPreset(PRESETS.full), "full");
    assert.equal(detectPreset(PRESETS.pa), "pa");
    assert.equal(detectPreset(PRESETS.clean), "clean");
    assert.equal(detectPreset(PRESETS.smc), "smc");
  });
  it("returns custom for a non-matching visibility", () => {
    const custom: IndicatorVisibility = { ...PRESETS.clean, sr: true, atr: true };
    assert.equal(detectPreset(custom), "custom");
  });
});

describe("loadIndicatorPrefs / saveIndicatorPrefs", () => {
  it("returns defaults server-side (no window)", () => {
    delete g.window;
    delete g.localStorage;
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
    // save is a no-op server-side (must not throw)
    saveIndicatorPrefs(PRESETS.full);
    installBrowserEnv();
  });

  it("returns defaults when nothing stored", () => {
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
  });

  it("round-trips a saved visibility", () => {
    saveIndicatorPrefs(PRESETS.levels);
    assert.deepEqual(loadIndicatorPrefs(), PRESETS.levels);
  });

  it("returns defaults on corrupted JSON", () => {
    g.localStorage.setItem(IND_PREF_KEY, "{broken");
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
  });
});
