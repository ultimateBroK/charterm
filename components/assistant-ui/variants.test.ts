import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { toolGroupVariants } from "./tool-group";
import { reasoningVariants } from "./reasoning";

describe("assistant-ui tailwind-variants consolidation", () => {
  it("resolves toolGroupVariants defaults and all 3 variants", () => {
    expect(toolGroupVariants()).toContain("aui-tool-group-root");
    expect(toolGroupVariants()).toContain("rounded-lg border py-3");
    expect(toolGroupVariants({ variant: "ghost" })).not.toContain("rounded-lg");
    expect(toolGroupVariants({ variant: "muted" })).toContain("bg-muted/30");
  });

  it("resolves reasoningVariants defaults and all 3 variants", () => {
    expect(reasoningVariants()).toContain("aui-reasoning-root");
    expect(reasoningVariants()).not.toContain("bg-muted/40");
    expect(reasoningVariants({ variant: "muted" })).toContain("bg-muted/40");
    expect(reasoningVariants({ variant: "outline" })).toContain("mb-2.5");
  });

  it("preserves semantic font-size tokens alongside text color classes when className is passed", () => {
    const merged = reasoningVariants({
      variant: "muted",
      className: "text-sm text-muted-foreground text-caption text-bull",
    });
    expect(merged).toContain("text-caption");
    expect(merged).toContain("text-bull");
    expect(merged).not.toContain("text-sm");
    expect(merged).not.toContain("text-muted-foreground");
  });

  it("removes class-variance-authority from package.json and assistant-ui sources", () => {
    const pkg = JSON.parse(
      readFileSync(resolve(process.cwd(), "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };
    expect(pkg.dependencies?.["class-variance-authority"]).toBeUndefined();

    for (const rel of [
      "components/assistant-ui/tool-group.tsx",
      "components/assistant-ui/reasoning.tsx",
    ]) {
      const src = readFileSync(resolve(process.cwd(), rel), "utf8");
      expect(src).not.toContain("class-variance-authority");
    }
  });
});
