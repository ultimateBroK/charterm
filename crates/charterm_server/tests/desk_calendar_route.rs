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
async fn desk_calendar_fetches_biquote_and_serves_stale_on_outage() {
    let fail = Arc::new(AtomicBool::new(false));
    let fail_biq = fail.clone();

    let mock = Router::new().route(
        "/biq/events",
        get(move || {
            let down = fail_biq.load(Ordering::SeqCst);
            async move {
                if down {
                    return (axum::http::StatusCode::BAD_GATEWAY, Json(json!({})));
                }
                let at = chrono::Utc::now().to_rfc3339();
                (
                    axum::http::StatusCode::OK,
                    Json(json!({
                        "data": [
                            { "title": "US CPI YoY", "currency": "USD", "time": at, "importance": "high", "forecast": 2.6, "previous": 2.7, "unit": "%" },
                            { "title": "Minor MXN", "currency": "MXN", "time": at, "importance": "high" }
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
        fxempire: format!("http://{mock_addr}/down/fxe"),
        biquote: format!("http://{mock_addr}/biq/events"),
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
    assert_eq!(live["source"], "biquote");
    assert_eq!(live["stale"], false);

    fail.store(true, Ordering::SeqCst);
    let stale: serde_json::Value = client
        .get(format!(
            "http://{addr}/api/desk/calendar?scope=week&bypassCache=true"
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

#[tokio::test]
async fn desk_calendar_biquote_importance_and_fxempire_pagination() {
    use axum::extract::Query;
    use std::collections::HashMap;
    let mock = Router::new()
        .route(
            "/biq",
            get(|Query(q): Query<HashMap<String, String>>| async move {
                assert!(q.contains_key("from") && q.contains_key("to"));
                let at = chrono::Utc::now().to_rfc3339();
                Json(json!({
                    "data": [{
                        "name": "NFP Payrolls",
                        "countryCode": "US",
                        "time": at,
                        "importance": "high",
                        "actual": 250,
                        "multiplier": "thousands"
                    }]
                }))
            }),
        )
        .route(
            "/fxe",
            get(|headers: axum::http::HeaderMap, Query(q): Query<HashMap<String, String>>| async move {
                assert!(headers.get(axum::http::header::USER_AGENT).is_some());
                assert!(headers.get(axum::http::header::ACCEPT).is_some());
                let page = q.get("page").map(String::as_str).unwrap_or("1");
                let at = chrono::Utc::now().to_rfc3339();
                if page == "1" {
                    Json(json!({
                        "last": false,
                        "calendar": [{"events": [{"name": "F1", "country": "united-states", "date": at, "impact": 3}]}]
                    }))
                } else {
                    Json(json!({
                        "last": true,
                        "calendar": [{"events": [{"name": "F2", "country": "euro-area", "date": at, "impact": 3}, {"name": "F3", "country": "germany", "date": at, "impact": 2}]}]
                    }))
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
        fxempire: format!("http://{mock_addr}/fxe"),
        biquote: format!("http://{mock_addr}/biq"),
    };
    let app = build_router(Arc::new(inner));
    let srv = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = srv.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(srv, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let biq: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/calendar?source=biquote&scope=week&impact=high"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(biq["events"].as_array().unwrap().len(), 1);
    assert_eq!(biq["events"][0]["currency"], "USD");
    assert_eq!(biq["events"][0]["actual"], "250K");

    let fxe: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/calendar?source=fxempire&scope=week"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    let evs = fxe["events"].as_array().unwrap();
    assert_eq!(evs.len(), 3);
    assert_eq!(evs[0]["currency"], "USD");
    assert_eq!(evs[1]["currency"], "EUR");
    assert_eq!(evs[2]["currency"], "EUR");
}
