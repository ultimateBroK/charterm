use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn desk_series_returns_snapshot_candles_and_gate6_safe_indicators() {
    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now = chrono::Utc::now().timestamp_millis();
    let bars: Vec<CandleBar> = (0..180)
        .map(|i| {
            let b = 2600.0 + (i as f64) * 0.4 + ((i % 5) as f64 - 2.0) * 1.1;
            CandleBar {
                timestamp: now - (180 - i) * 3_600_000,
                open: b,
                high: b + 3.0,
                low: b - 2.5,
                close: b + 0.6,
                volume: 500.0,
            }
        })
        .collect();
    candle_db
        .save_candles_batch("XAUUSD", "h1", &bars, now)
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

    let resp = reqwest::Client::builder()
        .no_proxy()
        .build()
        .unwrap()
        .get(format!(
            "http://{addr}/api/desk/series?symbol=XAUUSD&tf=h1&limit=120"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(resp.status(), reqwest::StatusCode::OK);
    let body: serde_json::Value = resp.json().await.unwrap();

    assert_eq!(body["symbol"], "XAUUSD");
    assert_eq!(body["snapshot"]["kind"], "forex_snapshot");
    assert_eq!(body["candle"]["kind"], "candle");
    assert!(body["candle"]["data"].as_array().unwrap().len() >= 100);
    assert!(body["indicators"]["atr"]["value"].as_f64().is_some());
    assert!(body["indicators"]["pivot"]["pivot"].as_f64().is_some());
    assert!(body["indicators"]["sr"]["levels"].is_array());
    assert!(body["indicators"]["suite"]["vwap"]["vwap"].is_array());
    assert!(body["indicators"]["suite"]["ema"]["ema89"].is_array());

    // candlesOnly=1 omits heavy indicators payload while returning full paginated candles
    let older_resp = reqwest::Client::builder()
        .no_proxy()
        .build()
        .unwrap()
        .get(format!(
            "http://{addr}/api/desk/series?symbol=XAUUSD&tf=h1&beforeTs={}&limit=2000&candlesOnly=1",
            now
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(older_resp.status(), reqwest::StatusCode::OK);
    let older_body: serde_json::Value = older_resp.json().await.unwrap();
    assert!(older_body.get("indicators").is_none());
    assert!(older_body["candle"]["data"].as_array().unwrap().len() >= 100);
}
