import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanTableCellString,
  sanitizeTableCellChildren,
} from "./markdown-sanitizer";

describe("cleanTableCellString", () => {
  test("removes leading orphan backtick from table cell string", () => {
    assert.equal(cleanTableCellString("`RSI 40"), "RSI 40");
    assert.equal(cleanTableCellString("`RSI 39"), "RSI 39");
    assert.equal(cleanTableCellString("`RSI 35 (cận oversold)"), "RSI 35 (cận oversold)");
  });

  test("removes trailing orphan backtick from table cell string", () => {
    assert.equal(cleanTableCellString("ADX 26 (bear mạnh) -DI > +DI`"), "ADX 26 (bear mạnh) -DI > +DI");
    assert.equal(cleanTableCellString("ADX 28 (bear)`"), "ADX 28 (bear)");
  });

  test("preserves valid paired backticks inside a single string", () => {
    assert.equal(cleanTableCellString("`RSI 40`"), "`RSI 40`");
    assert.equal(cleanTableCellString("Value: `100` USD"), "Value: `100` USD");
  });

  test("returns unchanged string when no backticks are present", () => {
    assert.equal(cleanTableCellString("MACD -2.5"), "MACD -2.5");
  });
});

describe("sanitizeTableCellChildren", () => {
  test("sanitizes array of children", () => {
    const input = ["`RSI 40", " vs ", "MACD -2.5`"];
    const result = sanitizeTableCellChildren(input) as string[];
    assert.deepEqual(result, ["RSI 40", " vs ", "MACD -2.5"]);
  });
});
