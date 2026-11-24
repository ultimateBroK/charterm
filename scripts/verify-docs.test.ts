import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");
const MAX_IMAGE_BYTES = 650 * 1024; // 650 KB cap per committed doc asset

const MANAGED_DOCS = [
  "README.md",
  "docs/README.md",
  "docs/1-user-guide/overview.md",
  "docs/1-user-guide/mt5-telegram.md",
  "docs/1-user-guide/zen-wellness.md",
  "docs/1-user-guide/prompts.md",
  "docs/1-user-guide/concepts.md",
  "docs/2-architecture/system-spec.md",
  "docs/2-architecture/tools-api.md",
  "docs/2-architecture/database.md",
  "docs/3-operations/workflows.md",
  "docs/3-operations/branding-packaging.md",
] as const;

const LEAF_DOCS = MANAGED_DOCS.filter(
  (p) => p !== "README.md" && p !== "docs/README.md",
);

const REQUIRED_VISUAL_ASSETS = [
  "docs/assets/hero-showcase.png",
  "docs/assets/hubs-showcase.png",
  "docs/assets/theme-split.png",
  "docs/assets/screens/terminal.png",
  "docs/assets/screens/command-palette.png",
  "docs/assets/screens/macro.png",
  "docs/assets/screens/portfolio.png",
  "docs/assets/screens/shadow-audit.png",
  "docs/assets/screens/playbook.png",
  "docs/assets/screens/copilot.png",
] as const;

function readRepoFile(relPath: string): string {
  return readFileSync(path.join(ROOT, relPath), "utf8");
}

function extractRelativeTargets(markdown: string): string[] {
  const targets: string[] = [];
  const mdRe = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  for (const m of markdown.matchAll(mdRe)) {
    targets.push(m[1]!);
  }
  const htmlRe = /(?:href|src)=["']([^"']+)["']/g;
  for (const m of markdown.matchAll(htmlRe)) {
    targets.push(m[1]!);
  }
  return targets.filter(
    (t) =>
      !t.startsWith("http://") &&
      !t.startsWith("https://") &&
      !t.startsWith("mailto:") &&
      !t.startsWith("#") &&
      !t.startsWith("data:"),
  );
}

function extractApiRoutesFromCode(): string[] {
  const src = readRepoFile("src/routes/api.$.ts");
  const matches = [...src.matchAll(/^\s*"(\/api\/[^"]+)":\s*\(\)\s*=>/gm)];
  return matches.map((m) => m[1]!).sort();
}

function extractServerToolNamesFromCode(): string[] {
  const constants = readRepoFile("lib/ai/prompts/constants.ts");
  const blockMatch = constants.match(/export const TOOLS\s*=\s*\{([\s\S]*?)\}\s*as const/);
  if (!blockMatch) throw new Error("Could not parse TOOLS in lib/ai/prompts/constants.ts");
  return [...blockMatch[1]!.matchAll(/:\s*"([a-z_]+)"/g)].map((m) => m[1]!).sort();
}

function extractIndicatorPresetsFromCode(): string[] {
  const src = readRepoFile("lib/desk/indicator-profiles.ts");
  const blockMatch = src.match(/export type IndicatorPresetId\s*=([\s\S]*?);/);
  if (!blockMatch) throw new Error("Could not parse IndicatorPresetId");
  return [...blockMatch[1]!.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]!).sort();
}

function countPanelUiPrimitives(): number {
  const entries = readdirSync(path.join(ROOT, "components/panelui"));
  return entries.filter((name) => !name.includes(".test.")).length;
}

