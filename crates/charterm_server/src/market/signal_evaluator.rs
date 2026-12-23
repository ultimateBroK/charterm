use crate::db::candle_db::{CandleBar, CandleDb, HistoricalCandleSource, QueryCandlesFilter};
use crate::db::main_db::MainDb;
use crate::db::signal_repo::{evaluate_live_signal_in_db, list_open_signals_for_eval};
use crate::market::schedule::{
    is_candle_interval_hard_closed, normalize_timeframe, timeframe_ms, to_unix_millis,
};
use crate::market::signal_lifecycle::{is_open_status, LiveBarLike, TrackedSignalRecord};
use crate::state::AppState;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::Arc;
use std::time::Duration;

const EVAL_INTERVAL_SECS: u64 = 15;
const CLOSED_BAR_PAGE_LIMIT: usize = 500;

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SignalEvalSummary {
    pub inspected: usize,
    pub evaluated: usize,
    pub skipped_missing_source: usize,
    pub skipped_no_new_bar: usize,
    pub skipped_gap: usize,
    pub errors: usize,
}

const MAX_GAP_PROBE_BARS: i64 = 5_000;

fn has_missing_open_session_bar(
    symbol: &str,
    prev_bar_open_ms: i64,
    next_bar_open_ms: i64,
    tf_ms: i64,
) -> bool {
    if tf_ms <= 0 || next_bar_open_ms <= prev_bar_open_ms.saturating_add(tf_ms) {
        return false;
    }
    let last_expected = next_bar_open_ms.saturating_sub(tf_ms);
    let mut probe = prev_bar_open_ms.saturating_add(tf_ms);
    let mut checked = 0_i64;
    while probe <= last_expected {
        if !is_candle_interval_hard_closed(symbol, probe, tf_ms) {
            return true;
        }
        probe = probe.saturating_add(tf_ms);
        checked += 1;
        if checked >= MAX_GAP_PROBE_BARS {
            return true;
        }
    }
    false
}

fn parse_canonical_signal_source(raw: Option<&str>) -> Option<HistoricalCandleSource> {
    match raw.map(|s| s.trim().to_ascii_lowercase()).as_deref() {
        Some("gate") => Some(HistoricalCandleSource::Gate),
        Some("propr") => Some(HistoricalCandleSource::Propr),
        Some("mt5") => Some(HistoricalCandleSource::Mt5),
        _ => None,
    }
}

fn candle_to_live_bar(bar: &CandleBar, bar_open_ms: i64) -> LiveBarLike {
    LiveBarLike {
        timestamp: Some(bar_open_ms),
        time: Some(bar_open_ms),
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
    }
}

