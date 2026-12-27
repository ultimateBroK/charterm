#!/usr/bin/env bun
import fs from "node:fs";
import path from "node:path";

function dirSizeBytes(dir: string): number {
  let total = 0;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    try {
      if (entry.isDirectory()) {
        total += dirSizeBytes(full);
      } else if (entry.isFile()) {
        total += fs.lstatSync(full).size;
      }
    } catch {
      // Ignore vanished temp files or broken symlinks while scanning target/debug
    }
  }
  return total;
}

export function planTargetCleanup(targetDir: string): {
  debugDir: string;
  exists: boolean;
  debugBytes: number;
} {
  const resolvedTarget = path.resolve(targetDir);
  const debugDir = path.join(resolvedTarget, "debug");
  if (!fs.existsSync(debugDir)) {
    return { debugDir, exists: false, debugBytes: 0 };
  }
  const stat = fs.lstatSync(debugDir);
  if (!stat.isDirectory()) {
    return { debugDir, exists: false, debugBytes: 0 };
  }
  return { debugDir, exists: true, debugBytes: dirSizeBytes(debugDir) };
}

export function cleanTargetDebug(
  targetDir: string,
  dryRun = false,
): { removed: boolean; bytesFreed: number } {
  const resolvedTarget = path.resolve(targetDir);
  const expectedDebugDir = path.join(resolvedTarget, "debug");
  const plan = planTargetCleanup(targetDir);
  if (!plan.exists) {
    return { removed: false, bytesFreed: 0 };
  }
  if (path.resolve(plan.debugDir) !== expectedDebugDir) {
    throw new Error(`Refusing to remove unexpected path: ${plan.debugDir}`);
  }
  if (dryRun) {
    return { removed: false, bytesFreed: plan.debugBytes };
  }
  fs.rmSync(plan.debugDir, { recursive: true, force: true });
  return { removed: true, bytesFreed: plan.debugBytes };
}

if (import.meta.main) {
  const dryRun = process.argv.includes("--dry-run");
  const targetDir = path.resolve(process.cwd(), "target");
  const res = cleanTargetDebug(targetDir, dryRun);
  const gb = (res.bytesFreed / 1024 / 1024 / 1024).toFixed(2);
  if (dryRun) {
    console.log(`[clean:target] dry-run: would free ${gb} GB from target/debug (target/release preserved)`);
  } else if (res.removed) {
    console.log(`[clean:target] Freed ${gb} GB from target/debug (target/release preserved)`);
  } else {
    console.log("[clean:target] target/debug not present; nothing to clean");
  }
}
