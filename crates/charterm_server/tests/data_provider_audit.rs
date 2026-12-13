use axum::extract::Query;
use axum::http::{header, HeaderMap, StatusCode};
use axum::response::IntoResponse;
use axum::routing::{get, post};
use axum::{Json, Router};
use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::market::cache::ForexCache;
use charterm_server::market::catalog::get_source_symbol_catalog;
use charterm_server::market::gate_client::GateRestClient;
use charterm_server::market::instruments::{canonicalize_gate_symbol, resolve_symbol, GateMarketType};
use charterm_server::market::schedule::is_crypto_symbol;
use charterm_server::market::series_fetcher::{fetch_forex_series, FetchSeriesParams};
use charterm_server::mt5::mcp::Mt5McpClient;
use charterm_server::state::AppState;
use serde_json::json;
use std::collections::HashMap;
use std::path::Path;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use tokio::net::TcpListener;

/// 1. Verify `series_fetcher` returns full `limit` from CandleDb even if `lookback_days` is None
///    and bars span further back than `default_lookback_days("m5")` (5 days).
#[tokio::test]
async fn audit_series_fetcher_limit_not_truncated_by_default_lookback() {
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now = chrono::Utc::now().timestamp_millis();
    let step = 300_000_i64; // m5
    // Seed 900 m5 bars spanning ~7.5 days (or across open weekdays, >5 calendar days ago)
    let mut bars = Vec::new();
    let mut t = now - 10 * 86_400_000;
    while t <= now - step && bars.len() < 900 {
        // Use BTCUSD so 24/7 schedule never rejects bars
        bars.push(CandleBar {
            timestamp: (t / step) * step,
            open: 90000.0,
            high: 90100.0,
            low: 89900.0,
            close: 90050.0,
            volume: 10.0,
        });
        t += step * 3; // every 15m -> 900 bars span ~9.375 days (> default 5 days!)
    }
    candle_db.save_candles_batch("BTCUSD", "m5", &bars, now).unwrap();

    // Mock Gate returns 500 so it relies on local SQLite history
    let mock = Router::new().route(
        "/spot/candlesticks",
        get(|| async { (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({}))) }),
    );
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, mock).await.unwrap() });

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let gate = GateRestClient::with_base(http, format!("http://{addr}"));
    let cache = ForexCache::new();

    let res = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "BTCUSD".into(),
            timeframe: "m5".into(),
            lookback_days: None, // Omitted!
            limit: Some(800),
            before_ts: None,
            source: Some("gate".into()),
            bypass_cache: false,
        },
    )
    .await
    .unwrap();

    assert_eq!(
        res.bars.len(),
        800,
        "Expected 800 bars from CandleDb when limit=800 & lookback_days=None, got {} (truncated by 5-day default lookback!)",
        res.bars.len()
    );
}

