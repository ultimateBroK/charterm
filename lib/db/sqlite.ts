// Must load before node:sqlite so the experimental notice is filtered.
import "./suppress-sqlite-warning";

import { DatabaseSync } from "node:sqlite";
import { mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";

let rawDb: DatabaseSync | null = null;
let drizzleDb: ReturnType<typeof drizzle<typeof schema>> | null = null;

function dbPath() {
  const dir = path.join(process.cwd(), "data");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return path.join(dir, "chat-lab.sqlite");
}

export function getDb(): DatabaseSync {
  if (rawDb) return rawDb;
  rawDb = new DatabaseSync(dbPath());
  rawDb.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA cache_size = -64000;
    PRAGMA temp_store = MEMORY;

    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_preferences (
      id TEXT PRIMARY KEY,
      theme TEXT DEFAULT 'dark',
      brand_id TEXT DEFAULT 'fx-desk',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS watchlist_items (
      id TEXT PRIMARY KEY,
      symbol TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      added_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      model_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      tool_calls TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS backtest_runs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      symbol TEXT NOT NULL,
      timeframe TEXT NOT NULL,
      win_rate INTEGER,
      profit_factor TEXT,
      total_trades INTEGER,
      created_at TEXT NOT NULL
    );
  `);
  return rawDb;
}

export function getDrizzleDb() {
  if (drizzleDb) return drizzleDb;
  const raw = getDb();
  drizzleDb = drizzle(
    async (sql, params, method) => {
      try {
        const stmt = raw.prepare(sql);
        if (method === "all") {
          const rows = stmt.all(...params) as unknown[];
          return { rows: rows.map((r) => Object.values(r as Record<string, unknown>)) };
        }
        if (method === "get") {
          const row = stmt.get(...params) as unknown;
          return { rows: row ? Object.values(row as Record<string, unknown>) : [] };
        }
        stmt.run(...params);
        return { rows: [] };
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error("Drizzle sqlite-proxy error:", msg);
        return { rows: [] };
      }
    },
    { schema },
  );
  return drizzleDb;
}

export function kvGet(key: string): string | null {
  const row = getDb()
    .prepare("SELECT value FROM kv WHERE key = ? COLLATE NOCASE")
    .get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function kvSet(key: string, value: string) {
  // First delete any existing case-insensitive match to prevent key case duplication
  getDb().prepare("DELETE FROM kv WHERE key = ? COLLATE NOCASE").run(key);
  getDb()
    .prepare(
      `INSERT INTO kv(key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
    .run(key, value, new Date().toISOString());
}

export function kvRemove(key: string) {
  getDb().prepare("DELETE FROM kv WHERE key = ? COLLATE NOCASE").run(key);
}

export function kvList(prefix: string): Array<{ key: string; value: string }> {
  return getDb()
    .prepare("SELECT key, value FROM kv WHERE key LIKE ? ORDER BY key")
    .all(`${prefix}%`) as Array<{ key: string; value: string }>;
}
