use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::db::signal_repo::{
    sync_playbook_signal_lifecycle, SyncPlaybookSignalInput,
};
use charterm_server::market::gate_client::GateRestClient;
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

    // 5. GET /api/desk/playbook?includeBacktest=false & POST scan_all
    let pb_resp = client
        .get(format!(
            "http://{addr}/api/desk/playbook?symbol=XAUUSD&tf=m5&htf=h4&includeBacktest=false"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(pb_resp.status(), reqwest::StatusCode::OK);
    let pb_json: serde_json::Value = pb_resp.json().await.unwrap();
    assert_eq!(pb_json["success"], true);
    assert_eq!(pb_json["data"]["stages"].as_array().unwrap().len(), 8);
    assert_eq!(pb_json["data"]["stage8Audit"]["totalTrades"], 0);

    let scan_resp: serde_json::Value = client
        .post(format!("http://{addr}/api/desk/playbook/signals"))
        .json(&json!({ "action": "scan_all", "symbols": ["XAUUSD"], "timeframe": "m5", "htfTimeframe": "h4" }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(scan_resp["success"], true);
    assert_eq!(scan_resp["data"]["scanned"], 1);
}
