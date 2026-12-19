//! cargo run -p charterm_server --example reconcile_memories -- data [--apply]
//! Offline reconciliation. No provider credentials, workers or trading endpoints.
use charterm_server::{
    ai::{
        memory::apply_outcome,
        memory_replay::{Decision, Replay},
    },
    db::{
        candle_db::CandleBar,
        trade_memory_repo::{row_to_record, TradeMemoryRecord},
    },
    market::schedule::{normalize_timeframe, timeframe_ms},
};
use rusqlite::{params, Connection, OpenFlags, TransactionBehavior};
use serde_json::{json, Value};
use std::{collections::BTreeMap, fs, path::Path};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

fn snapshot(db: &Connection) -> Result<Vec<TradeMemoryRecord>> {
    let mut stmt = db.prepare(
        "SELECT id,symbol,timeframe,direction,entry_price,stop_loss,take_profit,
      status,pnl_pips,pnl_rr,session,pattern,setup_reason,outcome_reason,lesson,created_at,evaluated_at
      FROM trade_memories ORDER BY id")?;
    let rows = stmt.query_map([], row_to_record)?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

fn verify_backup(db: &Connection, path: &Path, expected: &[TradeMemoryRecord]) -> Result<()> {
    db.execute(
        "VACUUM INTO ?1",
        [path.to_str().ok_or("Invalid backup path")?],
    )?;
    let copy = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    let result: String = copy.query_row("PRAGMA integrity_check", [], |r| r.get(0))?;
    if result != "ok" || snapshot(&copy)? != expected {
        return Err("Backup mismatch".into());
    }
    Ok(())
}

fn inspect(
    candles: &Connection,
    t: &TradeMemoryRecord,
    now: i64,
) -> Result<(Option<&'static str>, Value)> {
    let tf = normalize_timeframe(&t.timeframe);
    let created = chrono::DateTime::parse_from_rfc3339(&t.created_at)?.timestamp_millis();
    let mut stmt = candles.prepare_cached(
        "SELECT source,timestamp,open,high,low,close FROM historical_candles
        WHERE symbol=? AND timeframe=? AND timestamp BETWEEN ? AND ? ORDER BY source,timestamp",
    )?;
    let mut rows = stmt.query(params![t.symbol, tf, created - timeframe_ms(&tf), now])?;
    let mut feeds = BTreeMap::<String, Vec<CandleBar>>::new();
    while let Some(row) = rows.next()? {
        feeds.entry(row.get(0)?).or_default().push(CandleBar {
            timestamp: row.get(1)?,
            open: row.get(2)?,
            high: row.get(3)?,
            low: row.get(4)?,
            close: row.get(5)?,
            volume: 0.,
        });
    }
    let mut evidence = BTreeMap::new();
    let mut results = Vec::new();
    let pending = t.status == "PENDING";
    for (source, bars) in feeds {
        let decision = Replay::new(t, !pending)
            .ok_or("Invalid replay")?
            .advance(&bars, now);
        if let Decision::Final(status) = decision {
            results.push(status);
        }
        let detail = match decision {
            Decision::Final(status) => json!({"outcome":status}),
            Decision::Missing(ts) => json!({"missing_bar_ms":ts}),
            Decision::Pending => json!("pending"),
            Decision::Ambiguous => json!("ambiguous"),
        };
        evidence.insert(source, detail);
    }
    // No provenance on legacy trades. Require corroboration before rewriting a final result.
    let outcome = results.first().copied().filter(|first| {
        results.iter().all(|s| s == first)
            && (pending || results.len() >= 2 || *first == t.status)
            && results.len() == evidence.len()
    });
    Ok((outcome, json!(evidence)))
}

fn reconcile(db: &mut Connection, candles: &Connection, dir: &Path, apply: bool) -> Result<Value> {
    let before = snapshot(db)?;
    let now = chrono::Utc::now().timestamp_millis();
    let mut updates = vec![];
    let mut rows = vec![];
    let mut counts = BTreeMap::<&str, usize>::new();
    for t in &before {
        let (outcome, evidence) = if matches!(
            t.status.as_str(),
            "PENDING" | "TP_HIT" | "SL_HIT" | "EXPIRED"
        ) && matches!(t.direction.as_str(), "BUY" | "SELL")
            && chrono::DateTime::parse_from_rfc3339(&t.created_at).is_ok()
            && Replay::new(t, true).is_some()
        {
            inspect(candles, t, now)?
        } else {
            (None, json!("unsupported record"))
        };
        let reason = if outcome.is_some() {
            None
        } else if evidence.as_object().is_some_and(|m| m.is_empty()) {
            Some("no candles")
        } else if evidence
            .as_object()
            .is_some_and(|m| m.len() == 1 && m.values().all(|v| v.get("outcome").is_some()))
        {
            Some("no corroborating source")
        } else {
            Some("incomplete, ambiguous or conflicting evidence")
        };
        let mut after = t.clone();
        let action = match outcome {
            None => "insufficient_or_conflicting_evidence",
            Some(status) if status == t.status => "matched",
            Some(status) => {
                apply_outcome(&mut after, status);
                updates.push(after.clone());
                if apply {
                    "updated"
                } else {
                    "proposed"
                }
            }
        };
        *counts.entry(action).or_default() += 1;
        rows.push(json!({"id":t.id,"symbol":t.symbol,"action":action,"sources":evidence,"reason":reason,
            "before":[t.status,t.pnl_pips,t.pnl_rr],"after":[after.status,after.pnl_pips,after.pnl_rr]}));
    }
    let summary = json!({"total":before.len(),"counts":counts,"apply":apply,"at":now});
    let report = serde_json::to_vec_pretty(&json!({"summary":summary,"records":rows}))?;
    let staged = dir.join("report.tmp");
    fs::write(&staged, report)?;
    if apply {
        verify_backup(db, &dir.join("charterm.sqlite"), &before)?;
        commit_updates(db, &before, updates)?;
    }
    fs::rename(staged, dir.join("report.json"))?;
    Ok(summary)
}

fn commit_updates(
    db: &mut Connection,
    before: &[TradeMemoryRecord],
    updates: Vec<TradeMemoryRecord>,
) -> Result<()> {
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    if snapshot(&tx)? != before {
        return Err("Concurrent change, retry reconciliation".into());
    }
    for t in updates {
        let changed = tx.execute(
            "UPDATE trade_memories SET status=?,pnl_pips=?,pnl_rr=?,
             outcome_reason=?,lesson=?,evaluated_at=? WHERE id=?",
            params![
                t.status,
                t.pnl_pips,
                t.pnl_rr,
                t.outcome_reason,
                t.lesson,
                t.evaluated_at,
                t.id
            ],
        )?;
        if changed != 1 {
            return Err("Unexpected update count".into());
        }
    }
    tx.commit()?;
    Ok(())
}

fn main() -> Result<()> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    let apply = match args.as_slice() {
        [_] => false,
        [_, flag] if flag == "--apply" => true,
        _ => return Err("Expected data directory and optional --apply".into()),
    };
    let root = Path::new(&args[0]);
    let mut db = Connection::open_with_flags(
        root.join("charterm.sqlite"),
        if apply {
            OpenFlags::SQLITE_OPEN_READ_WRITE
        } else {
            OpenFlags::SQLITE_OPEN_READ_ONLY
        },
    )?;
    let mut candles = Connection::open_with_flags(
        root.join("market-history.sqlite"),
        OpenFlags::SQLITE_OPEN_READ_ONLY,
    )?;
    let dir = root.join(format!(
        "reconciliation-{}",
        chrono::Utc::now().timestamp_millis()
    ));
    let mut builder = fs::DirBuilder::new();
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(&dir)?;
    println!("{}", dir.display());
    let history = candles.transaction()?;
    println!("{}", reconcile(&mut db, &history, &dir, apply)?);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn verified_backup_and_atomic_reconciliation() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        db.execute_batch(include_str!("../../../drizzle/0001_trade_memory.sql"))?;
        db.execute_batch("INSERT INTO trade_memories(id,symbol,timeframe,direction,entry_price,stop_loss,take_profit,status,created_at)
    VALUES ('t','BTCUSD','m15','BUY',100,90,110,'TP_HIT','2026-01-05T00:00:00Z')")?;
        let before = snapshot(&db)?;
        let candles = Connection::open_in_memory()?;
        candles.execute_batch("CREATE TABLE historical_candles(symbol,timeframe,source,timestamp,open,high,low,close)")?;
        let start = chrono::DateTime::parse_from_rfc3339(&before[0].created_at)?.timestamp_millis();
        for src in ["gate", "propr"] {
            for i in 0..288 {
                candles.execute("INSERT INTO historical_candles VALUES ('BTCUSD','m15',?,?,120.,121.,119.,120.)",params![src,start+i*900000])?;
            }
            if src == "gate" {
                assert_eq!(inspect(&candles, &before[0], start + 288 * 900000)?.0, None);
            }
        }
        let dir = std::env::temp_dir().join(format!(
            "memory-check-{}-{}",
            std::process::id(),
            chrono::Utc::now().timestamp_micros()
        ));
        fs::create_dir(&dir)?;
        let copy = dir.join("charterm.sqlite");
        fs::write(&copy, b"occupied")?;
        assert!(reconcile(&mut db, &candles, &dir, true).is_err());
        assert_eq!(snapshot(&db)?, before);
        fs::remove_file(&copy)?;
        assert_eq!(
            reconcile(&mut db, &candles, &dir, true)?["counts"]["updated"],
            1
        );
        let backup = Connection::open(&copy)?;
        let restored = dir.join("restored.sqlite");
        backup.execute("VACUUM INTO ?1", [restored.to_str().unwrap()])?;
        assert_eq!(snapshot(&Connection::open(restored)?)?, before);
        let after = snapshot(&db)?;
        assert_eq!(after[0].status, "EXPIRED");
        assert!(commit_updates(&mut db, &before, before.clone()).is_err());
        assert_eq!(
            reconcile(&mut db, &candles, &dir, false)?["counts"]["matched"],
            1
        );
        assert_eq!(snapshot(&db)?, after);
        drop(backup);
        fs::remove_dir_all(dir)?;
        Ok(())
    }
}
