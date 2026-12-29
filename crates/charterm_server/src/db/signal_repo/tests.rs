use super::*;
use crate::routes::desk_price_action::{PriceActionScorecard, ScorecardItem};
use std::path::{Path, PathBuf};

fn drizzle_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle")
}

fn mk_scorecard(total: i32, grade: &'static str, dir: &str) -> PriceActionScorecard {
    PriceActionScorecard {
        total_score: total,
        max_possible_score: 9,
        grade,
        direction: dir.to_string(),
        htf_bias: if dir == "buy" { "bullish" } else { "bearish" }.to_string(),
        executable: total >= 8,
        suggested_risk_pct: 1.0,
        action_vi: "Vào lệnh",
        action_en: "Execute",
        items: vec![ScorecardItem {
            id: "htf_structure",
            name: "HTF",
            name_vi: "HTF",
            max_score: 2,
            score: 2,
            reason: "ok".to_string(),
            reason_vi: "ok".to_string(),
        }],
    }
}

fn mk_grade_a_signal(
    confirmed_ms: i64,
    entry: f64,
    alt: Option<PriceActionSignalOut>,
) -> PriceActionSignalOut {
    PriceActionSignalOut {
        symbol: "XAUUSD".to_string(),
        timeframe: "m5".to_string(),
        htf_timeframe: "h4".to_string(),
        stance: "buy".to_string(),
        setup: "trend_pullback".to_string(),
        setup_name_vi: "Hồi quy thuận xu hướng",
        setup_name_en: "Trend Pullback",
        execution_model: "limit_ce",
        execution_status: "pending",
        confirmed_bar_time: confirmed_ms,
        entry_price: entry,
        entry_min: entry - 1.0,
        entry_max: entry + 1.0,
        stop_loss: entry - 10.0,
        take_profit1: entry + 20.0,
        take_profit2: entry + 30.0,
        rr_ratio: 2.0,
        invalidation: "SL".to_string(),
        invalidation_vi: "SL".to_string(),
        lot_size: 0.1,
        risk_usd: 100.0,
        risk_percent: 1.0,
        account_balance: 10_000.0,
        scorecard: mk_scorecard(8, "A", "buy"),
        executable: true,
        notes_vi: vec!["note 1".to_string()],
        notes_en: vec!["note 1".to_string()],
        timestamp: confirmed_ms,
        outcome: None,
        alternatives: alt.map(|a| vec![a]),
    }
}

