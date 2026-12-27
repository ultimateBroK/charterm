import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cleanTargetDebug, planTargetCleanup } from "./clean-target.mts";

describe("clean-target", () => {
  test("dryRun reports target/debug bytes without deleting anything", () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-target-dry-"));
    try {
      fs.mkdirSync(path.join(targetDir, "debug/deps"), { recursive: true });
      fs.mkdirSync(path.join(targetDir, "release"), { recursive: true });
      fs.writeFileSync(path.join(targetDir, "debug/deps/a.o"), "x".repeat(300));
      fs.writeFileSync(path.join(targetDir, "release/charterm_server"), "bin");

      const plan = planTargetCleanup(targetDir);
      expect(plan.exists).toBe(true);
      expect(plan.debugBytes).toBe(300);

      const res = cleanTargetDebug(targetDir, true);
      expect(res).toEqual({ removed: false, bytesFreed: 300 });
      expect(fs.existsSync(path.join(targetDir, "debug/deps/a.o"))).toBe(true);
      expect(fs.existsSync(path.join(targetDir, "release/charterm_server"))).toBe(true);
    } finally {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  });

  test("removes only target/debug and preserves target/release", () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-target-rm-"));
    try {
      fs.mkdirSync(path.join(targetDir, "debug/build"), { recursive: true });
      fs.mkdirSync(path.join(targetDir, "release"), { recursive: true });
      fs.writeFileSync(path.join(targetDir, "debug/build/item.o"), "y".repeat(120));
      fs.writeFileSync(path.join(targetDir, "release/charterm_server"), "keep");
      fs.writeFileSync(path.join(targetDir, "CACHEDIR.TAG"), "tag");

      const res = cleanTargetDebug(targetDir, false);
      expect(res).toEqual({ removed: true, bytesFreed: 120 });
      expect(fs.existsSync(path.join(targetDir, "debug"))).toBe(false);
      expect(fs.existsSync(path.join(targetDir, "release/charterm_server"))).toBe(true);
      expect(fs.existsSync(path.join(targetDir, "CACHEDIR.TAG"))).toBe(true);
    } finally {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  });

  test("handles missing target/debug cleanly", () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-target-miss-"));
    try {
      const res = cleanTargetDebug(targetDir, false);
      expect(res).toEqual({ removed: false, bytesFreed: 0 });
    } finally {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  });
});
