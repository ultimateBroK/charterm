import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  INDICATOR_KEYS,
  ACTIVE_INDICATOR_KEYS,
  REMOVED_INDICATOR_KEYS,
  INDICATOR_META,
  INDICATOR_META_LIST,
  ACTIVE_INDICATOR_META_LIST,
  INDICATOR_PRESETS_META,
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
  it("exposes 10 active indicators with 15 keys and clean HTF default", () => {
    for (const k of [
      "sr",
      "structure",
      "ob",
      "liq",
      "htf",
      "kz",
      "orb_fvg",
      "mtf_dash",
      "ema",
      "vwap",
      "pp",
      "breaks",
      "trend_signals",
      "xau_wave",
      "asian_sweep",
    ] as const) {
      assert.ok(INDICATOR_KEYS.includes(k));
      assert.equal(INDICATOR_META[k].key, k);
    }
    assert.equal(INDICATOR_KEYS.length, 15);
    assert.equal(INDICATOR_META_LIST.length, 15);
    assert.deepEqual(ACTIVE_INDICATOR_KEYS, [
      "htf",
      "ob",
      "kz",
      "pp",
      "ema",
      "mtf_dash",
      "breaks",
      "trend_signals",
      "xau_wave",
      "asian_sweep",
    ]);
    assert.equal(ACTIVE_INDICATOR_META_LIST.length, 10);
    assert.equal(REMOVED_INDICATOR_KEYS.length, 5);
    assert.equal(Object.keys(PRESETS).length, 7);
    assert.equal(Object.keys(INDICATOR_PRESETS_META).length, 7);

    assert.equal(DEFAULT_INDICATORS.htf, true);
    for (const k of REMOVED_INDICATOR_KEYS) {
      assert.equal(DEFAULT_INDICATORS[k], false);
    }
    assert.equal(DEFAULT_INDICATORS.ema, false);
    assert.equal(DEFAULT_INDICATORS.pp, false);
    assert.equal(DEFAULT_INDICATORS.breaks, false);
    assert.equal(DEFAULT_INDICATORS.trend_signals, false);
    assert.equal(DEFAULT_INDICATORS.xau_wave, false);
    assert.equal(DEFAULT_INDICATORS.asian_sweep, false);

    assert.equal(IND_PREF_KEY, "desk:analyze:indicators:v27-curated");
    for (const id of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      for (const k of INDICATOR_KEYS) {
        assert.equal(typeof PRESETS[id][k], "boolean");
      }
    }
  });

  it("pivot_range preset isolates Fibonacci Pivots and Anchored VWAP", () => {
    const p = PRESETS.pivot_range;
    assert.equal(p.pp, true);
    assert.equal(p.vwap, true);
    assert.equal(p.sr, false);
    assert.equal(p.ob, false);
    assert.equal(p.structure, false);
    assert.equal(p.kz, false);
  });

  it("smc_core preset isolates structure, OB/FVG, liquidity sweeps, and killzones", () => {
    const p = PRESETS.smc_core;
    assert.equal(p.structure, true);
    assert.equal(p.ob, true);
    assert.equal(p.liq, true);
    assert.equal(p.kz, true);
    assert.equal(p.sr, false);
    assert.equal(p.ema, false);
    assert.equal(p.vwap, false);
    assert.equal(p.pp, false);
  });

  it("price_structure preset isolates structure, HTF levels, and MTF matrix", () => {
    const p = PRESETS.price_structure;
    assert.equal(p.structure, true);
    assert.equal(p.htf, true);
    assert.equal(p.mtf_dash, true);
    assert.equal(p.sr, false);
    assert.equal(p.ob, false);
    assert.equal(p.pp, false);
  });

  it("xau_session_edge preset combines S/R Flip, HTF, Liquidity Sweeps, and Killzones without OB/Pivot clutter", () => {
    const p = PRESETS.xau_session_edge;
    assert.equal(p.sr, true);
    assert.equal(p.htf, true);
    assert.equal(p.liq, true);
    assert.equal(p.kz, true);
    assert.equal(p.orb_fvg, false);
    assert.equal(p.ob, false);
    assert.equal(p.pp, false);
    assert.equal(p.vwap, false);
    assert.equal(p.ema, false);
  });

  it("orb_fvg preset isolates NY ORB+FVG Orderflow without S/R clutter", () => {
    const p = PRESETS.orb_fvg;
    assert.equal(p.sr, false);
    assert.equal(p.orb_fvg, true);
    assert.equal(p.structure, false);
    assert.equal(p.ob, false);
    assert.equal(p.liq, false);
    assert.equal(p.kz, false);
    assert.equal(p.pp, false);
    assert.equal(p.vwap, false);
    assert.equal(p.ema, false);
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

  it("overlays only curated boolean keys onto defaults and forces removed keys off", () => {
    const out = sanitizeVisibility({ pp: true, vwap: true, sr: true, junk: 5 });
    assert.equal(out.pp, true);
    assert.equal(out.vwap, false);
    assert.equal(out.sr, false);
    assert.equal(out.htf, DEFAULT_INDICATORS.htf);
    assert.ok(!("junk" in out));
  });
});

describe("detectPreset", () => {
  it("detects exact preset matches and ignores breaks toggle", () => {
    assert.equal(detectPreset(PRESETS.pa_sr), "pa_sr");
    assert.equal(detectPreset(PRESETS.pivot_range), "pivot_range");
    assert.equal(detectPreset(PRESETS.smc_core), "smc_core");
    assert.equal(detectPreset(PRESETS.price_structure), "price_structure");
    assert.equal(detectPreset(PRESETS.xau_session_edge), "xau_session_edge");
    assert.equal(detectPreset(PRESETS.orb_fvg), "orb_fvg");
    assert.equal(detectPreset(PRESETS.clean), "clean");

    assert.equal(
      detectPreset({ ...PRESETS.orb_fvg, breaks: true }),
      "orb_fvg",
    );

    assert.equal(
      detectPreset({ ...PRESETS.xau_session_edge, breaks: true }),
      "xau_session_edge",
    );
    assert.equal(detectPreset({ ...PRESETS.pa_sr, breaks: true }), "pa_sr");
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
    saveIndicatorPrefs(PRESETS.pivot_range);
    installBrowserEnv();
  });

  it("returns defaults when nothing stored", () => {
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
  });

  it("round-trips a saved curated visibility and forces removed keys off", () => {
    const target: IndicatorVisibility = {
      ...DEFAULT_INDICATORS,
      ob: true,
      kz: true,
    };
    saveIndicatorPrefs(target);
    assert.deepEqual(loadIndicatorPrefs(), target);
  });

  it("recovers from corrupt storage payload", () => {
    g.localStorage.setItem(IND_PREF_KEY, "{broken");
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
  });
});
