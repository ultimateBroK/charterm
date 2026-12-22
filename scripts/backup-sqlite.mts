#!/usr/bin/env bun
/**
 * Consistent online SQLite backup for Charterm (`charterm.sqlite` + `market-history.sqlite`).
 * Uses read-only `VACUUM INTO` -> `PRAGMA integrity_check` -> atomic rename, plus 7 daily / 4 weekly rotation.
 *
 * Usage:
 *   bun run scripts/backup-sqlite.mts [--data-dir data] [--out-dir data/backups] [--weekly] [--restore-test]
 */
import { Database } from "bun:sqlite";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, mkdtempSync, copyFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
function getFlagValue(flag: string, fallback: string): string {
  const idx = args.indexOf(flag);
  if (idx >= 0 && args[idx + 1]) return args[idx + 1]!;
  return fallback;
}

const dataDir = path.resolve(getFlagValue("--data-dir", "data"));
const outDir = path.resolve(getFlagValue("--out-dir", path.join(dataDir, "backups")));
const isWeekly = args.includes("--weekly");
const doRestoreTest = args.includes("--restore-test");
const stamp = new Date().toISOString().slice(0, 10);
const suffix = isWeekly ? `${stamp}-weekly.sqlite` : `${stamp}.sqlite`;

const TARGETS = [
  { name: "charterm", file: "charterm.sqlite", checkTable: "trading_signals" },
  { name: "market-history", file: "market-history.sqlite", checkTable: "historical_candles" },
] as const;

function verifyIntegrity(dbPath: string): void {
  const ro = new Database(dbPath, { readonly: true });
  try {
    const row = ro.query("PRAGMA integrity_check;").get() as { integrity_check?: string } | null;
    if (row?.integrity_check?.toLowerCase() !== "ok") {
      throw new Error(`Integrity check failed for ${dbPath}: ${JSON.stringify(row)}`);
    }
  } finally {
    ro.close();
  }
}

function rotate(dir: string, prefix: string, keepDaily: number, keepWeekly: number): number {
  const files = readdirSync(dir).filter((f) => f.startsWith(`${prefix}-`) && f.endsWith(".sqlite"));
  const daily = files.filter((f) => !f.endsWith("-weekly.sqlite")).sort().reverse();
  const weekly = files.filter((f) => f.endsWith("-weekly.sqlite")).sort().reverse();
  let removed = 0;
  for (const f of [...daily.slice(keepDaily), ...weekly.slice(keepWeekly)]) {
    rmSync(path.join(dir, f), { force: true });
    removed++;
  }
  return removed;
}

function main(): void {
  mkdirSync(outDir, { recursive: true });
  for (const target of TARGETS) {
    const src = path.join(dataDir, target.file);
    if (!existsSync(src)) {
      console.log(`[backup] skip missing ${src}`);
      continue;
    }
    const dest = path.join(outDir, `${target.name}-${suffix}`);
    const tmp = `${dest}.tmp`;
    if (existsSync(tmp)) rmSync(tmp, { force: true });

    const db = new Database(src, { readonly: true });
    try {
      db.query("VACUUM INTO ?1").run(tmp);
    } finally {
      db.close();
    }

    try {
      verifyIntegrity(tmp);
    } catch (err) {
      rmSync(tmp, { force: true });
      throw err;
    }
    renameSync(tmp, dest);
    const bytes = statSync(dest).size;
    const pruned = rotate(outDir, target.name, 7, 4);
    console.log(`[backup] ${target.name} -> ${dest} (${(bytes / 1_048_576).toFixed(2)} MiB, integrity=ok, pruned=${pruned})`);

    if (doRestoreTest) {
      const tmpRestore = mkdtempSync(path.join(os.tmpdir(), `charterm-restore-${target.name}-`));
      try {
        const restoredPath = path.join(tmpRestore, target.file);
        copyFileSync(dest, restoredPath);
        verifyIntegrity(restoredPath);
        const rdb = new Database(restoredPath, { readonly: true });
        try {
          const row = rdb.query(`SELECT COUNT(*) AS cnt FROM ${target.checkTable}`).get() as { cnt: number };
          console.log(`[restore-test] ${target.name}.${target.checkTable} rows=${row.cnt}`);
        } finally {
          rdb.close();
        }
      } finally {
        rmSync(tmpRestore, { recursive: true, force: true });
      }
    }
  }
}

main();
