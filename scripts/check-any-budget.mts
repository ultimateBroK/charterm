#!/usr/bin/env bun
import { execSync } from "node:child_process";
import fs from "node:fs";
import ts from "typescript";

export const MAX_HANDWRITTEN_ANY = 80;
export const GENERATED_EXCLUSIONS = new Set(["src/routeTree.gen.ts"]);

export function countExplicitAnyInSource(filePath: string, source: string): number {
  const sf = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  let count = 0;
  const visit = (node: ts.Node) => {
    if (node.kind === ts.SyntaxKind.AnyKeyword) count++;
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return count;
}

export function scanTrackedAny(files: string[]): {
  total: number;
  handwritten: number;
  byFile: Array<{ file: string; count: number }>;
} {
  let total = 0;
  let handwritten = 0;
  const byFile: Array<{ file: string; count: number }> = [];
  for (const file of files) {
    if (/(\.test\.|\.spec\.|(?:^|\/)__tests__\/)/.test(file)) continue;
    if (!fs.existsSync(file)) continue;
    const count = countExplicitAnyInSource(file, fs.readFileSync(file, "utf8"));
    if (count === 0) continue;
    total += count;
    if (!GENERATED_EXCLUSIONS.has(file)) {
      handwritten += count;
      byFile.push({ file, count });
    }
  }
  byFile.sort((a, b) => b.count - a.count);
  return { total, handwritten, byFile };
}

if (import.meta.main) {
  const files = execSync('git ls-files "*.ts" "*.tsx" "*.mts" "*.cts"', { encoding: "utf8" })
    .trim()
    .split("\n")
    .filter(Boolean);
  const res = scanTrackedAny(files);
  console.log(
    `[check:any] handwritten=${res.handwritten} (budget<=${MAX_HANDWRITTEN_ANY}) rawTotal=${res.total}`,
  );
  if (res.handwritten > MAX_HANDWRITTEN_ANY) {
    console.error("[check:any] Top offenders:");
    for (const row of res.byFile.slice(0, 10)) {
      console.error(`  ${String(row.count).padStart(3)}  ${row.file}`);
    }
    process.exit(1);
  }
  console.log("[check:any] PASS");
}
