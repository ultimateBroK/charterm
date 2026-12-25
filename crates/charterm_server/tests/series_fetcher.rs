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

#[tokio::test]
async fn refreshes_latest_bars_even_when_sqlite_has_30_plus_bars_and_routes_propr() {
    use axum::routing::post;
    use charterm_server::db::candle_db::CandleBar;
    use charterm_server::db::main_db::MainDb;
    use charterm_server::market::catalog::{parse_gate_spot_tickers, parse_gate_tradfi_symbols};
    use charterm_server::market::instruments::{
        canonicalize_gate_symbol, register_dynamic_instruments, DynamicInstrumentMeta, GateMarketType,
    };
    use charterm_server::market::series_fetcher::fetch_forex_series_for_state;
    use charterm_server::state::AppState;

    // 1. Catalog parsing & dynamic Gate Spot routing for non-hardcoded crypto (e.g. SUIUSD)
    let tradfi = parse_gate_tradfi_symbols(&[
        json!({"symbol": "XAUUSD", "category_id": 1, "price_precision": 2, "is_base": true}),
        json!({"symbol": "XAUUSD1000", "category_id": 1, "price_precision": 2, "is_base": false}),
        json!({"symbol": "NVDA", "category_id": 2, "price_precision": 2, "is_base": true, "symbol_desc": "NVIDIA Corp."}),
    ]);
    assert_eq!(tradfi.len(), 2);
    let spot = parse_gate_spot_tickers(
        &[
            json!({"currency_pair": "SUI_USDT", "quote_volume": "50000000", "last": "3.45"}),
            json!({"currency_pair": "USDC_USDT", "quote_volume": "90000000", "last": "1.0"}),
            json!({"currency_pair": "BTC3L_USDT", "quote_volume": "80000000", "last": "12.0"}),
        ],
        50,
    );
    assert_eq!(spot.len(), 1);
    assert_eq!(spot[0].symbol, "SUIUSD");
    register_dynamic_instruments(vec![DynamicInstrumentMeta {
        symbol: spot[0].symbol.clone(),
        label: spot[0].label.clone(),
        decimals: spot[0].decimals,
        asset_class: "crypto".into(),
        gate_type: Some("spot".into()),
        gate_symbol: Some("SUI_USDT".into()),
        propr_coin: None,
    }]);
    assert_eq!(
        canonicalize_gate_symbol("SUIUSD"),
        Some((GateMarketType::Spot, "SUI_USDT".to_string()))
    );

    // 2. Stale SQLite (>30 bars, 1h behind on h1) must still fetch fresh bar from Gate
    let candle_db = CandleDb::open_in_memory().unwrap();
    let now_ms = chrono::Utc::now().timestamp_millis();
    let hour_ms = 3_600_000_i64;
    let cur_hour_ms = (now_ms / hour_ms) * hour_ms;
    let seed_bars: Vec<CandleBar> = (1..=45)
        .map(|i| CandleBar {
            timestamp: cur_hour_ms - (46 - i) * hour_ms,
            open: 48000.0,
            high: 48200.0,
            low: 47900.0,
            close: 48100.0,
            volume: 10.0,
        })
        .collect();
    candle_db
        .save_candles_batch("BTCUSD", "h1", &seed_bars, now_ms)
        .unwrap();

    let mock_gate = Router::new().route(
        "/spot/candlesticks",
        get(move || async move {
            let t = cur_hour_ms / 1000;
            (
                axum::http::StatusCode::OK,
                Json(json!([
                    [(t - 3600).to_string(), "10", "48100", "48200", "47900", "48000"],
                    [t.to_string(), "55", "49123.45", "49200", "48050", "48100"]
                ])),
            )
        }),
    );
    let gate_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let gate_addr = gate_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(gate_listener, mock_gate).await.unwrap() });

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let gate = GateRestClient::with_base(http, format!("http://{gate_addr}"));
    let cache = ForexCache::new();
    let refreshed = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "BTCUSD".to_string(),
            timeframe: "h1".to_string(),
            lookback_days: Some(3),
            limit: Some(46),
            before_ts: None,
            source: Some("gate".to_string()),
            bypass_cache: false,
        },
    )
    .await
    .unwrap();
    assert_eq!(refreshed.source, "gate");
    assert!((refreshed.bars.last().unwrap().close - 49123.45).abs() < 1e-6);

    // 3. Explicit source="propr" routes to Hyperliquid candleSnapshot & live mark
    let mock_hl = Router::new().route(
        "/__hl_info",
        post(move |Json(body): Json<serde_json::Value>| async move {
            if body["type"] == "candleSnapshot" {
                let ts = cur_hour_ms;
                return Json(json!([
                    {"t": ts - hour_ms, "o": "3700", "h": "3710", "l": "3695", "c": "3705", "v": "12"},
                    {"t": ts, "o": "3705", "h": "3712", "l": "3702", "c": "3710", "v": "8"}
                ]));
            }
            Json(json!({ "xyz:GOLD": "3742.5" }))
        }),
    );
    let hl_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let hl_addr = hl_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(hl_listener, mock_hl).await.unwrap() });

    let drizzle = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(
        MainDb::open_in_memory(&drizzle).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        tmp.clone(),
        tmp.clone(),
        tmp,
    );
    state.propr_api_base_override = Some(format!("http://{hl_addr}"));
    let propr_series = fetch_forex_series_for_state(
        &state,
        FetchSeriesParams {
            symbol: "XAUUSD".to_string(),
            timeframe: "h1".to_string(),
            lookback_days: Some(2),
            limit: Some(50),
            before_ts: None,
            source: Some("propr".to_string()),
            bypass_cache: false,
        },
    )
    .await
    .unwrap();
    assert_eq!(propr_series.source, "propr");
    assert!((propr_series.bars.last().unwrap().close - 3742.5).abs() < 1e-6);

    // 4. Propr historical pagination reads cached 'propr' bars from CandleDb without mixing 'gate'
    // Use 24/7 BTCUSD so test runs deterministically regardless of weekend FX/Gold close.
    let old_ts = cur_hour_ms - 10 * hour_ms;
    let propr_hist: Vec<CandleBar> = (0..5)
        .map(|i| CandleBar {
            timestamp: old_ts + i * hour_ms,
            open: 88650.0 + i as f64,
            high: 88655.0 + i as f64,
            low: 88648.0 + i as f64,
            close: 88652.0 + i as f64,
            volume: 20.0,
        })
        .collect();
    state
        .candle_db
        .save_candles_batch_for_source("BTCUSD", "h1", "propr", &propr_hist, now_ms)
        .unwrap();
    // Write different prices at identical timestamps under 'gate'
    let gate_hist: Vec<CandleBar> = (0..5)
        .map(|i| CandleBar {
            timestamp: old_ts + i * hour_ms,
            open: 3100.0,
            high: 3105.0,
            low: 3095.0,
            close: 3102.0,
            volume: 10.0,
        })
        .collect();
    state
        .candle_db
        .save_candles_batch_for_source("BTCUSD", "h1", "gate", &gate_hist, now_ms)
        .unwrap();

    let propr_older = fetch_forex_series_for_state(
        &state,
        FetchSeriesParams {
            symbol: "BTCUSD".to_string(),
            timeframe: "h1".to_string(),
            lookback_days: None,
            limit: Some(5),
            before_ts: Some(old_ts + 5 * hour_ms),
            source: Some("propr".to_string()),
            bypass_cache: true,
        },
    )
    .await
    .unwrap();
    assert_eq!(propr_older.source, "propr");
    assert_eq!(propr_older.bars.len(), 5);
    assert!(propr_older.bars.iter().any(|b| b.timestamp == old_ts && (b.close - 88652.0).abs() < 1e-6));
    assert!(!propr_older.bars.iter().any(|b| (b.close - 3102.0).abs() < 1e-6));
}

