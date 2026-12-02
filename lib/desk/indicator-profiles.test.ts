import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  INDICATOR_KEYS,
  DEFAULT_INDICATORS,
  DEFAULT_INDICATOR_CLARITY_MODE,
  IND_CLARITY_KEY,
  PRESETS,
  IND_PREF_KEY,
  sanitizeVisibility,
  detectPreset,
  loadIndicatorPrefs,
  saveIndicatorPrefs,
  loadIndicatorClarityMode,
  saveIndicatorClarityMode,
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
  delete g.localStorage;
  delete g.window;
});

describe("Indicator presets & constants", () => {
  it("defines indicators list and default preset (trend_pullback)", () => {
    assert.ok(INDICATOR_KEYS.includes("mtf_dash"));
    assert.ok(INDICATOR_KEYS.includes("ema"));
    assert.ok(INDICATOR_KEYS.includes("vwap"));
    assert.ok(INDICATOR_KEYS.includes("htf"));
    assert.ok(INDICATOR_KEYS.includes("kz"));
    assert.ok(INDICATOR_KEYS.includes("ob"));
    assert.ok(INDICATOR_KEYS.includes("liq"));
    assert.ok(INDICATOR_KEYS.includes("breaks"));
    assert.ok(INDICATOR_KEYS.includes("pp"));
    assert.ok(!INDICATOR_KEYS.includes("of" as any));
    assert.ok(!INDICATOR_KEYS.includes("signals" as any));

    assert.equal(Object.keys(PRESETS).length, 6);
    assert.deepEqual(DEFAULT_INDICATORS, PRESETS.trend_pullback);
    assert.equal(DEFAULT_INDICATORS.mtf_dash, true);
    assert.equal(DEFAULT_INDICATORS.ema, true);
    assert.equal(DEFAULT_INDICATORS.vwap, true);
    assert.equal(DEFAULT_INDICATORS.ob, true);
    assert.equal(DEFAULT_INDICATORS.kz, true);
    assert.equal(DEFAULT_INDICATORS.breaks, true);
    assert.equal(DEFAULT_INDICATORS.liq, false);
    assert.equal(DEFAULT_INDICATORS.htf, false);
    assert.equal(DEFAULT_INDICATORS.pp, false);

    assert.equal(IND_PREF_KEY, "desk:analyze:indicators:v24-confluence-presets");
    for (const id of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      for (const k of INDICATOR_KEYS) {
        assert.equal(typeof PRESETS[id][k], "boolean");
      }
    }
  });

  it("trend_mtf preset isolates mtf_dash, ema 89, and breaks", () => {
    const p = PRESETS.trend_mtf;
    assert.equal(p.mtf_dash, true);
    assert.equal(p.ema, true);
    assert.equal(p.breaks, true);
    assert.equal(p.vwap, false);
    assert.equal(p.ob, false);
    assert.equal(p.liq, false);
    assert.equal(p.htf, false);
    assert.equal(p.kz, false);
    assert.equal(p.pp, false);
  });

  it("trend_pullback preset enables 4-layer confluence (MTF, EMA, VWAP, OB, KZ, Breaks)", () => {
    const p = PRESETS.trend_pullback;
    assert.equal(p.mtf_dash, true);
    assert.equal(p.ema, true);
    assert.equal(p.vwap, true);
    assert.equal(p.ob, true);
    assert.equal(p.kz, true);
    assert.equal(p.breaks, true);
    assert.equal(p.liq, false);
    assert.equal(p.htf, false);
    assert.equal(p.pp, false);
  });

  it("sweep_reversal preset enables HTF, OB/BB, Liquidity, Killzones, and Breaks", () => {
    const p = PRESETS.sweep_reversal;
    assert.equal(p.htf, true);
    assert.equal(p.ob, true);
    assert.equal(p.liq, true);
    assert.equal(p.kz, true);
    assert.equal(p.breaks, true);
    assert.equal(p.mtf_dash, false);
    assert.equal(p.ema, false);
    assert.equal(p.vwap, false);
    assert.equal(p.pp, false);
  });

  it("range_reversion preset enables MTF, VWAP, Fib Pivots, Liquidity, and Breaks", () => {
    const p = PRESETS.range_reversion;
    assert.equal(p.mtf_dash, true);
    assert.equal(p.vwap, true);
    assert.equal(p.pp, true);
    assert.equal(p.liq, true);
    assert.equal(p.breaks, true);
    assert.equal(p.ema, false);
    assert.equal(p.ob, false);
    assert.equal(p.htf, false);
    assert.equal(p.kz, false);
  });

  it("smc_pro preset enables MTF, EMA, HTF, Pivots, OB, Liquidity, Killzones, and Breaks while disabling VWAP", () => {
    const p = PRESETS.smc_pro;
    assert.equal(p.mtf_dash, true);
    assert.equal(p.ema, true);
    assert.equal(p.htf, true);
    assert.equal(p.pp, true);
    assert.equal(p.ob, true);
    assert.equal(p.liq, true);
    assert.equal(p.kz, true);
    assert.equal(p.breaks, true);
    assert.equal(p.vwap, false);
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
    assert.equal(out.mtf_dash, DEFAULT_INDICATORS.mtf_dash);
    assert.ok(!("junk" in out));
  });
});

describe("detectPreset", () => {
  it("detects exact preset matches", () => {
    assert.equal(detectPreset(PRESETS.trend_mtf), "trend_mtf");
    assert.equal(detectPreset(PRESETS.trend_pullback), "trend_pullback");
    assert.equal(detectPreset(PRESETS.sweep_reversal), "sweep_reversal");
    assert.equal(detectPreset(PRESETS.range_reversion), "range_reversion");
    assert.equal(detectPreset(PRESETS.smc_pro), "smc_pro");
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
    saveIndicatorPrefs(PRESETS.range_reversion);
    installBrowserEnv();
  });

  it("returns defaults when nothing stored", () => {
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
  });

  it("round-trips a saved visibility", () => {
    saveIndicatorPrefs(PRESETS.range_reversion);
    assert.deepEqual(loadIndicatorPrefs(), PRESETS.range_reversion);
  });

  it("recovers from corrupt storage payload", () => {
    g.localStorage.setItem(IND_PREF_KEY, "{broken");
    assert.deepEqual(loadIndicatorPrefs(), DEFAULT_INDICATORS);
  });
});

describe("loadIndicatorClarityMode / saveIndicatorClarityMode", () => {
  it("defaults to focus, round-trips full, and ignores invalid storage without mutating IndicatorVisibility", () => {
    assert.equal(loadIndicatorClarityMode(), DEFAULT_INDICATOR_CLARITY_MODE);
    assert.equal(DEFAULT_INDICATOR_CLARITY_MODE, "focus");

    saveIndicatorPrefs(PRESETS.smc_pro);
    saveIndicatorClarityMode("full");
    assert.equal(loadIndicatorClarityMode(), "full");
    assert.deepEqual(loadIndicatorPrefs(), PRESETS.smc_pro);

    g.localStorage.setItem(IND_CLARITY_KEY, "garbage");
    assert.equal(loadIndicatorClarityMode(), "focus");
  });
});
