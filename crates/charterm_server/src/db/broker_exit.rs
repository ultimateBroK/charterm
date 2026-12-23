//! Persist broker outcomes independently of the candle-driven signal lifecycle.
use super::main_db::MainDb;
use super::signal_repo::{
    build_state_event, insert_state_event_on_conn, EXECUTION_CLOSED_VERIFIED_PREFIX,
};
use crate::mt5::{counterfactual::normalize_mt5_symbol, worker::WorkerSnapshot};
use crate::propr::symbol_map::resolve_propr_asset;
use crate::routes::desk_signals::normalize_trade_side;
use crate::state::AppState;
use rusqlite::params;
use serde_json::Value;

pub(crate) fn mt5_key(snapshot: &WorkerSnapshot) -> Option<String> {
    let account = snapshot.account.as_ref()?;
    (account.login > 0 && !account.server.is_empty())
        .then(|| format!("{}:{}", account.server, account.login))
}

struct Entry {
    signal: String,
    venue: String,
    account: String,
    order: String,
    symbol: String,
    side: String,
    fill: f64,
}

fn mt5_exit(entry: &Entry, snapshot: &WorkerSnapshot) -> Option<f64> {
    let ticket: i64 = entry.order.strip_prefix("MT5-")?.parse().ok()?;
    if mt5_key(snapshot)? != entry.account || snapshot.positions.iter().any(|p| p.ticket == ticket)
    {
        return None;
    }
    let mut matches = snapshot.history.iter().filter(|h| h.ticket == ticket);
    let trade = matches.next()?;
    if matches.next().is_some()
        || trade.close_time.trim().is_empty()
        || !(trade.close_price.is_finite() && trade.close_price > 0.0)
        || normalize_mt5_symbol(&trade.symbol) != normalize_mt5_symbol(&entry.symbol)
        || normalize_trade_side(&trade.side)? != normalize_trade_side(&entry.side)?
        || !trade.open_price.is_finite()
        || (trade.open_price - entry.fill).abs() > 1e-8
    {
        return None;
    }
    Some(trade.profit + trade.commission + trade.swap)
}

fn propr_exit(entry: &Entry, snapshot: &Value) -> Option<f64> {
    if snapshot["selectedAccountId"] != entry.account || snapshot["stale"] == true {
        return None;
    }
    let trades = snapshot["trades"].as_array()?;
    let open = trades
        .iter()
        .find(|t| t["orderId"] == entry.order && t["type"] == "open")?;
    let pid = open["positionId"].as_str().filter(|id| !id.is_empty())?;
    if open["accountId"] != entry.account
        || normalize_trade_side(open["side"].as_str()?)? != normalize_trade_side(&entry.side)?
        || !open["asset"]
            .as_str()?
            .eq_ignore_ascii_case(&resolve_propr_asset(&entry.symbol).asset)
    {
        return None;
    }
    // A merged position cannot be attributed to a single signal.
    if trades.iter().any(|t| {
        t["positionId"] == pid
            && (t["type"] == "flip"
                || (matches!(t["type"].as_str(), Some("open" | "increase"))
                    && t["orderId"] != entry.order))
    }) {
        return None;
    }
    if snapshot["openPositions"]
        .as_array()?
        .iter()
        .any(|p| p["positionId"] == pid)
    {
        return None;
    }
    let position = snapshot["closedPositions"].as_array()?.iter().find(|p| {
        p["accountId"] == entry.account
            && p["positionId"] == pid
            && p["status"] == "closed"
            && p["asset"] == open["asset"]
    })?;
    let pnl = &position["realizedPnl"];
    pnl.as_f64().or_else(|| pnl.as_str()?.parse().ok())
}

pub(crate) fn reconcile(state: &AppState, now: i64) -> Result<(), String> {
    let mt5 = state.mt5_worker.latest_snapshot();
    let propr = state.propr_cache.lock().clone();
    reconcile_snapshots(&state.main_db, &mt5, propr.as_ref(), now)
}

