use super::*;
use serde_json::json;
use std::path::Path;

fn test_db() -> MainDb {
    let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    MainDb::open_in_memory(&drizzle_dir).expect("open in-memory main db")
}

fn healthy_input() -> SafetyCheckInput {
    SafetyCheckInput {
        reduce_only: false,
        close_position: false,
        quote_status: FeedStatus::Live,
        quote_age_ms: Some(250),
        reference_price: Some(2650.0),
        requested_price: Some(2651.0),
        spread_bps: Some(10.0),
        open_risk_pct: Some(1.0),
        daily_loss_used_pct: Some(0.5),
        order_risk_pct: Some(0.5),
    }
}

#[test]
fn sha256_matches_nist_vectors() {
    assert_eq!(
        sha256_hex(b""),
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    assert_eq!(
        sha256_hex(b"abc"),
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
}

#[test]
fn kill_switch_blocks_open_orders_but_allows_reduce_only() {
    let cfg = SafetyConfig {
        kill_switch: true,
        ..SafetyConfig::default()
    };

    let open_verdict = evaluate_pre_trade_safety(&cfg, &healthy_input());
    assert!(matches!(
        open_verdict,
        SafetyVerdict::Block {
            code: "KILL_SWITCH_ACTIVE",
            status: 423,
            ..
        }
    ));

    let mut reduce_in = healthy_input();
    reduce_in.reduce_only = true;
    reduce_in.quote_status = FeedStatus::Disconnected;
    reduce_in.quote_age_ms = None;
    reduce_in.spread_bps = Some(f64::NAN);
    assert_eq!(evaluate_pre_trade_safety(&cfg, &reduce_in), SafetyVerdict::Allow);

    let mut close_in = healthy_input();
    close_in.close_position = true;
    close_in.reduce_only = true;
    close_in.daily_loss_used_pct = Some(99.0);
    assert_eq!(evaluate_pre_trade_safety(&cfg, &close_in), SafetyVerdict::Allow);

    // close_position=true with reduce_only=false MUST NOT bypass kill switch or opening-only rails
    let mut spoof_close = healthy_input();
    spoof_close.close_position = true;
    spoof_close.reduce_only = false;
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &spoof_close),
        SafetyVerdict::Block {
            code: "KILL_SWITCH_ACTIVE",
            status: 423,
            ..
        }
    ));

    let open_cfg = SafetyConfig::default();
    spoof_close.quote_status = FeedStatus::Disconnected;
    spoof_close.quote_age_ms = None;
    assert!(matches!(
        evaluate_pre_trade_safety(&open_cfg, &spoof_close),
        SafetyVerdict::Block {
            code: "STALE_QUOTE",
            ..
        }
    ));

    // Env override forces kill_switch=true even when KV has killSwitch=false
    let db = test_db();
    save_safety_config(&db, &SafetyConfig::default()).unwrap();
    let (eff, env_override) = load_safety_config_with_env(&db, true);
    assert!(eff.kill_switch);
    assert!(env_override);
}

