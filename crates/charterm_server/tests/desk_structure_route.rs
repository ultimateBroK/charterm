use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn desk_structure_returns_in_process_analysis_and_mtf_confluence() {
    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now = chrono::Utc::now().timestamp_millis();

    let h1_bars: Vec<CandleBar> = (0..180)
        .map(|i| {
            let wave = ((i as f64) * 0.45).sin() * 12.0;
            let trend = (i as f64) * 0.35;
            let o = 2600.0 + trend + wave;
            let c = o + (((i % 3) as f64) - 0.8) * 3.5;
            CandleBar {
                timestamp: now - (180 - i) * 3_600_000,
                open: o,
                high: o.max(c) + 4.0,
                low: o.min(c) - 4.0,
                close: c,
                volume: 120.0,
            }
        })
        .collect();
    candle_db
        .save_candles_batch("XAUUSD", "h1", &h1_bars, now)
        .unwrap();

    let h4_bars: Vec<CandleBar> = (0..120)
        .map(|i| {
            let o = 2580.0 + (i as f64) * 0.9;
            CandleBar {
                timestamp: now - (120 - i) * 14_400_000,
                open: o,
                high: o + 6.0,
                low: o - 4.0,
                close: o + 2.5,
                volume: 300.0,
            }
        })
        .collect();
    candle_db
        .save_candles_batch("XAUUSD", "h4", &h4_bars, now)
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
            "http://{addr}/api/desk/structure?symbol=XAUUSD&tf=h1&htfTimeframe=h4"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(resp.status(), reqwest::StatusCode::OK);
    let body: serde_json::Value = resp.json().await.unwrap();
    assert_eq!(body["kind"], "forex_smc");
    assert_eq!(body["symbol"], "XAUUSD");
    assert_eq!(body["swingLength"], 10);
    assert!(body["structure"].is_array());
    assert!(body["fvg"].is_array());
    assert!(body["orderBlocks"].is_array());
    assert!(body["liquidity"].is_array());
    assert!(body["premiumDiscount"]["zone"].is_string());
    assert_eq!(body["mtf"]["htfTimeframe"], "h4");
    let conf = body["mtf"]["confluence"].as_str().unwrap();
    assert!(
        matches!(conf, "aligned_bull" | "aligned_bear" | "mixed" | "neutral"),
        "unexpected confluence: {conf}"
    );
    assert!(body["modelBrief"].as_str().unwrap().contains("XAUUSD"));
}
