// Must load before node:sqlite so the experimental notice is filtered.
import "./suppress-sqlite-warning";

import { DatabaseSync } from "node:sqlite";
import { mkdirSync, existsSync } from "node:fs";
import path from "node:path";

let db: DatabaseSync | null = null;

function dbPath() {
  const dir = path.join(process.cwd(), "data");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return path.join(dir, "chat-lab.sqlite");
}

export function getDb(): DatabaseSync {
  if (db) return db;
  db = new DatabaseSync(dbPath());
  db.exec(`
    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  return db;
}

export function kvGet(key: string): string | null {
  const row = getDb()
    .prepare("SELECT value FROM kv WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function kvSet(key: string, value: string) {
  getDb()
    .prepare(
      `INSERT INTO kv(key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
    .run(key, value, new Date().toISOString());
}

export function kvRemove(key: string) {
  getDb().prepare("DELETE FROM kv WHERE key = ?").run(key);
}

export function kvList(prefix: string): Array<{ key: string; value: string }> {
  return getDb()
    .prepare("SELECT key, value FROM kv WHERE key LIKE ? ORDER BY key")
    .all(`${prefix}%`) as Array<{ key: string; value: string }>;
}
