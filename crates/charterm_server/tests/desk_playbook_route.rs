use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::db::signal_repo::{
    sync_playbook_signal_lifecycle, SyncPlaybookSignalInput,
};
use charterm_server::market::gate_client::GateRestClient;
use charterm_server::market::schedule::is_candle_interval_hard_closed;
use charterm_server::routes::desk_price_action::{
    PriceActionScorecard, PriceActionSignalOut, ScorecardItem,
};
use charterm_server::state::AppState;
use serde_json::json;
use std::path::Path;
use std::sync::Arc;
use tokio::net::TcpListener;

fn mk_playbook_bars(count: i64, start_ts: i64, step_ms: i64, base: f64) -> Vec<CandleBar> {
    (0..count)
        .map(|i| {
            let open = base + ((i as f64) * 0.25).sin() * 2.5 + (i as f64) * 0.08;
            let close = open + 0.9;
            CandleBar {
                timestamp: start_ts + i * step_ms,
                open,
                high: close + 1.1,
                low: open - 0.9,
                close,
                volume: 110.0,
            }
        })
        .collect()
}

#[tokio::test]
async fn desk_playbook_and_signals_routes_end_to_end() {
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();

    // Seed XAUUSD M5 + H4 bars during open market (Fri 2026-12-11T12:00:00Z = Wed 1796817600s + 2d)
    let aligned_m5: i64 = 1_796_990_400_000; // Fri 2026-12-11T12:00:00Z (07:00 EST)
    let now_ms = chrono::Utc::now().timestamp_millis().max(aligned_m5 + 600_000);
    let ltf_start = aligned_m5 - 89 * 300_000;
    let ltf_bars = mk_playbook_bars(90, ltf_start, 300_000, 2640.0);
    let htf_start = aligned_m5 - 39 * 14_400_000;
    let htf_bars = mk_playbook_bars(40, htf_start, 14_400_000, 2610.0);
    candle_db
        .save_candles_batch("XAUUSD", "m5", &ltf_bars, now_ms)
        .unwrap();
    candle_db
        .save_candles_batch("XAUUSD", "h4", &htf_bars, now_ms)
        .unwrap();

    // Seed a pending live signal at t_anchor for snapshot/cancel/evaluate_live route tests
    let t_anchor = ltf_bars[70].timestamp;
    let entry_px = ltf_bars[70].close - 2.0;
    let sig_out = PriceActionSignalOut {
        symbol: "XAUUSD".to_string(),
        timeframe: "m5".to_string(),
        htf_timeframe: "h4".to_string(),
        stance: "buy".to_string(),
        setup: "trend_pullback".to_string(),
        setup_name_vi: "Hồi quy thuận xu hướng",
        setup_name_en: "Trend Pullback",
        execution_model: "limit_ce",
        execution_status: "pending",
        confirmed_bar_time: t_anchor,
        entry_price: entry_px,
        entry_min: entry_px - 1.0,
        entry_max: entry_px + 1.0,
        stop_loss: entry_px - 10.0,
        take_profit1: entry_px + 20.0,
        take_profit2: entry_px + 30.0,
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
                id: "htf_structure",
                name: "HTF",
                name_vi: "HTF",
                max_score: 2,
                score: 2,
                reason: "bullish".to_string(),
                reason_vi: "tăng".to_string(),
            }],
        },
        executable: true,
        notes_vi: vec!["seed".to_string()],
        notes_en: vec!["seed".to_string()],
        timestamp: t_anchor,
        outcome: None,
        alternatives: None,
    };
    let seeded = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig_out,
        ltf_bars: &ltf_bars[..=70],
        live_bar: None,
        now_ms: t_anchor,
        main_db: &main_db,
        candle_db: Some(&candle_db),
    })
    .unwrap();
    let sig_id = seeded.open_signal.unwrap().id;

    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    state.gate_rest = GateRestClient::with_base(reqwest::Client::new(), "http://127.0.0.1:1".into());
    let app = build_router(Arc::new(state));

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // 1. Snapshot validation (missing id -> 400, missing signal -> 404, valid -> 200 with candles)
    let r_400 = client
        .get(format!("http://{addr}/api/desk/playbook/signals?action=snapshot"))
        .send()
        .await
        .unwrap();
    assert_eq!(r_400.status(), reqwest::StatusCode::BAD_REQUEST);

    let r_404 = client
        .get(format!(
            "http://{addr}/api/desk/playbook/signals?action=snapshot&id=nonexistent"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(r_404.status(), reqwest::StatusCode::NOT_FOUND);

    let snap_ok: serde_json::Value = client
        .get(format!(
            "http://{addr}/api/desk/playbook/signals?action=snapshot&id={sig_id}"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(snap_ok["success"], true);
    assert_eq!(snap_ok["data"]["signalId"], sig_id);
    assert_eq!(snap_ok["data"]["symbol"], "XAUUSD");
    assert!(snap_ok["data"]["availableTimeframes"].as_array().unwrap().contains(&json!("m30")));
    assert_eq!(snap_ok["data"]["isLiveView"], true);
    assert_eq!(snap_ok["data"]["isPersistedCapture"], false);
    assert!(snap_ok["data"].get("bundle").is_some());
    assert!(!snap_ok["data"]["candles"].as_array().unwrap().is_empty());

    // 2. evaluate_live validation & progression (missing liveBar -> 400, off-scale -> safe PENDING)
    let eval_bad = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({ "action": "evaluate_live", "id": sig_id }))
        .send()
        .await
        .unwrap();
    assert_eq!(eval_bad.status(), reqwest::StatusCode::BAD_REQUEST);

    let offscale_res: serde_json::Value = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({
            "action": "evaluate_live",
            "id": sig_id,
            "symbol": "XAUUSD",
            "timeframe": "m5",
            "liveBar": { "timestamp": ltf_bars[71].timestamp, "open": 1.08, "high": 1.09, "low": 1.07, "close": 1.085 }
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(offscale_res["data"]["signal"]["status"], "PENDING");

    // 2b. Valid liveBar filling entry + closing at TP1 progresses PENDING -> TP1_HIT
    let tp1_fill: serde_json::Value = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({
            "action": "evaluate_live",
            "id": sig_id,
            "symbol": "XAUUSD",
            "timeframe": "m5",
            "liveBar": {
                "timestamp": ltf_bars[71].timestamp,
                "open": entry_px + 1.0,
                "high": entry_px + 22.0,
                "low": entry_px - 0.5,
                "close": entry_px + 21.0
            }
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(tp1_fill["data"]["signal"]["status"], "TP1_HIT");

    // 2c. Re-fetching snapshot after TP1_HIT serves persisted frozen capture bundle cleanly
    let snap_frozen: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/playbook/signals?action=snapshot&id={sig_id}"))
        .send().await.unwrap().json().await.unwrap();
    assert_eq!(snap_frozen["data"]["isPersistedCapture"], true);
    assert_eq!(snap_frozen["data"]["isLiveView"], false);
    assert_eq!(snap_frozen["data"]["truncatedStart"], false);
    assert_eq!(snap_frozen["data"]["activeMilestone"], "TP1_HIT");
    assert_eq!(snap_frozen["data"]["bundle"]["latestMilestone"], "TP1_HIT");

    // 3. Attempting cancel after fill (TP1_HIT, not PENDING) -> 400
    let cancel_after_fill = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({ "action": "cancel", "id": sig_id }))
        .send()
        .await
        .unwrap();
    assert_eq!(cancel_after_fill.status(), reqwest::StatusCode::BAD_REQUEST);

    // 4. List open signals finds our TP1_HIT signal
    let list_json: serde_json::Value = client
        .get(format!(
            "http://{addr}/api/desk/playbook/signals?source=all&statusGroup=open"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(list_json["data"]["signals"].as_array().unwrap().len(), 1);
    assert_eq!(list_json["data"]["stats"]["runningTp2Count"], 1);

    // 5. GET /api/desk/playbook defaults includeBacktest=true and supports includeBacktest=false + scan_all returns array + modelFilter
    let pb_fast = client
        .get(format!(
            "http://{addr}/api/desk/playbook?symbol=XAUUSD&tf=m5&htf=h4&includeBacktest=false"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(pb_fast.status(), reqwest::StatusCode::OK);
    let pb_json: serde_json::Value = pb_fast.json().await.unwrap();
    assert_eq!(pb_json["success"], true);
    assert_eq!(pb_json["data"]["stages"].as_array().unwrap().len(), 8);
    assert_eq!(pb_json["data"]["stage8Audit"]["totalTrades"], 0);

    // Default (omitted includeBacktest) runs backtest so sampleCandles matches 90 seeded bars
    let pb_default: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/playbook?symbol=XAUUSD&tf=m5&htf=h4&source=default"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(pb_default["success"], true);
    assert_eq!(pb_default["data"]["stage8Audit"]["sampleCandles"], 90);

    let scan_resp: serde_json::Value = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({
            "action": "scan_all",
            "symbols": ["XAUUSD"],
            "timeframe": "m5",
            "htf": "h4",
            "modelFilter": "confirmation"
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(scan_resp["success"], true);
    let scanned_arr = scan_resp["data"]["scanned"].as_array().unwrap();
    assert_eq!(scanned_arr.len(), 1);
    assert_eq!(scanned_arr[0]["symbol"], "XAUUSD");
    // modelFilter='confirmation' excludes our limit_ce TP1_HIT signal
    assert_eq!(scan_resp["data"]["signals"].as_array().unwrap().len(), 0);
}

#[tokio::test]
async fn evaluate_live_hub_checks_all_ohlc_and_scopes_stats() {
    use charterm_server::market::aggregator::{CandleSource, M1Bar};

    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let t_open: i64 = 1_796_990_400_000;
    let m5_bars = mk_playbook_bars(20, t_open - 19 * 300_000, 300_000, 2650.0);
    candle_db.save_candles_batch("XAUUSD", "m5", &m5_bars, t_open + 600_000).unwrap();

    // Seed an unrelated closed EURUSD signal so global stats != XAUUSD stats
    let eur_sig = PriceActionSignalOut {
        symbol: "EURUSD".into(),
        timeframe: "m15".into(),
        htf_timeframe: "h4".into(),
        stance: "buy".into(),
        setup: "trend_pullback".into(),
        setup_name_vi: "Hồi quy",
        setup_name_en: "Trend Pullback",
        execution_model: "limit_ce",
        execution_status: "pending",
        confirmed_bar_time: t_open,
        entry_price: 1.08,
        entry_min: 1.079,
        entry_max: 1.081,
        stop_loss: 1.07,
        take_profit1: 1.10,
        take_profit2: 1.11,
        rr_ratio: 2.0,
        invalidation: "SL".into(),
        invalidation_vi: "SL".into(),
        lot_size: 0.1,
        risk_usd: 100.0,
        risk_percent: 1.0,
        account_balance: 10_000.0,
        scorecard: PriceActionScorecard {
            total_score: 8, max_possible_score: 9, grade: "A", direction: "buy".into(),
            htf_bias: "bullish".into(), executable: true, suggested_risk_pct: 1.0,
            action_vi: "Vào", action_en: "Go", items: vec![],
        },
        executable: true, notes_vi: vec![], notes_en: vec![], timestamp: t_open, outcome: None, alternatives: None,
    };
    sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "EURUSD", timeframe: "m15", signal: &eur_sig, ltf_bars: &[], live_bar: None, now_ms: t_open, main_db: &main_db, candle_db: None,
    }).unwrap();

    let xau_sig = PriceActionSignalOut {
        symbol: "XAUUSD".into(), timeframe: "m5".into(), entry_price: 2650.0, entry_min: 2649.0, entry_max: 2651.0,
        stop_loss: 2640.0, take_profit1: 2670.0, take_profit2: 2680.0, ..eur_sig
    };
    let seeded = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD", timeframe: "m5", signal: &xau_sig, ltf_bars: &m5_bars, live_bar: None, now_ms: t_open, main_db: &main_db, candle_db: Some(&candle_db),
    }).unwrap();
    let xau_id = seeded.open_signal.unwrap().id;

    let btc_sig = PriceActionSignalOut {
        symbol: "BTCUSD".into(), timeframe: "m5".into(), entry_price: 90000.0, entry_min: 89900.0, entry_max: 90100.0,
        stop_loss: 89000.0, take_profit1: 92000.0, take_profit2: 93000.0, ..xau_sig.clone()
    };
    let btc_now_ms = chrono::Utc::now().timestamp_millis();
    let bar_now_ms = (btc_now_ms / 300_000) * 300_000;
    let btc_seeded = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "BTCUSD", timeframe: "m5", signal: &btc_sig, ltf_bars: &[], live_bar: None, now_ms: bar_now_ms, main_db: &main_db, candle_db: None,
    }).unwrap();
    let btc_id = btc_seeded.open_signal.unwrap().id;

    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    state.gate_rest = GateRestClient::with_base(reqwest::Client::new(), "http://127.0.0.1:1".into());
    // Subscribe m5 on 24/7 crypto pair BTCUSD so aggregator tracks live m5 candle on any weekday/weekend
    let _hub_sub = state.feed_hub.subscribe("BTCUSD", "m5", None);
    state.feed_hub.ingest_m1_bar("BTCUSD", M1Bar {
        time: bar_now_ms, open: 90000.0, high: 90100.0, low: 89900.0, close: 90000.0, volume: Some(10.0), source: Some(CandleSource::Gate), is_closed: Some(false),
    }, CandleSource::Gate);

    let app = build_router(Arc::new(state));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // Spike low wick = 75000 (-16.7% vs hub 90000, beyond crypto 10% limit) while close=90000
    // AND passed via alias "BTCUSDT" -> must canonicalize to "BTC" and reject 400
    let wick_spike = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({
            "action": "evaluate_live",
            "id": btc_id,
            "symbol": "BTCUSDT",
            "timeframe": "m5",
            "liveBar": { "timestamp": bar_now_ms, "open": 90000.0, "high": 90100.0, "low": 75000.0, "close": 90000.0 }
        }))
        .send().await.unwrap();
    assert_eq!(wick_spike.status(), reqwest::StatusCode::BAD_REQUEST);

    // Valid bar scopes stats strictly to XAUUSD m5 (totalSignals == 1, NOT 3)
    let bar_ts = t_open + 300_000;
    let ok_res: serde_json::Value = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({
            "action": "evaluate_live",
            "id": xau_id,
            "symbol": "XAUUSD",
            "timeframe": "m5",
            "eventTimeMs": bar_ts + 15_000,
            "liveBar": { "timestamp": bar_ts, "open": 2652.0, "high": 2653.0, "low": 2651.5, "close": 2652.0 }
        }))
        .send().await.unwrap().json().await.unwrap();
    assert_eq!(ok_res["data"]["stats"]["totalSignals"], 1);

    // Cancel remaining PENDING signal -> CANCELLED (200), repeat -> 400
    let cancel_ok = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({ "action": "cancel", "id": xau_id }))
        .send().await.unwrap();
    assert_eq!(cancel_ok.status(), reqwest::StatusCode::OK);
    let cancel_json: serde_json::Value = cancel_ok.json().await.unwrap();
    assert_eq!(cancel_json["data"]["signal"]["status"], "CANCELLED");

    let cancel_repeat = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({ "action": "cancel", "id": xau_id }))
        .send().await.unwrap();
    assert_eq!(cancel_repeat.status(), reqwest::StatusCode::BAD_REQUEST);
}

fn mk_open_playbook_bars(
    symbol: &str,
    count: usize,
    end_ms: i64,
    step_ms: i64,
    base: f64,
) -> Vec<CandleBar> {
    let mut ts_list = Vec::with_capacity(count);
    let mut cur = (end_ms / step_ms) * step_ms - step_ms;
    while ts_list.len() < count {
        if !is_candle_interval_hard_closed(symbol, cur, step_ms) {
            ts_list.push(cur);
        }
        cur -= step_ms;
    }
    ts_list.reverse();
    ts_list
        .into_iter()
        .enumerate()
        .map(|(i, timestamp)| {
            let open = base + ((i as f64) * 0.25).sin() * 2.5 + (i as f64) * 0.08;
            let close = open + 0.9;
            CandleBar {
                timestamp,
                open,
                high: close + 1.1,
                low: open - 0.9,
                close,
                volume: 110.0,
            }
        })
        .collect()
}

#[tokio::test]
async fn playbook_snapshot_backfills_partial_sqlite_and_cancel_invalidates_playbook_cache() {
    use axum::{extract::Query, routing::get, Json, Router};

    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();

    // Seed only 5 local open m5 bars (incomplete < 16 threshold) so snapshot MUST fall back upstream
    let now_ms = chrono::Utc::now().timestamp_millis();
    let partial_bars = mk_open_playbook_bars("XAUUSD", 5, now_ms, 300_000, 2660.0);
    let latest_open_end_ms = partial_bars.last().unwrap().timestamp + 300_000;
    let htf_bars = mk_open_playbook_bars("XAUUSD", 40, latest_open_end_ms, 14_400_000, 2610.0);
    candle_db.save_candles_batch("XAUUSD", "m5", &partial_bars, now_ms).unwrap();
    candle_db.save_candles_batch("XAUUSD", "h4", &htf_bars, now_ms).unwrap();

    // Seed an active PENDING signal at the latest open bar so weekend market gaps cannot auto-expire it
    let t_anchor = partial_bars[4].timestamp;
    let entry_px = partial_bars[4].close - 2.5;
    let sig_out = PriceActionSignalOut {
        symbol: "XAUUSD".into(),
        timeframe: "m5".into(),
        htf_timeframe: "h4".into(),
        stance: "buy".into(),
        setup: "trend_pullback".into(),
        setup_name_vi: "Hồi quy",
        setup_name_en: "Trend Pullback",
        execution_model: "limit_ce",
        execution_status: "pending",
        confirmed_bar_time: t_anchor,
        entry_price: entry_px,
        entry_min: entry_px - 1.0,
        entry_max: entry_px + 1.0,
        stop_loss: entry_px - 10.0,
        take_profit1: entry_px + 20.0,
        take_profit2: entry_px + 30.0,
        rr_ratio: 2.0,
        invalidation: "SL".into(),
        invalidation_vi: "SL".into(),
        lot_size: 0.1,
        risk_usd: 100.0,
        risk_percent: 1.0,
        account_balance: 10_000.0,
        scorecard: PriceActionScorecard {
            total_score: 8, max_possible_score: 9, grade: "A", direction: "buy".into(),
            htf_bias: "bullish".into(), executable: true, suggested_risk_pct: 1.0,
            action_vi: "Vào", action_en: "Go", items: vec![],
        },
        executable: true,
        notes_vi: vec![],
        notes_en: vec![],
        timestamp: t_anchor,
        outcome: None,
        alternatives: None,
    };
    let seeded = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig_out,
        ltf_bars: &partial_bars[4..=4],
        live_bar: None,
        now_ms: t_anchor,
        main_db: &main_db,
        candle_db: Some(&candle_db),
    })
    .unwrap();
    let sig_id = seeded.open_signal.unwrap().id;

    #[derive(serde::Deserialize)]
    struct GateQ {
        kline_type: Option<String>,
    }

    let mock_gate = Router::new().route(
        "/api/v4/tradfi/symbols/XAUUSD/klines",
        get(move |Query(q): Query<GateQ>| async move {
            let step_ms: i64 = if q.kline_type.as_deref() == Some("4h") { 14_400_000 } else { 300_000 };
            let end_ms = if step_ms == 300_000 {
                latest_open_end_ms
            } else {
                latest_open_end_ms + step_ms
            };
            let bars = mk_open_playbook_bars("XAUUSD", 80, end_ms, step_ms, 2660.0);
            let rows: Vec<_> = bars
                .into_iter()
                .map(|b| {
                    json!({
                        "t": b.timestamp / 1000,
                        "o": 2660.5,
                        "h": 2662.0,
                        "l": 2660.0,
                        "c": 2661.0,
                        "v": 100.0
                    })
                })
                .collect();
            Json(json!({ "data": rows }))
        }),
    );
    let gate_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let gate_addr = gate_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(gate_listener, mock_gate).await.unwrap() });

    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    let no_proxy_http = reqwest::Client::builder().no_proxy().build().unwrap();
    state.gate_rest = GateRestClient::with_base(
        no_proxy_http,
        format!("http://{gate_addr}/api/v4"),
    );
    let app = build_router(Arc::new(state));

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // 1. Snapshot with only 5 local bars must backfill from upstream (> 5 bars returned)
    let snap: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/playbook/signals?action=snapshot&id={sig_id}"))
        .send().await.unwrap().json().await.unwrap();
    let candles_len = snap["data"]["candles"].as_array().unwrap().len();
    assert!(candles_len > 15, "Expected upstream backfill beyond 5 local bars, got {candles_len}");

    // 2. Warm playbook_v2 cache via GET /api/desk/playbook, then cancel signal and confirm non-bypass GET reflects cancellation
    let pb_before: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/playbook?symbol=XAUUSD&tf=m5&htf=h4&includeBacktest=false"))
        .send().await.unwrap().json().await.unwrap();
    assert_eq!(pb_before["data"]["trackedSignal"]["status"], "PENDING");

    let cancel_res = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({ "action": "cancel", "id": sig_id }))
        .send().await.unwrap();
    assert_eq!(cancel_res.status(), reqwest::StatusCode::OK);

    let pb_after: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/playbook?symbol=XAUUSD&tf=m5&htf=h4&includeBacktest=false"))
        .send().await.unwrap().json().await.unwrap();
    assert_eq!(
        pb_after["data"]["trackedSignal"]["status"],
        "CANCELLED",
        "playbook_v2 cache must be invalidated after cancelling signal"
    );
}