#[test]
fn stale_quote_and_price_deviation_block_opening_orders() {
    let cfg = SafetyConfig::default();

    // Stale age > max_quote_age_ms
    let mut stale = healthy_input();
    stale.quote_age_ms = Some(cfg.max_quote_age_ms + 1);
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &stale),
        SafetyVerdict::Block {
            code: "STALE_QUOTE",
            ..
        }
    ));

    // Disconnected / missing age / negative age / MarketClosed / Replay all fail closed
    for (status, age) in [
        (FeedStatus::Disconnected, Some(100)),
        (FeedStatus::Stale, Some(100)),
        (FeedStatus::MarketClosed, Some(100)),
        (FeedStatus::Replay, Some(100)),
        (FeedStatus::Live, None),
        (FeedStatus::Live, Some(-5)),
    ] {
        let mut input = healthy_input();
        input.quote_status = status;
        input.quote_age_ms = age;
        assert!(
            matches!(
                evaluate_pre_trade_safety(&cfg, &input),
                SafetyVerdict::Block {
                    code: "STALE_QUOTE",
                    ..
                }
            ),
            "expected STALE_QUOTE for {status:?} age={age:?}"
        );
    }

    // Price deviation > max_deviation_bps (150 bps = 1.5%)
    let mut dev = healthy_input();
    dev.reference_price = Some(2650.0);
    dev.requested_price = Some(2650.0 * 1.02); // 200 bps
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &dev),
        SafetyVerdict::Block {
            code: "PRICE_DEVIATION",
            ..
        }
    ));

    // Missing reference price with requested_price, or NaN / negative prices, fail closed
    let mut missing_ref = healthy_input();
    missing_ref.reference_price = None;
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &missing_ref),
        SafetyVerdict::Block {
            code: "PRICE_DEVIATION",
            ..
        }
    ));

    let mut nan_px = healthy_input();
    nan_px.requested_price = Some(f64::NAN);
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &nan_px),
        SafetyVerdict::Block {
            code: "PRICE_DEVIATION",
            ..
        }
    ));

    let mut neg_ref = healthy_input();
    neg_ref.reference_price = Some(-10.0);
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &neg_ref),
        SafetyVerdict::Block {
            code: "PRICE_DEVIATION",
            ..
        }
    ));
}

#[test]
fn abnormal_spread_breaker_blocks_opening_orders() {
    let cfg = SafetyConfig {
        max_spread_bps: 50.0,
        ..SafetyConfig::default()
    };

    let mut wide = healthy_input();
    wide.spread_bps = Some(55.0);
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &wide),
        SafetyVerdict::Block {
            code: "ABNORMAL_SPREAD",
            ..
        }
    ));

    for bad in [f64::NAN, f64::INFINITY, -1.0] {
        let mut input = healthy_input();
        input.spread_bps = Some(bad);
        assert!(matches!(
            evaluate_pre_trade_safety(&cfg, &input),
            SafetyVerdict::Block {
                code: "ABNORMAL_SPREAD",
                ..
            }
        ));
    }

    let mut ok = healthy_input();
    ok.spread_bps = Some(50.0);
    assert_eq!(evaluate_pre_trade_safety(&cfg, &ok), SafetyVerdict::Allow);
}

#[test]
fn daily_loss_and_open_risk_caps_block_opening_orders() {
    let cfg = SafetyConfig {
        max_daily_loss_pct: 3.0,
        max_open_risk_pct: 4.0,
        ..SafetyConfig::default()
    };

    // Daily loss at/above cap
    let mut dl = healthy_input();
    dl.daily_loss_used_pct = Some(3.0);
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &dl),
        SafetyVerdict::Block {
            code: "DAILY_LOSS_CAP",
            ..
        }
    ));

    // NaN / negative daily loss fails closed
    let mut dl_nan = healthy_input();
    dl_nan.daily_loss_used_pct = Some(f64::NAN);
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &dl_nan),
        SafetyVerdict::Block {
            code: "DAILY_LOSS_CAP",
            ..
        }
    ));

    // Projected open risk exceeds cap
    let mut risk = healthy_input();
    risk.open_risk_pct = Some(3.5);
    risk.order_risk_pct = Some(1.0);
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &risk),
        SafetyVerdict::Block {
            code: "OPEN_RISK_CAP",
            ..
        }
    ));

    // Invalid config thresholds (NaN, <= 0) fail closed
    for bad_cfg in [
        SafetyConfig { max_quote_age_ms: 0, ..SafetyConfig::default() },
        SafetyConfig { max_deviation_bps: f64::NAN, ..SafetyConfig::default() },
        SafetyConfig { max_spread_bps: -5.0, ..SafetyConfig::default() },
        SafetyConfig { max_open_risk_pct: 0.0, ..SafetyConfig::default() },
        SafetyConfig { max_daily_loss_pct: 101.0, ..SafetyConfig::default() },
    ] {
        assert!(validate_safety_config(&bad_cfg).is_err());
        assert!(matches!(
            evaluate_pre_trade_safety(&bad_cfg, &healthy_input()),
            SafetyVerdict::Block {
                code: "SAFETY_CONFIG_INVALID",
                status: 503,
                ..
            }
        ));
    }
}

