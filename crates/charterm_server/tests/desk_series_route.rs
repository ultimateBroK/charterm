use axum::{
    routing::{get, post},
    Json, Router,
};
use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::market::gate_client::GateRestClient;
use charterm_server::state::AppState;
use serde_json::{json, Value};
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
    // The 120-hour page may fall entirely within one weekly pivot period.
    let daily: Vec<_> = (1..=30)
        .rev()
        .map(|days| CandleBar {
            timestamp: now - days * 86_400_000,
            ..bars[0].clone()
        })
        .collect();
    candle_db
        .save_candles_batch("XAUUSD", "d1", &daily, now)
        .unwrap();

    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    // Never let a real exchange response overwrite the seeded rows.
    let upstream = Router::new()
        .route(
            "/tradfi/symbols/{symbol}/klines",
            get(|| async { Json(json!([])) }),
        )
        .route(
            "/__hl_info",
            post(|Json(body): Json<Value>| async move {
                assert_eq!(body["type"], "candleSnapshot");
                assert_eq!(body["req"]["coin"], "xyz:GOLD");
                assert_eq!(body["req"]["interval"], "5m");
                let t = body["req"]["endTime"].as_i64().unwrap() / 300_000 * 300_000 - 300_000;
                Json(json!([{"t": t, "o": "3672.3", "h": "3675.4", "l": "3670.7",
                         "c": "3675.4", "v": "5.7729", "n": 53}]))
            }),
        );
    let upstream_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let upstream_url = format!("http://{}", upstream_listener.local_addr().unwrap());
    tokio::spawn(async move { axum::serve(upstream_listener, upstream).await.unwrap() });
    state.gate_rest = GateRestClient::with_base(state.http.clone(), upstream_url.clone());
    state.propr_api_base_override = Some(upstream_url);
    let app = build_router(Arc::new(state));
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
    assert_eq!(body["candle"]["data"][0]["volume"], 500.0);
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
    assert_eq!(older_body["candle"]["data"][0]["volume"], 500.0);

    let propr: Value = reqwest::Client::builder().no_proxy().build().unwrap()
        .get(format!("http://{addr}/api/desk/series?symbol=XAUUSD&tf=m5&source=propr&beforeTs={now}&candlesOnly=1"))
        .send().await.unwrap().error_for_status().unwrap().json().await.unwrap();
    assert_eq!(propr["source"], "propr");
    assert_eq!(propr["candle"]["data"][0]["volume"], 5.7729);
}

#[tokio::test]
async fn cold_series_streams_head_then_history_and_caches_only_the_final_series() {
    use axum::extract::Query;
    use std::collections::HashMap;
    use std::sync::atomic::{AtomicUsize, Ordering};

    let calls = Arc::new(AtomicUsize::new(0));
    let count = calls.clone();
    let now = chrono::Utc::now().timestamp() / 86_400 * 86_400;
    let upstream = Router::new().route(
        "/spot/candlesticks",
        get(move |Query(q): Query<HashMap<String, String>>| {
            count.fetch_add(1, Ordering::SeqCst);
            async move {
                let end = q.get("to").map(|s| s.parse().unwrap()).unwrap_or(now);
                let n = if q.contains_key("from") { 900 } else { 450 };
                let rows: Vec<_> = (0..n).rev().map(|i| {
                    json!([end - i * 86_400_i64, 1, 60100, 60200, 59900, 60000])
                }).collect();
                Json(rows)
            }
        }),
    );
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let gate = format!("http://{}", listener.local_addr().unwrap());
    tokio::spawn(async move { axum::serve(listener, upstream).await.unwrap() });
    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(
        MainDb::open_in_memory(&drizzle).unwrap(), CandleDb::open_in_memory().unwrap(),
        tmp.clone(), tmp.clone(), tmp,
    );
    state.gate_rest = GateRestClient::with_base(state.http.clone(), gate);
    let app = build_router(Arc::new(state));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let url = format!("http://{}/api/desk/series?symbol=BTCUSD&tf=d1&source=gate&limit=1000",
        listener.local_addr().unwrap());
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let response = client.get(&url).header("accept", "application/x-ndjson").send().await.unwrap();
    assert_eq!(response.headers()["content-type"], "application/x-ndjson");
    let frames: Vec<Value> = response.text().await.unwrap().lines()
        .map(|line| serde_json::from_str(line).unwrap()).collect();
    assert_eq!(frames.len(), 2);
    assert_eq!(frames[0]["candle"]["data"].as_array().unwrap().len(), 450);
    assert!(frames[0].get("indicators").is_none());
    assert_eq!(frames[1]["candle"]["data"].as_array().unwrap().len(), 1000);
    assert_eq!(frames[0]["candle"]["data"][449], frames[1]["candle"]["data"][999]);
    assert!(frames[1]["indicators"].is_object());
    let warm: Value = client.get(&url).send().await.unwrap().json().await.unwrap();
    assert_eq!(warm["candle"]["data"], frames[1]["candle"]["data"]);
    assert_eq!(calls.load(Ordering::SeqCst), 2);
}
