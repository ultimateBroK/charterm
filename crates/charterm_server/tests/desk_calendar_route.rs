use axum::routing::get;
use axum::{Json, Router};
use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::market::calendar::CalendarEndpoints;
use charterm_server::state::AppState;
use serde_json::json;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn desk_calendar_fetches_tradingview_and_serves_stale_on_outage() {
    let fail = Arc::new(AtomicBool::new(false));
    let fail_tv = fail.clone();

    let mock = Router::new().route(
        "/tv/events",
        get(move || {
            let down = fail_tv.load(Ordering::SeqCst);
            async move {
                if down {
                    return (axum::http::StatusCode::BAD_GATEWAY, Json(json!({})));
                }
                let at = chrono::Utc::now().to_rfc3339();
                (
                    axum::http::StatusCode::OK,
                    Json(json!({
                        "result": [
                            { "title": "US CPI YoY", "currency": "USD", "date": at, "importance": 1, "forecast": "2.6%", "previous": "2.7%" },
                            { "title": "Minor MXN", "currency": "MXN", "date": at, "importance": 1 }
                        ]
                    })),
                )
            }
        }),
    );

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let mock_addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, mock).await.unwrap() });

    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir();
    let mut inner = AppState::for_test(
        MainDb::open_in_memory(&drizzle).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        tmp.clone(),
        tmp.clone(),
        tmp,
    );
    inner.calendar_endpoints = CalendarEndpoints {
        tradingview: format!("http://{mock_addr}/tv/events"),
        fxempire: format!("http://{mock_addr}/down/fxe"),
        biquote: format!("http://{mock_addr}/down/biq"),
    };
    let app = build_router(Arc::new(inner));
    let srv = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = srv.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(srv, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let live: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/calendar?scope=week"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(live["events"].as_array().unwrap().len(), 1);
    assert_eq!(live["events"][0]["title"], "US CPI YoY");
    assert_eq!(live["stale"], false);

    fail.store(true, Ordering::SeqCst);
    let stale: serde_json::Value = client
        .get(format!(
            "http://{addr}/api/desk/calendar?scope=week&refresh=true"
        ))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(stale["stale"], true);
    assert_eq!(stale["events"].as_array().unwrap().len(), 1);
}
