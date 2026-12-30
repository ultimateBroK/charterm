import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const AURORA_DIR = import.meta.dir;
const ROOT_DIR = resolve(AURORA_DIR, "../../..");

const ALLOWED_UI_CHROME_IMPORTS = new Set<string>([
  "@/components/panelui/alert-dialog",
  "@/components/panelui/badge",
  "@/components/panelui/button",
  "@/components/panelui/dialog",
  "@/components/panelui/frosted-surface",
  "@/components/panelui/input",
  "@/components/panelui/menu",
  "@/components/panelui/spinner",
  "@/components/panelui/toolbar",
  "@/lib/time/display",
  "@/lib/utils",
]);

function walkSourceFiles(dir: string, base = ""): Array<{ rel: string; full: string }> {
  const out: Array<{ rel: string; full: string }> = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = base ? `${base}/${entry}` : entry;
    if (statSync(full).isDirectory()) {
      if (entry === "dist" || entry === "node_modules" || entry === "test") continue;
      out.push(...walkSourceFiles(full, rel));
    } else if (
      (entry.endsWith(".ts") || entry.endsWith(".tsx")) &&
      !entry.endsWith(".test.ts") &&
      !entry.endsWith(".test.tsx")
    ) {
      out.push({ rel, full });
    }
  }
  return out;
}

function extractExternalSpecifiers(source: string): string[] {
  const specs: string[] = [];
  const re = /^\s*(?:import|export)[\s\S]*?from\s+["']([^"']+)["']/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    specs.push(m[1]);
  }
  return specs;
}

describe("Aurora Engine Package Boundary Guard", () => {
  test("@auroragl/core has ZERO external dependencies and zero host imports", () => {
    const files = walkSourceFiles(join(ROOT_DIR, "packages/core/src"));
    expect(files.length).toBeGreaterThan(20);
    const violations: Array<{ file: string; specifier: string }> = [];
    for (const { rel, full } of files) {
      const content = readFileSync(full, "utf8");
      for (const spec of extractExternalSpecifiers(content)) {
        if (!spec.startsWith("./") && !spec.startsWith("../")) {
          violations.push({ file: rel, specifier: spec });
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test("@auroragl/sessions only depends on @auroragl/core", () => {
    const files = walkSourceFiles(join(ROOT_DIR, "packages/sessions/src"));
    const violations: Array<{ file: string; specifier: string }> = [];
    for (const { rel, full } of files) {
      const content = readFileSync(full, "utf8");
      for (const spec of extractExternalSpecifiers(content)) {
        if (!spec.startsWith("./") && !spec.startsWith("../") && !spec.startsWith("@auroragl/core")) {
          violations.push({ file: rel, specifier: spec });
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test("@auroragl/react and @auroragl/ui have ZERO @/ host or PanelUI imports", () => {
    for (const pkg of ["packages/react/src", "packages/ui/src"]) {
      const files = walkSourceFiles(join(ROOT_DIR, pkg));
      const violations: Array<{ file: string; specifier: string }> = [];
      for (const { rel, full } of files) {
        const content = readFileSync(full, "utf8");
        for (const spec of extractExternalSpecifiers(content)) {
          if (spec.startsWith("@/") || spec.includes("panelui")) {
            violations.push({ file: `${pkg}/${rel}`, specifier: spec });
          }
        }
      }
      expect(violations).toEqual([]);
    }
  });

  test("Charterm UI chrome .tsx files only use approved PanelUI / cn host imports", () => {
    const tsxFiles = walkSourceFiles(AURORA_DIR).filter((f) => f.rel.endsWith(".tsx"));
    const violations: Array<{ file: string; specifier: string }> = [];
    for (const { rel, full } of tsxFiles) {
      const content = readFileSync(full, "utf8");
      for (const spec of extractExternalSpecifiers(content)) {
        if (spec.startsWith("@/") && !ALLOWED_UI_CHROME_IMPORTS.has(spec)) {
          violations.push({ file: rel, specifier: spec });
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test("only packages/core/src/adapters.ts touches window.localStorage directly", () => {
    const allFiles = [
      ...walkSourceFiles(join(ROOT_DIR, "packages/core/src")),
      ...walkSourceFiles(join(ROOT_DIR, "packages/react/src")),
      ...walkSourceFiles(join(ROOT_DIR, "packages/sessions/src")),
      ...walkSourceFiles(join(ROOT_DIR, "packages/ui/src")),
    ];
    const hits: string[] = [];
    for (const { rel, full } of allFiles) {
      if (rel === "adapters.ts") continue;
      const content = readFileSync(full, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      if (/\blocalStorage\b/.test(content)) {
        hits.push(rel);
      }
    }
    expect(hits).toEqual([]);
  });
});
