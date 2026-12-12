use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::market::session::build_desk_session;
use charterm_server::state::AppState;
use chrono::{TimeZone, Utc};
use std::sync::Arc;
use tokio::net::TcpListener;

#[test]
fn weekend_closed_for_xauusd_open_for_btcusd() {
    let saturday = Utc.with_ymd_and_hms(2026, 12, 12, 14, 0, 0).unwrap();
    let xau = build_desk_session(Some("XAUUSD"), saturday);
    assert!(xau.is_closed);
    assert_eq!(xau.market_status, "weekend_closed");
    assert!(xau.reopen_time_vn.is_some());

    let btc = build_desk_session(Some("BTCUSD"), saturday);
    assert!(!btc.is_closed);
    assert_eq!(btc.market_status, "open");
}

#[tokio::test]
async fn desk_session_and_market_schedule_routes_respond_200() {
    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(
        MainDb::open_in_memory(&drizzle).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        tmp.clone(),
        tmp.clone(),
        tmp,
    ));
    let app = build_router(state);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let s1: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/session?symbol=XAUUSD"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(s1["symbol"], "XAUUSD");
    let s2: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/market-schedule?symbol=EURUSD"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(s2["symbol"], "EURUSD");
}