/// 2. Verify `before_ts` pagination on XAUUSD m1 right at Sunday 21:00Z open still fetches Fri/Thu bars
///    instead of being aborted by 2-day lookback falling inside weekend hard-closed window.
#[tokio::test]
async fn audit_before_ts_pagination_m1_across_weekend() {
    let calls = Arc::new(AtomicUsize::new(0));
    let calls_c = calls.clone();
    // 2026-06-14T21:00:00Z is Sunday 17:00 EDT (just before Sunday 18:00 EDT CME reopen).
    let sun_21z_ms = chrono::DateTime::parse_from_rfc3339("2026-06-14T21:00:00Z")
        .unwrap()
        .timestamp_millis();
    let fri_18z_s = chrono::DateTime::parse_from_rfc3339("2026-06-12T18:00:00Z")
        .unwrap()
        .timestamp();

    let mock = Router::new().route(
        "/tradfi/symbols/{sym}/klines",
        get(move |Query(q): Query<HashMap<String, String>>| {
            let c = calls_c.clone();
            async move {
                c.fetch_add(1, Ordering::SeqCst);
                let begin: i64 = q.get("begin_time").and_then(|s| s.parse().ok()).unwrap_or(0);
                let end: i64 = q.get("end_time").and_then(|s| s.parse().ok()).unwrap_or(0);
                let mut rows = Vec::new();
                // Emit Friday open bars if window reaches Friday
                if begin <= fri_18z_s && end >= fri_18z_s {
                    for i in 0..60 {
                        let t = fri_18z_s - i * 60;
                        rows.push(json!({"t": t, "o": 3200.0, "h": 3201.0, "l": 3199.0, "c": 3200.5, "v": 5.0}));
                    }
                }
                (StatusCode::OK, Json(json!(rows)))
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

    let res = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "XAUUSD".into(),
            timeframe: "m1".into(),
            lookback_days: None,
            limit: Some(500),
            before_ts: Some(sun_21z_ms),
            source: Some("gate".into()),
            bypass_cache: false,
        },
    )
    .await;

    assert!(
        res.is_ok() && !res.as_ref().unwrap().bars.is_empty(),
        "Expected Friday bars when paginating XAUUSD m1 from Sunday 21:00Z, got {:?} (calls={})",
        res.err(),
        calls.load(Ordering::SeqCst)
    );
}

/// 3. Verify `gate_client` stops chunking once `limit` is satisfied / caps chunks,
///    and doesn't blow up if lookback_days=3650 on m1 with limit=500.
#[tokio::test]
async fn audit_gate_chunking_respects_limit_and_partial_errors() {
    let calls = Arc::new(AtomicUsize::new(0));
    let calls_c = calls.clone();
    let mock = Router::new().route(
        "/spot/candlesticks",
        get(move |Query(q): Query<HashMap<String, String>>| {
            let c = calls_c.clone();
            async move {
                let n = c.fetch_add(1, Ordering::SeqCst);
                let from_s: i64 = q["from"].parse().unwrap_or(0);
                let to_s: i64 = q["to"].parse().unwrap_or(0);
                // Suppose oldest chunk (n == 0) is beyond exchange retention -> HTTP 400 or empty,
                // while recent chunks have full 60s bars.
                if n == 0 {
                    return (StatusCode::BAD_REQUEST, Json(json!({"label":"OUT_OF_RANGE"})));
                }
                let mut rows = Vec::new();
                let mut t = from_s;
                while t <= to_s && rows.len() < 900 {
                    rows.push(json!([t.to_string(), "10", "50010", "50020", "50000", "50005"]));
                    t += 60;
                }
                (StatusCode::OK, Json(json!(rows)))
            }
        }),
    );
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, mock).await.unwrap() });

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let gate = GateRestClient::with_base(http, format!("http://{addr}"));

    let to_ms = chrono::Utc::now().timestamp_millis();
    // 5 days of m1 = 7200 bars (~8 chunks), limit = 200
    let from_ms = to_ms - 5 * 86_400_000;
    let res = gate.fetch_klines("BTCUSD", "m1", Some(from_ms), Some(to_ms), 200).await;

    assert!(
        res.is_ok(),
        "Single out-of-range oldest chunk should not discard recent chunks or abort fetch_klines: {:?}",
        res.err()
    );
    assert!(
        calls.load(Ordering::SeqCst) <= 4,
        "Expected backwards/capped chunking to stop once limit=200 satisfied, made {} calls",
        calls.load(Ordering::SeqCst)
    );
}

