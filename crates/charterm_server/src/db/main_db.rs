use parking_lot::Mutex;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;

#[derive(Debug, Deserialize)]
struct JournalFile {
    entries: Vec<JournalEntry>,
}

#[derive(Debug, Deserialize)]
struct JournalEntry {
    idx: i64,
    when: i64,
    tag: String,
}

pub struct MainDb {
    conn: Mutex<Connection>,
}

fn run_migrations(conn: &Connection, drizzle_dir: &Path) -> Result<(), String> {
    let journal_path = drizzle_dir.join("meta/_journal.json");
    let journal_raw = fs::read_to_string(&journal_path)
        .map_err(|e| format!("Failed to read {}: {}", journal_path.display(), e))?;
    let mut journal: JournalFile = serde_json::from_str(&journal_raw)
        .map_err(|e| format!("Invalid drizzle journal JSON: {}", e))?;
    journal.entries.sort_by_key(|e| e.idx);

    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS __migrations (
            tag TEXT PRIMARY KEY,
            created_at INTEGER NOT NULL,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        );",
    )
    .map_err(|e| format!("Create __migrations failed: {}", e))?;

    let mut applied = HashSet::<String>::new();
    {
        let mut stmt = conn
            .prepare("SELECT tag FROM __migrations")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for r in rows {
            applied.insert(r.map_err(|e| e.to_string())?);
        }
    }

    let has_legacy_kv: Option<i64> = conn
        .query_row(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'kv'",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    if applied.is_empty() && has_legacy_kv.is_some() {
        if let Some(baseline) = journal.entries.iter().find(|e| e.idx == 0) {
            conn.execute(
                "INSERT INTO __migrations(tag, created_at) VALUES (?1, ?2)",
                params![baseline.tag, baseline.when],
            )
            .map_err(|e| e.to_string())?;
            applied.insert(baseline.tag.clone());
        }
    }

    for entry in journal.entries.iter().filter(|e| !applied.contains(&e.tag)) {
        let sql_path = drizzle_dir.join(format!("{}.sql", entry.tag));
        let sql = fs::read_to_string(&sql_path)
            .map_err(|e| format!("Failed to read migration {}: {}", sql_path.display(), e))?;
        conn.execute_batch("BEGIN").map_err(|e| e.to_string())?;
        let step_res: Result<(), String> = (|| {
            for stmt_sql in sql.split("--> statement-breakpoint") {
                let trimmed = stmt_sql.trim();
                if !trimmed.is_empty() {
                    conn.execute_batch(trimmed).map_err(|e| e.to_string())?;
                }
            }
            conn.execute(
                "INSERT INTO __migrations(tag, created_at) VALUES (?1, ?2)",
                params![entry.tag, entry.when],
            )
            .map_err(|e| e.to_string())?;
            Ok(())
        })();
        match step_res {
            Ok(()) => conn.execute_batch("COMMIT").map_err(|e| e.to_string())?,
            Err(err) => {
                let _ = conn.execute_batch("ROLLBACK");
                return Err(format!("Migration \"{}\" failed: {}", entry.tag, err));
            }
        }
    }
    Ok(())
}

fn configure_and_migrate(conn: Connection, drizzle_dir: &Path) -> Result<MainDb, String> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA busy_timeout = 5000;
         PRAGMA cache_size = -16000;
         PRAGMA journal_size_limit = 16777216;
         PRAGMA temp_store = FILE;",
    )
    .map_err(|e| format!("MainDb PRAGMA failed: {}", e))?;
    run_migrations(&conn, drizzle_dir)?;
    conn.execute_batch("CREATE INDEX IF NOT EXISTS idx_kv_key_nocase ON kv(key COLLATE NOCASE);")
        .map_err(|e| format!("Create idx_kv_key_nocase failed: {}", e))?;
    Ok(MainDb {
        conn: Mutex::new(conn),
    })
}

impl MainDb {
    pub fn open(data_dir: &Path, drizzle_dir: &Path) -> Result<Self, String> {
        fs::create_dir_all(data_dir)
            .map_err(|e| format!("Create data dir {}: {}", data_dir.display(), e))?;
        let target = data_dir.join("charterm.sqlite");
        let legacy = data_dir.join("chat-lab.sqlite");

        if !target.exists() && legacy.exists() {
            let temp = data_dir.join("charterm.sqlite.migrating");
            let _ = fs::remove_file(&temp);
            let copied = (|| -> Result<(), String> {
                let legacy_conn = Connection::open(&legacy).map_err(|e| e.to_string())?;
                let escaped = temp.to_string_lossy().replace('\'', "''");
                legacy_conn
                    .execute_batch(&format!("VACUUM INTO '{}'", escaped))
                    .map_err(|e| e.to_string())?;
                fs::rename(&temp, &target).map_err(|e| e.to_string())?;
                Ok(())
            })();
            if copied.is_err() {
                let _ = fs::remove_file(&temp);
                if fs::copy(&legacy, &temp).is_ok() {
                    let _ = fs::rename(&temp, &target);
                }
            }
        }

        let conn = Connection::open(&target)
            .map_err(|e| format!("Open {} failed: {}", target.display(), e))?;
        configure_and_migrate(conn, drizzle_dir)
    }

