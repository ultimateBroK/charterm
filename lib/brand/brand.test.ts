import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  BRAND_IDS,
  BRAND_PRESETS,
  DEFAULT_BRAND_ID,
  getActiveBrandId,
  getBrand,
  isBrandId,
  listBrandPresets,
} from "./presets";
import * as brandIndex from "./index";

const ENV_KEYS = ["PUBLIC_BRAND_ID", "NEXT_PUBLIC_BRAND_ID", "DEFAULT_BRAND_ID"] as const;
const saved: Record<string, string | undefined> = {};

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

// snapshot env once before mutating
for (const k of ENV_KEYS) saved[k] = process.env[k];

test("BRAND_IDS matches the preset keys", () => {
  assert.deepEqual(BRAND_IDS.sort(), Object.keys(BRAND_PRESETS).sort());
  assert.equal(BRAND_IDS.length, 6);
});

test("each preset id matches its record key and has required fields", () => {
  for (const [key, preset] of Object.entries(BRAND_PRESETS)) {
    assert.equal(preset.id, key);
    for (const field of ["name", "tagline", "title", "description", "mark", "monogram", "accent"] as const) {
      assert.equal(typeof preset[field], "string");
      assert.ok(preset[field].length > 0, `${key}.${field} empty`);
    }
    assert.match(preset.accent, /^#[0-9a-fA-F]{6}$/);
  }
});

test("DEFAULT_BRAND_ID is a valid brand", () => {
  assert.equal(DEFAULT_BRAND_ID, "charterm");
  assert.ok(isBrandId(DEFAULT_BRAND_ID));
});

test("isBrandId only accepts known ids", () => {
  assert.equal(isBrandId("fx-desk"), true);
  assert.equal(isBrandId("nope"), false);
  assert.equal(isBrandId(""), false);
});

test("getActiveBrandId prefers PUBLIC_BRAND_ID, then NEXT_PUBLIC_BRAND_ID", () => {
  process.env.PUBLIC_BRAND_ID = "fx-desk";
  process.env.NEXT_PUBLIC_BRAND_ID = "verdant";
  process.env.DEFAULT_BRAND_ID = "gridline";
  assert.equal(getActiveBrandId(), "fx-desk");

  delete process.env.PUBLIC_BRAND_ID;
  assert.equal(getActiveBrandId(), "verdant");
});

test("getActiveBrandId falls back to DEFAULT_BRAND_ID env then constant", () => {
  delete process.env.PUBLIC_BRAND_ID;
  delete process.env.NEXT_PUBLIC_BRAND_ID;
  process.env.DEFAULT_BRAND_ID = "pulse-room";
  assert.equal(getActiveBrandId(), "pulse-room");

  delete process.env.DEFAULT_BRAND_ID;
  assert.equal(getActiveBrandId(), DEFAULT_BRAND_ID);
});

test("getActiveBrandId ignores invalid env values and maps legacy chat-lab", () => {
  delete process.env.PUBLIC_BRAND_ID;
  process.env.NEXT_PUBLIC_BRAND_ID = "not-a-brand";
  delete process.env.DEFAULT_BRAND_ID;
  assert.equal(getActiveBrandId(), DEFAULT_BRAND_ID);

  process.env.NEXT_PUBLIC_BRAND_ID = "chat-lab";
  assert.equal(getActiveBrandId(), "charterm");

  process.env.PUBLIC_BRAND_ID = "chat-lab";
  process.env.NEXT_PUBLIC_BRAND_ID = "verdant";
  assert.equal(getActiveBrandId(), "charterm");
});

test("getBrand resolves explicit ids and the active default", () => {
  assert.equal(getBrand("vertex-lab").id, "vertex-lab");
  // Unknown / null id → active brand
  delete process.env.PUBLIC_BRAND_ID;
  delete process.env.NEXT_PUBLIC_BRAND_ID;
  delete process.env.DEFAULT_BRAND_ID;
  assert.equal(getBrand("bogus").id, DEFAULT_BRAND_ID);
  assert.equal(getBrand(null).id, DEFAULT_BRAND_ID);
  assert.equal(getBrand().id, DEFAULT_BRAND_ID);
});

test("listBrandPresets returns every preset object", () => {
  const list = listBrandPresets();
  assert.equal(list.length, BRAND_IDS.length);
  assert.deepEqual(
    list.map((b) => b.id).sort(),
    BRAND_IDS.slice().sort(),
  );
});

test("index barrel re-exports presets", () => {
  assert.equal(brandIndex.DEFAULT_BRAND_ID, DEFAULT_BRAND_ID);
  assert.equal(brandIndex.BRAND_PRESETS, BRAND_PRESETS);
  assert.equal(typeof brandIndex.getBrand, "function");
  assert.equal(typeof brandIndex.isBrandId, "function");
});
