#!/usr/bin/env bun
/**
 * Wipe local SQLite (chat history + desk prefs) and re-seed default watchlist.
 *
 *   bun run db:clean
 */
import { Database } from "bun:sqlite";
import { existsSync, unlinkSync } from "node:fs";
import path from "node:path";

import { DEFAULT_WATCHLIST } from "../lib/desk/defaults.ts";
import { WATCHLIST_PREF_KEY } from "../lib/desk/types.ts";

const DB = path.join(process.cwd(), "data", "charterm.sqlite");

function main() {
  console.log("▸ Cleaning database…");
  let db: Database | null = null;
  try {
    db = new Database(DB);
    const countRow = db.query("SELECT COUNT(*) AS cnt FROM kv").get() as { cnt: number } | null;
    const before = countRow?.cnt ?? 0;
    db.run("DELETE FROM kv");
    console.log(`  ✓ cleared ${before} kv rows`);

    const payload = {
      symbols: [...DEFAULT_WATCHLIST],
      updatedAt: new Date().toISOString(),
    };
    db.run("INSERT OR REPLACE INTO kv(key, value, updated_at) VALUES (?, ?, ?)", [
      WATCHLIST_PREF_KEY,
      JSON.stringify(payload),
      payload.updatedAt,
    ]);
    console.log(`  ✓ seeded watchlist: ${payload.symbols.join(", ")}`);
  } catch (e) {
    console.warn("  ⚠ SQL clear failed, removing file:", e);
    if (existsSync(DB)) {
      unlinkSync(DB);
      console.log("  ✓ removed", DB);
    }
  } finally {
    db?.close();
  }
  console.log("\nDatabase clean complete.\n");
}

main();
