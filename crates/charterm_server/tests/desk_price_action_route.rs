use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::json;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn price_action_signal_and_backtest_work_on_get_and_post() {
    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now = chrono::Utc::now().timestamp_millis();

    let m15_bars: Vec<CandleBar> = (0..360)
        .map(|i| {
            let wave = ((i as f64) * 0.35).sin() * 8.0;
            let o = 2620.0 + (i as f64) * 0.12 + wave;
            let c = o + (((i % 5) as f64) - 2.0) * 1.4;
            CandleBar {
                timestamp: now - (360 - i) * 900_000,
                open: o,
                high: o.max(c) + 2.2,
                low: o.min(c) - 2.2,
                close: c,
                volume: 80.0,
            }
        })
        .collect();
    candle_db
        .save_candles_batch("XAUUSD", "m15", &m15_bars, now)
        .unwrap();

    let h4_bars: Vec<CandleBar> = (0..120)
        .map(|i| {
            let o = 2600.0 + (i as f64) * 0.6;
            CandleBar {
                timestamp: now - (120 - i) * 14_400_000,
                open: o,
                high: o + 5.0,
                low: o - 4.0,
                close: o + 2.0,
                volume: 220.0,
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

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let sig_resp = client
        .get(format!(
            "http://{addr}/api/desk/price-action-signal?symbol=XAUUSD&tf=m15&htf=h4"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(sig_resp.status(), reqwest::StatusCode::OK);
    let sig: serde_json::Value = sig_resp.json().await.unwrap();
    assert_eq!(sig["success"], true);
    assert_eq!(sig["data"]["symbol"], "XAUUSD");
    assert!(matches!(sig["data"]["stance"].as_str(), Some("buy" | "sell" | "wait")));
    assert!(sig["data"]["setupNameVi"].is_string());
    assert!(sig["data"]["executionStatus"].is_string());
    assert_eq!(sig["data"]["scorecard"]["maxPossibleScore"], 9);
    assert_eq!(sig["data"]["scorecard"]["items"].as_array().unwrap().len(), 7);
    assert!(sig["data"]["executable"].is_boolean());

    let bt_get: serde_json::Value = client
        .get(format!(
            "http://{addr}/api/desk/price-action-backtest?symbol=XAUUSD&tf=m15&htf=h4&barsCount=180"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(bt_get["success"], true);
    assert_eq!(bt_get["data"]["symbol"], "XAUUSD");
    assert!(bt_get["data"]["totalCandles"].as_u64().unwrap() >= 50);
    assert!(bt_get["data"]["equityCurve"].is_array());
    if let Some(first_sb) = bt_get["data"]["setupBreakdown"].as_array().and_then(|a| a.first()) {
        assert!(first_sb["nameVi"].is_string());
    }

    // Asset-class sizing & engine parameters parity (XAGUSD, ETHUSD, US500)
    let eth_cfg = charterm_server::market::pa_config::build_pa_config(
        "ETHUSD",
        "m15",
        "h4",
        10_000.0,
        0.5,
        charterm_core::price_action::ExecModel::Confirmation,
        false,
    );
    assert!((eth_cfg.spread_points - 0.5).abs() < 1e-6);
    assert!((eth_cfg.early_be_r - 1.2).abs() < 1e-6);
    assert_eq!(eth_cfg.min_window_size, 20);
    assert_eq!(eth_cfg.ltf_swing_len, 5);

    let bt_post: serde_json::Value = client
        .post(format!("http://{addr}/api/desk/price-action-backtest"))
        .json(&json!({
            "symbol": "XAUUSD",
            "timeframe": "m15",
            "htfTimeframe": "h4",
            "barsCount": 160,
            "executionModel": "limit_ce"
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(bt_post["success"], true);
    assert!(bt_post["data"]["setupBreakdown"].is_array());
}
