#!/usr/bin/env bun
/**
 * Product packaging helpers for personal (non-commercial) release hygiene.
 *
 * Usage:
 *   bun run package:check     # validate brand + model env readiness
 *   bun run package:dist      # production build + slim dist inventory
 *   bun run package:brand     # list brand presets to choose from
 * Does not publish anywhere. Safe local-only packaging.
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

import {
  BRAND_PRESETS,
  DEFAULT_BRAND_ID,
  getActiveBrandId,
  listBrandPresets,
  type BrandId,
} from "../lib/brand/presets.ts";

const ROOT = process.cwd();
const DIST_META = join(ROOT, "dist-meta");

type Mode = "check" | "dist" | "brand";

function parseMode(argv: string[]): Mode {
  const arg = argv[2] ?? "check";
  if (arg === "check" || arg === "dist" || arg === "brand") return arg;
  console.error(`Unknown mode: ${arg}. Use check | dist | brand`);
  process.exit(1);
}

function section(title: string) {
  console.log(`\n▸ ${title}`);
}

function ok(msg: string) {
  console.log(`  ✓ ${msg}`);
}

function warn(msg: string) {
  console.log(`  ⚠ ${msg}`);
}

function fail(msg: string): never {
  console.error(`  ✗ ${msg}`);
  process.exit(1);
}

function runCheck() {
  section("Brand");
  const brandId = getActiveBrandId();
  const brand = BRAND_PRESETS[brandId];
  ok(`active brand: ${brand.id} — "${brand.name}"`);
  ok(`mark: ${brand.mark} · monogram: ${brand.monogram}`);
  ok(`accent: ${brand.accent}`);

  section("Model defaults (product)");
  const model = process.env.DEEPSEEK_MODEL ?? "deepseek-flash";
  const rawEffort = (process.env.DEEPSEEK_REASONING_EFFORT ?? "high").trim().toLowerCase();
  const validEfforts = new Set(["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"]);
  const effort = rawEffort || "high";
  const thinking = process.env.DEEPSEEK_THINKING ?? (effort === "none" ? "(disabled via effort=none)" : "(client default: on)");
  ok(`model: ${model}`);
  ok(`reasoningEffort: ${effort}`);
  ok(`thinking env: ${thinking}`);

  if (model !== "deepseek-flash") {
    warn(`expected deepseek-flash for product default (got ${model})`);
  }
  if (!validEfforts.has(effort)) {
    warn(`unknown DEEPSEEK_REASONING_EFFORT "${effort}" — expected none|low|high|max (aliases: minimal, medium, xhigh, ultra)`);
  }

  section("Secrets hygiene");
  if (existsSync(join(ROOT, ".env.local"))) {
    ok(".env.local present (gitignored)");
  } else {
    warn(".env.local missing — copy from .env.example for local run");
  }
  if (process.env.DEEPSEEK_API_KEY) {
    ok("DEEPSEEK_API_KEY is set in this process");
  } else {
    warn("DEEPSEEK_API_KEY not in env of this process (ok if only in .env.local)");
  }

  section("Required paths");
  for (const p of [
    "crates/charterm_server/src/lib.rs",
    "crates/charterm_server/src/ai/mod.rs",
    "crates/charterm_server/src/routes/chat.rs",
    "crates/charterm_server/src/routes/desk_watchlist.rs",
    "crates/charterm_server/src/routes/desk_structure.rs",
    "crates/charterm_server/src/routes/desk_structure_scan.rs",
    "lib/brand/presets.ts",
    "lib/desk/watchlist.ts",
    "components/brand/product-logo.tsx",
    "components/shell/desk-shell.tsx",
    "components/shell/rail-nav.tsx",
    "Dockerfile",
    "docs/3-operations/branding-packaging.md",
    "docs/2-architecture/system-spec.md",
  ]) {
    if (!existsSync(join(ROOT, p))) fail(`missing ${p}`);
    ok(p);
  }

  console.log("\nPackage check passed.\n");
}

function runBrandList() {
  section("Brand presets (personal, non-commercial)");
  console.log(
    "  Set PUBLIC_BRAND_ID=<id> (fallback: NEXT_PUBLIC_BRAND_ID; optional: DEFAULT_BRAND_ID) in .env.local\n",
  );
  for (const b of listBrandPresets()) {
    const active = b.id === getActiveBrandId() ? " ← active" : "";
    console.log(`  ${b.id.padEnd(12)}  ${b.name.padEnd(12)}  mark=${b.mark}${active}`);
    console.log(`               ${b.vibe}`);
    console.log(`               "${b.tagline}"\n`);
  }
  console.log(`  Default id: ${DEFAULT_BRAND_ID}`);
  console.log("  Full comparison: docs/3-operations/branding-packaging.md\n");
}

function runDist() {
  runCheck();

  section("Production build");
  const build = spawnSync("bun", ["run", "build"], {
    cwd: ROOT,
    stdio: "inherit",
    env: process.env,
  });
  if (build.status !== 0) fail("bun run build failed");

  section("Write dist metadata");
  mkdirSync(DIST_META, { recursive: true });
  const brandId = getActiveBrandId() as BrandId;
  const brand = BRAND_PRESETS[brandId];
  const meta = {
    packagedAt: new Date().toISOString(),
    product: {
      brandId: brand.id,
      name: brand.name,
      title: brand.title,
      accent: brand.accent,
      mark: brand.mark,
    },
    model: {
      id: process.env.DEEPSEEK_MODEL ?? "deepseek-flash",
      reasoningEffort: process.env.DEEPSEEK_REASONING_EFFORT ?? "high",
      thinkingDefault: "enabled",
    },
    personalUse: true,
    commercial: false,
    notes: [
      "Not for commercial redistribution without license review of deps.",
      "Forex tools are educational heuristics only.",
      "Choose brand via PUBLIC_BRAND_ID (fallback: NEXT_PUBLIC_BRAND_ID) — see docs/3-operations/branding-packaging.md",
    ],
  };
  const out = join(DIST_META, "product.json");
  writeFileSync(out, JSON.stringify(meta, null, 2) + "\n", "utf8");
  ok(`wrote ${out}`);

  console.log("\nDist packaging complete.");
  console.log("  Next: docker build -t charterm:local .");
  console.log("  Or:   bun start\n");
}

const mode = parseMode(process.argv);
if (mode === "check") runCheck();
else if (mode === "brand") runBrandList();
else runDist();
