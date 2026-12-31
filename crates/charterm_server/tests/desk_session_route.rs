use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::market::session::build_desk_session;
use charterm_server::state::AppState;
use chrono::{TimeZone, Utc};
use std::sync::Arc;
use tokio::net::TcpListener;

#[test]
fn weekend_and_holiday_reopen_respects_holidays_and_suppresses_windows() {
    let saturday = Utc.with_ymd_and_hms(2026, 12, 12, 14, 0, 0).unwrap();
    let xau = build_desk_session(Some("XAUUSD"), saturday);
    assert!(xau.is_closed);
    assert_eq!(xau.market_status, "weekend_closed");
    assert!(xau.reopen_time_vn.is_some());
    assert!(xau.sessions.is_empty());
    assert!(xau.killzones.is_empty());
    assert!(xau.silver_bullets.iter().all(|s| !s.active));

    // Dec 25, 2026 (Friday): must advance past holiday to next open trading session (not +1m on Dec 25)
    let xmas = Utc.with_ymd_and_hms(2026, 12, 25, 10, 0, 0).unwrap();
    let xmas_sess = build_desk_session(Some("XAUUSD"), xmas);
    assert!(xmas_sess.is_closed);
    assert_eq!(xmas_sess.market_status, "holiday_closed");
    let reopen_vn = xmas_sess.reopen_time_vn.unwrap();
    assert!(
        !reopen_vn.contains("25/12"),
        "reopen must skip Dec 25 holiday, got {reopen_vn}"
    );

    // Dec 31, 2026 22:52 UTC = 17:52 EST = Jan 1, 2027 05:52 VN -> New Year's trading day holiday
    let nye_rollover = Utc.with_ymd_and_hms(2026, 12, 31, 22, 52, 44).unwrap();
    let nye_xau = build_desk_session(Some("XAUUSD"), nye_rollover);
    assert!(nye_xau.is_closed);
    assert_eq!(nye_xau.market_status, "holiday_closed");
    assert_eq!(nye_xau.reopen_time_vn.as_deref(), Some("06:00 04/01 (UTC+7)"));
    assert!(nye_xau.reopen_countdown_vi.as_deref().unwrap_or("").contains("3 ngày"));
    assert!(nye_xau.reopen_countdown_en.as_deref().unwrap_or("").contains("3d "));

    // Open London window (Tuesday 07:30 UTC in Dec -> EST) matches definitions.ts IDs & hours
    let tuesday = Utc.with_ymd_and_hms(2026, 12, 15, 7, 30, 0).unwrap();
    let open_sess = build_desk_session(Some("EURUSD"), tuesday);
    assert!(!open_sess.is_closed);
    assert!(open_sess.sessions.iter().any(|s| s.id == "london"));
    assert!(open_sess.killzones.iter().any(|k| k.id == "london_kz"));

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