/// 4. Verify non-top-100 crypto symbols & broker suffix symbols resolve & route properly.
#[test]
fn audit_instruments_non_top100_crypto_and_broker_suffixes() {
    // Non-top-100 crypto must classify as crypto and route to Gate Spot, not Gate TradFi!
    assert!(
        is_crypto_symbol("PEPEUSD"),
        "PEPEUSD should be recognized as crypto, not TradFi"
    );
    assert_eq!(
        canonicalize_gate_symbol("PEPEUSD"),
        Some((GateMarketType::Spot, "PEPE_USDT".to_string())),
        "PEPEUSD must route to Gate Spot PEPE_USDT, not TradFi"
    );

    // Broker suffixes without dot (XAUUSDRAW / XAUUSDPRO / XAUUSDECN) should resolve to XAUUSD
    assert_eq!(resolve_symbol("XAUUSDRAW").as_deref(), Some("XAUUSD"));
    assert_eq!(resolve_symbol("XAUUSDPRO").as_deref(), Some("XAUUSD"));
    assert_eq!(resolve_symbol("EURUSDECN").as_deref(), Some("EURUSD"));

    // Gate spot pair format SUI_USDT before catalog load should resolve to SUIUSD
    assert_eq!(resolve_symbol("SUI_USDT").as_deref(), Some("SUIUSD"));
}

/// 5. Verify resampled timeframe (`h2`) drops partial leading bucket if base `h1` starts mid-bucket.
#[tokio::test]
async fn audit_resampled_h2_drops_partial_leading_bucket() {
    // 2026-06-11 00:00:00Z..06:00:00Z for BTCUSD (H2 buckets are 00:00, 02:00, 04:00)
    // Start base h1 bars at 01:00:00Z (mid-bucket of 00:00Z H2!)
    let t_01z = chrono::DateTime::parse_from_rfc3339("2026-06-11T01:00:00Z")
        .unwrap()
        .timestamp();
    let mock = Router::new().route(
        "/spot/candlesticks",
        get(move || async move {
            let rows = vec![
                json!([t_01z.to_string(), "10", "50100", "50200", "50000", "50050"]),
                json!([(t_01z + 3600).to_string(), "10", "50200", "50300", "50100", "50100"]),
                json!([(t_01z + 7200).to_string(), "10", "50300", "50400", "50200", "50200"]),
                json!([(t_01z + 10800).to_string(), "10", "50400", "50500", "50300", "50300"]),
                json!([(t_01z + 14400).to_string(), "10", "50500", "50600", "50400", "50400"]),
            ];
            (StatusCode::OK, Json(json!(rows)))
        }),
    );
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, mock).await.unwrap() });

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let gate = GateRestClient::with_base(http, format!("http://{addr}"));
    let cache = ForexCache::new();
    let candle_db = CandleDb::open_in_memory().unwrap();

    let res = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "BTCUSD".into(),
            timeframe: "h2".into(),
            lookback_days: Some(2),
            limit: Some(50),
            before_ts: None,
            source: Some("gate".into()),
            bypass_cache: true,
        },
    )
    .await
    .unwrap();

    let first_ts_s = res.bars[0].timestamp / 1000;
    assert_eq!(
        first_ts_s,
        t_01z + 3600,
        "Partial leading H2 bucket (00:00Z built from only 01:00Z bar) should be dropped!"
    );
}