#[tokio::test]
async fn backfills_internal_m1_gate_gaps_even_when_sqlite_reaches_limit() {
    use charterm_server::db::candle_db::CandleBar;
    use charterm_server::market::series_fetcher::find_open_market_gaps;

    let candle_db = CandleDb::open_in_memory().unwrap();
    // Use 24/7 BTCUSD m1 so the test is immune to weekend TradFi closes.
    let now_ms = chrono::Utc::now().timestamp_millis();
    let min_ms = 60_000_i64;
    let cur_min_ms = (now_ms / min_ms) * min_ms;

    // Seed 50 older bars [-120m .. -71m], leaving an open-market gap [-70m .. -21m],
    // plus 20 recent bars [-20m .. -1m]. Total in DB = 70, and we request limit = 60.
    // Previously `bars.len() == limit` skipped history fetching and left the 50m hole permanently!
    let mut seed = Vec::new();
    for i in (71..=120).rev() {
        let ts = cur_min_ms - i * min_ms;
        seed.push(CandleBar {
            timestamp: ts,
            open: 90000.0,
            high: 90020.0,
            low: 89990.0,
            close: 90010.0,
            volume: 5.0,
        });
    }
    for i in (1..=20).rev() {
        let ts = cur_min_ms - i * min_ms;
        seed.push(CandleBar {
            timestamp: ts,
            open: 90050.0,
            high: 90070.0,
            low: 90040.0,
            close: 90060.0,
            volume: 6.0,
        });
    }
    candle_db
        .save_candles_batch("BTCUSD", "m1", &seed, now_ms)
        .unwrap();

    // Also verify CME daily break (e.g. XAUUSD 2026-12-14 21:59Z -> 23:00Z, 17:00-18:00 NY) is NOT flagged as a gap.
    let cme_before = 1_797_285_540_000_i64; // 2026-12-14 21:59:00Z
    let cme_after = 1_797_289_200_000_i64; // 2026-12-14 23:00:00Z
    let cme_pair = [
        CandleBar { timestamp: cme_before, open: 3660.0, high: 3661.0, low: 3659.0, close: 3660.5, volume: 1.0 },
        CandleBar { timestamp: cme_after, open: 3660.5, high: 3662.0, low: 3660.0, close: 3661.5, volume: 1.0 },
    ];
    assert!(find_open_market_gaps("XAUUSD", "m1", &cme_pair, min_ms).is_empty());

    let range_calls = Arc::new(AtomicUsize::new(0));
    let range_calls_clone = range_calls.clone();
    let mock_gate = Router::new().route(
        "/spot/candlesticks",
        get(move |Query(q): Query<HashMap<String, String>>| {
            let calls = range_calls_clone.clone();
            async move {
                if let (Some(f_str), Some(t_str)) = (q.get("from"), q.get("to")) {
                    calls.fetch_add(1, Ordering::SeqCst);
                    let f: i64 = f_str.parse().unwrap_or(0);
                    let t: i64 = t_str.parse().unwrap_or(0);
                    let mut rows = Vec::new();
                    let mut cursor = (f / 60) * 60;
                    while cursor <= t {
                        rows.push(json!([cursor.to_string(), "10", "90030", "90040", "90020", "90025"]));
                        cursor += 60;
                    }
                    return (axum::http::StatusCode::OK, Json(json!(rows)));
                }
                // Live head request (limit only): return latest 5 minutes [-4m .. 0m]
                let cur_s = cur_min_ms / 1000;
                let rows: Vec<_> = (0..=4)
                    .rev()
                    .map(|i| {
                        let ts = cur_s - i * 60;
                        json!([ts.to_string(), "12", "90080", "90090", "90070", "90075"])
                    })
                    .collect();
                (axum::http::StatusCode::OK, Json(json!(rows)))
            }
        }),
    );

    let gate_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let gate_addr = gate_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(gate_listener, mock_gate).await.unwrap() });

    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let gate = GateRestClient::with_base(http, format!("http://{gate_addr}"));
    let cache = ForexCache::new();

    let res = fetch_forex_series(
        &cache,
        &candle_db,
        &gate,
        FetchSeriesParams {
            symbol: "BTCUSD".to_string(),
            timeframe: "m1".to_string(),
            lookback_days: Some(1),
            limit: Some(60),
            before_ts: None,
            source: Some("gate".to_string()),
            bypass_cache: false,
        },
    )
    .await
    .unwrap();

    assert!(range_calls.load(Ordering::SeqCst) >= 1, "must backfill internal gap via range request");
    assert_eq!(res.bars.len(), 60);
    for w in res.bars.windows(2) {
        assert_eq!(w[1].timestamp - w[0].timestamp, min_ms, "m1 series must have zero gaps after backfill");
    }
}

#[tokio::test]
async fn gate_shares_only_identical_in_flight_windows() {
    let calls = Arc::new(AtomicUsize::new(0));
    let count = calls.clone();
    let mock = Router::new().route(
        "/tradfi/symbols/{sym}/klines",
        get(move || {
            count.fetch_add(1, Ordering::SeqCst);
            async { Json(json!([])) }
        }),
    );
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, mock).await.unwrap() });
    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let gate = GateRestClient::with_base(http, format!("http://{addr}"));
    let head = || gate.fetch_klines("XAUUSD", "h1", None, None, 450);
    let (a, b, daily) = tokio::join!(
        head(), head(), gate.fetch_klines("XAUUSD", "d1", None, None, 450)
    );
    a.unwrap();
    b.unwrap();
    daily.unwrap();
    assert_eq!(calls.load(Ordering::SeqCst), 2);
    head().await.unwrap();
    assert_eq!(calls.load(Ordering::SeqCst), 3);
}
