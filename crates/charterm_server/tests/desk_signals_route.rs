use axum::body::Body;
use axum::extract::ConnectInfo;
use axum::http::{header, Request};
use axum::middleware::{from_fn, Next};
use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb, HistoricalCandleSource};
use charterm_server::db::main_db::MainDb;
use charterm_server::db::signal_repo::{
    list_tracked_signals, sync_playbook_signal_lifecycle, ListTrackedSignalsFilter,
    SyncPlaybookSignalInput,
};
use charterm_server::routes::desk_price_action::{
    PriceActionScorecard, PriceActionSignalOut, ScorecardItem,
};
use charterm_server::state::AppState;
use serde_json::json;
use std::net::SocketAddr;
use std::path::Path;
use std::sync::Arc;
use tokio::net::TcpListener;

fn drizzle_dir() -> std::path::PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle")
}

fn mk_grade_a_signal(
    symbol: &str,
    tf: &str,
    execution_model: &'static str,
    confirmed_ms: i64,
    entry: f64,
) -> PriceActionSignalOut {
    let scorecard = PriceActionScorecard {
        total_score: 8,
        max_possible_score: 9,
        grade: "A",
        direction: "buy".to_string(),
        htf_bias: "bullish".to_string(),
        executable: true,
        suggested_risk_pct: 1.0,
        action_vi: "Vào lệnh",
        action_en: "Execute Grade A Setup",
        items: vec![ScorecardItem {
            id: "htf_structure",
            name: "HTF Structure",
            name_vi: "Cấu trúc HTF",
            max_score: 2,
            score: 2,
            reason: "aligned".to_string(),
            reason_vi: "thuận chiều".to_string(),
        }],
    };
    let risk = if entry > 100.0 { 10.0 } else { 0.0020 };
    let zone = if entry > 100.0 { 1.0 } else { 0.0002 };
    PriceActionSignalOut {
        symbol: symbol.to_string(),
        timeframe: tf.to_string(),
        htf_timeframe: "h1".to_string(),
        stance: "buy".to_string(),
        setup: "trend_pullback".to_string(),
        setup_name_vi: "Hồi quy thuận xu hướng",
        setup_name_en: "Trend Pullback",
        execution_model,
        execution_status: if execution_model == "confirmation" {
            "in_zone"
        } else {
            "pending"
        },
        confirmed_bar_time: confirmed_ms,
        entry_price: entry,
        entry_min: entry - zone,
        entry_max: entry + zone,
        stop_loss: entry - risk,
        take_profit1: entry + risk * 2.0,
        take_profit2: entry + risk * 3.0,
        rr_ratio: 2.0,
        invalidation: "SL".to_string(),
        invalidation_vi: "SL".to_string(),
        lot_size: 0.1,
        risk_usd: 100.0,
        risk_percent: 1.0,
        account_balance: 10_000.0,
        scorecard,
        executable: true,
        notes_vi: vec!["ok".to_string()],
        notes_en: vec!["ok".to_string()],
        timestamp: confirmed_ms,
        outcome: None,
        alternatives: None,
    }
}

fn seed_gate_bars(candle_db: &CandleDb, now_ms: i64) -> Vec<CandleBar> {
    let m5_bars: Vec<CandleBar> = (0..120)
        .map(|i| {
            let wave = ((i as f64) * 0.35).sin() * 4.0;
            let o = 2640.0 + (i as f64) * 0.15 + wave;
            let c = o + (((i % 5) as f64) - 2.0) * 1.1;
            CandleBar {
                timestamp: now_ms - (120 - i) * 300_000,
                open: o,
                high: o.max(c) + 1.8,
                low: o.min(c) - 1.8,
                close: c,
                volume: 80.0,
            }
        })
        .collect();
    candle_db
        .save_candles_batch_for_source("XAUUSD", "m5", "gate", &m5_bars, now_ms)
        .unwrap();

    let h1_bars: Vec<CandleBar> = (0..80)
        .map(|i| {
            let o = 2610.0 + (i as f64) * 0.7;
            CandleBar {
                timestamp: now_ms - (80 - i) * 3_600_000,
                open: o,
                high: o + 4.0,
                low: o - 3.0,
                close: o + 1.8,
                volume: 200.0,
            }
        })
        .collect();
    candle_db
        .save_candles_batch_for_source("XAUUSD", "h1", "gate", &h1_bars, now_ms)
        .unwrap();
    m5_bars
}

async fn spawn_app(app: axum::Router) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move {
        axum::serve(
            listener,
            app.into_make_service_with_connect_info::<SocketAddr>(),
        )
        .await
        .unwrap();
    });
    format!("http://{addr}")
}

