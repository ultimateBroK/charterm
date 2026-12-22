use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::json;
use std::path::Path;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn mt5_trade_chart_supports_json_svg_png_and_skips_counterfactual_on_synthetic() {
    let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle_dir).expect("main_db");
    let candle_db = CandleDb::open_in_memory().expect("candle_db");

    // Seed real M30 bars on Fri 2026-12-11 (open market) covering XAUUSD ticket 9911
    let t0 = 1_796_990_400_000_i64; // Fri 2026-12-11T12:00:00Z
    let mut seed_bars = Vec::new();
    for i in 0..45 {
        let px = 2645.0 + (i as f64) * 0.4;
        seed_bars.push(CandleBar {
            timestamp: t0 + (i as i64) * 1_800_000,
            open: px,
            high: px + 3.0,
            low: px - 2.0,
            close: px + 0.5,
            volume: 100.0,
        });
    }
    let write_now = t0 + 50 * 1_800_000;
    candle_db
        .save_candles_batch("XAUUSD", "m30", &seed_bars, write_now)
        .expect("seed m30 bars");

    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    // Disable upstream Gate HTTP so synthetic symbol has no real bars
    state.gate_rest = charterm_server::market::gate_client::GateRestClient::with_base(
        reqwest::Client::new(),
        "http://127.0.0.1:1".into(),
    );
    let state = Arc::new(state);
    let app = build_router(Arc::clone(&state));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // 1. Exotic synthetic symbol must return barSource="synthetic", counterfactual=null, zero kv writes
    let synth_res: serde_json::Value = client
        .post(format!("http://{addr}/api/mt5/trade-chart"))
        .json(&json!({
            "symbol": "XYZSYNTH",
            "ticket": 4401,
            "type": "BUY",
            "openPrice": 120.5,
            "closePrice": 122.0,
            "sl": 118.0,
            "tp": 125.0,
            "openTime": "2026-12-11T15:00:00Z",
            "closeTime": "2026-12-11T16:30:00Z"
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(synth_res["success"], true);
    assert_eq!(synth_res["barSource"], "synthetic");
    assert!(synth_res["counterfactual"].is_null());
    assert!(state.main_db.kv_get("shadow:counterfactuals:v2").unwrap().is_none());

    // 2. format=svg
    let svg_resp = client
        .get(format!(
            "http://{addr}/api/mt5/trade-chart?symbol=XYZSYNTH&openPrice=120.5&sl=118&tp=125&format=svg"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(svg_resp.status(), reqwest::StatusCode::OK);
    assert!(svg_resp.headers()["content-type"].to_str().unwrap().contains("image/svg+xml"));
    let svg_body = svg_resp.text().await.unwrap();
    assert!(svg_body.contains("viewBox=\"0 0 1600 900\""));

    // 3. format=png -> valid 1600x900 RGBA PNG
    let png_resp = client
        .get(format!(
            "http://{addr}/api/mt5/trade-chart?symbol=XYZSYNTH&openPrice=120.5&sl=118&tp=125&format=png"
        ))
        .send()
        .await
        .unwrap();
    assert_eq!(png_resp.status(), reqwest::StatusCode::OK);
    assert_eq!(png_resp.headers()["content-type"], "image/png");
    let png_bytes = png_resp.bytes().await.unwrap();
    assert_eq!(&png_bytes[0..8], b"\x89PNG\r\n\x1a\n");
    assert_eq!(&png_bytes[16..24], &[0, 0, 6, 64, 0, 0, 3, 132]); // 1600 x 900

    // 4. Real CandleDb M30 bars evaluate market counterfactual & cache it into kv
    let real_open_iso = chrono::DateTime::from_timestamp_millis(t0 + 15 * 1_800_000)
        .unwrap()
        .to_rfc3339();
    let real_close_iso = chrono::DateTime::from_timestamp_millis(t0 + 22 * 1_800_000)
        .unwrap()
        .to_rfc3339();
    let real_res: serde_json::Value = client
        .post(format!("http://{addr}/api/mt5/trade-chart"))
        .json(&json!({
            "symbol": "XAUUSD",
            "ticket": 9911,
            "type": "BUY",
            "volume": 0.1,
            "openPrice": 2651.0,
            "closePrice": 2653.8,
            "sl": 2642.0,
            "tp": 2660.0,
            "profit": 28.0,
            "openTime": real_open_iso,
            "closeTime": real_close_iso
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(real_res["success"], true);
    assert_eq!(real_res["barSource"], "gate");
    assert_eq!(real_res["fallbackUsed"], true);
    assert!(!real_res["fallbackReason"].is_null());
    assert!(!real_res["counterfactual"].is_null());
    assert_eq!(real_res["counterfactual"]["dataSource"], "gate");
    assert_eq!(real_res["counterfactual"]["fallbackUsed"], true);
    let cached = state.main_db.kv_get("shadow:counterfactuals:v2").unwrap();
    assert!(cached.unwrap_or_default().contains("9911"));

    // 5. Historical Gate range lookup (>35 days ago, absent from CandleDb) queries Gate klines for span_from..span_to instead of defaulting to 20d / synthetic
    let old_t0 = 1_791_000_000_000_i64; // >40 days earlier than Dec 2026
    let hist_mock = axum::Router::new().route(
        "/spot/candlesticks",
        axum::routing::get(move |axum::extract::Query(q): axum::extract::Query<std::collections::HashMap<String, String>>| async move {
            let pair = q.get("currency_pair").cloned().unwrap_or_default();
            if pair != "BTC_USDT" {
                return axum::Json(serde_json::json!([]));
            }
            let mut rows = Vec::new();
            for i in 0..45 {
                let ts_sec = (old_t0 / 1000) - 36 * 1800 + (i as i64) * 1800;
                let px = 62000.0 + (i as f64) * 20.0;
                rows.push(serde_json::json!([
                    ts_sec.to_string(),
                    "10",
                    format!("{:.2}", px + 10.0),
                    format!("{:.2}", px + 40.0),
                    format!("{:.2}", px - 20.0),
                    format!("{:.2}", px),
                    "100"
                ]));
            }
            axum::Json(serde_json::Value::Array(rows))
        }),
    );
    let hist_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let hist_addr = hist_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(hist_listener, hist_mock).await.unwrap() });
    let mut st2 = AppState::for_test(
        MainDb::open_in_memory(&drizzle_dir).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        std::env::temp_dir(),
        std::env::temp_dir(),
        std::env::temp_dir(),
    );
    st2.gate_rest = charterm_server::market::gate_client::GateRestClient::with_base(
        reqwest::Client::builder().no_proxy().build().unwrap(),
        format!("http://{hist_addr}"),
    );
    let app2 = build_router(Arc::new(st2));
    let l2 = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr2 = l2.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(l2, app2).await.unwrap() });
    let old_open_iso = chrono::DateTime::from_timestamp_millis(old_t0 + 1_800_000 * 5).unwrap().to_rfc3339();
    let old_close_iso = chrono::DateTime::from_timestamp_millis(old_t0 + 1_800_000 * 9).unwrap().to_rfc3339();
    let hist_res: serde_json::Value = client
        .post(format!("http://{addr2}/api/mt5/trade-chart"))
        .json(&json!({
            "symbol": "BTCUSD",
            "ticket": 9922,
            "type": "BUY",
            "openPrice": 62750.0,
            "closePrice": 62820.0,
            "sl": 62500.0,
            "tp": 63200.0,
            "openTime": old_open_iso,
            "closeTime": old_close_iso
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(hist_res["barSource"], "gate", "historical >35d trade must resolve via historical Gate klines instead of synthetic");
    assert_eq!(hist_res["fallbackUsed"], true);
}

#[tokio::test]
async fn mt5_trade_chart_prefers_mt5_over_higher_volume_propr_or_gate() {
    let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle_dir).expect("main_db");
    let candle_db = CandleDb::open_in_memory().expect("candle_db");

    let t0 = 1_796_990_400_000_i64; // Fri 2026-12-11T12:00:00Z
    let make_bars = |base: f64, vol: f64| -> Vec<CandleBar> {
        (0..30)
            .map(|i| {
                let px = base + (i as f64) * 0.5;
                CandleBar {
                    timestamp: t0 + (i as i64) * 1_800_000,
                    open: px,
                    high: px + 2.0,
                    low: px - 1.5,
                    close: px + 0.25,
                    volume: vol,
                }
            })
            .collect()
    };
    let write_now = t0 + 40 * 1_800_000;
    candle_db
        .save_candles_batch_for_source("XAUUSD", "m30", "mt5", &make_bars(2650.0, 50.0), write_now)
        .unwrap();
    candle_db
        .save_candles_batch_for_source("XAUUSD", "m30", "propr", &make_bars(2900.0, 9999.0), write_now)
        .unwrap();
    candle_db
        .save_candles_batch_for_source("XAUUSD", "m30", "gate", &make_bars(2750.0, 5000.0), write_now)
        .unwrap();

    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp));
    let app = build_router(state);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let open_iso = chrono::DateTime::from_timestamp_millis(t0 + 10 * 1_800_000)
        .unwrap()
        .to_rfc3339();
    let close_iso = chrono::DateTime::from_timestamp_millis(t0 + 14 * 1_800_000)
        .unwrap()
        .to_rfc3339();
    let res: serde_json::Value = client
        .post(format!("http://{addr}/api/mt5/trade-chart"))
        .json(&json!({
            "symbol": "XAUUSD",
            "ticket": 7771,
            "type": "BUY",
            "volume": 0.1,
            "openPrice": 2655.0,
            "closePrice": 2658.0,
            "sl": 2648.0,
            "tp": 2665.0,
            "openTime": open_iso,
            "closeTime": close_iso
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();

    assert_eq!(res["barSource"], "mt5");
    assert_eq!(res["fallbackUsed"], false);
    assert!(res["fallbackReason"].is_null());
    let first_close = res["bars"][0]["close"].as_f64().unwrap();
    assert!(
        (first_close - 2650.25).abs() < 1e-6,
        "expected mt5 close 2650.25, got {first_close}"
    );
}
