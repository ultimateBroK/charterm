import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeShellPreloads, formatBudgetErrors } from "./check-bundle-budget.mts";

describe("check-bundle-budget", () => {
  test("flags forbidden lib-blog-diagrams and lib-assistant preloads and CSS", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-budget-"));
    fs.mkdirSync(path.join(dir, "assets/js/async"), { recursive: true });
    fs.writeFileSync(path.join(dir, "assets/js/async/lib-blog-diagrams.abc.js"), "x".repeat(100));
    fs.writeFileSync(path.join(dir, "assets/js/async/lib-assistant.def.js"), "y".repeat(100));
    const html = [
      '<link rel="stylesheet" href="/assets/css/async/lib-blog-diagrams.111.css"/>',
      '<link rel="modulepreload" href="/assets/js/async/lib-blog-diagrams.abc.js"/>',
      '<link rel="modulepreload" href="/assets/js/async/lib-assistant.def.js"/>',
    ].join("");
    const report = analyzeShellPreloads(html, dir);
    expect(report.forbiddenHits).toHaveLength(3);
    expect(report.totalBytes).toBe(200);
    expect(formatBudgetErrors(report)[0]).toContain("lib-blog-diagrams");
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test("passes clean terminal shell within count and byte budgets", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-budget-ok-"));
    fs.mkdirSync(path.join(dir, "assets/js"), { recursive: true });
    fs.writeFileSync(path.join(dir, "assets/js/index.123.js"), "a".repeat(1024));
    const html = '<link rel="modulepreload" href="/assets/js/index.123.js"/>';
    const report = analyzeShellPreloads(html, dir);
    expect(formatBudgetErrors(report)).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
