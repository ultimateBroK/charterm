// Charterm ca3a0340. SQLite in memory, no external feeds or order placement.
// As an integration test in crates/charterm_server/tests/phase6_regression.rs,
// run cargo test --locked -p charterm_server --test phase6_regression.
// The fourth test proposes a stricter safety policy for missing account data.
use charterm_server::{
    db::{
        candle_db::{CandleBar, CandleDb, HistoricalCandleSource},
        main_db::MainDb,
        signal_repo::*,
    },
    market::{freshness::FeedStatus, signal_evaluator::evaluate_open_signals_closed_bars},
    propr::safety::*,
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
const T: i64 = 1735689600000;
const STEP: i64 = 300_000;
fn replay(each: bool) -> String {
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
    // SL 2640 is hit first. The next bar touches TP2 at 2680.
    let sl = CandleBar {
        timestamp: T + STEP,
        open: 2650.,
        high: 2654.,
        low: 2638.,
        close: 2652.,
        volume: 100.,
    };
    let tp = tp2_bar(T + STEP * 2);
    for (i, bar) in [sl, tp].into_iter().enumerate() {
        let now = T + (i as i64 + 2) * STEP;
        candles
            .save_candles_batch_for_source("XAUUSD", "m5", "propr", &[bar], now)
            .unwrap();
        if each || i == 1 {
            evaluate_open_signals_closed_bars(&db, &candles, now).unwrap();
        }
    }
    get_tracked_signal_by_id(&db, &id).unwrap().unwrap().status
}
#[test]
fn processing_two_bars_together_preserves_first_stop() {
    assert_eq!(replay(true), "SL_HIT");
    assert_eq!(replay(false), "SL_HIT");
}
#[test]
fn unverified_fill_is_excluded_from_broker_stats() {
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
    let input = LinkExecutionInput {
        execution_source: "propr".into(),
        execution_venue_order_id: "fixture".into(),
        actual_fill_price: 2650.,
        mt5_ticket: None,
        source_divergence_bps: None,
        verified_by_broker: false,
        now_ms: T + STEP * 4,
    };
    let _result = link_execution_to_signal_in_db(&db, &id, &input);
    assert_eq!(
        get_signal_execution_breakdown(&db)
            .unwrap()
            .live_linked_count,
        0
    );
}
#[test]
fn propr_bar_must_not_close_gate_signal() {
    let db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candles = CandleDb::open_in_memory().unwrap();
    let id = seed_open_signal(
        &db,
        &candles,
        "XAUUSD",
        "m5",
        T,
        Some(HistoricalCandleSource::Gate),
    );
    let before = get_tracked_signal_by_id(&db, &id).unwrap().unwrap();
    assert_eq!(before.status, "ACTIVE");
    let incoming = mk_buy_signal("XAUUSD", "m5", T + STEP);
    let _result = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &incoming,
        ltf_bars: &[tp2_bar(T + STEP)],
        live_bar: None,
        now_ms: T + STEP * 2,
        main_db: &db,
        candle_db: Some(&candles),
        candle_source: Some(HistoricalCandleSource::Propr),
    });
    let after = get_tracked_signal_by_id(&db, &id).unwrap().unwrap();
    assert_eq!(after.status, before.status);
}
// Proposed acceptance policy. Closing/reducing exposure should stay possible.
#[test]
fn new_order_requires_sufficient_risk_data() {
    let verdict = evaluate_pre_trade_safety(
        &SafetyConfig::default(),
        &SafetyCheckInput {
            reduce_only: false,
            close_position: false,
            quote_status: FeedStatus::Live,
            quote_age_ms: Some(1),
            reference_price: Some(2650.),
            requested_price: Some(2650.),
            spread_bps: None,
            open_risk_pct: None,
            order_risk_pct: None,
            daily_loss_used_pct: None,
        },
    );
    assert!(
        matches!(verdict, SafetyVerdict::Block { .. }),
        "observed {verdict:?}"
    );
}
