use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn symbols_watchlist_and_correlation_work_in_process() {
    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now = chrono::Utc::now().timestamp_millis();

    for (sym, base, slope) in [("XAUUSD", 2600.0, 0.8), ("EURUSD", 1.08, 0.0004)] {
        let bars: Vec<CandleBar> = (0..140)
            .map(|i| {
                let c = base + (i as f64) * slope + ((i % 4) as f64 - 1.5) * slope * 0.5;
                CandleBar {
                    timestamp: now - (140 - i) * 3_600_000,
                    open: c - slope * 0.2,
                    high: c + slope.abs() * 2.0,
                    low: c - slope.abs() * 2.0,
                    close: c,
                    volume: 100.0,
                }
            })
            .collect();
        candle_db.save_candles_batch(sym, "h1", &bars, now).unwrap();
    }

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
    let syms_resp = client
        .get(format!("http://{addr}/api/desk/symbols"))
        .send()
        .await
        .unwrap();
    assert_eq!(syms_resp.status(), reqwest::StatusCode::OK);
    let syms: serde_json::Value = syms_resp.json().await.unwrap();
    assert!(syms["total"].as_u64().unwrap() >= 40);
    let symbol_items = syms["symbols"].as_array().unwrap();
    assert!(!symbol_items.is_empty());
    assert!(symbol_items[0]["providerSymbol"].is_string());
    assert!(syms["countsByClass"]["forex"].is_number());
    assert_eq!(
        charterm_server::market::instruments::resolve_symbol("EURUSD.pro").as_deref(),
        Some("EURUSD")
    );
    assert_eq!(
        charterm_server::market::instruments::to_gate_tradfi_symbol("USIDX"),
        "USIDX"
    );
    assert_eq!(
        charterm_server::market::instruments::to_gate_tradfi_symbol("US500"),
        "US500"
    );
    assert!(charterm_server::market::instruments::pair_info("XRPUSD").is_crypto);

    let wl: serde_json::Value = client
        .get(format!(
            "http://{addr}/api/desk/watchlist?symbols=XAUUSD,EURUSD&tf=h1"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(wl["items"].as_array().unwrap().len(), 2);
    assert!(!wl["items"][0]["spark"].as_array().unwrap().is_empty());

    let corr: serde_json::Value = client
        .get(format!(
            "http://{addr}/api/desk/correlation?symbols=XAUUSD,EURUSD&timeframe=h1"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(corr["kind"], "forex_correlation");
    assert_eq!(corr["pairs"].as_array().unwrap().len(), 1);
    assert!(corr["alignedBars"].as_u64().unwrap() >= 50);
}