#[test]
fn idempotency_replays_identical_payload_and_conflicts_on_mismatch() {
    let db = test_db();
    let now = 1_798_000_000_000i64;
    let h1 = canonical_order_request_hash(
        "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0), None, false, false, None, None, &[],
    );
    let h1_same = canonical_order_request_hash(
        " acc-1 ", "xauusd", "LIMIT", "BUY", 0.1, Some(2650.0), Some(""), false, false, Some(" "), None, &[],
    );
    let h2 = canonical_order_request_hash(
        "acc-1", "XAUUSD", "limit", "buy", 0.2, Some(2650.0), None, false, false, None, None, &[],
    );
    assert_eq!(h1, h1_same);
    assert_ne!(h1, h2);

    assert_eq!(lookup_idempotency_key(&db, "idem-1", &h1, now).unwrap(), IdempotencyLookup::Miss);

    let resp_body = json!({ "ok": true, "orderGroupId": "grp-1", "fillStatus": "open" });
    store_idempotency_key(&db, "idem-1", &h1, 200, &resp_body, now, IDEMPOTENCY_TTL_MS).unwrap();

    assert_eq!(
        lookup_idempotency_key(&db, "idem-1", &h1_same, now + 1000).unwrap(),
        IdempotencyLookup::Replay {
            status_code: 200,
            response_json: resp_body.clone(),
        }
    );

    assert!(matches!(
        lookup_idempotency_key(&db, "idem-1", &h2, now + 1000).unwrap(),
        IdempotencyLookup::Conflict { .. }
    ));

    // Expired key becomes Miss
    assert_eq!(
        lookup_idempotency_key(&db, "idem-1", &h2, now + IDEMPOTENCY_TTL_MS + 1).unwrap(),
        IdempotencyLookup::Miss
    );
}

#[test]
fn fill_reconciliation_detects_partial_fill() {
    let partial = json!({
        "data": [
            { "orderId": "o1", "status": "partially_filled", "filledQuantity": "0.04", "avgFillPrice": "2650.5" },
            { "orderId": "o2", "status": "filled", "filledQuantity": "0.02", "avgFillPrice": "2651.5" }
        ]
    });
    let r = reconcile_order_fill(0.10, &partial);
    assert_eq!(r.fill_status, "partially_filled");
    assert!((r.filled_qty - 0.06).abs() < 1e-9);
    assert!((r.remaining_qty - 0.04).abs() < 1e-9);
    let expected_avg = (0.04 * 2650.5 + 0.02 * 2651.5) / 0.06;
    assert!((r.filled_price.unwrap() - expected_avg).abs() < 1e-9);
    assert!(r.discrepancy.as_deref().unwrap_or("").contains("Partial"));

    let full = json!({ "data": [{ "status": "filled", "filledQty": 0.1, "filledPrice": 2650.25 }] });
    let rf = reconcile_order_fill(0.1, &full);
    assert_eq!(rf.fill_status, "filled");
    assert_eq!(rf.remaining_qty, 0.0);
    assert_eq!(rf.filled_price, Some(2650.25));
    assert!(rf.discrepancy.is_none());

    let rej = json!({ "data": [{ "status": "rejected", "filledQuantity": "0" }] });
    assert_eq!(reconcile_order_fill(0.1, &rej).fill_status, "rejected");

    let open = json!({ "data": [{ "status": "open", "filledQuantity": "0" }] });
    assert_eq!(reconcile_order_fill(0.1, &open).fill_status, "open");
}