pub(super) fn reconcile_snapshots(
    db: &MainDb,
    mt5: &WorkerSnapshot,
    propr: Option<&Value>,
    now: i64,
) -> Result<(), String> {
    let pending = db.with_conn(|conn| {
        let mut stmt = conn.prepare_cached("SELECT id, execution_source, execution_account_key,
            execution_venue_order_id, symbol, stance, actual_fill_price FROM trading_signals s
            WHERE execution_account_key IS NOT NULL AND broker_realized_pnl IS NULL
              AND actual_fill_price IS NOT NULL AND execution_venue_order_id IS NOT NULL
              AND EXISTS (SELECT 1 FROM signal_state_events e WHERE e.signal_id = s.id
                AND e.reason = 'execution_linked_verified:' || s.execution_source || ':' || s.execution_venue_order_id)")
            .map_err(|e| e.to_string())?;
        let rows = stmt.query_map([], |row| Ok(Entry { signal: row.get(0)?, venue: row.get(1)?,
            account: row.get(2)?, order: row.get(3)?, symbol: row.get(4)?, side: row.get(5)?, fill: row.get(6)? }))
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>,_>>().map_err(|e| e.to_string())
    })?;
    for entry in pending {
        let pnl = match entry.venue.as_str() {
            "mt5" => mt5_exit(&entry, mt5),
            "propr" => propr.and_then(|s| propr_exit(&entry, s)),
            _ => None,
        };
        let Some(pnl) = pnl.filter(|p| p.is_finite()) else {
            continue;
        };
        db.with_conn(|conn| {
            let tx = conn.transaction().map_err(|e| e.to_string())?;
            let changed = tx
                .execute(
                    "UPDATE trading_signals SET broker_realized_pnl = ?1
                WHERE id = ?2 AND execution_account_key = ?3 AND execution_venue_order_id = ?4
                AND broker_realized_pnl IS NULL",
                    params![pnl, entry.signal, entry.account, entry.order],
                )
                .map_err(|e| e.to_string())?;
            if changed == 1 {
                let status: String = tx
                    .query_row(
                        "SELECT status FROM trading_signals WHERE id=?1",
                        [&entry.signal],
                        |r| r.get(0),
                    )
                    .map_err(|e| e.to_string())?;
                let event = build_state_event(
                    &entry.signal,
                    Some(&status),
                    &status,
                    Some(format!(
                        "{EXECUTION_CLOSED_VERIFIED_PREFIX}{}:{}:{pnl}",
                        entry.venue, entry.order
                    )),
                    None,
                    Some(entry.venue),
                    now,
                );
                insert_state_event_on_conn(&tx, &event)?;
            }
            tx.commit().map_err(|e| e.to_string())
        })?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn mt5_requires_same_account_and_counts_net_result() {
        let mut snap = WorkerSnapshot::default();
        snap.account = Some(
            serde_json::from_value(json!({
                "login":123, "server":"srv","broker":"test","currency":"USD","balance":1.0,
                "equity":1.0,"margin":0.0,"freeMargin":1.0,"marginLevel":0.0,"floatingProfit":0.0,
                "leverage":1,"isLive":false,"lastUpdated":"now"
            }))
            .unwrap(),
        );
        snap.history.push(serde_json::from_value(json!({
            "ticket":11,"symbol":"XAUUSD","type":"buy","volume":1.0,"openPrice":2650.0,
            "closePrice":2651.0,"profit":5.0,"swap":-1.0,"commission":-6.0,"closeTime":"2026-12-21T12:30:00Z"
        })).unwrap());
        let mut entry = Entry {
            signal: "a".into(),
            venue: "mt5".into(),
            account: "srv:456".into(),
            order: "MT5-11".into(),
            symbol: "XAUUSD".into(),
            side: "buy".into(),
            fill: 2650.0,
        };
        assert_eq!(mt5_exit(&entry, &snap), None);
        entry.account = "srv:123".into();
        assert_eq!(mt5_exit(&entry, &snap), Some(-2.0));
    }
}
