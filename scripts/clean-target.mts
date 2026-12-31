#!/usr/bin/env bun
import fs from "node:fs";
import path from "node:path";

export function dirSizeBytes(dir: string): number {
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
      // Ignore vanished temp files or broken symlinks while scanning target/
    }
  }
  return total;
}

function newestMtimeMs(dir: string): number {
  let maxMs = 0;
  try {
    maxMs = fs.lstatSync(dir).mtimeMs;
  } catch {
    return 0;
  }
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return maxMs;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    try {
      if (entry.isDirectory()) {
        const sub = newestMtimeMs(full);
        if (sub > maxMs) maxMs = sub;
      } else {
        const ms = fs.lstatSync(full).mtimeMs;
        if (ms > maxMs) maxMs = ms;
      }
    } catch {
      // Ignore vanished files while scanning
    }
  }
  return maxMs;
}

function buildUnitKey(hashDir: string): string {
  const fpDir = path.join(hashDir, "fingerprint");
  if (fs.existsSync(fpDir)) {
    try {
      const names = fs
        .readdirSync(fpDir)
        .filter((f) => !f.startsWith("invoked") && !f.startsWith("output-"))
        .sort();
      const nonDep = names.filter((f) => !f.startsWith("dep-"));
      const jsonEntry = nonDep.find((f) => f.endsWith(".json"));
      if (jsonEntry) {
        return jsonEntry.replace(/-[0-9a-f]{16}\.json$/, "");
      }
      if (nonDep[0]) {
        return nonDep[0].replace(/-[0-9a-f]{16}$/, "");
      }
    } catch {
      // Fall through to out/ key
    }
  }
  const outDir = path.join(hashDir, "out");
  if (fs.existsSync(outDir)) {
    try {
      const files = fs
        .readdirSync(outDir)
        .map((f) => f.replace(/-[0-9a-f]{16}/, ""))
        .sort();
      return `out:${files.join(",")}`;
    } catch {
      // Fall through
    }
  }
  return "unknown";
}

export interface StaleBuildPlan {
  buildDir: string;
  keepDirs: number;
  removeDirs: string[];
  bytesToFree: number;
}

export function planStaleBuildUnits(
  targetDir: string,
  profile = "release",
  keepPerUnit = 2,
): StaleBuildPlan {
  const resolvedTarget = path.resolve(targetDir);
  const buildDir = path.join(resolvedTarget, profile, "build");
  if (!fs.existsSync(buildDir) || !fs.lstatSync(buildDir).isDirectory()) {
    return { buildDir, keepDirs: 0, removeDirs: [], bytesToFree: 0 };
  }
  const keepCount = Math.max(1, keepPerUnit);
  let keepDirs = 0;
  let bytesToFree = 0;
  const removeDirs: string[] = [];

  for (const pkgEntry of fs.readdirSync(buildDir, { withFileTypes: true })) {
    if (!pkgEntry.isDirectory()) continue;
    const pkgDir = path.join(buildDir, pkgEntry.name);
    const groups = new Map<string, Array<{ dir: string; mtimeMs: number }>>();
    for (const hashEntry of fs.readdirSync(pkgDir, { withFileTypes: true })) {
      if (!hashEntry.isDirectory()) continue;
      if (!/^[0-9a-f]{16}$/.test(hashEntry.name)) continue;
      const hashDir = path.join(pkgDir, hashEntry.name);
      const key = buildUnitKey(hashDir);
      const list = groups.get(key) ?? [];
      list.push({ dir: hashDir, mtimeMs: newestMtimeMs(hashDir) });
      groups.set(key, list);
    }
    for (const items of groups.values()) {
      items.sort((a, b) => b.mtimeMs - a.mtimeMs);
      keepDirs += Math.min(keepCount, items.length);
      for (const stale of items.slice(keepCount)) {
        removeDirs.push(stale.dir);
        bytesToFree += dirSizeBytes(stale.dir);
      }
    }
  }
  return { buildDir, keepDirs, removeDirs, bytesToFree };
}

export function pruneStaleBuildUnits(
  targetDir: string,
  options: { profile?: string; keepPerUnit?: number; dryRun?: boolean } = {},
): { removedCount: number; keptCount: number; bytesFreed: number } {
  const resolvedTarget = path.resolve(targetDir);
  const profile = options.profile ?? "release";
  const expectedPrefix = `${path.join(resolvedTarget, profile, "build")}${path.sep}`;
  const plan = planStaleBuildUnits(resolvedTarget, profile, options.keepPerUnit ?? 2);
  if (options.dryRun) {
    return {
      removedCount: plan.removeDirs.length,
      keptCount: plan.keepDirs,
      bytesFreed: plan.bytesToFree,
    };
  }
  let removedCount = 0;
  for (const dir of plan.removeDirs) {
    const resolved = path.resolve(dir);
    if (!resolved.startsWith(expectedPrefix)) {
      throw new Error(`Refusing to remove unexpected path: ${dir}`);
    }
    fs.rmSync(resolved, { recursive: true, force: true });
    removedCount += 1;
  }
  return {
    removedCount,
    keptCount: plan.keepDirs,
    bytesFreed: plan.bytesToFree,
  };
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
  const onlyPruneRelease = process.argv.includes("--only-prune-release");
  const noPruneRelease = process.argv.includes("--no-prune-release");
  const pruneRelease = onlyPruneRelease || !noPruneRelease;
  const keepArg = process.argv.find((a) => a.startsWith("--keep="));
  const keepPerUnit = keepArg ? Number.parseInt(keepArg.slice("--keep=".length), 10) || 2 : 2;
  const targetDir = path.resolve(process.cwd(), "target");

  if (!onlyPruneRelease) {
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

  if (pruneRelease) {
    const pruned = pruneStaleBuildUnits(targetDir, {
      profile: "release",
      keepPerUnit,
      dryRun,
    });
    const pgb = (pruned.bytesFreed / 1024 / 1024 / 1024).toFixed(2);
    if (dryRun) {
      console.log(
        `[clean:target] dry-run: would prune ${pruned.removedCount} stale release build hashes (${pgb} GB), keeping ${pruned.keptCount}`,
      );
    } else if (pruned.removedCount > 0) {
      console.log(
        `[clean:target] Pruned ${pruned.removedCount} stale release build hashes (${pgb} GB freed), kept ${pruned.keptCount}`,
      );
    } else {
      console.log("[clean:target] release build-dir already clean");
    }
  }
}