#[tokio::test]
async fn desk_signals_closed_loop_lifecycle_and_error_handling() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now_ms = chrono::Utc::now().timestamp_millis();
    let m5_bars = seed_gate_bars(&candle_db, now_ms);

    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(
        main_db,
        candle_db,
        tmp.clone(),
        tmp.clone(),
        tmp,
    ));
    let base = spawn_app(build_router(state.clone())).await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // 1. GET price-action-signal with persist=false leaves trading_signals empty.
    let preview_resp = client
        .get(format!(
            "{base}/api/desk/price-action-signal?symbol=XAUUSD&tf=m5&htf=h1&persist=false"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(preview_resp.status(), reqwest::StatusCode::OK);
    let preview_json: serde_json::Value = preview_resp.json().await.unwrap();
    assert_eq!(preview_json["success"], true);
    assert_eq!(preview_json["persisted"], false);
    assert_eq!(preview_json["source"], "gate");
    assert!(preview_json["trackedSignalId"].is_null());

    let row_count = list_tracked_signals(
        &state.main_db,
        &ListTrackedSignalsFilter {
            source: Some("all".to_string()),
            ..Default::default()
        },
    )
    .unwrap()
    .signals
    .len();
    assert_eq!(row_count, 0, "persist=false must not insert trading_signals");

    // Seed signal 1: limit_ce PENDING -> filled into ACTIVE (so we have None -> PENDING -> ACTIVE and executionSource="shadow").
    let confirmed_1 = m5_bars[m5_bars.len() - 4].timestamp;
    let sig_1 = mk_grade_a_signal("XAUUSD", "m5", "limit_ce", confirmed_1, 2655.0);
    let mut pre_fill_bars = m5_bars[..m5_bars.len() - 3].to_vec();
    pre_fill_bars.push(CandleBar {
        timestamp: confirmed_1,
        open: 2660.0,
        high: 2661.0,
        low: 2659.0,
        close: 2660.0,
        volume: 100.0,
    });
    let sync_1 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig_1,
        ltf_bars: &pre_fill_bars,
        live_bar: None,
        now_ms: confirmed_1 + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap();
    assert!(sync_1.created);
    let sig_1_id = sync_1.open_signal.unwrap().id;

    // 2. GET /api/desk/signals returns persisted Gate signal with executionSource: "shadow" once filled.
    // First advance with a fill bar so simulated_fill_price is populated and execution_source becomes "shadow".
    let fill_ts = confirmed_1 + 300_000;
    let fill_bar = CandleBar {
        timestamp: fill_ts,
        open: 2658.0,
        high: 2658.5,
        low: 2654.5,
        close: 2656.0,
        volume: 120.0,
    };
    let mut post_fill_bars = pre_fill_bars.clone();
    post_fill_bars.push(fill_bar);
    sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig_1,
        ltf_bars: &post_fill_bars,
        live_bar: None,
        now_ms: fill_ts + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap();

    let list_resp = client
        .get(format!(
            "{base}/api/desk/signals?symbol=XAUUSD&tf=m5&executionSource=shadow"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(list_resp.status(), reqwest::StatusCode::OK);
    let list_json: serde_json::Value = list_resp.json().await.unwrap();
    assert_eq!(list_json["success"], true);
    assert_eq!(list_json["executionSplit"]["liveLinkedCount"], 0);
    assert_eq!(list_json["executionSplit"]["shadowOnlyCount"], 1);
    let signals_arr = list_json["signals"].as_array().unwrap();
    assert_eq!(signals_arr.len(), 1);
    assert_eq!(signals_arr[0]["id"], sig_1_id);
    assert_eq!(signals_arr[0]["signalSource"], "gate");
    assert_eq!(signals_arr[0]["executionSource"], "shadow");
    assert!(signals_arr[0]["actualFillPrice"].is_null());

    // 3. GET /api/desk/signals/{id} returns ordered events (None -> PENDING -> ACTIVE).
    let bundle = json!({
        "version":1, "updatedAt": now_ms, "latestMilestone":"TP1_HIT",
        "captures":{"TP1_HIT":{
            "milestone":"TP1_HIT","capturedAt":now_ms,"baseTimeframe":"m5","timeframe":"m15",
            "autoUpgraded":true,"holdDurationMs":300000,"milestonePrice":2675.0,"realizedRr":1.0,
            "bars":[[confirmed_1/1000,2655.0,2660.0,2654.0,2659.0]]
        }}
    });
    charterm_server::db::signal_repo::update_signal_snapshot_in_db(
        &state.main_db, &sig_1_id, &bundle.to_string(),
    ).unwrap();
    let detail_resp = client
        .get(format!("{base}/api/desk/signals/{sig_1_id}"))
        .send()
        .await
        .unwrap();
    assert_eq!(detail_resp.status(), reqwest::StatusCode::OK);
    let detail_json: serde_json::Value = detail_resp.json().await.unwrap();
    assert_eq!(detail_json["success"], true);
    assert_eq!(detail_json["signal"]["id"], sig_1_id);
    assert!(detail_json["signal"]["snapshotJson"].is_null());
    assert_eq!(detail_json["snapshot"]["timeframe"], "m15");
    assert_eq!(detail_json["snapshot"]["bars"][0][4], 2659.0);
    let events = detail_json["events"].as_array().unwrap();
    assert!(events.len() >= 2, "expected PENDING and ACTIVE events, got {events:?}");
    assert!(events[0]["fromStatus"].is_null());
    assert_eq!(events[0]["toStatus"], "PENDING");
    assert_eq!(events[1]["fromStatus"], "PENDING");
    assert_eq!(events[1]["toStatus"], "ACTIVE");

    // 404 on missing signal detail.
    let missing_resp = client
        .get(format!("{base}/api/desk/signals/sig_does_not_exist"))
        .send()
        .await
        .unwrap();
    assert_eq!(missing_resp.status(), reqwest::StatusCode::NOT_FOUND);

    // 400 on bad input and 404 on missing signal for link-execution.
    let bad_src_resp = client
        .post(format!("{base}/api/desk/signals/{sig_1_id}/link-execution"))
        .json(&json!({
            "executionSource": "binance",
            "executionVenueOrderId": "BAD-1",
            "actualFillPrice": 2655.25
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(bad_src_resp.status(), reqwest::StatusCode::BAD_REQUEST);

    let bad_fill_resp = client
        .post(format!("{base}/api/desk/signals/{sig_1_id}/link-execution"))
        .json(&json!({
            "executionSource": "mt5",
            "executionVenueOrderId": "BAD-2",
            "actualFillPrice": -10.0
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(bad_fill_resp.status(), reqwest::StatusCode::BAD_REQUEST);

    let missing_link_resp = client
        .post(format!("{base}/api/desk/signals/sig_missing/link-execution"))
        .json(&json!({
            "executionSource": "mt5",
            "executionVenueOrderId": "MT5-MISS",
            "actualFillPrice": 2655.25
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(missing_link_resp.status(), reqwest::StatusCode::NOT_FOUND);

    // 4. POST /api/desk/signals/{id}/link-execution links actualFillPrice and updates split.
    let link_resp = client
        .post(format!("{base}/api/desk/signals/{sig_1_id}/link-execution"))
        .json(&json!({
            "executionSource": "mt5",
            "executionVenueOrderId": "MT5-9001",
            "actualFillPrice": 2655.35,
            "mt5Ticket": 9001,
            "sourceDivergenceBps": 1.5,
            "verifyBroker": false
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(link_resp.status(), reqwest::StatusCode::OK);
    let link_json: serde_json::Value = link_resp.json().await.unwrap();
    assert_eq!(link_json["success"], true);
    assert_eq!(link_json["signal"]["executionSource"], "mt5");
    assert_eq!(link_json["signal"]["actualFillPrice"], 2655.35);
    assert_eq!(link_json["signal"]["mt5Ticket"], 9001);
    let slippage = link_json["signal"]["slippagePoints"].as_f64().unwrap();
    assert!((slippage - 0.35).abs() < 1e-6, "unexpected slippage {slippage}");
    assert_eq!(
        link_json["event"]["reason"],
        "execution_linked:mt5:MT5-9001"
    );

    let list_after_link: serde_json::Value = client
        .get(format!("{base}/api/desk/signals"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(list_after_link["executionSplit"]["liveLinkedCount"], 0);
    assert_eq!(list_after_link["executionSplit"]["unverifiedLinkedCount"], 1);
    assert_eq!(list_after_link["executionSplit"]["shadowOnlyCount"], 0);

    // 5. Duplicate POST with same executionVenueOrderId on a second signal returns 409 Conflict.
    let confirmed_2 = confirmed_1 + 600_000;
    let sig_2 = mk_grade_a_signal("EURUSD", "m5", "confirmation", confirmed_2, 1.0850);
    let sync_2 = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "EURUSD",
        timeframe: "m5",
        signal: &sig_2,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_2 + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap();
    let sig_2_id = sync_2.open_signal.unwrap().id;

    let dup_resp = client
        .post(format!("{base}/api/desk/signals/{sig_2_id}/link-execution"))
        .json(&json!({
            "executionSource": "mt5",
            "executionVenueOrderId": "MT5-9001",
            "actualFillPrice": 1.0851,
            "verifyBroker": false
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(dup_resp.status(), reqwest::StatusCode::CONFLICT);
}

#[tokio::test]
async fn desk_signals_rejects_remote_connect_info_without_pin() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(
        main_db,
        candle_db,
        tmp.clone(),
        tmp.clone(),
        tmp,
    ));

    let app = build_router(state).layer(from_fn(
        |mut req: Request<Body>, next: Next| async move {
            req.extensions_mut()
                .insert(ConnectInfo(SocketAddr::from(([203, 0, 113, 42], 54321))));
            next.run(req).await
        },
    ));
    let base = spawn_app(app).await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    for (method, path) in [
        (reqwest::Method::GET, "/api/desk/signals"),
        (reqwest::Method::GET, "/api/desk/signals/sig_1"),
        (
            reqwest::Method::POST,
            "/api/desk/signals/sig_1/link-execution",
        ),
    ] {
        let mut req = client
            .request(method.clone(), format!("{base}{path}"))
            .header(header::HOST, "remote.example.com");
        if method == reqwest::Method::POST {
            req = req.json(&json!({
                "executionSource": "mt5",
                "executionVenueOrderId": "ORD-1",
                "actualFillPrice": 2655.0
            }));
        }
        let resp = req.send().await.unwrap();
        assert_eq!(
            resp.status(),
            reqwest::StatusCode::FORBIDDEN,
            "expected 403 for remote {method} {path}"
        );
    }
}

#[tokio::test]
async fn desk_signals_default_source_includes_shadow_signals() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now_ms = chrono::Utc::now().timestamp_millis();
    let m5_bars = seed_gate_bars(&candle_db, now_ms);

    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(
        main_db,
        candle_db,
        tmp.clone(),
        tmp.clone(),
        tmp,
    ));
    let base = spawn_app(build_router(state.clone())).await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // Seed a source='live' signal (execution_source='shadow') AND a source='shadow' alternative signal
    // through the real sync_playbook_signal_lifecycle path.
    let confirmed_live = m5_bars[m5_bars.len() - 4].timestamp;
    let mut sig_shadow =
        mk_grade_a_signal("XAUUSD", "m5", "confirmation", confirmed_live + 300_000, 2656.0);
    sig_shadow.setup = "breakout_retest".to_string();
    let mut sig_live = mk_grade_a_signal("XAUUSD", "m5", "confirmation", confirmed_live, 2655.0);
    sig_live.alternatives = Some(vec![sig_shadow]);

    let live_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig_live,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_live + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    let all_rows = list_tracked_signals(
        &state.main_db,
        &ListTrackedSignalsFilter {
            source: Some("shadow".to_string()),
            ..Default::default()
        },
    )
    .unwrap()
    .signals;
    assert_eq!(all_rows.len(), 1, "expected 1 seeded shadow-source signal");
    let shadow_id = all_rows[0].record.id.clone();

    // Default GET /api/desk/signals?executionSource=shadow returns BOTH live-source and shadow-source shadow signals,
    // matching executionSplit.shadowOnlyCount.
    let default_json: serde_json::Value = client
        .get(format!("{base}/api/desk/signals?executionSource=shadow"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(default_json["success"], true);
    assert_eq!(default_json["executionSplit"]["shadowOnlyCount"], 2);
    let default_signals = default_json["signals"].as_array().unwrap();
    assert_eq!(default_signals.len(), 2);
    let default_ids: Vec<&str> = default_signals
        .iter()
        .map(|s| s["id"].as_str().unwrap())
        .collect();
    assert!(default_ids.contains(&live_id.as_str()));
    assert!(default_ids.contains(&shadow_id.as_str()));
    assert_eq!(default_json["stats"]["totalSignals"], 2);

    // Explicit ?source=live excludes source='shadow'.
    let live_only_json: serde_json::Value = client
        .get(format!(
            "{base}/api/desk/signals?executionSource=shadow&source=live"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(live_only_json["success"], true);
    let live_only_signals = live_only_json["signals"].as_array().unwrap();
    assert_eq!(live_only_signals.len(), 1);
    assert_eq!(live_only_signals[0]["id"], live_id);

    // Blank ?source= also defaults to 'all'.
    let blank_src_json: serde_json::Value = client
        .get(format!(
            "{base}/api/desk/signals?executionSource=shadow&source="
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(blank_src_json["signals"].as_array().unwrap().len(), 2);

    // Explicit ?source=shadow returns only source='shadow'.
    let shadow_only_json: serde_json::Value = client
        .get(format!(
            "{base}/api/desk/signals?executionSource=shadow&source=shadow"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    let shadow_only_signals = shadow_only_json["signals"].as_array().unwrap();
    assert_eq!(shadow_only_signals.len(), 1);
    assert_eq!(shadow_only_signals[0]["id"], shadow_id);
}

#[tokio::test]
async fn link_execution_rejects_duplicate_venue_order_id_across_signals() {
    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now_ms = chrono::Utc::now().timestamp_millis();
    let m5_bars = seed_gate_bars(&candle_db, now_ms);

    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(
        main_db,
        candle_db,
        tmp.clone(),
        tmp.clone(),
        tmp,
    ));
    let base = spawn_app(build_router(state.clone())).await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let confirmed_1 = m5_bars[m5_bars.len() - 4].timestamp;
    let sig_1 = mk_grade_a_signal("XAUUSD", "m5", "limit_ce", confirmed_1, 2655.0);
    let sig_1_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig_1,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_1 + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    let confirmed_2 = confirmed_1 + 600_000;
    let sig_2 = mk_grade_a_signal("EURUSD", "m5", "confirmation", confirmed_2, 1.0850);
    let sig_2_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "EURUSD",
        timeframe: "m5",
        signal: &sig_2,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_2 + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    let first_resp = client
        .post(format!("{base}/api/desk/signals/{sig_1_id}/link-execution"))
        .json(&json!({
            "executionSource": "propr",
            "executionVenueOrderId": "ord_1",
            "actualFillPrice": 2655.10,
            "verifyBroker": false
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(first_resp.status(), reqwest::StatusCode::OK);
    let first_json: serde_json::Value = first_resp.json().await.unwrap();
    assert_eq!(first_json["verifiedByBroker"], false);

    let dup_resp = client
        .post(format!("{base}/api/desk/signals/{sig_2_id}/link-execution"))
        .json(&json!({
            "executionSource": "propr",
            "executionVenueOrderId": "ord_1",
            "actualFillPrice": 1.0852,
            "verifyBroker": false
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(dup_resp.status(), reqwest::StatusCode::CONFLICT);
}

#[tokio::test]
async fn link_execution_rejects_unverified_broker_fill_when_verify_enabled() {
    use axum::{routing::get, Json, Router};

    let mock_propr = Router::new()
        .route(
            "/book-account-issuances",
            get(|| async {
                Json(json!({
                    "data": [{ "accountId": "acc-empty", "type": "a_book", "status": "active", "account": { "accountId": "acc-empty", "balance": "10000" } }]
                }))
            }),
        )
        .route("/challenge-attempts", get(|| async { Json(json!({ "data": [] })) }))
        .route("/accounts/{id}/orders", get(|| async { Json(json!({ "data": [] })) }));

    let up_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let up_addr = up_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(up_listener, mock_propr).await.unwrap() });

    let cfg_path = std::env::temp_dir().join(format!(
        "charterm-sig-verify-empty-{}.json",
        std::process::id()
    ));
    std::fs::write(
        &cfg_path,
        json!({
            "apiKey": "pk_live_testkey123456",
            "env": "live"
        })
        .to_string(),
    )
    .unwrap();

    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now_ms = chrono::Utc::now().timestamp_millis();
    let m5_bars = seed_gate_bars(&candle_db, now_ms);

    let tmp = std::env::temp_dir();
    let mut st = AppState::for_test(
        main_db,
        candle_db,
        tmp.clone(),
        tmp.clone(),
        tmp,
    );
    st.propr_config_path = cfg_path.clone();
    st.propr_api_base_override = Some(format!("http://{up_addr}"));
    let state = Arc::new(st);
    let base = spawn_app(build_router(state.clone())).await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let confirmed_1 = m5_bars[m5_bars.len() - 4].timestamp;
    let sig_1 = mk_grade_a_signal("XAUUSD", "m5", "limit_ce", confirmed_1, 2655.0);
    let sig_1_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig_1,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_1 + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    // Default verifyBroker=true against empty Propr orders list -> 422 BROKER_FILL_NOT_FOUND
    let propr_resp = client
        .post(format!("{base}/api/desk/signals/{sig_1_id}/link-execution"))
        .json(&json!({
            "executionSource": "propr",
            "executionVenueOrderId": "ord-missing-1",
            "actualFillPrice": 2655.25
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(propr_resp.status(), reqwest::StatusCode::UNPROCESSABLE_ENTITY);
    let propr_json: serde_json::Value = propr_resp.json().await.unwrap();
    assert_eq!(propr_json["code"], "BROKER_FILL_NOT_FOUND");

    // MT5 missing ticket with explicit verifyBroker=true -> 422 BROKER_FILL_NOT_FOUND
    let mt5_resp = client
        .post(format!("{base}/api/desk/signals/{sig_1_id}/link-execution"))
        .json(&json!({
            "executionSource": "mt5",
            "executionVenueOrderId": "MT5-404",
            "mt5Ticket": 404,
            "actualFillPrice": 2655.25,
            "verifyBroker": true
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(mt5_resp.status(), reqwest::StatusCode::UNPROCESSABLE_ENTITY);
    let mt5_json: serde_json::Value = mt5_resp.json().await.unwrap();
    assert_eq!(mt5_json["code"], "BROKER_FILL_NOT_FOUND");

    // Signal row must remain completely unmutated (actual_fill_price is None).
    let detail_json: serde_json::Value = client
        .get(format!("{base}/api/desk/signals/{sig_1_id}"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert!(detail_json["signal"]["actualFillPrice"].is_null());
    assert!(detail_json["signal"]["executionVenueOrderId"].is_null());

    let _ = std::fs::remove_file(&cfg_path);
}

#[tokio::test]
async fn link_execution_verifies_propr_and_mt5_fills_when_broker_confirms() {
    use axum::{routing::get, Json, Router};
    use charterm_server::mt5::types::{Mt5AccountSummary, Mt5HistoryTrade};

    let mock_propr = Router::new()
        .route(
            "/book-account-issuances",
            get(|| async {
                Json(json!({
                    "data": [{ "accountId": "acc-live", "type": "a_book", "status": "active", "account": { "accountId": "acc-live", "balance": "10000" } }]
                }))
            }),
        )
        .route("/challenge-attempts", get(|| async { Json(json!({ "data": [] })) }))
        .route(
            "/accounts/{id}/orders",
            get(|| async {
                Json(json!({
                    "data": [{
                        "orderId": "propr-ord-verified-1",
                        "asset": "xyz:GOLD",
                        "side": "buy",
                        "status": "filled",
                        "filledQuantity": "0.1",
                        "avgFillPrice": "2655.40"
                    }]
                }))
            }),
        );

    let up_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let up_addr = up_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(up_listener, mock_propr).await.unwrap() });

    let cfg_path = std::env::temp_dir().join(format!(
        "charterm-sig-verify-ok-{}.json",
        std::process::id()
    ));
    std::fs::write(
        &cfg_path,
        json!({
            "apiKey": "pk_live_testkey123456",
            "env": "live"
        })
        .to_string(),
    )
    .unwrap();

    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now_ms = chrono::Utc::now().timestamp_millis();
    let m5_bars = seed_gate_bars(&candle_db, now_ms);

    let tmp = std::env::temp_dir();
    let mut st = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    st.propr_config_path = cfg_path.clone();
    st.propr_api_base_override = Some(format!("http://{up_addr}"));
    st.mt5_worker
        .apply_webhook_payload(
            Mt5AccountSummary {
                login: 12345,
                name: Some("Test".to_string()),
                broker: "MockBroker".to_string(),
                server: "Mock-Server".to_string(),
                currency: "USD".to_string(),
                balance: 10_000.0,
                equity: 10_000.0,
                margin: 0.0,
                free_margin: 10_000.0,
                margin_level: 0.0,
                floating_profit: 0.0,
                leverage: 100,
                is_live: false,
                initial_balance: Some(10_000.0),
                total_realized_profit: Some(0.0),
                last_updated: "2026-01-01T00:00:00Z".to_string(),
            },
            vec![],
            vec![Mt5HistoryTrade {
                ticket: 778899,
                symbol: "EURUSD.raw".to_string(),
                side: "buy".to_string(),
                volume: 0.1,
                open_price: 1.08525,
                close_price: 1.09100,
                sl: Some(1.08000),
                tp: Some(1.09500),
                profit: 57.5,
                swap: 0.0,
                commission: 0.0,
                open_time: Some("2026-01-01T00:00:00Z".to_string()),
                close_time: "2026-01-01T01:00:00Z".to_string(),
                comment: None,
            }],
            None,
        )
        .await;

    let state = Arc::new(st);
    let base = spawn_app(build_router(state.clone())).await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let confirmed_1 = m5_bars[m5_bars.len() - 4].timestamp;
    let sig_1 = mk_grade_a_signal("XAUUSD", "m5", "limit_ce", confirmed_1, 2655.0);
    let sig_1_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig_1,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_1 + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    let confirmed_2 = confirmed_1 + 300_000;
    let sig_2 = mk_grade_a_signal("EURUSD", "m5", "confirmation", confirmed_2, 1.08500);
    let sig_2_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "EURUSD",
        timeframe: "m5",
        signal: &sig_2,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_2 + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;
    assert_ne!(sig_1_id, sig_2_id);

    // 1. Propr broker-verified link uses authoritative broker fill price (2655.40, not caller's 2655.99).
    let propr_ok = client
        .post(format!("{base}/api/desk/signals/{sig_1_id}/link-execution"))
        .json(&json!({
            "executionSource": "propr",
            "executionVenueOrderId": "propr-ord-verified-1",
            "actualFillPrice": 2655.99
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(propr_ok.status(), reqwest::StatusCode::OK);
    let propr_json: serde_json::Value = propr_ok.json().await.unwrap();
    assert_eq!(propr_json["verifiedByBroker"], true);
    assert_eq!(propr_json["signal"]["verifiedByBroker"], true);
    assert_eq!(propr_json["signal"]["actualFillPrice"], 2655.40);
    assert_eq!(
        propr_json["event"]["reason"],
        "execution_linked_verified:propr:propr-ord-verified-1"
    );

    // 2. MT5 broker-verified link normalizes symbol suffix (EURUSD.raw -> EURUSD) and uses broker open_price.
    let mt5_ok = client
        .post(format!("{base}/api/desk/signals/{sig_2_id}/link-execution"))
        .json(&json!({
            "executionSource": "mt5",
            "executionVenueOrderId": "MT5-778899",
            "mt5Ticket": 778899,
            "actualFillPrice": 1.08500
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(mt5_ok.status(), reqwest::StatusCode::OK);
    let mt5_json: serde_json::Value = mt5_ok.json().await.unwrap();
    assert_eq!(mt5_json["verifiedByBroker"], true);
    assert_eq!(mt5_json["signal"]["actualFillPrice"], 1.08525);
    assert_eq!(mt5_json["signal"]["mt5Ticket"], 778899);

    // 3. GET list & detail preserve verifiedByBroker=true from signal_state_events.
    let detail_json: serde_json::Value = client
        .get(format!("{base}/api/desk/signals/{sig_1_id}"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(detail_json["signal"]["verifiedByBroker"], true);

    let list_json: serde_json::Value = client
        .get(format!("{base}/api/desk/signals"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    let list_arr = list_json["signals"].as_array().unwrap();
    assert!(list_arr.iter().any(|s| s["id"] == sig_1_id && s["verifiedByBroker"] == true));
    assert!(list_arr.iter().any(|s| s["id"] == sig_2_id && s["verifiedByBroker"] == true));

    // 4. MT5 alias collision: linking a different signal with "778899" or "mt5-778899" returns 409 Conflict.
    let confirmed_3 = confirmed_1 + 600_000;
    let sig_3 = mk_grade_a_signal("EURUSD", "m15", "confirmation", confirmed_3, 1.08500);
    let sig_3_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "EURUSD",
        timeframe: "m15",
        signal: &sig_3,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_3 + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;
    assert_eq!(mt5_json["signal"]["executionVenueOrderId"], "MT5-778899");
    for alias in ["778899", "mt5-778899"] {
        let alias_resp = client
            .post(format!("{base}/api/desk/signals/{sig_3_id}/link-execution"))
            .json(&json!({
                "executionSource": "mt5",
                "executionVenueOrderId": alias,
                "actualFillPrice": 1.08525
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(
            alias_resp.status(),
            reqwest::StatusCode::CONFLICT,
            "expected 409 for MT5 alias '{alias}'"
        );
    }

    // Also reject unverified alias with explicit mt5Ticket matching existing signal's ticket.
    let ticket_dup = client
        .post(format!("{base}/api/desk/signals/{sig_3_id}/link-execution"))
        .json(&json!({
            "executionSource": "mt5",
            "executionVenueOrderId": "manual-alias-778899",
            "mt5Ticket": 778899,
            "actualFillPrice": 1.08525,
            "verifyBroker": false
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(ticket_dup.status(), reqwest::StatusCode::CONFLICT);

    let _ = std::fs::remove_file(&cfg_path);
}

#[tokio::test]
async fn link_execution_rejects_mismatched_symbol_side_and_missing_propr_fields() {
    use axum::{routing::get, Json, Router};
    use charterm_server::mt5::types::{Mt5AccountSummary, Mt5HistoryTrade};

    let mock_propr = Router::new()
        .route(
            "/book-account-issuances",
            get(|| async {
                Json(json!({
                    "data": [{ "accountId": "acc-check", "type": "a_book", "status": "active", "account": { "accountId": "acc-check", "balance": "10000" } }]
                }))
            }),
        )
        .route("/challenge-attempts", get(|| async { Json(json!({ "data": [] })) }))
        .route(
            "/accounts/{id}/orders",
            get(|| async {
                Json(json!({
                    "data": [
                        { "orderId": "ord-wrong-sym", "asset": "xyz:EUR", "side": "buy", "status": "filled", "filledQuantity": "0.1", "avgFillPrice": "1.0850" },
                        { "orderId": "ord-wrong-side", "asset": "xyz:GOLD", "side": "sell", "status": "filled", "filledQuantity": "0.1", "avgFillPrice": "2655.0" },
                        { "orderId": "ord-no-sym", "side": "buy", "status": "filled", "filledQuantity": "0.1", "avgFillPrice": "2655.0" },
                        { "orderId": "ord-no-side", "asset": "xyz:GOLD", "status": "filled", "filledQuantity": "0.1", "avgFillPrice": "2655.0" }
                    ]
                }))
            }),
        );

    let up_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let up_addr = up_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(up_listener, mock_propr).await.unwrap() });

    let cfg_path = std::env::temp_dir().join(format!(
        "charterm-sig-verify-mismatch-{}.json",
        std::process::id()
    ));
    std::fs::write(
        &cfg_path,
        json!({ "apiKey": "pk_live_testkey123456", "env": "live" }).to_string(),
    )
    .unwrap();

    let main_db = MainDb::open_in_memory(&drizzle_dir()).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now_ms = chrono::Utc::now().timestamp_millis();
    let m5_bars = seed_gate_bars(&candle_db, now_ms);

    let tmp = std::env::temp_dir();
    let mut st = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    st.propr_config_path = cfg_path.clone();
    st.propr_api_base_override = Some(format!("http://{up_addr}"));
    st.mt5_worker
        .apply_webhook_payload(
            Mt5AccountSummary {
                login: 55555,
                name: Some("Test".to_string()),
                broker: "MockBroker".to_string(),
                server: "Mock-Server".to_string(),
                currency: "USD".to_string(),
                balance: 10_000.0,
                equity: 10_000.0,
                margin: 0.0,
                free_margin: 10_000.0,
                margin_level: 0.0,
                floating_profit: 0.0,
                leverage: 100,
                is_live: false,
                initial_balance: Some(10_000.0),
                total_realized_profit: Some(0.0),
                last_updated: "2026-01-01T00:00:00Z".to_string(),
            },
            vec![],
            vec![
                Mt5HistoryTrade {
                    ticket: 1001,
                    symbol: "EURUSD".to_string(),
                    side: "buy".to_string(),
                    volume: 0.1,
                    open_price: 1.0850,
                    close_price: 1.0900,
                    sl: None,
                    tp: None,
                    profit: 50.0,
                    swap: 0.0,
                    commission: 0.0,
                    open_time: None,
                    close_time: "2026-01-01T01:00:00Z".to_string(),
                    comment: None,
                },
                Mt5HistoryTrade {
                    ticket: 1002,
                    symbol: "XAUUSD".to_string(),
                    side: "sell".to_string(),
                    volume: 0.1,
                    open_price: 2655.0,
                    close_price: 2645.0,
                    sl: None,
                    tp: None,
                    profit: 100.0,
                    swap: 0.0,
                    commission: 0.0,
                    open_time: None,
                    close_time: "2026-01-01T01:00:00Z".to_string(),
                    comment: None,
                },
                Mt5HistoryTrade {
                    ticket: 1003,
                    symbol: "XAUUSD".to_string(),
                    side: "".to_string(),
                    volume: 0.1,
                    open_price: 2655.0,
                    close_price: 2660.0,
                    sl: None,
                    tp: None,
                    profit: 50.0,
                    swap: 0.0,
                    commission: 0.0,
                    open_time: None,
                    close_time: "2026-01-01T01:00:00Z".to_string(),
                    comment: None,
                },
            ],
            None,
        )
        .await;

    let state = Arc::new(st);
    let base = spawn_app(build_router(state.clone())).await;
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let confirmed_1 = m5_bars[m5_bars.len() - 4].timestamp;
    let sig_1 = mk_grade_a_signal("XAUUSD", "m5", "limit_ce", confirmed_1, 2655.0);
    let sig_1_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig_1,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_1 + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    for oid in ["ord-wrong-sym", "ord-wrong-side", "ord-no-sym", "ord-no-side"] {
        let resp = client
            .post(format!("{base}/api/desk/signals/{sig_1_id}/link-execution"))
            .json(&json!({
                "executionSource": "propr",
                "executionVenueOrderId": oid,
                "actualFillPrice": 2655.0
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(
            resp.status(),
            reqwest::StatusCode::UNPROCESSABLE_ENTITY,
            "expected 422 for Propr order '{oid}'"
        );
        let body: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(body["code"], "BROKER_FILL_NOT_FOUND");
    }

    for ticket in [1001_i64, 1002_i64, 1003_i64] {
        let resp = client
            .post(format!("{base}/api/desk/signals/{sig_1_id}/link-execution"))
            .json(&json!({
                "executionSource": "mt5",
                "executionVenueOrderId": format!("MT5-{ticket}"),
                "mt5Ticket": ticket,
                "actualFillPrice": 2655.0
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(
            resp.status(),
            reqwest::StatusCode::UNPROCESSABLE_ENTITY,
            "expected 422 for MT5 ticket {ticket}"
        );
        let body: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(body["code"], "BROKER_FILL_NOT_FOUND");
    }

    let detail_json: serde_json::Value = client
        .get(format!("{base}/api/desk/signals/{sig_1_id}"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert!(detail_json["signal"]["actualFillPrice"].is_null());

    let _ = std::fs::remove_file(&cfg_path);
}
