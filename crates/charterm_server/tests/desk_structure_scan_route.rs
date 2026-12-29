use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::json;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn smc_quant_get_and_post_scan_and_backtest_with_custom_bars() {
    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now = chrono::Utc::now().timestamp_millis();
    let bars: Vec<CandleBar> = (0..140)
        .map(|i| {
            let b = 1.08 + (i as f64) * 0.0002 + ((i as f64) * 0.4).sin() * 0.002;
            CandleBar {
                timestamp: now - (140 - i) * 3_600_000,
                open: b,
                high: b + 0.0015,
                low: b - 0.0012,
                close: b + 0.0005,
                volume: 100.0,
            }
        })
        .collect();
    candle_db
        .save_candles_batch("EURUSD", "h1", &bars, now)
        .unwrap();

    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(
        main_db,
        candle_db,
        tmp.clone(),
        tmp.clone(),
        tmp,
    ));
    let app = build_router(state);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let scan_resp = client
        .get(format!(
            "http://{addr}/api/desk/structure-scan?symbol=EURUSD&tf=h1&action=scan"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(scan_resp.status(), reqwest::StatusCode::OK);
    assert_eq!(
        scan_resp.headers().get("X-Structure-Engine").unwrap(),
        "rust-in-process"
    );
    let scan_json: serde_json::Value = scan_resp.json().await.unwrap();
    assert_eq!(scan_json["success"], true);
    assert!(scan_json["data"]["totalBars"].as_u64().unwrap() >= 50);

    let custom_bars: Vec<serde_json::Value> = (0..60)
        .map(|i| {
            let b = 100.0 + ((i as f64) * 0.5).sin() * 4.0 + (i as f64) * 0.2;
            json!({
                "timestamp": now - (60 - i) * 3_600_000,
                "open": b,
                "high": b + 1.5,
                "low": b - 1.5,
                "close": b + 0.4,
                "volume": 50.0,
            })
        })
        .collect();
    let bt_resp = client
        .post(format!("http://{addr}/api/desk/structure-scan"))
        .json(&json!({
            "symbol": "XAUUSD",
            "action": "backtest",
            "bars": custom_bars,
            "options": { "rrRatio": 2.5, "riskPercent": 1.0, "initialBalance": 0 }
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(bt_resp.status(), reqwest::StatusCode::OK);
    let bt_json: serde_json::Value = bt_resp.json().await.unwrap();
    assert_eq!(bt_json["success"], true);
    assert!(bt_json["data"]["equityCurve"].is_array());
    assert!(bt_json["data"]["netProfitPercent"].is_f64());

    // Too few custom bars (< 20) rejected with 400; top-level swingLength respected on scan
    let short_err = client
        .post(format!("http://{addr}/api/desk/structure-scan"))
        .json(&json!({ "action": "scan", "bars": custom_bars[..5] }))
        .send()
        .await
        .unwrap();
    assert_eq!(short_err.status(), reqwest::StatusCode::BAD_REQUEST);

    let top_sl = client
        .post(format!("http://{addr}/api/desk/structure-scan"))
        .json(&json!({ "action": "scan", "swingLength": 8, "bars": custom_bars }))
        .send()
        .await
        .unwrap();
    assert_eq!(top_sl.status(), reqwest::StatusCode::OK);
}
