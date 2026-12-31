import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { computeBuildStrategy, pruneUnusedServerOutput } from "./build-prod";

describe("pruneUnusedServerOutput", () => {
  test("removes dist/server while preserving dist/client", () => {
    const distDir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-dist-"));
    try {
      fs.mkdirSync(path.join(distDir, "client"), { recursive: true });
      fs.mkdirSync(path.join(distDir, "server/nested"), { recursive: true });
      fs.writeFileSync(path.join(distDir, "client/index.html"), "<html>ok</html>");
      fs.writeFileSync(path.join(distDir, "server/index.js"), "x".repeat(200));
      fs.writeFileSync(path.join(distDir, "server/nested/chunk.js"), "y".repeat(50));

      const result = pruneUnusedServerOutput(distDir);
      expect(result).toEqual({ removed: true, bytesFreed: 250 });
      expect(fs.existsSync(path.join(distDir, "server"))).toBe(false);
      expect(fs.existsSync(path.join(distDir, "client/index.html"))).toBe(true);
    } finally {
      fs.rmSync(distDir, { recursive: true, force: true });
    }
  });

  test("returns removed=false when dist/server does not exist", () => {
    const distDir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-dist-empty-"));
    try {
      fs.mkdirSync(path.join(distDir, "client"), { recursive: true });
      const result = pruneUnusedServerOutput(distDir);
      expect(result).toEqual({ removed: false, bytesFreed: 0 });
    } finally {
      fs.rmSync(distDir, { recursive: true, force: true });
    }
  });
});

describe("computeBuildStrategy", () => {
  test("switches to sequential low-job mode under 10 GiB available RAM", () => {
    const low = computeBuildStrategy(6 * 1024 * 1024 * 1024, 24);
    expect(low.parallel).toBe(false);
    expect(low.cargoJobs).toBe(8);
  });

  test("runs parallel with bounded jobs when RAM headroom is healthy", () => {
    const high = computeBuildStrategy(16 * 1024 * 1024 * 1024, 24);
    expect(high.parallel).toBe(true);
    expect(high.cargoJobs).toBe(12);
  });
});