/// 6. Verify `/api/desk/series`, `/api/desk/watchlist`, and `/api/desk/symbols` honor saved prefs & query aliases.
#[tokio::test]
async fn audit_desk_routes_respect_prefs_and_query_aliases() {
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();

    let now = chrono::Utc::now().timestamp_millis();
    let step = 3_600_000_i64;
    let bars: Vec<CandleBar> = (0..120)
        .map(|i| CandleBar {
            timestamp: ((now - (120 - i) * step) / step) * step,
            open: 90000.0 + i as f64,
            high: 90010.0 + i as f64,
            low: 89990.0 + i as f64,
            close: 90005.0 + i as f64,
            volume: 10.0,
        })
        .collect();
    candle_db.save_candles_batch("BTCUSD", "h1", &bars, now).unwrap();

    // Save custom watchlist & dataSource prefs in MainDb (as /api/desk/prefs does)
    main_db
        .kv_set(
            "desk:watchlist:symbols",
            r#"{"symbols":["BTCUSD"],"updatedAt":"2026-12-13T00:00:00.000Z"}"#,
            "2026-12-13T00:00:00.000Z",
        )
        .unwrap();
    main_db
        .kv_set(
            "desk:dataSource",
            r#"{"dataSource":"propr","updatedAt":"2026-12-13T00:00:00.000Z"}"#,
            "2026-12-13T00:00:00.000Z",
        )
        .unwrap();

    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp));
    let app = build_router(state);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // A) `/api/desk/series?before=...` alias must paginate strictly before that timestamp
    let cutoff_ts = bars[60].timestamp;
    let series_resp = client
        .get(format!(
            "http://{addr}/api/desk/series?symbol=BTCUSD&tf=h1&before={cutoff_ts}&limit=40"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(series_resp.status(), StatusCode::OK);
    let series_json: serde_json::Value = series_resp.json().await.unwrap();
    let last_bar_ts = series_json["candle"]["data"]
        .as_array()
        .unwrap()
        .last()
        .unwrap()["timestamp"]
        .as_i64()
        .unwrap();
    assert!(
        last_bar_ts < cutoff_ts,
        "`before` query param was ignored! last_bar_ts={last_bar_ts} >= cutoff_ts={cutoff_ts}"
    );

    // B) `/api/desk/watchlist` without `symbols=` must read saved `desk:watchlist:symbols` (["BTCUSD"]),
    //    not hardcoded 8-symbol DEFAULT_WATCHLIST, and set Cache-Control: no-store
    let wl_resp = client
        .get(format!("http://{addr}/api/desk/watchlist?tf=h1"))
        .send()
        .await
        .unwrap();
    let wl_cc = wl_resp
        .headers()
        .get(header::CACHE_CONTROL)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();
    let wl_json: serde_json::Value = wl_resp.json().await.unwrap();
    let wl_items = wl_json["items"].as_array().unwrap();
    assert_eq!(
        wl_items.len(),
        1,
        "Watchlist ignored saved prefs! Expected 1 item (BTCUSD), got {}",
        wl_items.len()
    );
    assert!(
        wl_cc.contains("no-store"),
        "Watchlist Cache-Control should be no-store, got: {wl_cc}"
    );

    // C) `/api/desk/symbols` without `source=` must respect saved `desk:dataSource` ("propr"), not hardcode "gate"
    let sym_resp = client
        .get(format!("http://{addr}/api/desk/symbols"))
        .send()
        .await
        .unwrap();
    let sym_json: serde_json::Value = sym_resp.json().await.unwrap();
    assert_eq!(
        sym_json["source"].as_str(),
        Some("propr"),
        "/api/desk/symbols without ?source= ignored saved desk:dataSource='propr', got {:?}",
        sym_json["source"]
    );
}

/// 7b. Even with pure JSON MCP responses, `fetch_mt5_klines` fails broker symbol resolution & maps `h2` -> `M30`!
#[tokio::test]
async fn audit_mt5_klines_json_broker_symbol_and_period() {
    let seen_calls = Arc::new(parking_lot::Mutex::new(Vec::<(String, String)>::new()));
    let seen_c = seen_calls.clone();

    let mock_mcp = Router::new().route(
        "/mcp",
        post(move |Json(body): Json<serde_json::Value>| {
            let seen = seen_c.clone();
            async move {
                let method = body["method"].as_str().unwrap_or("");
                if method == "initialize" {
                    return (
                        StatusCode::OK,
                        [(header::HeaderName::from_static("mcp-session-id"), "sid-2")],
                        Json(json!({"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18"}})),
                    )
                        .into_response();
                }
                if method == "notifications/initialized" {
                    return (StatusCode::ACCEPTED, "").into_response();
                }
                let tool = body["params"]["name"].as_str().unwrap_or("");
                let args = &body["params"]["arguments"];
                if tool == "get_marketwatch_symbols" {
                    return Json(json!({
                        "jsonrpc": "2.0",
                        "id": 2,
                        "result": {
                            "content": [{
                                "type": "text",
                                "text": serde_json::to_string(&json!([
                                    {"symbol": "XAUUSDm", "bid": 3250.5, "ask": 3251.0}
                                ])).unwrap()
                            }]
                        }
                    }))
                    .into_response();
                }
                if tool == "get_chart_history" {
                    let sym = args["symbol"].as_str().unwrap_or("").to_string();
                    let period = args["period"].as_str().unwrap_or("").to_string();
                    seen.lock().push((sym.clone(), period));
                    if sym != "XAUUSDm" {
                        return Json(json!({"jsonrpc":"2.0","id":2,"result":{"isError":true,"content":[{"type":"text","text":"Unknown symbol"}]}})).into_response();
                    }
                    return Json(json!({
                        "jsonrpc": "2.0",
                        "id": 2,
                        "result": {
                            "content": [{
                                "type": "text",
                                "text": serde_json::to_string(&json!([
                                    {"time": "2026-06-11 15:00:00", "open": 3250, "high": 3255, "low": 3248, "close": 3252, "tick_volume": 100}
                                ])).unwrap()
                            }]
                        }
                    })).into_response();
                }
                Json(json!({})).into_response()
            }
        }),
    );

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, mock_mcp).await.unwrap() });

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let mcp = Mt5McpClient::new(http);
    let ep = format!("http://{addr}/mcp");

    let bars = mcp
        .fetch_mt5_klines(&ep, "", "XAUUSD", "h2", 1_781_100_000_000, 1_781_200_000_000, 50)
        .await;
    let recorded = seen_calls.lock().clone();
    assert!(
        recorded.iter().any(|(s, _)| s == "XAUUSDm"),
        "fetch_mt5_klines sent {:?} instead of resolving XAUUSDm",
        recorded
    );
    assert!(
        recorded.iter().all(|(_, p)| p == "H2"),
        "fetch_mt5_klines mapped h2 to {:?} instead of H2",
        recorded
    );
    assert!(!bars.is_empty(), "fetch_mt5_klines returned 0 bars");
}