describe("Charterm docs integrity & live-codebase parity", () => {
  test("all required showcase and hub screenshot assets exist, are valid PNGs, and stay <= 650 KB", () => {
    const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const rel of REQUIRED_VISUAL_ASSETS) {
      const abs = path.join(ROOT, rel);
      expect(existsSync(abs), `Missing visual asset: ${rel}`).toBe(true);
      const stat = statSync(abs);
      expect(stat.size, `Asset empty: ${rel}`).toBeGreaterThan(8_000);
      expect(
        stat.size,
        `Asset ${rel} is ${Math.round(stat.size / 1024)} KB (> 650 KB limit)`,
      ).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
      const head = readFileSync(abs).subarray(0, 8);
      expect(head.equals(PNG_MAGIC), `Asset ${rel} is not a valid PNG`).toBe(true);
    }
  });

  test("every relative link and image reference across README.md and docs/ resolves on disk", () => {
    for (const docPath of MANAGED_DOCS) {
      const content = readRepoFile(docPath);
      const docDir = path.dirname(path.join(ROOT, docPath));
      const targets = extractRelativeTargets(content);
      expect(targets.length, `Expected links/images in ${docPath}`).toBeGreaterThan(0);

      for (const rawTarget of targets) {
        const cleanTarget = rawTarget.split("#")[0]!.split("?")[0]!;
        if (!cleanTarget) continue;
        const resolved = path.resolve(docDir, cleanTarget);
        expect(
          existsSync(resolved),
          `Broken link/image in ${docPath}: "${rawTarget}" -> ${resolved}`,
        ).toBe(true);
      }
    }
  });

  test("README.md embeds hero showcase, hubs mosaic, light/dark split, and Mermaid architecture diagram", () => {
    const readme = readRepoFile("README.md");
    expect(readme).toContain("docs/assets/hero-showcase.png");
    expect(readme).toContain("docs/assets/hubs-showcase.png");
    expect(readme).toContain("docs/assets/theme-split.png");
    expect(readme).toContain("```mermaid");
    expect(readme).not.toContain("1386 tests");
    expect(readme).not.toContain("31 REST APIs");
    expect(readme).not.toContain("7 Telegram APIs");
  });

  test("every leaf doc includes top navigation bar and bottom Next reading link", () => {
    for (const docPath of LEAF_DOCS) {
      const content = readRepoFile(docPath);
      const firstLines = content.split("\n").slice(0, 12).join("\n");
      const lastLines = content.split("\n").slice(-10).join("\n");
      expect(firstLines, `${docPath} missing top breadcrumb bar`).toContain("Docs Index");
      expect(lastLines, `${docPath} missing bottom reading footer`).toMatch(/Next|Back to Docs Index/);
    }
  });

  test("tools-api.md documents all live REST API routes and zero removed endpoints", () => {
    const liveRoutes = extractApiRoutesFromCode();
    expect(liveRoutes.length).toBe(34);

    const toolsApiDoc = readRepoFile("docs/2-architecture/tools-api.md");
    for (const route of liveRoutes) {
      expect(toolsApiDoc, `Missing live API route in tools-api.md: ${route}`).toContain(route);
    }

    for (const docPath of MANAGED_DOCS) {
      const content = readRepoFile(docPath);
      expect(
        content,
        `Removed endpoint /api/telegram/dispatch-signal still referenced in ${docPath}`,
      ).not.toContain("/api/telegram/dispatch-signal");
      expect(
        content,
        `Unresolved placeholder "? check route" still in ${docPath}`,
      ).not.toContain("? check route");
    }
  });

  test("all 17 live AI tools are documented in README.md, tools-api.md, and prompts.md", () => {
    const liveTools = extractServerToolNamesFromCode();
    expect(liveTools.length).toBe(17);

    for (const targetDoc of [
      "README.md",
      "docs/2-architecture/tools-api.md",
      "docs/1-user-guide/prompts.md",
    ]) {
      const content = readRepoFile(targetDoc);
      for (const tool of liveTools) {
        expect(content, `Missing AI tool "${tool}" in ${targetDoc}`).toContain(tool);
      }
    }
  });

  test("overview.md documents all 8 indicator presets and Playbook/Trading sound packs + neural TTS", () => {
    const presets = extractIndicatorPresetsFromCode();
    expect(presets.length).toBe(8);

    const overview = readRepoFile("docs/1-user-guide/overview.md");
    for (const preset of presets) {
      expect(overview, `Missing indicator preset "${preset}" in overview.md`).toContain(preset);
    }
    for (const pack of ["tos", "mt5", "ctrader", "bloomberg", "binance", "robinhood", "voice", "studio", "meme"]) {
      expect(overview, `Missing sound pack "${pack}" in overview.md`).toContain(pack);
    }
    expect(overview).toContain("/api/audio/tts");
    expect(overview).toContain("../assets/screens/terminal.png");
  });

  test("system-spec.md matches live PanelUI primitive count (38) and includes Mermaid diagrams", () => {
    const primitiveCount = countPanelUiPrimitives();
    expect(primitiveCount).toBe(38);

    const spec = readRepoFile("docs/2-architecture/system-spec.md");
    expect(spec).toContain(`${primitiveCount}`);
    expect(spec).toContain("PanelUI");
    expect(spec).toContain("```mermaid");
    expect(spec).toContain("/api/audio/tts");
  });

  test("database.md reflects 5-column trading_signals unique index and snapshot_json", () => {
    const dbDoc = readRepoFile("docs/2-architecture/database.md");
    expect(dbDoc).toContain("snapshot_json");
    expect(dbDoc).toContain("active_stop_loss");
    expect(dbDoc).toContain("confirmed_bar_time");
    expect(dbDoc).toContain("source");
    expect(dbDoc).toContain("setup");
    expect(dbDoc).toContain("```mermaid");
  });

  test("branding-packaging.md matches pixi.toml deps and drops stale packages", () => {
    const pixiToml = readRepoFile("pixi.toml");
    const opsDoc = readRepoFile("docs/3-operations/branding-packaging.md");

    expect(pixiToml).toContain("kokoro-onnx");
    expect(pixiToml).toContain("piper-tts");
    expect(opsDoc).toContain("kokoro-onnx");
    expect(opsDoc).toContain("piper-tts");
    expect(opsDoc).not.toContain("graphifyy");
    expect(opsDoc).not.toContain("pyarrow");
    expect(opsDoc).not.toContain("nltk");
  });
});
