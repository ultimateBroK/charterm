import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  cleanTargetDebug,
  planStaleBuildUnits,
  planTargetCleanup,
  pruneStaleBuildUnits,
} from "./clean-target.mts";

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

  test("prunes stale release build-unit hashes while keeping newest entries per unit", () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-target-prune-"));
    try {
      const base = path.join(targetDir, "release/build/my_crate");
      const hashes = [
        { h: "1111111111111111", mt: 1000, size: 100, unit: "bin-my_crate.json" },
        { h: "2222222222222222", mt: 2000, size: 200, unit: "bin-my_crate.json" },
        { h: "3333333333333333", mt: 3000, size: 300, unit: "bin-my_crate.json" },
        { h: "aaaaaaaaaaaaaaaa", mt: 1500, size: 50, unit: "lib-my_crate.json" },
      ];
      for (const item of hashes) {
        const fp = path.join(base, item.h, "fingerprint");
        const out = path.join(base, item.h, "out");
        fs.mkdirSync(fp, { recursive: true });
        fs.mkdirSync(out, { recursive: true });
        const jsonPath = path.join(fp, item.unit);
        fs.writeFileSync(jsonPath, "{}");
        const outFile = path.join(out, "artifact");
        fs.writeFileSync(outFile, "x".repeat(item.size));
        const t = new Date(item.mt * 1000);
        fs.utimesSync(jsonPath, t, t);
        fs.utimesSync(outFile, t, t);
        fs.utimesSync(fp, t, t);
        fs.utimesSync(out, t, t);
        fs.utimesSync(path.join(base, item.h), t, t);
      }

      const plan = planStaleBuildUnits(targetDir, "release", 2);
      expect(plan.keepDirs).toBe(3);
      expect(plan.removeDirs.length).toBe(1);
      expect(plan.bytesToFree).toBe(102);

      const res = pruneStaleBuildUnits(targetDir, { profile: "release", keepPerUnit: 2 });
      expect(res.removedCount).toBe(1);
      expect(res.keptCount).toBe(3);
      expect(fs.existsSync(path.join(base, "1111111111111111"))).toBe(false);
      expect(fs.existsSync(path.join(base, "2222222222222222"))).toBe(true);
      expect(fs.existsSync(path.join(base, "3333333333333333"))).toBe(true);
      expect(fs.existsSync(path.join(base, "aaaaaaaaaaaaaaaa"))).toBe(true);
    } finally {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  });
});