    pub fn open_in_memory(drizzle_dir: &Path) -> Result<Self, String> {
        let conn = Connection::open_in_memory().map_err(|e| e.to_string())?;
        configure_and_migrate(conn, drizzle_dir)
    }

    pub fn kv_get(&self, key: &str) -> Result<Option<String>, String> {
        let conn = self.conn.lock();
        let mut stmt = conn
            .prepare_cached("SELECT value FROM kv WHERE key = ?1 COLLATE NOCASE")
            .map_err(|e| e.to_string())?;
        stmt.query_row(params![key], |row| row.get(0))
            .optional()
            .map_err(|e| e.to_string())
    }

    pub fn kv_set(&self, key: &str, value: &str, updated_at_iso: &str) -> Result<(), String> {
        let conn = self.conn.lock();
        {
            let mut del = conn
                .prepare_cached("DELETE FROM kv WHERE key = ?1 COLLATE NOCASE")
                .map_err(|e| e.to_string())?;
            del.execute(params![key]).map_err(|e| e.to_string())?;
        }
        {
            let mut ins = conn
                .prepare_cached(
                    "INSERT INTO kv(key, value, updated_at) VALUES (?1, ?2, ?3)
                     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                )
                .map_err(|e| e.to_string())?;
            ins.execute(params![key, value, updated_at_iso])
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn kv_remove(&self, key: &str) -> Result<(), String> {
        let conn = self.conn.lock();
        let mut del = conn
            .prepare_cached("DELETE FROM kv WHERE key = ?1 COLLATE NOCASE")
            .map_err(|e| e.to_string())?;
        del.execute(params![key]).map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn kv_list(&self, prefix: &str) -> Result<Vec<(String, String)>, String> {
        let conn = self.conn.lock();
        let mut stmt = conn
            .prepare_cached("SELECT key, value FROM kv WHERE key LIKE ?1 ORDER BY key")
            .map_err(|e| e.to_string())?;
        let pattern = format!("{}%", prefix);
        let rows = stmt
            .query_map(params![pattern], |row| Ok((row.get(0)?, row.get(1)?)))
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    }

    pub fn kv_get_fallback(&self, key_suffix: &str) -> Result<Option<String>, String> {
        let conn = self.conn.lock();
        let mut stmt = conn
            .prepare_cached(
                // The legacy preference lookup must never return a server-owned demo ledger.
                "SELECT value FROM kv WHERE (key LIKE ?1 OR key LIKE ?2)
                 AND key NOT LIKE 'gate-demo-v2/%' AND key NOT LIKE 'demo-contract/%'
                 AND key NOT LIKE 'gate-demo-futures-v1/%' AND key NOT LIKE 'demo-futures-contract/%'
                 AND key NOT LIKE 'propr-be-v1/%'
                 ORDER BY updated_at DESC LIMIT 1",
            )
            .map_err(|e| e.to_string())?;
        let p1 = format!("%:{}", key_suffix);
        let p2 = format!("%{}", key_suffix);
        stmt.query_row(params![p1, p2], |row| row.get(0))
            .optional()
            .map_err(|e| e.to_string())
    }

    pub fn kv_get_merged_threads(&self, key_suffix: &str) -> Result<Option<String>, String> {
        let suffixes: Vec<&str> = if key_suffix == "charterm:threads" {
            vec![key_suffix, "chat-lab:threads"]
        } else {
            vec![key_suffix]
        };

        let raw_values: Vec<String> = {
            let conn = self.conn.lock();
            let mut stmt = conn
                .prepare_cached("SELECT value FROM kv WHERE key LIKE ?1 COLLATE NOCASE ORDER BY updated_at DESC")
                .map_err(|e| e.to_string())?;
            let mut out = Vec::new();
            for suffix in suffixes {
                let pattern = format!("%:{}", suffix);
                let rows = stmt
                    .query_map(params![pattern], |row| row.get::<_, String>(0))
                    .map_err(|e| e.to_string())?;
                for r in rows {
                    out.push(r.map_err(|e| e.to_string())?);
                }
            }
            out
        };

        let mut seen = HashMap::<String, serde_json::Value>::new();
        let mut ordered = Vec::<serde_json::Value>::new();
        for val_str in raw_values {
            if let Ok(serde_json::Value::Array(arr)) = serde_json::from_str::<serde_json::Value>(&val_str) {
                for item in arr {
                    if let Some(id) = item.get("remoteId").and_then(|v| v.as_str()) {
                        if !seen.contains_key(id) {
                            seen.insert(id.to_string(), item.clone());
                            ordered.push(item);
                        }
                    }
                }
            }
        }

        if ordered.is_empty() {
            Ok(None)
        } else {
            serde_json::to_string(&ordered)
                .map(Some)
                .map_err(|e| e.to_string())
        }
    }

    pub fn checkpoint(&self) {
        if let Some(conn) = self.conn.try_lock() {
            let _ = conn.execute_batch("PRAGMA wal_checkpoint(PASSIVE);");
        }
    }

    pub fn ping(&self) -> Result<(), String> {
        let conn = self.conn.lock();
        let one: i64 = conn
            .query_row("SELECT 1", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if one == 1 {
            Ok(())
        } else {
            Err(format!("Unexpected ping value: {one}"))
        }
    }

    pub fn checkpoint_truncate(&self) -> Result<(), String> {
        let conn = self.conn.lock();
        conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
            .map_err(|e| e.to_string())
    }

    pub fn backup_into(&self, dest: &Path) -> Result<crate::db::backup::BackupReport, String> {
        let conn = self.conn.lock();
        crate::db::backup::backup_connection_atomic(&conn, dest)
    }

    pub(crate) fn with_conn<F, R>(&self, f: F) -> Result<R, String>
    where
        F: FnOnce(&mut Connection) -> Result<R, String>,
    {
        let mut conn = self.conn.lock();
        f(&mut conn)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn workspace_drizzle_dir() -> PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle")
    }

    #[test]
    fn test_main_db_migrations_and_kv_case_insensitive() {
        let db = MainDb::open_in_memory(&workspace_drizzle_dir()).expect("open in-memory main db");

        db.kv_set("clientA:MyKey", r#"{"ok":1}"#, "2026-12-12T10:00:00.000Z").unwrap();
        assert_eq!(db.kv_get("clienta:mykey").unwrap().as_deref(), Some(r#"{"ok":1}"#));

        // Upsert replacing case-insensitive match
        db.kv_set("clienta:mykey", r#"{"ok":2}"#, "2026-12-12T10:01:00.000Z").unwrap();
        assert_eq!(db.kv_get("clientA:MyKey").unwrap().as_deref(), Some(r#"{"ok":2}"#));

        let listed = db.kv_list("clienta:").unwrap();
        assert_eq!(listed.len(), 1);

        // Fallback lookup by suffix
        assert_eq!(db.kv_get_fallback("mykey").unwrap().as_deref(), Some(r#"{"ok":2}"#));

        // Thread merging across charterm:threads and legacy chat-lab:threads
        db.kv_set(
            "c1:charterm:threads",
            r#"[{"remoteId":"t1","title":"New"}]"#,
            "2026-12-12T10:02:00.000Z",
        )
        .unwrap();
        db.kv_set(
            "c2:chat-lab:threads",
            r#"[{"remoteId":"t1","title":"OldDup"},{"remoteId":"t2","title":"Legacy"}]"#,
            "2026-12-12T10:01:00.000Z",
        )
        .unwrap();

        let merged_json = db.kv_get_merged_threads("charterm:threads").unwrap().unwrap();
        let merged: Vec<serde_json::Value> = serde_json::from_str(&merged_json).unwrap();
        assert_eq!(merged.len(), 2);
        assert_eq!(merged[0]["remoteId"], "t1");
        assert_eq!(merged[0]["title"], "New");
        assert_eq!(merged[1]["remoteId"], "t2");

        db.kv_remove("clienta:mykey").unwrap();
        assert!(db.kv_get("clienta:mykey").unwrap().is_none());
    }

    #[test]
    fn test_legacy_chat_lab_sqlite_adoption() {
        let dir = std::env::temp_dir().join(format!("charterm_test_legacy_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let legacy_path = dir.join("chat-lab.sqlite");
        {
            let c = Connection::open(&legacy_path).unwrap();
            c.execute_batch(
                "CREATE TABLE kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL);
                 INSERT INTO kv (key, value, updated_at) VALUES ('default:legacy', '42', '2026-01-01T00:00:00Z');",
            )
            .unwrap();
        }

        let db = MainDb::open(&dir, &workspace_drizzle_dir()).expect("adopt legacy db");
        assert_eq!(db.kv_get("default:legacy").unwrap().as_deref(), Some("42"));
        assert!(dir.join("charterm.sqlite").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_main_db_ping_and_checkpoint_truncate() {
        let db = MainDb::open_in_memory(&workspace_drizzle_dir()).expect("open in-memory main db");
        db.ping().expect("ping ok");
        db.kv_set("k", "v", "2026-12-22T00:00:00Z").unwrap();
        db.checkpoint_truncate().expect("checkpoint truncate ok");
        assert_eq!(db.kv_get("k").unwrap().as_deref(), Some("v"));
    }

    #[test]
    fn test_migration_0009_adds_execution_link_columns_and_state_events() {
        let db = MainDb::open_in_memory(&workspace_drizzle_dir()).expect("open migrated main db");
        let col_count: i64 = db
            .with_conn(|conn| {
                conn.query_row("SELECT COUNT(*) FROM pragma_table_info('trading_signals')", [], |r| r.get(0))
                    .map_err(|e| e.to_string())
            })
            .unwrap();
        assert_eq!(col_count, 58);

        let events_exists: i64 = db
            .with_conn(|conn| {
                conn.query_row(
                    "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'signal_state_events'",
                    [],
                    |r| r.get(0),
                )
                .map_err(|e| e.to_string())
            })
            .unwrap();
        assert_eq!(events_exists, 1);
    }

    #[test]
    fn test_migration_0009_backfills_shadow_execution_source() {
        let base_dir = std::env::temp_dir().join(format!("charterm_test_m0009_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base_dir);
        let db_dir = base_dir.join("db");
        let pre_drizzle = base_dir.join("drizzle_pre_0009");
        fs::create_dir_all(pre_drizzle.join("meta")).unwrap();

        let src_drizzle = workspace_drizzle_dir();
        let journal_raw = fs::read_to_string(src_drizzle.join("meta/_journal.json")).unwrap();
        let mut journal: serde_json::Value = serde_json::from_str(&journal_raw).unwrap();
        let pre_entries: Vec<serde_json::Value> = journal["entries"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|e| e["idx"].as_i64().unwrap_or(i64::MAX) < 9)
            .cloned()
            .collect();
        for entry in &pre_entries {
            let tag = entry["tag"].as_str().unwrap();
            fs::copy(
                src_drizzle.join(format!("{tag}.sql")),
                pre_drizzle.join(format!("{tag}.sql")),
            )
            .unwrap();
        }
        journal["entries"] = serde_json::Value::Array(pre_entries);
        fs::write(
            pre_drizzle.join("meta/_journal.json"),
            serde_json::to_string_pretty(&journal).unwrap(),
        )
        .unwrap();

        {
            let pre_db = MainDb::open(&db_dir, &pre_drizzle).expect("open pre-0009 main db");
            pre_db
                .with_conn(|conn| {
                    conn.execute(
                        "INSERT INTO trading_signals (
                            id, symbol, timeframe, stance, setup, setup_name_vi, execution_model,
                            confirmed_bar_time, entry_price, entry_min, entry_max, stop_loss,
                            take_profit_1, take_profit_2, rr_ratio, lot_size, risk_usd, risk_percent,
                            score_total, score_grade, scorecard_json, created_at,
                            entry_filled_price, mt5_ticket
                        ) VALUES (
                            'sig-pre-0009', 'XAUUSD', 'h1', 'BULLISH', 'trend_pullback', 'Pullback', 'confirmation',
                            1700000000000, 2650.0, 2649.0, 2651.0, 2640.0,
                            2670.0, 2690.0, 2.0, 0.1, 100.0, 1.0,
                            8, 'A', '{}', '2026-12-22T00:00:00Z',
                            2650.5, NULL
                        )",
                        [],
                    )
                    .map_err(|e| e.to_string())?;
                    Ok(())
                })
                .unwrap();
        }

        let migrated_db = MainDb::open(&db_dir, &src_drizzle).expect("migrate to 0009");
        let (execution_source, simulated_fill_price, actual_fill_price): (
            Option<String>,
            Option<f64>,
            Option<f64>,
        ) = migrated_db
            .with_conn(|conn| {
                conn.query_row(
                    "SELECT execution_source, simulated_fill_price, actual_fill_price
                     FROM trading_signals WHERE id = 'sig-pre-0009'",
                    [],
                    |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
                )
                .map_err(|e| e.to_string())
            })
            .unwrap();

        assert_eq!(execution_source.as_deref(), Some("shadow"));
        assert_eq!(simulated_fill_price, Some(2650.5));
        assert_eq!(actual_fill_price, None);

        let _ = fs::remove_dir_all(&base_dir);
    }
}