#[test]
fn audit_log_is_append_only() {
    let db = test_db();
    let entry1 = AuditLogEntry {
        idempotency_key: Some("idem-audit-1"),
        venue: "propr",
        account_id: "acc-1",
        symbol: "XAUUSD",
        side: "buy",
        order_kind: "limit",
        quantity: 0.05,
        requested_price: Some(2650.0),
        filled_price: None,
        filled_qty: Some(0.0),
        status: "blocked",
        rail_blocked_reason: Some("KILL_SWITCH_ACTIVE: active"),
        response_json: None,
        created_at_ms: 1_798_000_000_001,
    };
    let id1 = append_audit_log(&db, &entry1).unwrap();
    assert!(id1.starts_with("aud_"));

    let rows = list_recent_audit_logs(&db, 50).unwrap();
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0]["id"], id1);
    assert_eq!(rows[0]["status"], "blocked");

    // Direct SQL UPDATE and DELETE must be aborted by triggers
    let upd_err = db.with_conn(|conn| {
        conn.execute(
            "UPDATE execution_audit_log SET status = 'tampered' WHERE id = ?1",
            rusqlite::params![id1],
        )
        .map_err(|e| e.to_string())
    });
    assert!(upd_err.is_err(), "UPDATE on execution_audit_log must fail");

    let del_err = db.with_conn(|conn| {
        conn.execute(
            "DELETE FROM execution_audit_log WHERE id = ?1",
            rusqlite::params![id1],
        )
        .map_err(|e| e.to_string())
    });
    assert!(del_err.is_err(), "DELETE on execution_audit_log must fail");

    // Ensure trading_signals stays 57 cols and gate_equity_snapshots stays 13 cols
    let ts_cols: i64 = db
        .with_conn(|conn| {
            conn.query_row("SELECT COUNT(*) FROM pragma_table_info('trading_signals')", [], |r| r.get(0))
                .map_err(|e| e.to_string())
        })
        .unwrap();
    let gate_cols: i64 = db
        .with_conn(|conn| {
            conn.query_row("SELECT COUNT(*) FROM pragma_table_info('gate_equity_snapshots')", [], |r| r.get(0))
                .map_err(|e| e.to_string())
        })
        .unwrap();
    let audit_cols: i64 = db
        .with_conn(|conn| {
            conn.query_row("SELECT COUNT(*) FROM pragma_table_info('execution_audit_log')", [], |r| r.get(0))
                .map_err(|e| e.to_string())
        })
        .unwrap();
    let idem_cols: i64 = db
        .with_conn(|conn| {
            conn.query_row("SELECT COUNT(*) FROM pragma_table_info('execution_idempotency_keys')", [], |r| r.get(0))
                .map_err(|e| e.to_string())
        })
        .unwrap();
    assert_eq!(ts_cols, 58);
    assert_eq!(gate_cols, 13);
    assert_eq!(audit_cols, 15);
    assert_eq!(idem_cols, 6);
}

#[test]
fn corrupt_kv_safety_config_fails_closed() {
    let db = test_db();
    db.kv_set(SAFETY_CONFIG_KV_KEY, "{not valid json", "2026-12-23T00:00:00Z").unwrap();
    let (cfg, _) = load_safety_config_with_env(&db, false);
    assert!(cfg.kill_switch, "corrupt safety config must fail closed with kill_switch=true");
}

