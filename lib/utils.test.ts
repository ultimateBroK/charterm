import assert from "node:assert/strict";
import { test } from "node:test";

import { cn } from "./utils";

test("cn joins truthy class names", () => {
  assert.equal(cn("a", "b", "c"), "a b c");
});

test("cn drops falsy values and flattens arrays/objects", () => {
  assert.equal(cn("a", false, null, undefined, "b"), "a b");
  assert.equal(cn(["a", "b"], { c: true, d: false }), "a b c");
});

test("cn merges conflicting tailwind utilities (last wins)", () => {
  assert.equal(cn("p-2", "p-4"), "p-4");
  assert.equal(cn("text-sm", "text-lg"), "text-lg");
  assert.equal(cn("px-2 py-1", "px-4"), "py-1 px-4");
});

test("cn returns an empty string for no meaningful input", () => {
  assert.equal(cn(), "");
  assert.equal(cn(false, null, undefined), "");
});