/// 7. Verify MT5 MCP client handles broker symbol resolution, H2 period, SSE responses, and server offset.
#[tokio::test]
async fn audit_mt5_mcp_broker_symbol_sse_period_and_timezone() {
    let seen_symbols = Arc::new(parking_lot::Mutex::new(Vec::<(String, String)>::new()));
    let seen_c = seen_symbols.clone();

    let mock_mcp = Router::new().route(
        "/mcp",
        post(move |headers: HeaderMap, Json(body): Json<serde_json::Value>| {
            let seen = seen_c.clone();
            async move {
                let method = body["method"].as_str().unwrap_or("");
                if method == "initialize" {
                    return (
                        StatusCode::OK,
                        [
                            (header::CONTENT_TYPE, "application/json"),
                            (header::HeaderName::from_static("mcp-session-id"), "sid-1"),
                        ],
                        Json(json!({"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18"}})),
                    )
                        .into_response();
                }
                if method == "notifications/initialized" {
                    return (StatusCode::ACCEPTED, "").into_response();
                }
                let tool = body["params"]["name"].as_str().unwrap_or("");
                let args = &body["params"]["arguments"];
                if tool == "get_marketwatch_symbols" {
                    // Return Streamable HTTP SSE format (standard MCP transport) with XAUUSDm broker suffix
                    let sse = format!(
                        "event: message\ndata: {}\n\n",
                        json!({
                            "jsonrpc": "2.0",
                            "id": 2,
                            "result": {
                                "content": [{
                                    "type": "text",
                                    "text": serde_json::to_string(&json!([
                                        {"symbol": "XAUUSDm", "bid": 3250.5, "ask": 3251.0}
                                    ])).unwrap()
                                }]
                            }
                        })
                    );
                    return (
                        StatusCode::OK,
                        [(header::CONTENT_TYPE, "text/event-stream")],
                        sse,
                    )
                        .into_response();
                }
                if tool == "get_chart_history" {
                    let sym = args["symbol"].as_str().unwrap_or("").to_string();
                    let period = args["period"].as_str().unwrap_or("").to_string();
                    seen.lock().push((sym.clone(), period.clone()));
                    if sym != "XAUUSDm" {
                        return (
                            StatusCode::OK,
                            Json(json!({"jsonrpc":"2.0","id":2,"result":{"isError":true,"content":[{"type":"text","text":"Unknown symbol"}]}})),
                        )
                            .into_response();
                    }
                    return (
                        StatusCode::OK,
                        Json(json!({
                            "jsonrpc": "2.0",
                            "id": 2,
                            "result": {
                                "content": [{
                                    "type": "text",
                                    "text": serde_json::to_string(&json!([
                                        {"time": "2026-06-11 15:00:00", "open": 3250, "high": 3255, "low": 3248, "close": 3252, "tick_volume": 100}
                                    ])).unwrap()
                                }]
                            }
                        })),
                    )
                        .into_response();
                }
                let _ = headers;
                (StatusCode::OK, Json(json!({}))).into_response()
            }
        }),
    );

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, mock_mcp).await.unwrap() });

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let mcp = Mt5McpClient::new(http);
    let ep = format!("http://{addr}/mcp");

    // A) Streamable HTTP SSE response must be parsed instead of returning empty
    let mw = mcp.get_marketwatch_symbols(&ep, "").await;
    assert!(
        !mw.is_empty(),
        "Mt5McpClient failed to parse text/event-stream MCP response!"
    );

    // B) fetch_mt5_klines for XAUUSD + h2 must resolve broker symbol XAUUSDm and use H2 (not M30!)
    let bars = mcp
        .fetch_mt5_klines(&ep, "", "XAUUSD", "h2", 1_781_100_000_000, 1_781_200_000_000, 50)
        .await;
    let recorded = seen_symbols.lock().clone();
    assert!(
        recorded.iter().any(|(s, _)| s == "XAUUSDm"),
        "fetch_mt5_klines did not resolve broker symbol XAUUSDm; sent {:?}",
        recorded
    );
    assert!(
        recorded.iter().all(|(_, p)| p == "H2"),
        "fetch_mt5_klines mapped h2 to wrong MT5 period {:?}",
        recorded
    );
    assert!(!bars.is_empty(), "fetch_mt5_klines returned 0 bars");
}

