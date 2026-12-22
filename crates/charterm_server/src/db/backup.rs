use rusqlite::{params, Connection, OpenFlags};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, serde::Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BackupReport {
    pub dest_path: PathBuf,
    pub bytes: u64,
    pub integrity_ok: bool,
}

/// Opens a SQLite file read-only and executes `PRAGMA integrity_check;`.
/// Returns `Ok(true)` only when the single returned row equals `"ok"`.
pub fn verify_sqlite_integrity(path: &Path) -> Result<bool, String> {
    if !path.is_file() {
        return Err(format!("Backup file does not exist: {}", path.display()));
    }
    let conn = Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|e| format!("Open backup read-only {}: {e}", path.display()))?;
    let res: String = conn
        .query_row("PRAGMA integrity_check;", [], |r| r.get(0))
        .map_err(|e| format!("integrity_check {}: {e}", path.display()))?;
    if res.eq_ignore_ascii_case("ok") {
        Ok(true)
    } else {
        Err(format!("SQLite integrity check failed for {}: {res}", path.display()))
    }
}

/// Creates a consistent online snapshot via `VACUUM INTO` into a `.tmp` sibling,
/// validates `PRAGMA integrity_check`, and atomically renames to `dest`.
pub fn backup_connection_atomic(conn: &Connection, dest: &Path) -> Result<BackupReport, String> {
    if let Some(parent) = dest.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Create backup dir {}: {e}", parent.display()))?;
        }
    }
    let tmp_name = format!(
        "{}.tmp",
        dest.file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("backup.sqlite")
    );
    let tmp_path = dest.with_file_name(tmp_name);
    if tmp_path.exists() {
        let _ = fs::remove_file(&tmp_path);
    }

    let tmp_str = tmp_path.to_string_lossy().into_owned();
    if let Err(e) = conn.execute("VACUUM INTO ?1", params![tmp_str]) {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("VACUUM INTO {}: {e}", tmp_path.display()));
    }

    if let Err(e) = verify_sqlite_integrity(&tmp_path) {
        let _ = fs::remove_file(&tmp_path);
        return Err(e);
    }

    fs::rename(&tmp_path, dest).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        format!("Rename {} -> {}: {e}", tmp_path.display(), dest.display())
    })?;
    let bytes = fs::metadata(dest).map(|m| m.len()).unwrap_or(0);
    Ok(BackupReport {
        dest_path: dest.to_path_buf(),
        bytes,
        integrity_ok: true,
    })
}

/// Retains the newest `keep_daily` backups matching `<prefix>*.sqlite` and
/// up to `keep_weekly` weekly backups matching `<prefix>*-weekly.sqlite`.
/// Returns the deleted file paths.
pub fn rotate_backups(
    dir: &Path,
    prefix: &str,
    keep_daily: usize,
    keep_weekly: usize,
) -> Result<Vec<PathBuf>, String> {
    if !dir.is_dir() {
        return Ok(Vec::new());
    }
    let mut daily = Vec::<String>::new();
    let mut weekly = Vec::<String>::new();
    for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().into_owned();
        if !name.starts_with(prefix) || !name.ends_with(".sqlite") {
            continue;
        }
        if name.ends_with("-weekly.sqlite") {
            weekly.push(name);
        } else {
            daily.push(name);
        }
    }
    daily.sort_by(|a, b| b.cmp(a));
    weekly.sort_by(|a, b| b.cmp(a));

    let mut deleted = Vec::new();
    for name in daily.into_iter().skip(keep_daily) {
        let p = dir.join(name);
        fs::remove_file(&p).map_err(|e| e.to_string())?;
        deleted.push(p);
    }
    for name in weekly.into_iter().skip(keep_weekly) {
        let p = dir.join(name);
        fs::remove_file(&p).map_err(|e| e.to_string())?;
        deleted.push(p);
    }
    Ok(deleted)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn backup_verify_and_restore_preserves_rows_atomically() {
        let dir = std::env::temp_dir().join(format!("charterm_backup_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");

        let live_dir = dir.join("live");
        let main_db = crate::db::main_db::MainDb::open(&live_dir, &drizzle).unwrap();
        main_db
            .kv_set("acct:1", r#"{"ok":true}"#, "2026-12-22T00:00:00Z")
            .unwrap();

        let dest = dir.join("backups/charterm-2026-12-22.sqlite");
        let report = main_db.backup_into(&dest).expect("backup ok");
        assert!(report.integrity_ok);
        assert!(report.bytes > 0);
        assert!(dest.is_file());
        assert!(!dir.join("backups/charterm-2026-12-22.sqlite.tmp").exists());

        let restore_dir = dir.join("restore");
        fs::create_dir_all(&restore_dir).unwrap();
        fs::copy(&dest, restore_dir.join("charterm.sqlite")).unwrap();
        let restored = crate::db::main_db::MainDb::open(&restore_dir, &drizzle).unwrap();
        assert_eq!(
            restored.kv_get("acct:1").unwrap().as_deref(),
            Some(r#"{"ok":true}"#)
        );

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn verify_sqlite_integrity_rejects_corrupt_file() {
        let path =
            std::env::temp_dir().join(format!("charterm_corrupt_{}.sqlite", std::process::id()));
        fs::write(&path, b"not a valid sqlite database").unwrap();
        assert!(verify_sqlite_integrity(&path).is_err());
        let _ = fs::remove_file(&path);
    }

    #[test]
    fn rotate_backups_keeps_newest_daily_and_weekly() {
        let dir = std::env::temp_dir().join(format!("charterm_rotate_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        for i in 1..=5 {
            fs::write(dir.join(format!("charterm-2026-12-0{i}.sqlite")), b"x").unwrap();
        }
        for i in 1..=3 {
            fs::write(dir.join(format!("charterm-2026-11-0{i}-weekly.sqlite")), b"w").unwrap();
        }
        let deleted = rotate_backups(&dir, "charterm-", 2, 1).unwrap();
        assert_eq!(deleted.len(), 5);
        assert!(dir.join("charterm-2026-12-05.sqlite").exists());
        assert!(dir.join("charterm-2026-12-04.sqlite").exists());
        assert!(dir.join("charterm-2026-11-03-weekly.sqlite").exists());
        assert!(!dir.join("charterm-2026-12-01.sqlite").exists());
        let _ = fs::remove_dir_all(&dir);
    }
}
