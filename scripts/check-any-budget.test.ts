import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { countExplicitAnyInSource, scanTrackedAny } from "./check-any-budget.mts";

describe("check-any-budget", () => {
  test("counts AnyKeyword AST nodes accurately and ignores strings/comments", () => {
    const src = `
      // let x: any = 1;
      const msg = "value as any";
      export function parse(raw: any): unknown { return (raw as any).id; }
    `;
    expect(countExplicitAnyInSource("sample.ts", src)).toBe(2);
  });

  test("excludes test, spec, root __tests__, and generated routeTree while counting handwritten .ts and .mts", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-any-"));
    const prevCwd = process.cwd();
    try {
      const files = [
        { rel: "unit.test.ts", content: "export const a: any = 1;\n" },
        { rel: "e2e.spec.ts", content: "export const b: any = 2;\n" },
        { rel: "__tests__/foo.ts", content: "export const c: any = 3;\n" },
        { rel: "src/routeTree.gen.ts", content: "export const d: any = 4;\n" },
        { rel: "handwritten.ts", content: "export const e: any = 5;\n" },
        { rel: "script.mts", content: "export const f: any = (6 as any);\n" },
      ];
      for (const f of files) {
        const full = path.join(dir, f.rel);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, f.content);
      }
      process.chdir(dir);
      const res = scanTrackedAny(files.map((f) => f.rel));
      expect(res.total).toBe(4);
      expect(res.handwritten).toBe(3);
      expect(res.byFile).toEqual([
        { file: "script.mts", count: 2 },
        { file: "handwritten.ts", count: 1 },
      ]);
    } finally {
      process.chdir(prevCwd);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
