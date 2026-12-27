import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  MAX_SHELL_CSS_BYTES,
  MAX_SHELL_PRELOAD_COUNT,
  MAX_SHELL_RAW_BYTES,
  analyzeShellPreloads,
  formatBudgetErrors,
} from "./check-bundle-budget.mts";

describe("check-bundle-budget", () => {
  test("flags forbidden lib-blog-diagrams, lib-assistant, and lib-flow preloads and CSS", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-budget-"));
    try {
      fs.mkdirSync(path.join(dir, "assets/js/async"), { recursive: true });
      fs.mkdirSync(path.join(dir, "assets/css/async"), { recursive: true });
      fs.writeFileSync(path.join(dir, "assets/css/async/lib-blog-diagrams.111.css"), "w".repeat(40));
      fs.writeFileSync(path.join(dir, "assets/js/async/lib-blog-diagrams.abc.js"), "x".repeat(100));
      fs.writeFileSync(path.join(dir, "assets/js/async/lib-assistant.def.js"), "y".repeat(100));
      fs.writeFileSync(path.join(dir, "assets/js/async/lib-flow.ghi.js"), "z".repeat(50));
      const html = [
        '<link rel="stylesheet" href="/assets/css/async/lib-blog-diagrams.111.css"/>',
        '<link rel="modulepreload" href="/assets/js/async/lib-blog-diagrams.abc.js"/>',
        '<link rel="modulepreload" href="/assets/js/async/lib-assistant.def.js"/>',
        '<link rel="modulepreload" href="/assets/js/async/lib-flow.ghi.js"/>',
      ].join("");
      const report = analyzeShellPreloads(html, dir);
      expect(report.forbiddenHits).toHaveLength(4);
      expect(report.forbiddenHits).toContain("assets/js/async/lib-flow.ghi.js");
      expect(report.missingFiles).toEqual([]);
      expect(report.totalBytes).toBe(250);
      const errors = formatBudgetErrors(report);
      expect(errors[0]).toContain("lib-blog-diagrams");
      expect(errors[0]).toContain("lib-flow");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test("parses link tags regardless of attribute order and quote style", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-budget-attr-"));
    try {
      fs.mkdirSync(path.join(dir, "assets/js"), { recursive: true });
      fs.mkdirSync(path.join(dir, "assets/css"), { recursive: true });
      fs.writeFileSync(path.join(dir, "assets/js/vendor.1.js"), "a".repeat(128));
      fs.writeFileSync(path.join(dir, "assets/js/vendor.2.js"), "b".repeat(64));
      fs.writeFileSync(path.join(dir, "assets/css/app.css"), "c".repeat(32));
      const html = [
        "<link href='/assets/js/vendor.1.js' rel='modulepreload' crossorigin />",
        '<link data-rel="ignored" href="/assets/js/vendor.2.js" rel="modulepreload">',
        "<link href='/assets/css/app.css' rel='stylesheet'>",
        '<link href="//cdn.example.com/skip.js" rel="modulepreload">',
      ].join("");
      const report = analyzeShellPreloads(html, dir);
      expect(report.preloads).toEqual([
        "assets/js/vendor.1.js",
        "assets/js/vendor.2.js",
        "/cdn.example.com/skip.js",
      ]);
      expect(report.stylesheets).toEqual(["assets/css/app.css"]);
      expect(report.stylesheetBytes).toBe(32);
      expect(report.totalBytes).toBe(192);
      // Leading slash is stripped only once, so //cdn... stays /cdn... and is flagged missing
      expect(report.missingFiles).toEqual(["/cdn.example.com/skip.js"]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test("rejects missing preload files instead of skipping silently", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-budget-miss-"));
    try {
      const html = '<link rel="modulepreload" href="/assets/js/missing.js"/>';
      const report = analyzeShellPreloads(html, dir);
      expect(report.missingFiles).toEqual(["assets/js/missing.js"]);
      expect(formatBudgetErrors(report)).toEqual([
        "Missing preload files referenced in _shell.html: assets/js/missing.js",
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test("rejects preload count and raw byte budgets when exceeded", () => {
    const overCount = formatBudgetErrors({
      preloads: Array.from({ length: MAX_SHELL_PRELOAD_COUNT + 1 }, (_, i) => `assets/js/c${i}.js`),
      stylesheets: [],
      stylesheetBytes: 0,
      totalBytes: 100,
      forbiddenHits: [],
      missingFiles: [],
    });
    expect(overCount).toEqual([
      `Too many modulepreload entries: ${MAX_SHELL_PRELOAD_COUNT + 1} > ${MAX_SHELL_PRELOAD_COUNT}`,
    ]);

    const overBytes = formatBudgetErrors({
      preloads: ["assets/js/big.js"],
      stylesheets: [],
      stylesheetBytes: 0,
      totalBytes: MAX_SHELL_RAW_BYTES + 1,
      forbiddenHits: [],
      missingFiles: [],
    });
    expect(overBytes).toEqual([
      `Shell preload bytes exceed budget: ${MAX_SHELL_RAW_BYTES + 1} > ${MAX_SHELL_RAW_BYTES}`,
    ]);
  });

  test("rejects stylesheet byte budget overflow and missing stylesheet files", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-budget-css-"));
    try {
      const report = analyzeShellPreloads('<link rel="stylesheet" href="/assets/css/missing.css"/>', dir);
      expect(report.stylesheetBytes).toBe(0);
      expect(report.missingFiles).toEqual(["assets/css/missing.css"]);
      expect(formatBudgetErrors(report)).toEqual([
        "Missing preload files referenced in _shell.html: assets/css/missing.css",
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }

    const overCss = formatBudgetErrors({
      preloads: [],
      stylesheets: ["assets/css/huge.css"],
      stylesheetBytes: MAX_SHELL_CSS_BYTES + 1,
      totalBytes: 0,
      forbiddenHits: [],
      missingFiles: [],
    });
    expect(overCss).toEqual([
      `Shell stylesheet bytes exceed budget: ${MAX_SHELL_CSS_BYTES + 1} > ${MAX_SHELL_CSS_BYTES}`,
    ]);
  });

  test("passes clean terminal shell within count and byte budgets", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-budget-ok-"));
    try {
      fs.mkdirSync(path.join(dir, "assets/js"), { recursive: true });
      fs.writeFileSync(path.join(dir, "assets/js/index.123.js"), "a".repeat(1024));
      const html = '<link rel="modulepreload" href="/assets/js/index.123.js"/>';
      const report = analyzeShellPreloads(html, dir);
      expect(formatBudgetErrors(report)).toEqual([]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
