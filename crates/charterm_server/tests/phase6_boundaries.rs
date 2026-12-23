use charterm_server::{
    db::{
        candle_db::{CandleBar, CandleDb, HistoricalCandleSource},
        main_db::MainDb,
        signal_repo::*,
    },
    market::signal_evaluator::evaluate_open_signals_closed_bars,
    routes::desk_price_action::{PriceActionScorecard, PriceActionSignalOut, ScorecardItem},
};
use std::path::{Path, PathBuf};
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
const T: i64 = 1736164800000; // Monday, 2025-01-06 12:00 UTC
const STEP: i64 = 300_000;
// Extra integration cases for f1c60a3b. In-memory SQLite, no orders or network.
fn seeded() -> (MainDb, CandleDb, String) {
    let db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candles = CandleDb::open_in_memory().unwrap();
    let id = seed_open_signal(
        &db,
        &candles,
        "XAUUSD",
        "m5",
        T,
        Some(HistoricalCandleSource::Propr),
    );
    (db, candles, id)
}
fn sl_bar(t: i64) -> CandleBar {
    CandleBar {
        timestamp: t,
        open: 2650.,
        high: 2654.,
        low: 2638.,
        close: 2652.,
        volume: 100.,
    }
}
fn replay_window(n: i64) -> String {
    let (db, c, id) = seeded();
    let mut bars = vec![sl_bar(T + STEP), tp2_bar(T + STEP * 2)];
    for i in 3..=n {
        bars.push(CandleBar {
            timestamp: T + STEP * i,
            open: 2681.,
            high: 2682.,
            low: 2679.,
            close: 2681.,
            volume: 100.,
        });
    }
    let now = T + (n + 1) * STEP;
    c.save_candles_batch_for_source("XAUUSD", "m5", "propr", &bars, now)
        .unwrap();
    let all = c
        .query_candles_strict_source(
            &charterm_server::db::candle_db::QueryCandlesFilter {
                symbol: "XAUUSD",
                timeframe: "m5",
                from_ts: Some(T + 1),
                to_ts: Some(now),
                before_ts: None,
                limit: None,
                now_ms: now,
            },
            HistoricalCandleSource::Propr,
            1,
        )
        .unwrap();
    assert_eq!(all.bars.len(), n as usize);
    assert_eq!(all.bars[0].low, 2638.);
    evaluate_open_signals_closed_bars(&db, &c, now).unwrap();
    get_tracked_signal_by_id(&db, &id).unwrap().unwrap().status
}
#[test]
fn at_page_limit() {
    assert_eq!(replay_window(500), "SL_HIT");
}
#[test]
fn beyond_page_limit() {
    assert_eq!(replay_window(501), "SL_HIT");
}
#[test]
fn wait_for_missing_bar_before_declaring_a_win() {
    let (db, c, id) = seeded();
    let now = T + STEP * 3;
    c.save_candles_batch_for_source("XAUUSD", "m5", "propr", &[tp2_bar(T + STEP * 2)], now)
        .unwrap();
    evaluate_open_signals_closed_bars(&db, &c, now).unwrap();
    let before = get_tracked_signal_by_id(&db, &id).unwrap().unwrap().status;
    c.save_candles_batch_for_source("XAUUSD", "m5", "propr", &[sl_bar(T + STEP)], now)
        .unwrap();
    evaluate_open_signals_closed_bars(&db, &c, now).unwrap();
    let after = get_tracked_signal_by_id(&db, &id).unwrap().unwrap().status;
    assert_eq!(
        (before, after),
        ("ACTIVE".to_string(), "SL_HIT".to_string())
    );
}
fn link(db: &MainDb, id: &str, verified: bool) {
    link_execution_to_signal_in_db(
        db,
        id,
        &LinkExecutionInput {
            execution_source: "propr".into(),
            execution_venue_order_id: "fixture".into(),
            actual_fill_price: 2650.,
            mt5_ticket: None,
            source_divergence_bps: None,
            verified_by_broker: verified,
            now_ms: T + STEP,
        },
    )
    .unwrap();
}
#[test]
fn live_filter_should_agree_with_verified_count() {
    let (db, _c, id) = seeded();
    link(&db, &id, false);
    let stats = get_signal_execution_breakdown(&db).unwrap();
    let list = list_tracked_signals(
        &db,
        &ListTrackedSignalsFilter {
            execution_source: Some("live".into()),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(stats.live_linked_count, 0);
    assert_eq!(list.signals.len(), stats.live_linked_count);
}
#[test]
fn broker_entry_alone_is_not_evidence_of_exit() {
    let (db, c, id) = seeded();
    link(&db, &id, true);
    c.save_candles_batch_for_source("XAUUSD", "m5", "propr", &[tp2_bar(T + STEP)], T + STEP * 2)
        .unwrap();
    evaluate_open_signals_closed_bars(&db, &c, T + STEP * 2).unwrap();
    let stats = get_signal_execution_breakdown(&db).unwrap();
    assert_eq!(stats.live_linked_count, 1);
    assert_eq!(stats.live_win_rate, None);
}

#[test]
fn propr_sync_must_not_return_the_gate_id_as_its_own() {
    let db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candles = CandleDb::open_in_memory().unwrap();
    let gate_id = seed_open_signal(
        &db,
        &candles,
        "XAUUSD",
        "m5",
        T,
        Some(HistoricalCandleSource::Gate),
    );
    let incoming = mk_buy_signal("XAUUSD", "m5", T + STEP);
    let result = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &incoming,
        ltf_bars: &[],
        live_bar: None,
        now_ms: T + 2 * STEP,
        main_db: &db,
        candle_db: Some(&candles),
        candle_source: Some(HistoricalCandleSource::Propr),
    });
    if let Ok(res) = result {
        let id = res
            .open_signal
            .as_ref()
            .map(|r| r.id.as_str())
            .or_else(|| res.display_signal.as_ref().map(|v| v.record.id.as_str()));
        let persisted = res.created || res.open_signal.is_some();
        assert!(
            !(persisted && id == Some(gate_id.as_str())),
            "persisted=true with unrelated Gate signal ID"
        );
    }
}
// Same signal fixtures as phase6_boundaries. No external connections.
#[test]
fn price_action_sync_must_respect_the_gap_held_by_worker() {
    let (db, c, id) = seeded();
    let now = T + STEP * 3;
    let tp = tp2_bar(T + 2 * STEP);
    c.save_candles_batch_for_source("XAUUSD", "m5", "propr", &[tp.clone()], now)
        .unwrap();
    evaluate_open_signals_closed_bars(&db, &c, now).unwrap();
    let status = || get_tracked_signal_by_id(&db, &id).unwrap().unwrap().status;
    assert_eq!(status(), "ACTIVE");
    let mut bars: Vec<_> = (0..10)
        .rev()
        .map(|i| CandleBar {
            timestamp: T - i * STEP,
            open: 2650.,
            high: 2654.,
            low: 2648.,
            close: 2650.,
            volume: 100.,
        })
        .collect();
    bars.push(tp);
    let mut sig = mk_buy_signal("XAUUSD", "m5", T + 2 * STEP);
    sig.executable = false;
    sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: now,
        main_db: &db,
        candle_db: Some(&c),
        candle_source: Some(HistoricalCandleSource::Propr),
    })
    .unwrap();
    let after_sync = status();
    c.save_candles_batch_for_source("XAUUSD", "m5", "propr", &[sl_bar(T + STEP)], now)
        .unwrap();
    evaluate_open_signals_closed_bars(&db, &c, now).unwrap();
    assert_eq!(
        (after_sync, status()),
        ("ACTIVE".to_string(), "SL_HIT".to_string())
    );
}
fn risk_for_stop(qty: f64) -> Option<f64> {
    let snapshot = serde_json::json!({
    "selectedAccountId":"test",
    "derivedRisk":{"dailyLossUsedPct":0.5,"equity":10000.0},
    "derivedPositions":[{"asset":"xyz:GOLD","positionSide":"long","quantity":10.0,"entryPrice":2650.0,"marginUsed":350.0}],
    "openOrders":[{"asset":"xyz:GOLD","side":"sell","orderType":"stop_market","reduceOnly":true,"closePosition":false,"quantity":qty,"triggerPrice":2630.0}]
    });
    charterm_server::propr::safety::extract_account_risk_from_cache(Some(&snapshot), "test")
        .open_risk_pct
}
#[test]
fn full_sl_coverage() {
    assert_eq!(risk_for_stop(10.), Some(2.0));
}
#[test]
fn partial_sl_must_not_be_treated_as_full_coverage() {
    assert_eq!(risk_for_stop(1.), None);
}

#[test]
fn new_order_should_wait_if_existing_position_is_partly_unprotected() {
    use charterm_server::{market::freshness::FeedStatus, propr::safety::*};
    let verdict = evaluate_pre_trade_safety(
        &SafetyConfig::default(),
        &SafetyCheckInput {
            reduce_only: false,
            close_position: false,
            quote_status: FeedStatus::Live,
            quote_age_ms: Some(1),
            reference_price: Some(2650.),
            requested_price: Some(2650.),
            spread_bps: Some(1.0),
            open_risk_pct: risk_for_stop(1.0),
            order_risk_pct: Some(0.25),
            daily_loss_used_pct: Some(0.5),
        },
    );
    assert!(
        matches!(verdict, SafetyVerdict::Block { .. }),
        "observed {verdict:?}"
    );
}
