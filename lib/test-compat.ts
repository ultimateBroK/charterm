import { describe, it } from "node:test";
import assert from "node:assert/strict";

export { describe, it };

export function expect<T = unknown>(actual: T) {
  return {
    toBe(expected: unknown) {
      assert.strictEqual(actual, expected);
    },
    toEqual(expected: unknown) {
      assert.deepStrictEqual(actual, expected);
    },
    toBeCloseTo(expected: number, numDigits = 2) {
      const diff = Math.abs((actual as number) - expected);
      const tolerance = Math.pow(10, -numDigits) / 2;
      assert.ok(
        diff <= tolerance,
        `Expected ${actual} to be close to ${expected} (diff: ${diff}, tolerance: ${tolerance})`
      );
    },
    toBeGreaterThan(expected: number) {
      assert.ok(
        (actual as number) > expected,
        `Expected ${actual} to be greater than ${expected}`
      );
    },
    toBeNull() {
      assert.strictEqual(actual, null);
    },
    toContain(item: unknown) {
      if (Array.isArray(actual) || typeof actual === "string") {
        assert.ok(
          (actual as unknown[]).includes(item),
          `Expected ${JSON.stringify(actual)} to contain ${JSON.stringify(item)}`
        );
      } else {
        assert.fail(`Actual value is neither array nor string`);
      }
    },
    not: {
      toContain(item: unknown) {
        if (Array.isArray(actual) || typeof actual === "string") {
          assert.ok(
            !(actual as unknown[]).includes(item),
            `Expected ${JSON.stringify(actual)} not to contain ${JSON.stringify(item)}`
          );
        } else {
          assert.fail(`Actual value is neither array nor string`);
        }
      },
      toBe(expected: unknown) {
        assert.notStrictEqual(actual, expected);
      },
    },
  };
}