/// 8. Verify `scan_propr_symbols` does not leak non-whitelisted assets when universe config fails/403s
///    (and respects presets/whitelist).
#[tokio::test]
async fn audit_propr_catalog_fails_closed_when_whitelist_unavailable() {
    let mock = Router::new()
        .route(
            "/__hl_info",
            post(|Json(body): Json<serde_json::Value>| async move {
                if body.get("dex").and_then(|v| v.as_str()) == Some("xyz") {
                    Json(json!({
                        "universe": [
                            {"name": "xyz:GOLD"},
                            {"name": "xyz:EUR"} // blacklisted on Propr!
                        ]
                    }))
                } else {
                    Json(json!({"universe": [{"name": "BTC"}]}))
                }
            }),
        )
        .route(
            "/__universe/config",
            get(|| async { (StatusCode::FORBIDDEN, "<html>Cloudflare 403 Forbidden</html>") }),
        );

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, mock).await.unwrap() });

    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(
        MainDb::open_in_memory(&drizzle).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        tmp.clone(),
        tmp.clone(),
        tmp,
    );
    state.propr_api_base_override = Some(format!("http://{addr}"));

    let catalog = get_source_symbol_catalog(&state, "propr", true).await;
    let has_blacklisted_eur = catalog.symbols.iter().any(|s| s.symbol == "EURUSD");
    // NOTE: TS source-catalog falls back or keeps preset list; check if Rust silently exposed xyz:EUR
    assert!(
        !has_blacklisted_eur,
        "scan_propr_symbols leaked blacklisted xyz:EUR (EURUSD) when /api/universe/config returned 403!"
    );
}