#[test]
fn idempotency_reservation_prevents_race_and_refuses_hash_overwrite() {
    let db = test_db();
    let now = 1_798_000_000_000i64;
    let h1 = canonical_order_request_hash(
        "acc-1", "XAUUSD", "market", "buy", 0.1, None, None, false, false, None, None, &[],
    );
    let h2 = canonical_order_request_hash(
        "acc-1", "XAUUSD", "market", "buy", 0.2, None, None, false, false, None, None, &[],
    );

    assert_eq!(
        reserve_idempotency_key(&db, "res-1", &h1, now, IDEMPOTENCY_TTL_MS).unwrap(),
        IdempotencyReservation::Reserved
    );
    // Second identical request while first is in-flight sees InProgress
    assert_eq!(
        reserve_idempotency_key(&db, "res-1", &h1, now + 10, IDEMPOTENCY_TTL_MS).unwrap(),
        IdempotencyReservation::InProgress
    );
    // Mismatched hash sees Conflict
    assert!(matches!(
        reserve_idempotency_key(&db, "res-1", &h2, now + 10, IDEMPOTENCY_TTL_MS).unwrap(),
        IdempotencyReservation::Conflict { .. }
    ));
    // store_idempotency_key refuses to overwrite with mismatched hash
    let fake_resp = json!({ "ok": true });
    assert!(
        store_idempotency_key(&db, "res-1", &h2, 200, &fake_resp, now + 20, IDEMPOTENCY_TTL_MS)
            .is_err(),
        "store_idempotency_key must refuse to overwrite mismatched request_hash"
    );
    // Matching hash transitions reservation to Replay
    store_idempotency_key(&db, "res-1", &h1, 200, &fake_resp, now + 20, IDEMPOTENCY_TTL_MS).unwrap();
    assert_eq!(
        reserve_idempotency_key(&db, "res-1", &h1, now + 30, IDEMPOTENCY_TTL_MS).unwrap(),
        IdempotencyReservation::Replay {
            status_code: 200,
            response_json: fake_resp.clone(),
        }
    );
    // release_idempotency_key does not delete finalized replay rows
    release_idempotency_key(&db, "res-1", &h1).unwrap();
    assert_eq!(
        reserve_idempotency_key(&db, "res-1", &h1, now + 40, IDEMPOTENCY_TTL_MS).unwrap(),
        IdempotencyReservation::Replay {
            status_code: 200,
            response_json: fake_resp,
        }
    );
    // Release works on in-flight reservation
    assert_eq!(
        reserve_idempotency_key(&db, "res-2", &h1, now, IDEMPOTENCY_TTL_MS).unwrap(),
        IdempotencyReservation::Reserved
    );
    release_idempotency_key(&db, "res-2", &h1).unwrap();
    assert_eq!(
        reserve_idempotency_key(&db, "res-2", &h1, now + 1, IDEMPOTENCY_TTL_MS).unwrap(),
        IdempotencyReservation::Reserved
    );
}

#[test]
fn account_risk_snapshot_survives_propr_cache_invalidation() {
    let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir();
    let state = crate::state::AppState::for_test(
        MainDb::open_in_memory(&drizzle_dir).unwrap(),
        crate::db::candle_db::CandleDb::open_in_memory().unwrap(),
        tmp.clone(),
        tmp.clone(),
        tmp,
    );
    *state.propr_cache.lock() = Some(json!({
        "selectedAccountId": "acc-risk-1",
        "derivedRisk": { "dailyLossUsedPct": 2.4, "equity": 10000.0 },
        "derivedPositions": [{
            "asset": "xyz:GOLD",
            "positionSide": "long",
            "quantity": 10.0,
            "entryPrice": 2650.0,
            "marginUsed": 350.0
        }],
        "openOrders": [{
            "asset": "xyz:GOLD",
            "side": "sell",
            "orderKind": "stop_market",
            "reduceOnly": true,
            "quantity": 10.0, "triggerPrice": 2630.0
        }]
    }));

    let first = resolve_account_risk_for_order(&state, "acc-risk-1");
    assert_eq!(first.daily_loss_used_pct, Some(2.4));
    // SL risk: |2650 - 2630| * 10 / 10000 * 100 = 2.0%; margin utilization: 350 / 10000 * 100 = 3.5%
    assert!((first.open_risk_pct.unwrap() - 2.0).abs() < 1e-9);
    assert!((first.open_margin_pct.unwrap() - 3.5).abs() < 1e-9);
    assert_eq!(first.equity, Some(10000.0));

    // Simulate post-fill cache clear
    *state.propr_cache.lock() = None;
    let after_clear = resolve_account_risk_for_order(&state, "acc-risk-1");
    assert_eq!(after_clear.daily_loss_used_pct, Some(2.4));
    assert!((after_clear.open_risk_pct.unwrap() - 2.0).abs() < 1e-9);
    assert!((after_clear.open_margin_pct.unwrap() - 3.5).abs() < 1e-9);
    assert_eq!(after_clear.equity, Some(10000.0));

    // Open position without SL must NOT fall back to marginUsed for open_risk_pct.
    *state.propr_cache.lock() = Some(json!({
        "selectedAccountId": "acc-no-sl",
        "derivedRisk": { "dailyLossUsedPct": 0.5, "equity": 10000.0 },
        "derivedPositions": [{
            "asset": "xyz:GOLD",
            "positionSide": "long",
            "quantity": 1.0,
            "entryPrice": 2650.0,
            "marginUsed": 500.0
        }],
        "openOrders": []
    }));
    let no_sl = resolve_account_risk_for_order(&state, "acc-no-sl");
    assert_eq!(no_sl.open_risk_pct, None);
    assert!((no_sl.open_margin_pct.unwrap() - 5.0).abs() < 1e-9);

    // Different account does not inherit another account's risk
    assert_eq!(
        resolve_account_risk_for_order(&state, "other-acc"),
        AccountRiskSnapshot::default()
    );
}

