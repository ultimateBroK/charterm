import { describe, expect, test } from "bun:test";
import { countExplicitAnyInSource } from "./check-any-budget.mts";

describe("check-any-budget", () => {
  test("counts AnyKeyword AST nodes accurately and ignores strings/comments", () => {
    const src = `
      // let x: any = 1;
      const msg = "value as any";
      export function parse(raw: any): unknown { return (raw as any).id; }
    `;
    expect(countExplicitAnyInSource("sample.ts", src)).toBe(2);
  });
});
