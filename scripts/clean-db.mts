#!/usr/bin/env tsx
/**
 * Wipe local SQLite (chat history + desk prefs) and re-seed default watchlist.
 *
 *   deno task db:clean
 */
import { existsSync, unlinkSync } from "node:fs";
import path from "node:path";

import { getDb, kvList, kvSet } from "../lib/db/sqlite.ts";
import { DEFAULT_WATCHLIST } from "../lib/desk/defaults.ts";
import { WATCHLIST_PREF_KEY } from "../lib/desk/prefs.ts";

const DB = path.join(process.cwd(), "data", "chat-lab.sqlite");

function main() {
  console.log("▸ Cleaning database…");

  // Close any assumption of singleton by deleting file after disconnect:
  // node:sqlite DatabaseSync doesn't export close on our singleton easily —
  // delete file when nothing holds it, else truncate via SQL.
  try {
    const db = getDb();
    const before = kvList("").length;
    db.exec("DELETE FROM kv;");
    console.log(`  ✓ cleared ${before} kv rows`);
  } catch (e) {
    console.warn("  ⚠ SQL clear failed, removing file:", e);
    if (existsSync(DB)) {
      unlinkSync(DB);
      console.log("  ✓ removed", DB);
    }
  }

  // Re-seed XAUUSD-first watchlist
  const payload = {
    symbols: [...DEFAULT_WATCHLIST],
    updatedAt: new Date().toISOString(),
  };
  kvSet(WATCHLIST_PREF_KEY, JSON.stringify(payload));
  console.log(
    `  ✓ seeded watchlist: ${payload.symbols.join(", ")}`,
  );
  console.log("\nDatabase clean complete.\n");
}

main();