#[test]
fn order_builder_rejects_close_position_without_reduce_only() {
    let res = crate::propr::order_builder::build_propr_order_batch(
        "acc-1",
        "XAUUSD",
        "market",
        "sell",
        0.05,
        None,
        Some(2650.0),
        None,
        false,
        true,
        Some("long"),
        None,
        &[],
    );
    assert!(res.is_err());
    assert!(res.unwrap_err().contains("reduceOnly"));
}

#[test]
fn canonical_hash_covers_conditional_legs_tif_position_side_and_id() {
    let tp = ProprConditionalLegInput {
        kind: "tp".to_string(),
        trigger_price: 2700.0,
        limit_price: None,
        quantity: 0.1,
    };
    let sl = ProprConditionalLegInput {
        kind: "sl".to_string(),
        trigger_price: 2620.0,
        limit_price: Some(2619.0),
        quantity: 0.1,
    };
    let sl_moved = ProprConditionalLegInput {
        trigger_price: 2610.0,
        ..sl.clone()
    };
    let base = canonical_order_request_hash(
        "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
        Some("gtc"), false, false, Some("long"), Some("pos-1"), &[tp.clone(), sl.clone()],
    );
    let reordered = canonical_order_request_hash(
        "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
        Some("GTC"), false, false, Some("LONG"), Some("pos-1"), &[sl.clone(), tp.clone()],
    );
    assert_eq!(base, reordered);

    let moved_sl = canonical_order_request_hash(
        "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
        Some("gtc"), false, false, Some("long"), Some("pos-1"), &[tp.clone(), sl_moved],
    );
    let dropped_legs = canonical_order_request_hash(
        "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
        Some("gtc"), false, false, Some("long"), Some("pos-1"), &[],
    );
    let diff_tif = canonical_order_request_hash(
        "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
        Some("ioc"), false, false, Some("long"), Some("pos-1"), &[tp.clone(), sl.clone()],
    );
    let diff_pos_side = canonical_order_request_hash(
        "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
        Some("gtc"), false, false, Some("short"), Some("pos-1"), &[tp.clone(), sl.clone()],
    );
    let diff_pos_id = canonical_order_request_hash(
        "acc-1", "XAUUSD", "limit", "buy", 0.1, Some(2650.0),
        Some("gtc"), false, false, Some("long"), Some("pos-2"), &[tp, sl],
    );
    for variant in [moved_sl, dropped_legs, diff_tif, diff_pos_side, diff_pos_id] {
        assert_ne!(base, variant);
    }
}

#[test]
fn stop_coverage_counts_remaining_quantity_and_separates_positions() {
    let pos = json!({"asset":"xyz:GOLD","positionSide":"long","positionId":"p"});
    let mut orders = vec![
        json!({"asset":"xyz:GOLD","orderType":"stop_market","reduceOnly":true,"side":"sell",
            "positionId":"p","quantity":"7","filledQuantity":"2","triggerPrice":2640.0}),
        json!({"asset":"xyz:GOLD","orderType":"stop_market","reduceOnly":true,"side":"sell",
            "positionId":"other","quantity":"5","triggerPrice":2630.0}),
    ];
    assert_eq!(resolve_position_stop_loss(&pos, &orders, 10.0, true), None);
    orders[1]["positionId"] = json!("p");
    assert_eq!(
        resolve_position_stop_loss(&pos, &orders, 10.0, true),
        Some(2630.0)
    );
    let leg = |price, quantity| ProprConditionalLegInput {
        kind: "sl".into(),
        trigger_price: price,
        limit_price: None,
        quantity,
    };
    assert_eq!(
        order_stop_price(10.0, "buy", Some(2650.0), &[leg(2640.0, 1.0)]),
        None
    );
    assert_eq!(
        order_stop_price(
            10.0,
            "sell",
            Some(2650.0),
            &[leg(2660.0, 4.0), leg(2670.0, 6.0)]
        ),
        Some(2670.0)
    );
}

