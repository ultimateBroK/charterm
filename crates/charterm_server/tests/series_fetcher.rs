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
                for i in 0..100 {
                    let t = now_s - (100 - i) * 3600;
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
            lookback_days: Some(7),
            limit: Some(120),
            before_ts: None,
            source: Some("gate".to_string()),
            bypass_cache: false,
        },
    )
    .await
    .unwrap();
    assert_eq!(seen_limit.load(Ordering::SeqCst), 0);
    assert!(first.bars.len() >= 45);
    assert!(!first.cached);

    let second = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "XAUUSD".to_string(),
            timeframe: "h1".to_string(),
            lookback_days: Some(7),
            limit: Some(120),
            before_ts: None,
            source: Some("gate".to_string()),
            bypass_cache: false,
        },
    )
    .await
    .unwrap();
    assert!(second.cached);
}

#[tokio::test]
async fn spot_and_tradfi_chunk_large_spans_resample_h2_and_preserve_l2_history() {
    let calls = Arc::new(AtomicUsize::new(0));
    let calls_spot = calls.clone();
    let seen_h2 = Arc::new(AtomicUsize::new(0));
    let seen_h2_clone = seen_h2.clone();
    let mock = Router::new()
        .route(
            "/spot/candlesticks",
            get(move |Query(q): Query<HashMap<String, String>>| {
                let c = calls_spot.clone();
                async move {
                    let from_s: i64 = q["from"].parse().unwrap_or(0);
                    let to_s: i64 = q["to"].parse().unwrap_or(0);
                    // Spot rejects single requests exceeding 1000 candles (900s interval for 15m -> 900_000s max).
                    if to_s - from_s > 900 * 900 + 60 {
                        return (
                            axum::http::StatusCode::BAD_REQUEST,
                            Json(json!({"label":"INVALID_ARGUMENT"})),
                        );
                    }
                    c.fetch_add(1, Ordering::SeqCst);
                    let t = from_s.max(to_s - 3600);
                    (
                        axum::http::StatusCode::OK,
                        Json(json!([[t.to_string(), "10", "50010", "50020", "50000", "50005"]])),
                    )
                }
            }),
        )
        .route(
            "/tradfi/symbols/{sym}/klines",
            get(move |Query(q): Query<HashMap<String, String>>| {
                let h2_cnt = seen_h2_clone.clone();
                async move {
                    if q.get("kline_type").map(String::as_str) == Some("2h") {
                        h2_cnt.fetch_add(1, Ordering::SeqCst);
                        return (axum::http::StatusCode::BAD_REQUEST, Json(json!({})));
                    }
                    let begin_s: i64 = q["begin_time"].parse().unwrap_or(0);
                    let end_s: i64 = q["end_time"].parse().unwrap_or(0);
                    let mut rows = Vec::new();
                    let mut t = begin_s;
                    while t <= end_s && rows.len() < 40 {
                        rows.push(json!({"t": t, "o": 2650.0, "h": 2655.0, "l": 2648.0, "c": 2652.0, "v": 10.0}));
                        t += 3600;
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

    // 14 days of m15 is ~1344 bars -> must chunk Spot cleanly
    let btc = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "BTCUSD".to_string(),
            timeframe: "m15".to_string(),
            lookback_days: Some(14),
            limit: Some(500),
            before_ts: None,
            source: Some("gate".to_string()),
            bypass_cache: true,
        },
    )
    .await
    .unwrap();
    assert!(calls.load(Ordering::SeqCst) >= 2);
    assert!(!btc.bars.is_empty());

    // h2 must resample from h1 rather than hitting Gate TradFi with kline_type=2h
    let h2_res = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "EURUSD".to_string(),
            timeframe: "h2".to_string(),
            lookback_days: Some(5),
            limit: Some(100),
            before_ts: None,
            source: Some("gate".to_string()),
            bypass_cache: true,
        },
    )
    .await
    .unwrap();
    assert_eq!(seen_h2.load(Ordering::SeqCst), 0);
    assert!(!h2_res.bars.is_empty());
}