#[test]
fn test_sync_lifecycle_dedup_snapshots_shadow_and_cooldown() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let t0 = 1_735_689_600_000_i64;
    let step = 300_000_i64;
    let mut bars: Vec<CandleBar> = (0..15)
        .map(|i| CandleBar {
            timestamp: t0 - (14 - i) * step,
            open: 2652.0,
            high: 2655.0,
            low: 2651.0,
            close: 2654.0,
            volume: 10.0,
        })
        .collect();
    candle_db
        .save_candles_batch("XAUUSD", "m5", &bars, t0 + step * 5)
        .unwrap();

    let mut alt = mk_grade_a_signal(t0, 2650.0, None);
    alt.setup = "false_breakout".to_string();
    let sig = mk_grade_a_signal(t0, 2650.0, Some(alt));

    let res1 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: t0,
        main_db: &main_db,
        candle_db: Some(&candle_db),
        candle_source: None,
    })
    .unwrap();
    assert!(res1.created);
    assert_eq!(res1.open_signal.as_ref().unwrap().status, "PENDING");

    bars.push(CandleBar {
        timestamp: t0 + step,
        open: 2651.0,
        high: 2672.0,
        low: 2649.5,
        close: 2671.0,
        volume: 12.0,
    });
    bars.push(CandleBar {
        timestamp: t0 + step * 2,
        open: 2671.0,
        high: 2682.0,
        low: 2669.0,
        close: 2681.0,
        volume: 14.0,
    });
    candle_db
        .save_candles_batch("XAUUSD", "m5", &bars[15..], t0 + step * 5)
        .unwrap();

    let res2 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: t0 + step * 2,
        main_db: &main_db,
        candle_db: Some(&candle_db),
        candle_source: None,
    })
    .unwrap();
    assert!(res2.open_signal.is_none());
    let closed_view = res2.display_signal.unwrap();
    assert_eq!(closed_view.record.status, "TP2_HIT");
    let summary = closed_view.snapshot_summary.unwrap();
    assert_eq!(summary.latest_milestone, "TP2_HIT");
    assert!(summary.captured_milestones.contains(&"TP1_HIT".to_string()));

    let cooldown_sig = mk_grade_a_signal(t0 + step * 4, 2650.1, None);
    let res3 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &cooldown_sig,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: t0 + step * 4,
        main_db: &main_db,
        candle_db: Some(&candle_db),
        candle_source: None,
    })
    .unwrap();
    assert!(!res3.created);

    let all_listed = list_tracked_signals(
        &main_db,
        &ListTrackedSignalsFilter {
            source: Some("all".into()),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(all_listed.signals.len(), 2);
}

#[test]
fn test_evaluate_live_divergence_cancel_and_list_stats_scope() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let t0 = 1_735_689_600_000_i64;
    let step = 300_000_i64;
    let bars = vec![CandleBar {
        timestamp: t0,
        open: 2652.0,
        high: 2655.0,
        low: 2651.0,
        close: 2654.0,
        volume: 10.0,
    }];
    candle_db
        .save_candles_batch("XAUUSD", "m5", &bars, t0 + step * 5)
        .unwrap();
    let sig = mk_grade_a_signal(t0, 2650.0, None);
    let created = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: t0,
        main_db: &main_db,
        candle_db: Some(&candle_db),
        candle_source: None,
    })
    .unwrap();
    let id = created.open_signal.unwrap().id;

    let spiked = LiveBarLike {
        timestamp: Some(t0 + step),
        time: None,
        open: 2795.0,
        high: 2805.0,
        low: 2790.0,
        close: 2800.0,
    };
    let res_spike = evaluate_live_signal_in_db(
        &main_db,
        Some(&candle_db),
        Some(&id),
        Some("XAUUSD"),
        Some("m5"),
        &spiked,
        t0 + step,
    )
    .unwrap()
    .unwrap();
    assert_eq!(res_spike.record.status, "PENDING");

    let cancelled = cancel_pending_signal_in_db(&main_db, &id, t0 + step).unwrap();
    assert_eq!(cancelled.record.status, "CANCELLED");
    assert!(cancel_pending_signal_in_db(&main_db, &id, t0 + step).is_err());

    let open_only = list_tracked_signals(
        &main_db,
        &ListTrackedSignalsFilter {
            status_group: Some("open".into()),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(open_only.signals.len(), 0);
    assert_eq!(open_only.stats.cancelled_count, 1);
    assert_eq!(open_only.stats.total_signals, 1);
}

#[test]
fn state_events_record_creation_and_transitions_without_duplicate_noop() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let t0 = 1_735_689_600_000_i64;
    let step = 300_000_i64;
    let mut bars = vec![CandleBar {
        timestamp: t0,
        open: 2652.0,
        high: 2655.0,
        low: 2651.0,
        close: 2654.0,
        volume: 10.0,
    }];
    candle_db
        .save_candles_batch("XAUUSD", "m5", &bars, t0 + step * 5)
        .unwrap();
    let sig = mk_grade_a_signal(t0, 2650.0, None);

    // 1. Initial sync creates PENDING signal with signal_source = "gate" and 1 event (None -> PENDING).
    let res1 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: t0,
        main_db: &main_db,
        candle_db: Some(&candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap();
    assert!(res1.created);
    let created = res1.open_signal.unwrap();
    assert_eq!(created.status, "PENDING");
    assert_eq!(created.signal_source.as_deref(), Some("gate"));
    assert_eq!(created.execution_source, None);
    assert_eq!(created.simulated_fill_price, None);
    assert_eq!(created.actual_fill_price, None);

    let events1 = list_signal_state_events(&main_db, &created.id).unwrap();
    assert_eq!(events1.len(), 1);
    assert_eq!(events1[0].from_status, None);
    assert_eq!(events1[0].to_status, "PENDING");
    assert_eq!(events1[0].source.as_deref(), Some("gate"));

    // 2. Re-sync at same status inserts 0 extra events.
    let res2 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: t0 + 10_000,
        main_db: &main_db,
        candle_db: Some(&candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap();
    assert!(!res2.created);
    assert_eq!(res2.open_signal.as_ref().unwrap().status, "PENDING");
    let events2 = list_signal_state_events(&main_db, &created.id).unwrap();
    assert_eq!(events2.len(), 1);

    // 3. Price fills entry -> transitions PENDING -> ACTIVE, sets simulated_fill_price, leaves actual_fill_price = None.
    bars.push(CandleBar {
        timestamp: t0 + step,
        open: 2652.0,
        high: 2653.0,
        low: 2649.5,
        close: 2651.5,
        volume: 12.0,
    });
    let res3 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: t0 + step,
        main_db: &main_db,
        candle_db: Some(&candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap();
    let active = res3.open_signal.unwrap();
    assert_eq!(active.status, "ACTIVE");
    assert_eq!(active.simulated_fill_price, active.entry_filled_price);
    assert!(active.simulated_fill_price.is_some());
    assert_eq!(active.actual_fill_price, None);
    assert_eq!(active.execution_source.as_deref(), Some("shadow"));

    let events3 = list_signal_state_events(&main_db, &created.id).unwrap();
    assert_eq!(events3.len(), 2);
    assert_eq!(events3[1].from_status.as_deref(), Some("PENDING"));
    assert_eq!(events3[1].to_status, "ACTIVE");

    // 4. Another no-op live tick at ACTIVE adds 0 extra events.
    let noop_live = LiveBarLike {
        timestamp: Some(t0 + step + 5_000),
        time: None,
        open: 2651.5,
        high: 2653.0,
        low: 2650.5,
        close: 2652.0,
    };
    let eval_res = evaluate_live_signal_in_db(
        &main_db,
        Some(&candle_db),
        Some(&created.id),
        Some("XAUUSD"),
        Some("m5"),
        &noop_live,
        t0 + step + 5_000,
    )
    .unwrap()
    .unwrap();
    assert_eq!(eval_res.record.status, "ACTIVE");
    assert_eq!(eval_res.record.actual_fill_price, None);
    assert_eq!(list_signal_state_events(&main_db, &created.id).unwrap().len(), 2);
}

#[test]
fn link_execution_sets_actual_fill_computes_slippage_and_blocks_duplicate_order_id() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let t0 = 1_735_689_600_000_i64;
    let step = 300_000_i64;
    let bars = vec![CandleBar {
        timestamp: t0,
        open: 2652.0,
        high: 2655.0,
        low: 2651.0,
        close: 2654.0,
        volume: 10.0,
    }];
    candle_db
        .save_candles_batch("XAUUSD", "m5", &bars, t0 + step * 5)
        .unwrap();

    let sig1 = mk_grade_a_signal(t0, 2650.0, None);
    let sig1_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig1,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: t0,
        main_db: &main_db,
        candle_db: Some(&candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    // Invalid fills / venue rejected.
    for bad_px in [0.0, -10.0, f64::NAN, f64::INFINITY] {
        let err = link_execution_to_signal_in_db(
            &main_db,
            &sig1_id,
            &LinkExecutionInput {
                execution_source: "mt5".to_string(),
                execution_venue_order_id: "mt5-5511".to_string(),
                actual_fill_price: bad_px,
                mt5_ticket: Some(5511),
                source_divergence_bps: None,
                verified_by_broker: false,
                now_ms: t0 + 1_000,
            },
        );
        assert!(err.is_err(), "expected error for fill {bad_px}");
    }
    assert!(link_execution_to_signal_in_db(
        &main_db,
        &sig1_id,
        &LinkExecutionInput {
            execution_source: "binance".to_string(),
            execution_venue_order_id: "bin-1".to_string(),
            actual_fill_price: 2650.40,
            mt5_ticket: None,
            source_divergence_bps: None,
            verified_by_broker: false,
            now_ms: t0 + 1_000,
        },
    )
    .is_err());

    // Valid MT5 link computes BUY slippage = +0.40 and sets dispatched_to_mt5 = true.
    let linked = link_execution_to_signal_in_db(
        &main_db,
        &sig1_id,
        &LinkExecutionInput {
            execution_source: "mt5".to_string(),
            execution_venue_order_id: "mt5-5511".to_string(),
            actual_fill_price: 2650.40,
            mt5_ticket: Some(5511),
            source_divergence_bps: Some(1.5),
            verified_by_broker: false,
            now_ms: t0 + 2_000,
        },
    )
    .unwrap();
    assert_eq!(linked.record.execution_source.as_deref(), Some("mt5"));
    assert_eq!(
        linked.record.execution_venue_order_id.as_deref(),
        Some("mt5-5511")
    );
    assert_eq!(linked.record.actual_fill_price, Some(2650.40));
    assert_eq!(linked.record.slippage_points, Some(0.4));
    assert_eq!(linked.record.source_divergence_bps, Some(1.5));
    assert_eq!(linked.record.mt5_ticket, Some(5511));
    assert!(linked.record.dispatched_to_mt5);

    let events = list_signal_state_events(&main_db, &sig1_id).unwrap();
    assert!(events
        .iter()
        .any(|e| e.reason.as_deref() == Some("execution_linked:mt5:mt5-5511")));

    // Cannot overwrite already-linked signal with a different venue order ID.
    let overwrite_err = link_execution_to_signal_in_db(
        &main_db,
        &sig1_id,
        &LinkExecutionInput {
            execution_source: "mt5".to_string(),
            execution_venue_order_id: "mt5-9999".to_string(),
            actual_fill_price: 2651.00,
            mt5_ticket: Some(9999),
            source_divergence_bps: None,
            verified_by_broker: false,
            now_ms: t0 + 3_000,
        },
    )
    .unwrap_err();
    assert!(overwrite_err.starts_with("CONFLICT:"), "got: {overwrite_err}");

    let split_unverified = get_signal_execution_breakdown(&main_db).unwrap();
    assert_eq!(split_unverified.live_linked_count, 0);
    assert_eq!(split_unverified.unverified_linked_count, 1);
    assert_eq!(split_unverified.shadow_only_count, 0);
    assert_eq!(split_unverified.avg_live_slippage_points, None);

    // Upgrade the same link to broker-verified so it enters verified live stats.
    link_execution_to_signal_in_db(
        &main_db,
        &sig1_id,
        &LinkExecutionInput {
            execution_source: "mt5".to_string(),
            execution_venue_order_id: "mt5-5511".to_string(),
            actual_fill_price: 2650.40,
            mt5_ticket: Some(5511),
            source_divergence_bps: Some(1.5),
            verified_by_broker: true,
            now_ms: t0 + 3_500,
        },
    )
    .unwrap();

    let split1 = get_signal_execution_breakdown(&main_db).unwrap();
    assert_eq!(split1.live_linked_count, 1);
    assert_eq!(split1.unverified_linked_count, 0);
    assert_eq!(split1.shadow_only_count, 0);
    assert_eq!(split1.avg_live_slippage_points, Some(0.4));

    // Create a second signal on EURUSD, fill it on candle (shadow only), and verify conflict on duplicate venue order ID.
    let mut sig2 = mk_grade_a_signal(t0 + step * 2, 1.0850, None);
    sig2.symbol = "EURUSD".to_string();
    sig2.stop_loss = 1.0800;
    sig2.take_profit1 = 1.0950;
    sig2.take_profit2 = 1.1000;
    let fill_bars = vec![
        CandleBar {
            timestamp: t0 + step * 2,
            open: 1.0860,
            high: 1.0870,
            low: 1.0855,
            close: 1.0865,
            volume: 10.0,
        },
        CandleBar {
            timestamp: t0 + step * 3,
            open: 1.0860,
            high: 1.0865,
            low: 1.0845,
            close: 1.0852,
            volume: 10.0,
        },
    ];
    let sig2_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "EURUSD",
        timeframe: "m5",
        signal: &sig2,
        ltf_bars: &fill_bars,
        live_bar: None,
        now_ms: t0 + step * 3,
        main_db: &main_db,
        candle_db: Some(&candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    let dup_err = link_execution_to_signal_in_db(
        &main_db,
        &sig2_id,
        &LinkExecutionInput {
            execution_source: "mt5".to_string(),
            execution_venue_order_id: "mt5-5511".to_string(),
            actual_fill_price: 1.0852,
            mt5_ticket: Some(5511),
            source_divergence_bps: None,
            verified_by_broker: false,
            now_ms: t0 + step * 3 + 1_000,
        },
    )
    .unwrap_err();
    assert!(dup_err.starts_with("CONFLICT:"), "got: {dup_err}");

    // Execution breakdown separates 1 live-linked vs 1 shadow-only.
    let split2 = get_signal_execution_breakdown(&main_db).unwrap();
    assert_eq!(split2.live_linked_count, 1);
    assert_eq!(split2.shadow_only_count, 1);
    assert_eq!(split2.avg_live_slippage_points, Some(0.4));

    // Filter by execution_source separates live vs shadow.
    let live_filtered = list_tracked_signals(
        &main_db,
        &ListTrackedSignalsFilter {
            execution_source: Some("live".into()),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(live_filtered.signals.len(), 1);
    assert_eq!(live_filtered.signals[0].record.id, sig1_id);

    let shadow_filtered = list_tracked_signals(
        &main_db,
        &ListTrackedSignalsFilter {
            execution_source: Some("shadow".into()),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(shadow_filtered.signals.len(), 1);
    assert_eq!(shadow_filtered.signals[0].record.id, sig2_id);
}

#[test]
fn evaluate_live_skips_gate_when_signal_source_missing_or_unknown_and_uses_propr_strictly() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let t0 = 1_735_689_600_000_i64;
    let step = 300_000_i64;

    // Seed a Gate bar at t0 + step with a wild close (2800.0) that triggers divergence if queried.
    let gate_bar = vec![CandleBar {
        timestamp: t0 + step,
        open: 2795.0,
        high: 2805.0,
        low: 2790.0,
        close: 2800.0,
        volume: 10.0,
    }];
    candle_db
        .save_candles_batch_for_source("XAUUSD", "m5", "gate", &gate_bar, t0 + step * 5)
        .unwrap();

    let fill_live_bar = LiveBarLike {
        timestamp: Some(t0 + step),
        time: None,
        open: 2652.0,
        high: 2653.0,
        low: 2649.5,
        close: 2651.5,
    };

    // Helper to insert a PENDING signal directly with an explicit signal_source value.
    let seed_signal = |id: &str, cbt: i64, signal_source: Option<&str>| {
        let sig = mk_grade_a_signal(cbt, 2650.0, None);
        let mut rec = build_record_from_signal(&sig, 2652.0, cbt, "live", None);
        rec.id = id.to_string();
        rec.signal_source = signal_source.map(str::to_string);
        main_db
            .with_conn(|conn| insert_signal_if_absent_on_conn(conn, &rec))
            .unwrap();
    };

    // 1. signal_source = None -> must skip Gate lookup and fill PENDING -> ACTIVE.
    seed_signal("sig_src_none", t0, None);
    let res_none = evaluate_live_signal_in_db(
        &main_db,
        Some(&candle_db),
        Some("sig_src_none"),
        Some("XAUUSD"),
        Some("m5"),
        &fill_live_bar,
        t0 + step,
    )
    .unwrap()
    .unwrap();
    assert_eq!(res_none.record.status, "ACTIVE");

    // 2. signal_source = "unknown" -> must skip Gate lookup and fill PENDING -> ACTIVE.
    seed_signal("sig_src_unknown", t0 + 1_000, Some("unknown"));
    let res_unk = evaluate_live_signal_in_db(
        &main_db,
        Some(&candle_db),
        Some("sig_src_unknown"),
        Some("XAUUSD"),
        Some("m5"),
        &fill_live_bar,
        t0 + step,
    )
    .unwrap()
    .unwrap();
    assert_eq!(res_unk.record.status, "ACTIVE");

    // 3. signal_source = "propr" with only Gate bar divergent -> skips Gate, fills PENDING -> ACTIVE.
    seed_signal("sig_src_propr_ok", t0 + 2_000, Some("propr"));
    let res_propr_ok = evaluate_live_signal_in_db(
        &main_db,
        Some(&candle_db),
        Some("sig_src_propr_ok"),
        Some("XAUUSD"),
        Some("m5"),
        &fill_live_bar,
        t0 + step,
    )
    .unwrap()
    .unwrap();
    assert_eq!(res_propr_ok.record.status, "ACTIVE");

    // 4. signal_source = "propr" with divergent Propr bar -> detects divergence, stays PENDING.
    candle_db
        .save_candles_batch_for_source("XAUUSD", "m5", "propr", &gate_bar, t0 + step * 5)
        .unwrap();
    seed_signal("sig_src_propr_div", t0 + 3_000, Some("propr"));
    let res_propr_div = evaluate_live_signal_in_db(
        &main_db,
        Some(&candle_db),
        Some("sig_src_propr_div"),
        Some("XAUUSD"),
        Some("m5"),
        &fill_live_bar,
        t0 + step,
    )
    .unwrap()
    .unwrap();
    assert_eq!(res_propr_div.record.status, "PENDING");
}

#[test]
fn link_execution_idempotent_only_on_matching_venue_and_fill() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let t0 = 1_735_689_600_000_i64;
    let bars = vec![CandleBar {
        timestamp: t0,
        open: 2652.0,
        high: 2655.0,
        low: 2651.0,
        close: 2654.0,
        volume: 10.0,
    }];
    let sig = mk_grade_a_signal(t0, 2650.0, None);
    let sig_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &bars,
        live_bar: None,
        now_ms: t0,
        main_db: &main_db,
        candle_db: None,
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    let initial = link_execution_to_signal_in_db(
        &main_db,
        &sig_id,
        &LinkExecutionInput {
            execution_source: "mt5".to_string(),
            execution_venue_order_id: "mt5-5511".to_string(),
            actual_fill_price: 2650.40,
            mt5_ticket: Some(5511),
            source_divergence_bps: None,
            verified_by_broker: false,
            now_ms: t0 + 1_000,
        },
    )
    .unwrap();
    assert_eq!(initial.record.actual_fill_price, Some(2650.40));
    let event_count_after_link = list_signal_state_events(&main_db, &sig_id).unwrap().len();

    // Exact replay succeeds idempotently with 0 extra events.
    let replay = link_execution_to_signal_in_db(
        &main_db,
        &sig_id,
        &LinkExecutionInput {
            execution_source: "mt5".to_string(),
            execution_venue_order_id: "mt5-5511".to_string(),
            actual_fill_price: 2650.40,
            mt5_ticket: Some(5511),
            source_divergence_bps: None,
            verified_by_broker: false,
            now_ms: t0 + 2_000,
        },
    )
    .unwrap();
    assert_eq!(replay.record.actual_fill_price, Some(2650.40));
    assert!(!replay.verified_by_broker);
    assert_eq!(
        list_signal_state_events(&main_db, &sig_id).unwrap().len(),
        event_count_after_link
    );

    // Idempotent re-link with verified_by_broker=true upgrades verification status and appends event.
    let upgraded = link_execution_to_signal_in_db(
        &main_db,
        &sig_id,
        &LinkExecutionInput {
            execution_source: "mt5".to_string(),
            execution_venue_order_id: "mt5-5511".to_string(),
            actual_fill_price: 2650.40,
            mt5_ticket: Some(5511),
            source_divergence_bps: None,
            verified_by_broker: true,
            now_ms: t0 + 2_500,
        },
    )
    .unwrap();
    assert!(upgraded.verified_by_broker);
    assert!(list_broker_verified_signal_ids(&main_db).unwrap().contains(&sig_id));
    assert!(!list_broker_closed_verified_signal_ids(&main_db).unwrap().contains(&sig_id));
    assert_eq!(
        list_signal_state_events(&main_db, &sig_id).unwrap().len(),
        event_count_after_link + 1
    );
    assert!(is_signal_execution_verified_in_events(
        &list_signal_state_events(&main_db, &sig_id).unwrap()
    ));

    // Same order ID with different fill price -> CONFLICT.
    let diff_fill_err = link_execution_to_signal_in_db(
        &main_db,
        &sig_id,
        &LinkExecutionInput {
            execution_source: "mt5".to_string(),
            execution_venue_order_id: "mt5-5511".to_string(),
            actual_fill_price: 2650.90,
            mt5_ticket: Some(5511),
            source_divergence_bps: None,
            verified_by_broker: false,
            now_ms: t0 + 3_000,
        },
    )
    .unwrap_err();
    assert!(diff_fill_err.starts_with("CONFLICT:"), "got: {diff_fill_err}");

    // Same order ID with different venue -> CONFLICT.
    let diff_venue_err = link_execution_to_signal_in_db(
        &main_db,
        &sig_id,
        &LinkExecutionInput {
            execution_source: "propr".to_string(),
            execution_venue_order_id: "mt5-5511".to_string(),
            actual_fill_price: 2650.40,
            mt5_ticket: None,
            source_divergence_bps: None,
            verified_by_broker: false,
            now_ms: t0 + 4_000,
        },
    )
    .unwrap_err();
    assert!(diff_venue_err.starts_with("CONFLICT:"), "got: {diff_venue_err}");
}
#[test]
fn broker_exit_is_scoped_idempotent_and_independent_of_signal_outcome() {
    use crate::db::broker_exit::reconcile_snapshots;
    use crate::mt5::worker::WorkerSnapshot;
    use serde_json::json;
    let db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let t = 1_736_164_800_000;
    let sig = mk_grade_a_signal(t, 2650.0, None);
    let record = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &[],
        live_bar: None,
        now_ms: t,
        main_db: &db,
        candle_db: None,
        candle_source: Some(HistoricalCandleSource::Propr),
    })
    .unwrap()
    .open_signal
    .unwrap();
    let input = LinkExecutionInput {
        execution_source: "propr".into(),
        execution_venue_order_id: "entry".into(),
        actual_fill_price: 2650.0,
        mt5_ticket: None,
        source_divergence_bps: None,
        verified_by_broker: true,
        now_ms: t + 1,
    };
    link_execution_for_account(&db, &record.id, &input, Some("A")).unwrap();
    assert!(link_execution_for_account(&db, &record.id, &input, Some("B")).is_err());
    let mt = WorkerSnapshot::default();
    let mut snap = json!({"selectedAccountId":"B","openPositions":[],
        "trades":[{"type":"open","orderId":"entry","positionId":"p","asset":"xyz:GOLD","accountId":"A","side":"buy"}],
        "closedPositions":[{"positionId":"p","asset":"xyz:GOLD","accountId":"A","status":"closed","realizedPnl":"-12"}]});
    reconcile_snapshots(&db, &mt, Some(&snap), t + 2).unwrap();
    assert_eq!(
        get_signal_execution_breakdown(&db).unwrap().live_win_rate,
        None
    );
    snap["selectedAccountId"] = json!("A");
    snap["openPositions"] = json!([{"positionId":"p"}]);
    reconcile_snapshots(&db, &mt, Some(&snap), t + 3).unwrap();
    assert_eq!(
        get_signal_execution_breakdown(&db).unwrap().live_win_rate,
        None
    );
    snap["openPositions"] = json!([]);
    db.with_conn(|conn| {
        conn.execute(
            "UPDATE trading_signals SET status='TP2_HIT' WHERE id=?1",
            [&record.id],
        )
        .map_err(|e| e.to_string())
    })
    .unwrap();
    for now in [t + 4, t + 5] {
        reconcile_snapshots(&db, &mt, Some(&snap), now).unwrap();
    }
    let stats = get_signal_execution_breakdown(&db).unwrap();
    assert_eq!(stats.live_win_rate, Some(0.0));
    assert_eq!(stats.signal_win_rate, Some(100.0));
    let events = list_signal_state_events(&db, &record.id).unwrap();
    assert_eq!(
        events
            .iter()
            .filter(|e| e
                .reason
                .as_deref()
                .unwrap_or("")
                .starts_with(EXECUTION_CLOSED_VERIFIED_PREFIX))
            .count(),
        1
    );
}