#[test]
fn test_compute_order_risk_pct_uses_sl_distance_over_equity() {
    let pct = compute_order_risk_pct(1.0, Some(100.0), Some(95.0), Some(1000.0));
    assert_eq!(pct, Some(0.5));
    // Short order SL above entry also computes positive risk distance
    let short_pct = compute_order_risk_pct(2.0, Some(100.0), Some(102.5), Some(1000.0));
    assert_eq!(short_pct, Some(0.5));
}

#[test]
fn test_compute_order_risk_pct_guards_zero_equity_and_non_finite() {
    for (qty, entry, sl, eq) in [
        (1.0, Some(100.0), Some(95.0), Some(0.0)),
        (1.0, Some(100.0), Some(95.0), Some(-500.0)),
        (1.0, Some(100.0), Some(95.0), Some(f64::NAN)),
        (1.0, Some(100.0), Some(95.0), Some(f64::INFINITY)),
        (1.0, Some(100.0), Some(95.0), None),
        (0.0, Some(100.0), Some(95.0), Some(1000.0)),
        (-1.0, Some(100.0), Some(95.0), Some(1000.0)),
        (f64::NAN, Some(100.0), Some(95.0), Some(1000.0)),
        (1.0, None, Some(95.0), Some(1000.0)),
        (1.0, Some(f64::NAN), Some(95.0), Some(1000.0)),
        (1.0, Some(100.0), None, Some(1000.0)),
        (1.0, Some(100.0), Some(0.0), Some(1000.0)),
        (1.0, Some(100.0), Some(f64::INFINITY), Some(1000.0)),
    ] {
        assert_eq!(
            compute_order_risk_pct(qty, entry, sl, eq),
            None,
            "expected None for qty={qty:?} entry={entry:?} sl={sl:?} eq={eq:?}"
        );
    }
}

#[test]
fn test_abnormal_spread_blocks_when_wired() {
    let cfg = SafetyConfig {
        max_spread_bps: 80.0,
        ..SafetyConfig::default()
    };
    let mut input = healthy_input();
    input.spread_bps = Some(120.0);
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &input),
        SafetyVerdict::Block {
            code: "ABNORMAL_SPREAD",
            status: 422,
            ..
        }
    ));
}

#[test]
fn test_missing_safety_inputs_block_opening_orders_but_allow_reduce_only() {
    let cfg = SafetyConfig::default();
    let make = |spread_bps, open_risk_pct, order_risk_pct, daily_loss_used_pct, reduce_only| {
        SafetyCheckInput {
            reduce_only,
            close_position: false,
            quote_status: FeedStatus::Live,
            quote_age_ms: Some(1),
            reference_price: Some(2650.0),
            requested_price: Some(2650.0),
            spread_bps,
            open_risk_pct,
            order_risk_pct,
            daily_loss_used_pct,
        }
    };
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &make(None, Some(0.5), Some(0.5), Some(0.2), false)),
        SafetyVerdict::Block { code: "ABNORMAL_SPREAD", status: 503, .. }
    ));
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &make(Some(5.0), Some(0.5), Some(0.5), None, false)),
        SafetyVerdict::Block { code: "DAILY_LOSS_CAP", status: 403, .. }
    ));
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &make(Some(5.0), None, Some(0.5), Some(0.2), false)),
        SafetyVerdict::Block { code: "OPEN_RISK_CAP", status: 403, .. }
    ));
    assert!(matches!(
        evaluate_pre_trade_safety(&cfg, &make(Some(5.0), Some(0.5), None, Some(0.2), false)),
        SafetyVerdict::Block { code: "OPEN_RISK_CAP", status: 403, .. }
    ));
    assert_eq!(
        evaluate_pre_trade_safety(&cfg, &make(None, None, None, None, true)),
        SafetyVerdict::Allow
    );
}