/// 9. Verify MarketFeedHub fails over from MT5 to Gate even when mt5_worker.is_connected() is true
///    if the requested symbol is missing from MarketWatch.
#[tokio::test]
async fn audit_feed_hub_mt5_missing_symbol_fails_over_to_gate() {
    use charterm_server::market::aggregator::CandleSource;
    use charterm_server::market::feed_hub::{MarketFeedHub, PreferredDataSource};
    use charterm_server::mt5::types::Mt5McpConfig;
    use charterm_server::mt5::worker::Mt5BackgroundWorker;
    use charterm_server::propr::ws_hub::ProprWsHub;
    use std::time::Duration;

    let mock_mcp = Router::new().route(
        "/mcp",
        post(|Json(body): Json<serde_json::Value>| async move {
            let method = body["method"].as_str().unwrap_or("");
            if method == "initialize" {
                return (
                    StatusCode::OK,
                    [(header::HeaderName::from_static("mcp-session-id"), "sid-fh")],
                    Json(json!({"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18"}})),
                )
                    .into_response();
            }
            if method == "notifications/initialized" {
                return (StatusCode::ACCEPTED, "").into_response();
            }
            let tool = body["params"]["name"].as_str().unwrap_or("");
            let text = match tool {
                "get_trading_account_info" => {
                    r#"{"account":{"login":1001,"broker":"Exness","balance":10000,"equity":10000,"margin":0,"margin_free":10000,"profit":0,"leverage":400,"type":"demo"}}"#
                }
                "get_trading_open_positions" => r#"{"positions":[]}"#,
                "get_trading_history_positions" => r#"{"positions":[]}"#,
                "get_marketwatch_symbols" => "[]", // Symbol missing!
                _ => "[]",
            };
            Json(json!({"jsonrpc":"2.0","id":2,"result":{"content":[{"type":"text","text":text}]}}))
                .into_response()
        }),
    );
    let mcp_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let mcp_addr = mcp_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(mcp_listener, mock_mcp).await.unwrap() });

    let mock_gate = Router::new().route(
        "/spot/tickers",
        get(|| async { Json(json!([{"currency_pair": "BTC_USDT", "last": "91234.5"}])) }),
    );
    let gate_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let gate_addr = gate_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(gate_listener, mock_gate).await.unwrap() });

    let dir = std::env::temp_dir().join(format!("charterm_fh_failover_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let worker = Arc::new(Mt5BackgroundWorker::new(dir.clone(), http.clone()));
    worker
        .config_store()
        .save(Mt5McpConfig {
            endpoint: format!("http://{mcp_addr}/mcp"),
            api_key: String::new(),
            enabled: true,
            leverage: Some(400),
            mt_market_data_key: None,
            port_keys: HashMap::new(),
            telegram_config: None,
        })
        .unwrap();
    assert!(worker.poll_once().await, "MT5 worker should be connected");
    assert!(worker.is_connected());

    let hub = MarketFeedHub::with_gate_endpoints(
        worker,
        http,
        Arc::new(ProprWsHub::new()),
        format!("http://{gate_addr}"),
        "ws://127.0.0.1:1/ws".to_string(),
        "ws://127.0.0.1:1/ws".to_string(),
    );

    let mut sub = hub.subscribe("BTCUSD", "m1", Some(PreferredDataSource::Mt5));
    let candle = tokio::time::timeout(Duration::from_secs(6), sub.rx.recv())
        .await
        .expect("MT5 missing symbol must fail over to Gate within 6s instead of looping forever")
        .unwrap();
    assert_eq!(candle.source, CandleSource::Gate);
    assert!((candle.close - 91234.5).abs() < 1e-6);

    drop(sub);
    let _ = std::fs::remove_dir_all(&dir);
}

/// 10. Verify MarketFeedHub uses shared ProprWsHub and resolves alias in get_subscriber_count.
#[tokio::test]
async fn audit_feed_hub_propr_uses_shared_propr_ws_hub_and_alias_count() {
    use charterm_server::market::aggregator::CandleSource;
    use charterm_server::market::feed_hub::{MarketFeedHub, PreferredDataSource};
    use charterm_server::mt5::worker::Mt5BackgroundWorker;
    use charterm_server::propr::ws_hub::ProprWsHub;
    use std::time::Duration;

    let dir = std::env::temp_dir().join(format!("charterm_fh_propr_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let worker = Arc::new(Mt5BackgroundWorker::new(dir.clone(), http.clone()));
    let propr_ws = Arc::new(ProprWsHub::new());
    let hub = MarketFeedHub::with_propr_ws(worker, http, propr_ws.clone());

    let mut sub = hub.subscribe("GOLD", "m1", Some(PreferredDataSource::Propr));
    assert_eq!(hub.get_subscriber_count("GOLD"), 1);
    assert_eq!(hub.get_subscriber_count("XAUUSD"), 1);

    // Note: if today is Sat/Sun, ProprWs still passes hard-closed check; on weekdays it also passes.
    propr_ws.ingest_raw_message(
        r#"{"type":"mark.updated","data":{"marks":{"hyperliquid":{"xyz:GOLD":"3315.25"}}}}"#,
    );

    let candle = tokio::time::timeout(Duration::from_secs(2), sub.rx.recv())
        .await
        .expect("MarketFeedHub must receive mark.updated from shared ProprWsHub")
        .unwrap();
    assert_eq!(candle.symbol, "XAUUSD");
    assert_eq!(candle.source, CandleSource::ProprWs);
    assert!((candle.close - 3315.25).abs() < 1e-6);

    drop(sub);
    let _ = std::fs::remove_dir_all(&dir);
}

/// 11. Verify `/api/desk/correlation` isolates cache keys by source and falls back to `desk:dataSource`.
#[tokio::test]
async fn audit_desk_correlation_cache_key_isolates_source() {
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now = chrono::Utc::now().timestamp_millis();
    for (sym, base) in [("BTCUSD", 90000.0), ("ETHUSD", 3000.0)] {
        let bars: Vec<CandleBar> = (0..100)
            .map(|i| CandleBar {
                timestamp: now - (100 - i) * 3_600_000,
                open: base + i as f64,
                high: base + i as f64 + 5.0,
                low: base + i as f64 - 5.0,
                close: base + i as f64 + 1.0,
                volume: 10.0,
            })
            .collect();
        candle_db.save_candles_batch(sym, "h1", &bars, now).unwrap();
    }
    main_db
        .kv_set(
            "desk:dataSource",
            r#"{"dataSource":"mt5","updatedAt":"2026-12-13T00:00:00.000Z"}"#,
            "2026-12-13T00:00:00.000Z",
        )
        .unwrap();

    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp));
    let state_ref = state.clone();
    let app = build_router(state);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let r1 = client
        .get(format!("http://{addr}/api/desk/correlation?symbols=BTCUSD,ETHUSD&tf=h1"))
        .send()
        .await
        .unwrap();
    assert_eq!(r1.status(), StatusCode::OK);

    let r2 = client
        .get(format!("http://{addr}/api/desk/correlation?symbols=BTCUSD,ETHUSD&tf=h1&source=gate"))
        .send()
        .await
        .unwrap();
    assert_eq!(r2.status(), StatusCode::OK);

    let keys = state_ref.forex_cache.stats().keys;
    assert!(
        keys.iter().any(|k| k.ends_with(":mt5")),
        "Expected saved desk:dataSource='mt5' in correlation cache key, got {:?}",
        keys
    );
    assert!(
        keys.iter().any(|k| k.ends_with(":gate")),
        "Expected explicit source=gate in correlation cache key, got {:?}",
        keys
    );
}
