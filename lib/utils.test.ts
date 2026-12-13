import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cn, tv } from "./utils";

const SEMANTIC_TEXT_TOKENS = [
  "text-micro",
  "text-caption",
  "text-body",
  "text-heading",
  "text-kpi-sm",
  "text-kpi-sub",
  "text-kpi-hero",
] as const;

const HARMONIZED_FILES = [
  "components/portfolio/account-spine.tsx",
  "components/portfolio/prop-buffer-cell.tsx",
  "components/mt5/account-summary-cards.tsx",
  "components/mt5/trading-overview/overview-kpi-bento.tsx",
  "components/mt5/trading-overview/overview-distribution-matrix.tsx",
  "components/mt5/mt5-dashboard.tsx",
  "components/shell/command-bar.tsx",
  "components/shell/status-bar.tsx",
  "components/panelui/progress.tsx",
] as const;

const SUB_11PX_OR_HALF_PX_RE =
  /\btext-\[(?:[0-9]|10)(?:\.[0-9]+)?px\]|\btext-\[[0-9]+\.5px\]/g;

describe("cn and tv semantic typography merge", () => {
  it("preserves text color classes alongside all 7 semantic font-size tokens", () => {
    for (const token of SEMANTIC_TEXT_TOKENS) {
      expect(cn("text-2xl text-foreground", token, "text-bull")).toBe(
        `${token} text-bull`
      );
      expect(cn("text-muted-foreground text-sm", token)).toBe(
        `text-muted-foreground ${token}`
      );
    }
  });

  it("resolves conflicts between standard Tailwind sizes and semantic tokens", () => {
    expect(cn("text-micro", "text-caption", "text-bear")).toBe(
      "text-caption text-bear"
    );
    expect(cn("text-kpi-hero", "text-sm")).toBe("text-sm");
    expect(cn("text-xs text-muted-foreground", "text-micro")).toBe(
      "text-muted-foreground text-micro"
    );
  });

  it("configures tv() to merge semantic font sizes without dropping color classes", () => {
    const kpiValue = tv({ base: "text-2xl text-foreground" });
    expect(kpiValue({ className: "text-kpi-hero text-bull" })).toBe(
      "text-kpi-hero text-bull"
    );

    const kpiLabel = tv({ base: "text-sm text-muted-foreground" });
    expect(kpiLabel({ className: "text-micro" })).toBe(
      "text-muted-foreground text-micro"
    );
  });

  it("uses local lib/utils.ts cn() without depending on the unused npm 'cn' package", () => {
    const pkg = JSON.parse(
      readFileSync(resolve(process.cwd(), "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };
    expect(pkg.dependencies?.cn).toBeUndefined();
    expect(cn("px-2", "px-4")).toBe("px-4");
  });
});

describe("harmonized portfolio & shell typography guardrail", () => {
  it("forbids sub-11px and half-pixel font sizes in harmonized files", () => {
    const root = resolve(import.meta.dir, "..");
    for (const relPath of HARMONIZED_FILES) {
      const content = readFileSync(resolve(root, relPath), "utf8");
      const matches = content.match(SUB_11PX_OR_HALF_PX_RE) ?? [];
      expect({ file: relPath, matches }).toEqual({
        file: relPath,
        matches: [],
      });
    }
  });
});
