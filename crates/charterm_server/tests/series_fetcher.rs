use axum::extract::Query;
use axum::routing::get;
use axum::{Json, Router};
use charterm_server::db::candle_db::CandleDb;
use charterm_server::market::cache::ForexCache;
use charterm_server::market::gate_client::GateRestClient;
use charterm_server::market::series_fetcher::{fetch_forex_series, FetchSeriesParams};
use serde_json::json;
use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn tradfi_fetcher_omits_limit_when_range_given_and_caches_sqlite() {
    let seen_limit = Arc::new(AtomicUsize::new(0));
    let seen_clone = seen_limit.clone();
    let mock = Router::new().route(
        "/tradfi/symbols/{sym}/klines",
        get(move |Query(q): Query<HashMap<String, String>>| {
            let seen = seen_clone.clone();
            async move {
                if q.contains_key("limit") && q.contains_key("begin_time") {
                    seen.fetch_add(1, Ordering::SeqCst);
                    return (
                        axum::http::StatusCode::BAD_REQUEST,
                        Json(json!({"label":"INVALID_ARGUMENT"})),
                    );
                }
                let now_s = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap()
                    .as_secs() as i64;
                let mut rows = Vec::new();
                for i in 0..40 {
                    let t = now_s - (40 - i) * 3600;
                    let base = 2650.0 + i as f64 * 0.5;
                    rows.push(json!({
                        "t": t,
                        "o": base,
                        "h": base + 2.0,
                        "l": base - 1.5,
                        "c": base + 0.8,
                        "v": 100.0 + i as f64,
                    }));
                }
                (axum::http::StatusCode::OK, Json(json!(rows)))
            }
        }),
    );

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, mock).await.unwrap() });

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let gate = GateRestClient::with_base(http, format!("http://{addr}"));
    let cache = ForexCache::new();
    let candle_db = CandleDb::open_in_memory().unwrap();

    let first = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "XAUUSD".to_string(),
            timeframe: "h1".to_string(),
            lookback_days: Some(5),
            limit: Some(100),
            before_ts: None,
            source: Some("gate".to_string()),
            bypass_cache: false,
        },
    )
    .await
    .unwrap();
    assert_eq!(seen_limit.load(Ordering::SeqCst), 0);
    assert_eq!(first.bars.len(), 40);
    assert!(!first.cached);

    let second = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "XAUUSD".to_string(),
            timeframe: "h1".to_string(),
            lookback_days: Some(5),
            limit: Some(100),
            before_ts: None,
            source: Some("gate".to_string()),
            bypass_cache: false,
        },
    )
    .await
    .unwrap();
    assert!(second.cached);
}
