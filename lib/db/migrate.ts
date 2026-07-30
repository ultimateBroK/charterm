import { readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";

type JournalEntry = { idx: number; when: number; tag: string };

const MIGRATIONS_TABLE = "__migrations";

/**
 * Minimal synchronous runner for drizzle-kit generated migrations (./drizzle).
 * - Fresh DB: applies every migration in journal order.
 * - Pre-migration DB (tables exist, no migration records): adopts the initial
 *   migration as a baseline without executing it, then applies the rest.
 */
export function runMigrations(db: DatabaseSync) {
  const dir = path.join(process.cwd(), "drizzle");
  const journal = JSON.parse(
    readFileSync(path.join(dir, "meta", "_journal.json"), "utf8"),
  ) as { entries: JournalEntry[] };

  db.exec(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      tag TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const applied = new Set(
    (db.prepare(`SELECT tag FROM ${MIGRATIONS_TABLE}`).all() as {
      tag: string;
    }[]).map((r) => r.tag),
  );
  const record = db.prepare(
    `INSERT INTO ${MIGRATIONS_TABLE}(tag, created_at) VALUES (?, ?)`,
  );

  // Baseline adoption: DB created by the legacy inline DDL predates the
  // migration system — mark the initial migration as applied, don't run it.
  const isLegacyDb =
    applied.size === 0 &&
    db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'kv'")
      .get() !== undefined;
  if (isLegacyDb) {
    const baseline = journal.entries.find((e) => e.idx === 0);
    if (baseline) {
      record.run(baseline.tag, baseline.when);
      applied.add(baseline.tag);
    }
  }

  const pending = [...journal.entries]
    .sort((a, b) => a.idx - b.idx)
    .filter((e) => !applied.has(e.tag));

  for (const entry of pending) {
    const sql = readFileSync(path.join(dir, `${entry.tag}.sql`), "utf8");
    db.exec("BEGIN");
    try {
      for (const statement of sql.split("--> statement-breakpoint")) {
        const trimmed = statement.trim();
        if (trimmed) db.exec(trimmed);
      }
      record.run(entry.tag, entry.when);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw new Error(
        `Migration "${entry.tag}" failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
