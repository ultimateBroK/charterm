#!/usr/bin/env bun
import fs from "node:fs";
import path from "node:path";

export const FORBIDDEN_SHELL_PATTERNS = [
  /lib-blog-diagrams/,
  /lib-assistant/,
  /lib-flow/,
] as const;

export const MAX_SHELL_PRELOAD_COUNT = 32;
export const MAX_SHELL_RAW_BYTES = 2_147_504;
export const MAX_SHELL_CSS_BYTES = 983_040;

export interface ShellPreloadReport {
  preloads: string[];
  stylesheets: string[];
  stylesheetBytes: number;
  totalBytes: number;
  forbiddenHits: string[];
  missingFiles: string[];
}

function getLinkAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const match = tag.match(re);
  return match ? (match[1] ?? match[2] ?? null) : null;
}

export function analyzeShellPreloads(
  html: string,
  clientDir: string,
): ShellPreloadReport {
  const preloadSet = new Set<string>();
  const stylesheetSet = new Set<string>();
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const rel = getLinkAttr(tag, "rel");
    const href = getLinkAttr(tag, "href");
    if (!rel || !href) continue;
    const relTokens = rel.trim().toLowerCase().split(/\s+/);
    const normalized = href.startsWith("/") ? href.slice(1) : href;
    if (!normalized) continue;
    if (relTokens.includes("modulepreload")) preloadSet.add(normalized);
    if (relTokens.includes("stylesheet")) stylesheetSet.add(normalized);
  }
  const preloads = Array.from(preloadSet);
  const stylesheets = Array.from(stylesheetSet);
  let totalBytes = 0;
  let stylesheetBytes = 0;
  const missingFiles: string[] = [];
  for (const rel of preloads) {
    const full = path.join(clientDir, rel);
    if (fs.existsSync(full)) {
      totalBytes += fs.statSync(full).size;
    } else {
      missingFiles.push(rel);
    }
  }
  for (const rel of stylesheets) {
    const full = path.join(clientDir, rel);
    if (fs.existsSync(full)) {
      stylesheetBytes += fs.statSync(full).size;
    } else {
      missingFiles.push(rel);
    }
  }
  const forbiddenHits = [...preloads, ...stylesheets].filter((rel) =>
    FORBIDDEN_SHELL_PATTERNS.some((re) => re.test(rel)),
  );
  return { preloads, stylesheets, stylesheetBytes, totalBytes, forbiddenHits, missingFiles };
}

export function formatBudgetErrors(report: ShellPreloadReport): string[] {
  const errors: string[] = [];
  if (report.missingFiles.length > 0) {
    errors.push(
      `Missing preload files referenced in _shell.html: ${report.missingFiles.join(", ")}`,
    );
  }
  if (report.forbiddenHits.length > 0) {
    errors.push(
      `Forbidden route-only assets preloaded in _shell.html: ${report.forbiddenHits.join(", ")}`,
    );
  }
  if (report.preloads.length > MAX_SHELL_PRELOAD_COUNT) {
    errors.push(
      `Too many modulepreload entries: ${report.preloads.length} > ${MAX_SHELL_PRELOAD_COUNT}`,
    );
  }
  if (report.totalBytes > MAX_SHELL_RAW_BYTES) {
    errors.push(
      `Shell preload bytes exceed budget: ${report.totalBytes} > ${MAX_SHELL_RAW_BYTES}`,
    );
  }
  if (report.stylesheetBytes > MAX_SHELL_CSS_BYTES) {
    errors.push(
      `Shell stylesheet bytes exceed budget: ${report.stylesheetBytes} > ${MAX_SHELL_CSS_BYTES}`,
    );
  }
  return errors;
}

if (import.meta.main) {
  const clientDir = path.resolve(process.cwd(), "dist/client");
  const shellPath = path.join(clientDir, "_shell.html");
  if (!fs.existsSync(shellPath)) {
    console.error(`[check:bundle] Missing ${shellPath} — run \`bun run build\` first.`);
    process.exit(1);
  }
  const report = analyzeShellPreloads(fs.readFileSync(shellPath, "utf8"), clientDir);
  const errors = formatBudgetErrors(report);
  console.log(
    `[check:bundle] preloads=${report.preloads.length} rawBytes=${report.totalBytes} css=${report.stylesheets.length} cssBytes=${report.stylesheetBytes}`,
  );
  if (errors.length > 0) {
    for (const e of errors) console.error(`[check:bundle] FAIL: ${e}`);
    process.exit(1);
  }
  console.log("[check:bundle] PASS");
}