fn evaluate_open_signals_closed_bars_inner(
    main_db: &MainDb,
    candle_db: &CandleDb,
    now_ms: i64,
    mut last_eval_map: Option<&mut HashMap<String, i64>>,
) -> Result<SignalEvalSummary, String> {
    let open_records = list_open_signals_for_eval(main_db)?;

    let mut summary = SignalEvalSummary::default();
    let mut open_ids: Option<HashSet<String>> =
        last_eval_map.as_ref().map(|_| HashSet::with_capacity(open_records.len()));
    let mut groups: BTreeMap<(&'static str, String, String), (HistoricalCandleSource, Vec<TrackedSignalRecord>)> =
        BTreeMap::new();

    for rec in open_records {
        summary.inspected += 1;
        if let Some(ids) = open_ids.as_mut() {
            ids.insert(rec.id.clone());
        }
        let Some(source) = parse_canonical_signal_source(rec.signal_source.as_deref()) else {
            summary.skipped_missing_source += 1;
            continue;
        };
        let symbol = rec.symbol.trim().to_uppercase();
        let timeframe = normalize_timeframe(&rec.timeframe);
        groups
            .entry((source.as_str(), symbol, timeframe))
            .or_insert_with(|| (source, Vec::new()))
            .1
            .push(rec);
    }

    for ((_, symbol, timeframe), (source, records)) in groups {
        let tf_ms = timeframe_ms(&timeframe).max(60_000);
        let floor_for = |rec: &TrackedSignalRecord, mem_map: &Option<&mut HashMap<String, i64>>| {
            let db_floor_ms = to_unix_millis(rec.confirmed_bar_time)
                .max(rec.tp1_hit_at.map(to_unix_millis).unwrap_or(0))
                .max(rec.last_evaluated_bar_time.map(to_unix_millis).unwrap_or(0));
            let mem_floor_ms = mem_map
                .as_ref()
                .and_then(|m| m.get(&rec.id).copied())
                .unwrap_or(0);
            db_floor_ms.max(mem_floor_ms)
        };
        let min_floor_ms = records
            .iter()
            .map(|r| floor_for(r, &last_eval_map))
            .min()
            .unwrap_or(0);

        let mut closed_bars: Vec<(i64, CandleBar)> = Vec::new();
        let mut cursor_from_ms = min_floor_ms.saturating_add(1);
        let mut query_failed = false;
        loop {
            let filter = QueryCandlesFilter {
                symbol: &symbol,
                timeframe: &timeframe,
                from_ts: Some(cursor_from_ms),
                to_ts: Some(now_ms),
                before_ts: None,
                limit: Some(CLOSED_BAR_PAGE_LIMIT),
                now_ms,
            };
            let queried = match candle_db.query_candles_strict_source_asc(&filter, source, 1) {
                Ok(res) => res,
                Err(err) => {
                    eprintln!(
                        "[signal_evaluator] strict candle query failed for {} {} {}: {err}",
                        source.as_str(),
                        symbol,
                        timeframe
                    );
                    query_failed = true;
                    break;
                }
            };
            let page_len = queried.bars.len();
            if page_len == 0 {
                break;
            }
            let mut max_page_ts = cursor_from_ms;
            for bar in queried.bars {
                let ts_ms = to_unix_millis(bar.timestamp);
                if ts_ms > max_page_ts {
                    max_page_ts = ts_ms;
                }
                if ts_ms.saturating_add(tf_ms) <= now_ms {
                    closed_bars.push((ts_ms, bar));
                }
            }
            if page_len < CLOSED_BAR_PAGE_LIMIT || max_page_ts <= cursor_from_ms {
                break;
            }
            cursor_from_ms = max_page_ts.saturating_add(1);
        }
        if query_failed {
            summary.errors += records.len();
            continue;
        }
        closed_bars.sort_by_key(|(ts_ms, _)| *ts_ms);
        closed_bars.dedup_by_key(|(ts_ms, _)| *ts_ms);

        if closed_bars.is_empty() {
            summary.skipped_no_new_bar += records.len();
            continue;
        }

        for rec in records {
            let sig_floor_ms = floor_for(&rec, &last_eval_map);
            let mut prev_evaluated_ms = sig_floor_ms;
            let mut evaluated_any = false;
            let mut hit_gap = false;
            let mut had_error = false;
            for (bar_open_ms, bar) in &closed_bars {
                if *bar_open_ms <= sig_floor_ms {
                    continue;
                }
                if has_missing_open_session_bar(&symbol, prev_evaluated_ms, *bar_open_ms, tf_ms) {
                    eprintln!(
                        "[signal_evaluator] holding {} ({} {} {}) at {} due to missing intermediate session bar before {}",
                        rec.id,
                        source.as_str(),
                        symbol,
                        timeframe,
                        prev_evaluated_ms,
                        bar_open_ms
                    );
                    summary.skipped_gap += 1;
                    hit_gap = true;
                    break;
                }
                let live_bar = candle_to_live_bar(bar, *bar_open_ms);
                match evaluate_live_signal_in_db(
                    main_db,
                    Some(candle_db),
                    Some(&rec.id),
                    Some(&symbol),
                    Some(&timeframe),
                    &live_bar,
                    now_ms,
                ) {
                    Ok(Some(view)) => {
                        evaluated_any = true;
                        prev_evaluated_ms = *bar_open_ms;
                        summary.evaluated += 1;
                        if let Some(map) = last_eval_map.as_mut() {
                            map.insert(rec.id.clone(), *bar_open_ms);
                        }
                        if !is_open_status(&view.record.status) {
                            break;
                        }
                    }
                    Ok(None) => {}
                    Err(err) => {
                        eprintln!(
                            "[signal_evaluator] evaluate failed for {} ({} {} {}): {err}",
                            rec.id,
                            source.as_str(),
                            symbol,
                            timeframe
                        );
                        summary.errors += 1;
                        had_error = true;
                        break;
                    }
                }
            }
            if !evaluated_any && !hit_gap && !had_error {
                summary.skipped_no_new_bar += 1;
            }
        }
    }

    if let (Some(map), Some(ids)) = (last_eval_map.as_mut(), open_ids.as_ref()) {
        map.retain(|id, _| ids.contains(id));
    }

    Ok(summary)
}

pub fn evaluate_open_signals_closed_bars(
    main_db: &MainDb,
    candle_db: &CandleDb,
    now_ms: i64,
) -> Result<SignalEvalSummary, String> {
    evaluate_open_signals_closed_bars_inner(main_db, candle_db, now_ms, None)
}

pub fn spawn_signal_evaluator(state: Arc<AppState>) -> tokio::task::JoinHandle<()> {
    let mut shutdown_rx = state.subscribe_shutdown();
    tokio::spawn(async move {
        if *shutdown_rx.borrow() {
            return;
        }
        let mut ticker = tokio::time::interval(Duration::from_secs(EVAL_INTERVAL_SECS));
        ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        ticker.tick().await;
        let mut last_eval_map: HashMap<String, i64> = HashMap::new();
        loop {
            tokio::select! {
                _ = shutdown_rx.changed() => {
                    if *shutdown_rx.borrow() {
                        break;
                    }
                }
                _ = ticker.tick() => {
                    if *shutdown_rx.borrow() {
                        break;
                    }
                    let main_db = Arc::clone(&state.main_db);
                    let candle_db = Arc::clone(&state.candle_db);
                    let now_ms = chrono::Utc::now().timestamp_millis();
                    let prev_map = std::mem::take(&mut last_eval_map);
                    match tokio::task::spawn_blocking(move || {
                        let mut map = prev_map;
                        let res = evaluate_open_signals_closed_bars_inner(
                            &main_db,
                            &candle_db,
                            now_ms,
                            Some(&mut map),
                        );
                        (res, map)
                    })
                    .await
                    {
                        Ok((Ok(summary), map)) => {
                            last_eval_map = map;
                            if summary.errors > 0 {
                                eprintln!(
                                    "[signal_evaluator] tick finished with errors: {:?}",
                                    summary
                                );
                            }
                        }
                        Ok((Err(err), map)) => {
                            last_eval_map = map;
                            eprintln!("[signal_evaluator] tick failed: {err}");
                        }
                        Err(err) => {
                            eprintln!("[signal_evaluator] blocking task failed: {err}");
                        }
                    }
                }
            }
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::candle_db::{CandleBar, HistoricalCandleSource};
    use crate::db::signal_repo::{
        get_tracked_signal_by_id, list_signal_state_events, sync_playbook_signal_lifecycle,
        SyncPlaybookSignalInput,
    };
    use crate::routes::desk_price_action::{
        PriceActionScorecard, PriceActionSignalOut, ScorecardItem,
    };
    use std::path::{Path, PathBuf};
    use std::time::Duration;

    fn drizzle_dir() -> PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle")
    }

    fn mk_buy_signal(symbol: &str, tf: &str, confirmed_bar_time: i64) -> PriceActionSignalOut {
        PriceActionSignalOut {
            symbol: symbol.to_string(),
            timeframe: tf.to_string(),
            htf_timeframe: "h1".to_string(),
            stance: "buy".to_string(),
            setup: "trend_pullback".to_string(),
            setup_name_vi: "Hồi quy",
            setup_name_en: "Trend Pullback",
            execution_model: "confirmation",
            execution_status: "in_zone",
            confirmed_bar_time,
            entry_price: 2650.0,
            entry_min: 2649.0,
            entry_max: 2651.0,
            stop_loss: 2640.0,
            take_profit1: 2670.0,
            take_profit2: 2680.0,
            rr_ratio: 2.0,
            invalidation: "SL".to_string(),
            invalidation_vi: "SL".to_string(),
            lot_size: 0.1,
            risk_usd: 100.0,
            risk_percent: 1.0,
            account_balance: 10_000.0,
            scorecard: PriceActionScorecard {
                total_score: 8,
                max_possible_score: 9,
                grade: "A",
                direction: "buy".to_string(),
                htf_bias: "bullish".to_string(),
                executable: true,
                suggested_risk_pct: 1.0,
                action_vi: "Vào lệnh",
                action_en: "Execute",
                items: vec![ScorecardItem {
                    id: "htf",
                    name: "HTF",
                    name_vi: "HTF",
                    max_score: 2,
                    score: 2,
                    reason: "ok".to_string(),
                    reason_vi: "ok".to_string(),
                }],
            },
            executable: true,
            notes_vi: vec![],
            notes_en: vec![],
            timestamp: confirmed_bar_time,
            outcome: None,
            alternatives: None,
        }
    }

    fn seed_open_signal(
        main_db: &MainDb,
        candle_db: &CandleDb,
        symbol: &str,
        tf: &str,
        confirmed_bar_time: i64,
        candle_source: Option<HistoricalCandleSource>,
    ) -> String {
        let sig = mk_buy_signal(symbol, tf, confirmed_bar_time);
        let synced = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol,
            timeframe: tf,
            signal: &sig,
            ltf_bars: &[],
            live_bar: None,
            now_ms: confirmed_bar_time,
            main_db,
            candle_db: Some(candle_db),
            candle_source,
        })
        .unwrap();
        synced.open_signal.unwrap().id
    }

    fn tp2_bar(timestamp: i64) -> CandleBar {
        CandleBar {
            timestamp,
            open: 2652.0,
            high: 2682.0,
            low: 2651.0,
            close: 2681.0,
            volume: 25.0,
        }
    }

    #[test]
    fn test_gate_signal_ignores_propr_only_bars() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let tf_ms = 300_000_i64;

        let sig_id = seed_open_signal(
            &main_db,
            &candle_db,
            "XAUUSD",
            "m5",
            t0,
            Some(HistoricalCandleSource::Gate),
        );
        // Only Propr has a closed bar hitting TP2; Gate has no bars.
        candle_db
            .save_candles_batch_for_source(
                "XAUUSD",
                "m5",
                "propr",
                &[tp2_bar(t0 + tf_ms)],
                t0 + tf_ms * 2,
            )
            .unwrap();

        let summary =
            evaluate_open_signals_closed_bars(&main_db, &candle_db, t0 + tf_ms * 2).unwrap();
        assert_eq!(summary.inspected, 1);
        assert_eq!(summary.evaluated, 0);
        assert_eq!(summary.skipped_no_new_bar, 1);
        assert_eq!(summary.skipped_missing_source, 0);
        assert_eq!(summary.errors, 0);

        let after = get_tracked_signal_by_id(&main_db, &sig_id).unwrap().unwrap();
        assert_eq!(after.status, "ACTIVE");
    }

    #[test]
    fn test_propr_signal_evaluates_closed_propr_bar_and_writes_state_event() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let tf_ms = 300_000_i64;

        let sig_id = seed_open_signal(
            &main_db,
            &candle_db,
            "XAUUSD",
            "m5",
            t0,
            Some(HistoricalCandleSource::Propr),
        );
        candle_db
            .save_candles_batch_for_source(
                "XAUUSD",
                "m5",
                "propr",
                &[tp2_bar(t0 + tf_ms)],
                t0 + tf_ms * 2,
            )
            .unwrap();

        let summary =
            evaluate_open_signals_closed_bars(&main_db, &candle_db, t0 + tf_ms * 2).unwrap();
        assert_eq!(summary.inspected, 1);
        assert_eq!(summary.evaluated, 1);
        assert_eq!(summary.skipped_no_new_bar, 0);
        assert_eq!(summary.skipped_missing_source, 0);
        assert_eq!(summary.errors, 0);

        let after = get_tracked_signal_by_id(&main_db, &sig_id).unwrap().unwrap();
        assert_eq!(after.status, "TP2_HIT");
        let events = list_signal_state_events(&main_db, &sig_id).unwrap();
        assert!(!events.is_empty());
        assert!(events
            .iter()
            .any(|e| e.to_status == "TP2_HIT" && e.source.as_deref() == Some("propr")));
    }

    #[test]
    fn test_legacy_null_signal_source_is_skipped() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let tf_ms = 300_000_i64;

        let sig_null_id = seed_open_signal(&main_db, &candle_db, "XAUUSD", "m5", t0, None);
        let sig_unk_id = seed_open_signal(
            &main_db,
            &candle_db,
            "EURUSD",
            "m5",
            t0,
            Some(HistoricalCandleSource::Gate),
        );
        main_db
            .with_conn(|conn| {
                conn.execute(
                    "UPDATE trading_signals SET signal_source = 'unknown' WHERE id = ?1",
                    rusqlite::params![sig_unk_id],
                )
                .map_err(|e| e.to_string())
            })
            .unwrap();

        for sym in ["XAUUSD", "EURUSD"] {
            for src in ["gate", "propr", "mt5"] {
                candle_db
                    .save_candles_batch_for_source(
                        sym,
                        "m5",
                        src,
                        &[tp2_bar(t0 + tf_ms)],
                        t0 + tf_ms * 2,
                    )
                    .unwrap();
            }
        }

        let summary =
            evaluate_open_signals_closed_bars(&main_db, &candle_db, t0 + tf_ms * 2).unwrap();
        assert_eq!(summary.inspected, 2);
        assert_eq!(summary.evaluated, 0);
        assert_eq!(summary.skipped_missing_source, 2);
        assert_eq!(summary.skipped_no_new_bar, 0);
        assert_eq!(summary.errors, 0);

        assert_eq!(
            get_tracked_signal_by_id(&main_db, &sig_null_id)
                .unwrap()
                .unwrap()
                .status,
            "ACTIVE"
        );
        assert_eq!(
            get_tracked_signal_by_id(&main_db, &sig_unk_id)
                .unwrap()
                .unwrap()
                .status,
            "ACTIVE"
        );
    }

    #[test]
    fn test_mt5_signal_ignores_forming_unclosed_bar() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let tf_ms = 300_000_i64;
        let bar_open_ms = t0 + tf_ms;
        // Bar closes at t0 + 2*tf_ms, so at now_ms = bar_open_ms + 60_000 it is still forming.
        let now_ms = bar_open_ms + 60_000;

        let sig_id = seed_open_signal(
            &main_db,
            &candle_db,
            "XAUUSD",
            "m5",
            t0,
            Some(HistoricalCandleSource::Mt5),
        );
        candle_db
            .save_candles_batch_for_source(
                "XAUUSD",
                "m5",
                "mt5",
                &[tp2_bar(bar_open_ms)],
                now_ms,
            )
            .unwrap();

        let summary = evaluate_open_signals_closed_bars(&main_db, &candle_db, now_ms).unwrap();
        assert_eq!(summary.inspected, 1);
        assert_eq!(summary.evaluated, 0);
        assert_eq!(summary.skipped_no_new_bar, 1);
        assert_eq!(summary.errors, 0);

        let after = get_tracked_signal_by_id(&main_db, &sig_id).unwrap().unwrap();
        assert_eq!(after.status, "ACTIVE");
    }

    #[test]
    fn test_closed_bar_dedup_and_next_bar_progression() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let tf_ms = 300_000_i64;

        let sig_id = seed_open_signal(
            &main_db,
            &candle_db,
            "XAUUSD",
            "m5",
            t0,
            Some(HistoricalCandleSource::Gate),
        );
        let neutral_bar = CandleBar {
            timestamp: t0 + tf_ms,
            open: 2651.0,
            high: 2655.0,
            low: 2648.0,
            close: 2653.0,
            volume: 10.0,
        };
        candle_db
            .save_candles_batch_for_source("XAUUSD", "m5", "gate", &[neutral_bar], t0 + tf_ms * 2)
            .unwrap();

        let mut last_eval_map = HashMap::new();
        let s1 = evaluate_open_signals_closed_bars_inner(
            &main_db,
            &candle_db,
            t0 + tf_ms * 2 + 5_000,
            Some(&mut last_eval_map),
        )
        .unwrap();
        assert_eq!(s1.evaluated, 1);
        assert_eq!(s1.skipped_no_new_bar, 0);

        // Same closed bar on the next 15s tick must be skipped.
        let s2 = evaluate_open_signals_closed_bars_inner(
            &main_db,
            &candle_db,
            t0 + tf_ms * 2 + 20_000,
            Some(&mut last_eval_map),
        )
        .unwrap();
        assert_eq!(s2.evaluated, 0);
        assert_eq!(s2.skipped_no_new_bar, 1);

        // Next closed bar opens at t0 + 2*tf_ms (before s1's evaluated_at wall clock +5s) and hits TP2.
        candle_db
            .save_candles_batch_for_source(
                "XAUUSD",
                "m5",
                "gate",
                &[tp2_bar(t0 + tf_ms * 2)],
                t0 + tf_ms * 3,
            )
            .unwrap();
        let s3 = evaluate_open_signals_closed_bars_inner(
            &main_db,
            &candle_db,
            t0 + tf_ms * 3 + 5_000,
            Some(&mut last_eval_map),
        )
        .unwrap();
        assert_eq!(s3.evaluated, 1);
        assert_eq!(
            get_tracked_signal_by_id(&main_db, &sig_id)
                .unwrap()
                .unwrap()
                .status,
            "TP2_HIT"
        );
        // Terminal signal is evicted from last_eval_map on the subsequent tick.
        let s4 = evaluate_open_signals_closed_bars_inner(
            &main_db,
            &candle_db,
            t0 + tf_ms * 3 + 20_000,
            Some(&mut last_eval_map),
        )
        .unwrap();
        assert_eq!(s4.inspected, 0);
        assert!(last_eval_map.is_empty());
    }

    #[test]
    fn test_open_signals_evaluated_past_500_newer_closed_rows_and_shadow_source() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let t0 = 1_735_689_600_000_i64;
        let tf_ms = 300_000_i64;

        let propr_id = seed_open_signal(
            &main_db,
            &candle_db,
            "XAUUSD",
            "m5",
            t0,
            Some(HistoricalCandleSource::Propr),
        );
        let shadow_id = seed_open_signal(
            &main_db,
            &candle_db,
            "EURUSD",
            "m5",
            t0,
            Some(HistoricalCandleSource::Gate),
        );
        main_db
            .with_conn(|conn| {
                conn.execute(
                    "UPDATE trading_signals SET source = 'shadow' WHERE id = ?1",
                    rusqlite::params![shadow_id],
                )
                .map_err(|e| e.to_string())
            })
            .unwrap();

        // Seed 520+ newer closed/expired rows (plus template) beyond the old LIMIT 500 window.
        let template_id = seed_open_signal(
            &main_db,
            &candle_db,
            "GBPUSD",
            "m5",
            t0 + tf_ms,
            Some(HistoricalCandleSource::Gate),
        );
        main_db
            .with_conn(|conn| {
                let mut pragma = conn
                    .prepare("PRAGMA table_info(trading_signals)")
                    .map_err(|e| e.to_string())?;
                let cols: Vec<String> = pragma
                    .query_map([], |row| row.get::<_, String>(1))
                    .map_err(|e| e.to_string())?
                    .collect::<Result<Vec<_>, _>>()
                    .map_err(|e| e.to_string())?;
                drop(pragma);

                let insert_cols = cols
                    .iter()
                    .map(|c| format!("\"{c}\""))
                    .collect::<Vec<_>>()
                    .join(", ");
                let select_exprs = cols
                    .iter()
                    .map(|c| match c.as_str() {
                        "id" => "?1".to_string(),
                        "confirmed_bar_time" => "?2".to_string(),
                        "status" => "?3".to_string(),
                        _ => format!("\"{c}\""),
                    })
                    .collect::<Vec<_>>()
                    .join(", ");
                let sql = format!(
                    "INSERT INTO trading_signals ({insert_cols}) \
                     SELECT {select_exprs} FROM trading_signals WHERE id = ?4"
                );
                let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
                {
                    let mut stmt = tx.prepare(&sql).map_err(|e| e.to_string())?;
                    for i in 0..520_i64 {
                        let status = if i % 2 == 0 { "TP2_HIT" } else { "EXPIRED" };
                        stmt.execute(rusqlite::params![
                            format!("closed_newer_{i}"),
                            t0 + (i + 2) * tf_ms,
                            status,
                            template_id,
                        ])
                        .map_err(|e| e.to_string())?;
                    }
                }
                tx.execute(
                    "UPDATE trading_signals SET status = 'EXPIRED' WHERE id = ?1",
                    rusqlite::params![template_id],
                )
                .map_err(|e| e.to_string())?;
                tx.commit().map_err(|e| e.to_string())
            })
            .unwrap();

        candle_db
            .save_candles_batch_for_source(
                "XAUUSD",
                "m5",
                "propr",
                &[tp2_bar(t0 + tf_ms)],
                t0 + tf_ms * 2,
            )
            .unwrap();
        candle_db
            .save_candles_batch_for_source(
                "EURUSD",
                "m5",
                "gate",
                &[tp2_bar(t0 + tf_ms)],
                t0 + tf_ms * 2,
            )
            .unwrap();

        let open_before = list_open_signals_for_eval(&main_db).unwrap();
        assert_eq!(open_before.len(), 2);

        let summary =
            evaluate_open_signals_closed_bars(&main_db, &candle_db, t0 + tf_ms * 2).unwrap();
        assert_eq!(summary.inspected, 2);
        assert_eq!(summary.evaluated, 2);
        assert_eq!(summary.skipped_missing_source, 0);
        assert_eq!(summary.skipped_no_new_bar, 0);
        assert_eq!(summary.errors, 0);

        let propr_after = get_tracked_signal_by_id(&main_db, &propr_id)
            .unwrap()
            .unwrap();
        assert_eq!(propr_after.status, "TP2_HIT");
        let shadow_after = get_tracked_signal_by_id(&main_db, &shadow_id)
            .unwrap()
            .unwrap();
        assert_eq!(shadow_after.source, "shadow");
        assert_eq!(shadow_after.status, "TP2_HIT");
        assert!(list_open_signals_for_eval(&main_db).unwrap().is_empty());
    }

    #[tokio::test]
    async fn test_spawn_signal_evaluator_exits_promptly_on_shutdown() {
        let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
        let candle_db = CandleDb::open_in_memory().unwrap();
        let root = std::env::temp_dir().join(format!("charterm_sigeval_sd_{}", std::process::id()));
        let state = Arc::new(AppState::for_test(
            main_db,
            candle_db,
            root.join("dist/client"),
            root.join("public"),
            root,
        ));
        let handle = spawn_signal_evaluator(Arc::clone(&state));
        state.trigger_shutdown();
        tokio::time::timeout(Duration::from_secs(2), handle)
            .await
            .expect("evaluator stopped within 2s")
            .expect("evaluator joined cleanly");
    }
}
