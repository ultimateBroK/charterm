use crate::db::main_db::MainDb;
use crate::market::instruments::round_dec;
use charterm_core::orb_engine::{
    advance_orb_signal_pub, canonical_orb_symbol, orb_symbol_code, orb_timeframe_for,
    scan_orb_historical, OrbBar, OrbSignalOut, ORB_SYMBOLS,
};
use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrbEquityPoint {
    pub timestamp: f64,
    pub balance: f64,
    pub drawdown_pct: f64,
    pub pnl_r: f64,
    pub symbol: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrbSymbolSummary {
    pub symbol: &'static str,
    pub timeframe: &'static str,
    pub trades_count: usize,
    pub open_count: usize,
    pub pending_count: usize,
    pub wins: usize,
    pub losses: usize,
    pub win_rate_pct: f64,
    pub profit_factor: f64,
    pub total_pnl_r: f64,
    pub total_pnl_usd: f64,
    pub max_drawdown_pct: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrbPortfolioStats {
    pub initial_balance: f64,
    pub final_balance: f64,
    pub net_pnl_usd: f64,
    pub return_pct: f64,
    pub total_trades: usize,
    pub open_count: usize,
    pub pending_count: usize,
    pub wins: usize,
    pub losses: usize,
    pub void_count: usize,
    pub win_rate_pct: f64,
    pub profit_factor: f64,
    pub expectancy_r: f64,
    pub total_pnl_r: f64,
    pub max_drawdown_pct: f64,
    pub max_drawdown_usd: f64,
    pub equity_curve: Vec<OrbEquityPoint>,
    pub by_symbol: Vec<OrbSymbolSummary>,
}

fn static_status(raw: &str) -> &'static str {
    match raw {
        "PENDING" => "PENDING",
        "ACTIVE" => "ACTIVE",
        "TP_HIT" => "TP_HIT",
        "SL_HIT" => "SL_HIT",
        "EXPIRED" => "EXPIRED",
        "CANCELLED" => "CANCELLED",
        _ => "INVALIDATED",
    }
}

pub fn ensure_orb_signals_table(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS orb_fvg_signals (
          id TEXT PRIMARY KEY,
          symbol TEXT NOT NULL,
          timeframe TEXT NOT NULL,
          session_date TEXT NOT NULL,
          or_high REAL NOT NULL,
          or_low REAL NOT NULL,
          fvg_top REAL NOT NULL,
          fvg_bottom REAL NOT NULL,
          confirmed_bar_time INTEGER NOT NULL,
          stance TEXT NOT NULL,
          entry_price REAL NOT NULL,
          stop_loss REAL NOT NULL,
          take_profit REAL NOT NULL,
          rr_ratio REAL NOT NULL,
          risk_percent REAL NOT NULL,
          risk_usd REAL NOT NULL,
          lot_size REAL NOT NULL,
          account_balance REAL NOT NULL DEFAULT 10000,
          status TEXT NOT NULL DEFAULT 'PENDING',
          bars_elapsed INTEGER NOT NULL DEFAULT 0,
          max_pending_bars INTEGER NOT NULL DEFAULT 10,
          entry_filled_at INTEGER,
          entry_filled_price REAL,
          current_price REAL,
          exit_at INTEGER,
          exit_price REAL,
          realized_rr REAL,
          pnl_usd REAL,
          invalidation_reason TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS orb_fvg_symbol_tf_bar_idx
          ON orb_fvg_signals (symbol, timeframe, confirmed_bar_time);
        CREATE INDEX IF NOT EXISTS orb_fvg_status_idx
          ON orb_fvg_signals (status, session_date);",
    )
    .map_err(|e| e.to_string())
}

fn map_row(row: &Row<'_>) -> rusqlite::Result<OrbSignalOut> {
    let raw_sym: String = row.get("symbol")?;
    let raw_tf: String = row.get("timeframe")?;
    let raw_stance: String = row.get("stance")?;
    let raw_status: String = row.get("status")?;
    let bar_ts: i64 = row.get("confirmed_bar_time")?;
    let bars_el: i64 = row.get("bars_elapsed")?;
    let max_pb: i64 = row.get("max_pending_bars")?;
    let filled_at: Option<i64> = row.get("entry_filled_at")?;
    let exit_at: Option<i64> = row.get("exit_at")?;

    Ok(OrbSignalOut {
        id: row.get("id")?,
        symbol: canonical_orb_symbol(&raw_sym),
        timeframe: if raw_tf == "m15" { "m15" } else { "m5" },
        session_date: row.get("session_date")?,
        or_high: row.get("or_high")?,
        or_low: row.get("or_low")?,
        fvg_top: row.get("fvg_top")?,
        fvg_bottom: row.get("fvg_bottom")?,
        confirmed_bar_time: bar_ts as f64,
        stance: if raw_stance == "sell" { "sell" } else { "buy" },
        entry_price: row.get("entry_price")?,
        stop_loss: row.get("stop_loss")?,
        take_profit: row.get("take_profit")?,
        rr_ratio: row.get("rr_ratio")?,
        risk_percent: row.get("risk_percent")?,
        risk_usd: row.get("risk_usd")?,
        lot_size: row.get("lot_size")?,
        account_balance: row.get("account_balance")?,
        status: static_status(&raw_status),
        bars_elapsed: bars_el.max(0) as usize,
        max_pending_bars: max_pb.max(1) as usize,
        entry_filled_at: filled_at.map(|v| v as f64),
        entry_filled_price: row.get("entry_filled_price")?,
        current_price: row.get("current_price")?,
        exit_at: exit_at.map(|v| v as f64),
        exit_price: row.get("exit_price")?,
        realized_rr: row.get("realized_rr")?,
        pnl_usd: row.get("pnl_usd")?,
        invalidation_reason: row.get("invalidation_reason")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

fn persist_update(conn: &Connection, rec: &OrbSignalOut) -> Result<(), String> {
    let mut stmt = conn
        .prepare_cached(
            "UPDATE orb_fvg_signals
             SET status = ?1, bars_elapsed = ?2, entry_filled_at = ?3, entry_filled_price = ?4,
                 current_price = ?5, exit_at = ?6, exit_price = ?7, realized_rr = ?8,
                 pnl_usd = ?9, invalidation_reason = ?10, updated_at = ?11
             WHERE id = ?12",
        )
        .map_err(|e| e.to_string())?;
    stmt.execute(params![
        rec.status,
        rec.bars_elapsed as i64,
        rec.entry_filled_at.map(|v| v.trunc() as i64),
        rec.entry_filled_price,
        rec.current_price,
        rec.exit_at.map(|v| v.trunc() as i64),
        rec.exit_price,
        rec.realized_rr,
        rec.pnl_usd,
        rec.invalidation_reason,
        rec.updated_at,
        rec.id,
    ])
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn list_orb_signals_in_db(
    db: &MainDb,
    symbol_filter: Option<&str>,
    limit: usize,
) -> Result<Vec<OrbSignalOut>, String> {
    let lim = limit.clamp(1, 500) as i64;
    db.with_conn(|conn| {
        ensure_orb_signals_table(conn)?;
        if let Some(sym) = symbol_filter.filter(|s| !s.eq_ignore_ascii_case("ALL")) {
            let canon = canonical_orb_symbol(sym);
            let mut stmt = conn
                .prepare_cached(
                    "SELECT * FROM orb_fvg_signals WHERE symbol = ?1 ORDER BY confirmed_bar_time DESC LIMIT ?2",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![canon, lim], map_row)
                .map_err(|e| e.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|e| e.to_string())?;
            Ok(rows)
        } else {
            let mut stmt = conn
                .prepare_cached(
                    "SELECT * FROM orb_fvg_signals ORDER BY confirmed_bar_time DESC LIMIT ?1",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![lim], map_row)
                .map_err(|e| e.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|e| e.to_string())?;
            Ok(rows)
        }
    })
}

pub fn sync_orb_signals_for_symbol(
    db: &MainDb,
    symbol: &str,
    bars: &[OrbBar],
    live_price: Option<f64>,
    account_balance: f64,
    risk_percent: f64,
    now_ms: f64,
) -> Result<(), String> {
    let canon = canonical_orb_symbol(symbol);
    let tf = orb_timeframe_for(canon);
    let sym_code = orb_symbol_code(canon);
    let scanned = scan_orb_historical(bars, sym_code, account_balance, risk_percent, 10, now_ms);

    db.with_conn(|conn| {
        ensure_orb_signals_table(conn)?;
        let open_rows: Vec<OrbSignalOut> = {
            let mut stmt = conn
                .prepare_cached(
                    "SELECT * FROM orb_fvg_signals
                     WHERE symbol = ?1 AND timeframe = ?2 AND status IN ('PENDING', 'ACTIVE')
                     ORDER BY confirmed_bar_time DESC",
                )
                .map_err(|e| e.to_string())?;
            let out = stmt
                .query_map(params![canon, tf], map_row)
                .map_err(|e| e.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|e| e.to_string())?;
            out
        };

        for rec in open_rows {
            let updated = advance_orb_signal_pub(rec, bars, canon, live_price, now_ms);
            persist_update(conn, &updated)?;
        }

        if !scanned.is_empty() {
            conn.execute_batch("BEGIN TRANSACTION;")
                .map_err(|e| e.to_string())?;
            let res: Result<(), String> = (|| {
                let mut ins = conn
                    .prepare_cached(
                        "INSERT OR IGNORE INTO orb_fvg_signals (
                          id, symbol, timeframe, session_date, or_high, or_low, fvg_top, fvg_bottom,
                          confirmed_bar_time, stance, entry_price, stop_loss, take_profit, rr_ratio,
                          risk_percent, risk_usd, lot_size, account_balance, status, bars_elapsed,
                          max_pending_bars, entry_filled_at, entry_filled_price, current_price,
                          exit_at, exit_price, realized_rr, pnl_usd, invalidation_reason, created_at, updated_at
                        ) VALUES (
                          ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8,
                          ?9, ?10, ?11, ?12, ?13, ?14,
                          ?15, ?16, ?17, ?18, ?19, ?20,
                          ?21, ?22, ?23, ?24,
                          ?25, ?26, ?27, ?28, ?29, ?30, ?31
                        )",
                    )
                    .map_err(|e| e.to_string())?;
                for s in &scanned {
                    ins.execute(params![
                        s.id,
                        s.symbol,
                        s.timeframe,
                        s.session_date,
                        s.or_high,
                        s.or_low,
                        s.fvg_top,
                        s.fvg_bottom,
                        s.confirmed_bar_time.trunc() as i64,
                        s.stance,
                        s.entry_price,
                        s.stop_loss,
                        s.take_profit,
                        s.rr_ratio,
                        s.risk_percent,
                        s.risk_usd,
                        s.lot_size,
                        s.account_balance,
                        s.status,
                        s.bars_elapsed as i64,
                        s.max_pending_bars as i64,
                        s.entry_filled_at.map(|v| v.trunc() as i64),
                        s.entry_filled_price,
                        s.current_price,
                        s.exit_at.map(|v| v.trunc() as i64),
                        s.exit_price,
                        s.realized_rr,
                        s.pnl_usd,
                        s.invalidation_reason,
                        s.created_at,
                        s.updated_at,
                    ])
                    .map_err(|e| e.to_string())?;
                }
                Ok(())
            })();
            match res {
                Ok(()) => conn.execute_batch("COMMIT;").map_err(|e| e.to_string())?,
                Err(e) => {
                    let _ = conn.execute_batch("ROLLBACK;");
                    return Err(e);
                }
            }
        }
        Ok(())
    })
}

pub fn cancel_orb_pending_signal_in_db(db: &MainDb, id: &str) -> Result<Option<OrbSignalOut>, String> {
    let now_ms = chrono::Utc::now().timestamp_millis() as f64;
    let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    db.with_conn(|conn| {
        ensure_orb_signals_table(conn)?;
        let existing: Option<OrbSignalOut> = {
            let mut stmt = conn
                .prepare_cached("SELECT * FROM orb_fvg_signals WHERE id = ?1")
                .map_err(|e| e.to_string())?;
            stmt.query_row(params![id], map_row)
                .optional()
                .map_err(|e| e.to_string())?
        };
        let Some(mut rec) = existing else {
            return Ok(None);
        };
        if rec.status != "PENDING" {
            return Ok(Some(rec));
        }
        rec.status = "CANCELLED";
        rec.exit_at = Some(now_ms);
        rec.realized_rr = Some(0.0);
        rec.pnl_usd = Some(0.0);
        rec.invalidation_reason = Some("Hủy thủ công bởi trader".into());
        rec.updated_at = now_iso;
        persist_update(conn, &rec)?;
        Ok(Some(rec))
    })
}

pub fn compute_orb_portfolio_stats(signals: &[OrbSignalOut], initial_balance: f64) -> OrbPortfolioStats {
    let mut ordered = signals.to_vec();
    ordered.sort_by(|a, b| {
        a.exit_at
            .unwrap_or(a.confirmed_bar_time)
            .total_cmp(&b.exit_at.unwrap_or(b.confirmed_bar_time))
    });

    let mut bal = initial_balance;
    let mut peak = initial_balance;
    let mut max_dd_usd = 0.0_f64;
    let mut max_dd_pct = 0.0_f64;
    let mut wins = 0usize;
    let mut losses = 0usize;
    let mut void_count = 0usize;
    let mut open_count = 0usize;
    let mut pending_count = 0usize;
    let mut gross_win_r = 0.0_f64;
    let mut gross_loss_r = 0.0_f64;
    let mut total_r = 0.0_f64;
    let mut equity_curve = Vec::new();

    for s in &ordered {
        match s.status {
            "PENDING" => pending_count += 1,
            "ACTIVE" => open_count += 1,
            "TP_HIT" | "SL_HIT" => {
                let r = s.realized_rr.unwrap_or(if s.status == "TP_HIT" { 2.0 } else { -1.0 });
                let risk_usd = bal * (s.risk_percent / 100.0);
                bal += r * risk_usd;
                if bal > peak {
                    peak = bal;
                }
                let dd_usd = peak - bal;
                let dd_pct = if peak > 0.0 { (dd_usd / peak) * 100.0 } else { 0.0 };
                max_dd_usd = max_dd_usd.max(dd_usd);
                max_dd_pct = max_dd_pct.max(dd_pct);
                total_r += r;
                if r > 0.0 {
                    wins += 1;
                    gross_win_r += r;
                } else {
                    losses += 1;
                    gross_loss_r += r.abs();
                }
                equity_curve.push(OrbEquityPoint {
                    timestamp: s.exit_at.unwrap_or(s.confirmed_bar_time),
                    balance: round_dec(bal, 2),
                    drawdown_pct: round_dec(dd_pct, 2),
                    pnl_r: round_dec(r, 2),
                    symbol: s.symbol,
                });
            }
            _ => void_count += 1,
        }
    }

    let by_symbol: Vec<OrbSymbolSummary> = ORB_SYMBOLS
        .iter()
        .map(|&sym| {
            let mut s_bal = initial_balance;
            let mut s_peak = initial_balance;
            let mut s_dd_pct = 0.0_f64;
            let mut s_wins = 0usize;
            let mut s_losses = 0usize;
            let mut s_open = 0usize;
            let mut s_pend = 0usize;
            let mut s_gw = 0.0_f64;
            let mut s_gl = 0.0_f64;
            let mut s_r = 0.0_f64;
            let mut s_usd = 0.0_f64;
            for s in ordered.iter().filter(|x| x.symbol == sym) {
                match s.status {
                    "PENDING" => s_pend += 1,
                    "ACTIVE" => s_open += 1,
                    "TP_HIT" | "SL_HIT" => {
                        let r = s.realized_rr.unwrap_or(if s.status == "TP_HIT" { 2.0 } else { -1.0 });
                        let pnl = r * (s_bal * (s.risk_percent / 100.0));
                        s_bal += pnl;
                        s_usd += pnl;
                        if s_bal > s_peak {
                            s_peak = s_bal;
                        }
                        if s_peak > 0.0 {
                            s_dd_pct = s_dd_pct.max(((s_peak - s_bal) / s_peak) * 100.0);
                        }
                        s_r += r;
                        if r > 0.0 {
                            s_wins += 1;
                            s_gw += r;
                        } else {
                            s_losses += 1;
                            s_gl += r.abs();
                        }
                    }
                    _ => {}
                }
            }
            let n = s_wins + s_losses;
            OrbSymbolSummary {
                symbol: sym,
                timeframe: orb_timeframe_for(sym),
                trades_count: n,
                open_count: s_open,
                pending_count: s_pend,
                wins: s_wins,
                losses: s_losses,
                win_rate_pct: if n > 0 { round_dec((s_wins as f64 / n as f64) * 100.0, 1) } else { 0.0 },
                profit_factor: if s_gl > 0.0 { round_dec(s_gw / s_gl, 2) } else if s_wins > 0 { 99.0 } else { 0.0 },
                total_pnl_r: round_dec(s_r, 2),
                total_pnl_usd: round_dec(s_usd, 2),
                max_drawdown_pct: round_dec(s_dd_pct, 2),
            }
        })
        .collect();

    let closed_trades = wins + losses;
    OrbPortfolioStats {
        initial_balance,
        final_balance: round_dec(bal, 2),
        net_pnl_usd: round_dec(bal - initial_balance, 2),
        return_pct: round_dec(((bal - initial_balance) / initial_balance) * 100.0, 2),
        total_trades: closed_trades,
        open_count,
        pending_count,
        wins,
        losses,
        void_count,
        win_rate_pct: if closed_trades > 0 { round_dec((wins as f64 / closed_trades as f64) * 100.0, 1) } else { 0.0 },
        profit_factor: if gross_loss_r > 0.0 { round_dec(gross_win_r / gross_loss_r, 2) } else if wins > 0 { 99.0 } else { 0.0 },
        expectancy_r: if closed_trades > 0 { round_dec(total_r / closed_trades as f64, 3) } else { 0.0 },
        total_pnl_r: round_dec(total_r, 2),
        max_drawdown_pct: round_dec(max_dd_pct, 2),
        max_drawdown_usd: round_dec(max_dd_usd, 2),
        equity_curve,
        by_symbol,
    }
}

pub fn get_orb_portfolio_snapshot(
    db: &MainDb,
    symbol_filter: Option<&str>,
    initial_balance: f64,
) -> Result<(Vec<OrbSignalOut>, OrbPortfolioStats), String> {
    let all = list_orb_signals_in_db(db, None, 500)?;
    let stats = compute_orb_portfolio_stats(&all, initial_balance);
    let filtered = match symbol_filter.filter(|s| !s.eq_ignore_ascii_case("ALL")) {
        Some(sym) => {
            let canon = canonical_orb_symbol(sym);
            all.into_iter().filter(|s| s.symbol == canon).collect()
        }
        None => all,
    };
    Ok((filtered, stats))
}
