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
  delete g.localStorage;
  delete g.window;
});

describe("Indicator presets & constants", () => {
  it("defines 12 indicator keys and clean S/R · PA default preset", () => {
    for (const k of [
      "sr",
      "structure",
      "pa",
      "ob",
      "liq",
      "htf",
      "kz",
      "mtf_dash",
      "ema",
      "vwap",
      "pp",
      "breaks",
    ] as const) {
      assert.ok(INDICATOR_KEYS.includes(k));
    }
    assert.equal(INDICATOR_KEYS.length, 12);
    assert.equal(Object.keys(PRESETS).length, 6);

    assert.deepEqual(DEFAULT_INDICATORS, PRESETS.pa_sr);
    assert.equal(DEFAULT_INDICATORS.sr, true);
    assert.equal(DEFAULT_INDICATORS.pa, true);
    assert.equal(DEFAULT_INDICATORS.ema, false);
    assert.equal(DEFAULT_INDICATORS.vwap, false);
    assert.equal(DEFAULT_INDICATORS.pp, false);
    assert.equal(DEFAULT_INDICATORS.breaks, false);

    assert.equal(IND_PREF_KEY, "desk:analyze:indicators:v25-pa-smc-sr-presets");
    for (const id of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      for (const k of INDICATOR_KEYS) {
        assert.equal(typeof PRESETS[id][k], "boolean");
      }
    }
  });

  it("sr_pure preset isolates ATR S/R zones and HTF key levels", () => {
    const p = PRESETS.sr_pure;
    assert.equal(p.sr, true);
    assert.equal(p.htf, true);
    assert.equal(p.pa, false);
    assert.equal(p.ob, false);
    assert.equal(p.vwap, false);
    assert.equal(p.pp, false);
  });

  it("pa_pure preset enables structure, location-gated PA, and MTF bias", () => {
    const p = PRESETS.pa_pure;
    assert.equal(p.structure, true);
    assert.equal(p.pa, true);
    assert.equal(p.mtf_dash, true);
    assert.equal(p.sr, false);
    assert.equal(p.ob, false);
    assert.equal(p.ema, false);
  });

  it("smc_core preset enables structure, OB/FVG, liquidity sweeps, and killzone ribbon without VWAP/Pivots/EMA", () => {
    const p = PRESETS.smc_core;
    assert.equal(p.structure, true);
    assert.equal(p.ob, true);
    assert.equal(p.liq, true);
    assert.equal(p.kz, true);
    assert.equal(p.ema, false);
    assert.equal(p.vwap, false);
    assert.equal(p.pp, false);
    assert.equal(p.breaks, false);
  });

  it("unified_a_plus preset combines S/R, structure, OB/FVG, liquidity, and PA without auxiliary noise", () => {
    const p = PRESETS.unified_a_plus;
    assert.equal(p.sr, true);
    assert.equal(p.structure, true);
    assert.equal(p.ob, true);
    assert.equal(p.liq, true);
    assert.equal(p.pa, true);
    assert.equal(p.ema, false);
    assert.equal(p.vwap, false);
    assert.equal(p.pp, false);
    assert.equal(p.breaks, false);
  });

  it("clean preset turns off all indicators", () => {
    const p = PRESETS.clean;
    for (const k of INDICATOR_KEYS) {
      assert.equal(p[k], false);
    }
  });
});

describe("sanitizeVisibility", () => {
  it("returns defaults for non-object input", () => {
    assert.deepEqual(sanitizeVisibility(null), DEFAULT_INDICATORS);
    assert.deepEqual(sanitizeVisibility("nope"), DEFAULT_INDICATORS);
  });

  it("overlays only boolean keys onto the defaults", () => {
    const out = sanitizeVisibility({ vwap: true, junk: 5 });
    assert.equal(out.vwap, true);
    assert.equal(out.sr, DEFAULT_INDICATORS.sr);
    assert.ok(!("junk" in out));
  });
});

describe("detectPreset", () => {
  it("detects exact preset matches", () => {
    assert.equal(detectPreset(PRESETS.pa_sr), "pa_sr");
    assert.equal(detectPreset(PRESETS.sr_pure), "sr_pure");
    assert.equal(detectPreset(PRESETS.pa_pure), "pa_pure");
    assert.equal(detectPreset(PRESETS.smc_core), "smc_core");
    assert.equal(detectPreset(PRESETS.unified_a_plus), "unified_a_plus");
    assert.equal(detectPreset(PRESETS.clean), "clean");
  });

  it("returns custom for a non-matching visibility", () => {
    const custom: IndicatorVisibility = { ...PRESETS.clean, vwap: true, ema: true };
    assert.equal(detectPreset(custom), "custom");
  });
});

describe("loadIndicatorPrefs / saveIndicatorPrefs", () => {
  it("handles missing window / SSR gracefully", () => {
    delete g.window;
    delete g.localStorage;
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
    saveIndicatorPrefs(PRESETS.sr_pure);
    installBrowserEnv();
  });

  it("returns defaults when nothing stored", () => {
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
  });

  it("round-trips a saved visibility", () => {
    saveIndicatorPrefs(PRESETS.smc_core);
    assert.deepEqual(loadIndicatorPrefs(), PRESETS.smc_core);
  });

  it("recovers from corrupt storage payload", () => {
    g.localStorage.setItem(IND_PREF_KEY, "{broken");
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
  });
});
