import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

function walkTsx(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walkTsx(full));
    else if (full.endsWith(".ts") || full.endsWith(".tsx")) {
      if (!full.endsWith(".test.ts") && !full.endsWith(".test.tsx")) out.push(full);
    }
  }
  return out;
}

describe("Blog codebase migration compliance", () => {
  const files = walkTsx(path.join(process.cwd(), "components/blog"));

  it("contains zero Next.js, lightweight-charts, legacy shadcn UI, or liquid-glass relics", () => {
    const forbidden = [
      'from "next/',
      "from 'next/",
      'from "lightweight-charts"',
      "@/components/ui/badge",
      "@/components/ui/button",
      "@/components/ui/card",
      "@/components/ui/border-beam",
      "liquid-glass",
      '"/knowledge"',
    ];
    const violations: string[] = [];
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      for (const token of forbidden) {
        if (src.includes(token)) {
          violations.push(`${path.relative(process.cwd(), file)} contains ${token}`);
        }
      }
      if (/\bButton\b[\s\S]{0,160}\basChild\b/.test(src)) {
        violations.push(`${path.relative(process.cwd(), file)} uses Button asChild (use PanelUI render prop)`);
      }
      if (/\b(?:dark:)?border-white\/(?:\[\d*\.?\d+\]|\d+)\b/.test(src)) {
        violations.push(`${path.relative(process.cwd(), file)} contains hardcoded border-white/*`);
      }
    }
    expect(violations).toEqual([]);
  });
});
