use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::market::gate_client::GateRestClient;
use charterm_server::state::AppState;
use serde_json::json;
use std::path::Path;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn desk_orb_scans_syncs_and_guards_cancel_status() {
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();

    // Seed synthetic NY cash open day (Wed 2026-12-09 12:00Z..19:00Z = 07:00..14:00 EST) with an OR + bull FVG breakout
    let start_ts: i64 = 1_796_817_600_000; // Wed 2026-12-09T12:00:00Z (07:00 EST)
    let mut bars = Vec::new();
    for i in 0..80 {
        let ts = start_ts + i * 300_000;
        let bar = if (30..36).contains(&i) {
            CandleBar { timestamp: ts, open: 2651.0, high: 2655.0, low: 2650.0, close: 2654.0, volume: 100.0 }
        } else if i == 36 {
            CandleBar { timestamp: ts, open: 2654.0, high: 2654.6, low: 2652.5, close: 2653.2, volume: 100.0 }
        } else if i == 37 {
            CandleBar { timestamp: ts, open: 2653.0, high: 2654.5, low: 2652.0, close: 2654.2, volume: 120.0 }
        } else if i == 38 {
            CandleBar { timestamp: ts, open: 2654.2, high: 2658.0, low: 2654.0, close: 2657.8, volume: 150.0 }
        } else if i == 39 {
            CandleBar { timestamp: ts, open: 2657.8, high: 2660.5, low: 2656.5, close: 2660.0, volume: 160.0 }
        } else if i == 40 {
            CandleBar { timestamp: ts, open: 2659.5, high: 2659.8, low: 2656.0, close: 2658.0, volume: 120.0 }
        } else if i == 41 {
            CandleBar { timestamp: ts, open: 2658.0, high: 2672.0, low: 2657.8, close: 2671.0, volume: 180.0 }
        } else {
            CandleBar { timestamp: ts, open: 2652.0, high: 2653.5, low: 2651.0, close: 2652.5, volume: 90.0 }
        };
        bars.push(bar);
    }
    candle_db
        .save_candles_batch("XAUUSD", "m5", &bars, start_ts + 24 * 3_600_000)
        .unwrap();

    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    state.gate_rest = GateRestClient::with_base(reqwest::Client::new(), "http://127.0.0.1:1".into());
    let app = build_router(Arc::new(state));

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let orb: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/orb?symbol=XAUUSD&bypassCache=true"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(orb["symbol"], "XAUUSD");
    assert_eq!(orb["timeframe"], "m5");
    assert_eq!(orb["liveState"]["gates"].as_array().unwrap().len(), 5);
    let signals = orb["signals"].as_array().unwrap();
    assert!(!signals.is_empty(), "Expected ORB signal persisted from seeded bars");
    let sig_id = signals[0]["id"].as_str().unwrap().to_string();
    assert_eq!(signals[0]["status"], "TP_HIT");

    let list_res: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/orb/signals?symbol=XAUUSD"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(list_res["signals"].as_array().unwrap().len(), 1);
    assert_eq!(list_res["stats"]["wins"], 1);

    let noop_cancel: serde_json::Value = client
        .post(format!("http://{addr}/api/desk/orb/signals"))
        .json(&json!({ "action": "cancel", "id": sig_id }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(noop_cancel["signal"]["status"], "TP_HIT");

    let not_found = client
        .post(format!("http://{addr}/api/desk/orb/signals"))
        .json(&json!({ "action": "cancel", "id": "missing-id" }))
        .send()
        .await
        .unwrap();
    assert_eq!(not_found.status(), reqwest::StatusCode::NOT_FOUND);

    // 4. Persisted ACTIVE signal re-synced against fill bar alone (high spikes >= TP on fill bar) must stay ACTIVE and NOT re-trigger TP on its own fill bar
    let active_db = MainDb::open_in_memory(&drizzle).unwrap();
    let active_candle_db = CandleDb::open_in_memory().unwrap();
    let partial_bars: Vec<CandleBar> = bars[..=40]
        .iter()
        .enumerate()
        .map(|(idx, b)| {
            let mut copy = b.clone();
            if idx == 40 {
                // Fill bar touches entry 2656.5 AND spikes high 2672.0; on fill transition it stays ACTIVE
                copy.high = 2672.0;
            }
            copy
        })
        .collect();
    active_candle_db
        .save_candles_batch("XAUUSD", "m5", &partial_bars, start_ts + 24 * 3_600_000)
        .unwrap();
    let ob_bars: Vec<charterm_core::orb_engine::OrbBar> = partial_bars
        .iter()
        .map(|b| charterm_core::orb_engine::OrbBar {
            ts_ms: b.timestamp as f64,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
        })
        .collect();
    charterm_server::db::orb_repo::sync_orb_signals_for_symbol(
        &active_db,
        "XAUUSD",
        &ob_bars,
        None,
        10_000.0,
        0.5,
        (start_ts + 40 * 300_000 + 60_000) as f64,
    )
    .unwrap();
    // Second sync on same closed bars must NOT re-evaluate fill bar 40 as TP_HIT!
    charterm_server::db::orb_repo::sync_orb_signals_for_symbol(
        &active_db,
        "XAUUSD",
        &ob_bars,
        None,
        10_000.0,
        0.5,
        (start_ts + 40 * 300_000 + 120_000) as f64,
    )
    .unwrap();
    let active_sigs = charterm_server::db::orb_repo::list_orb_signals_in_db(&active_db, Some("XAUUSD"), 10).unwrap();
    assert_eq!(active_sigs.len(), 1);
    assert_eq!(active_sigs[0].status, "ACTIVE", "Re-sync on same bars must skip b.ts <= entry_filled_at for ACTIVE signal");
}

#[tokio::test]
async fn desk_orb_backfills_beyond_900_bars_and_uses_gate_ticker_fallback() {
    use axum::{extract::Query, routing::get, Json, Router};
    use std::sync::atomic::{AtomicUsize, Ordering};

    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();

    #[derive(serde::Deserialize)]
    struct KlinesQ {
        begin_time: Option<i64>,
        end_time: Option<i64>,
    }

    let kline_calls = Arc::new(AtomicUsize::new(0));
    let kline_calls_c = Arc::clone(&kline_calls);
    let ticker_calls = Arc::new(AtomicUsize::new(0));
    let ticker_calls_c = Arc::clone(&ticker_calls);

    let mock_gate = Router::new()
        .route(
            "/api/v4/tradfi/symbols/XAUUSD/klines",
            get(move |Query(q): Query<KlinesQ>| {
                let kc = Arc::clone(&kline_calls_c);
                async move {
                    kc.fetch_add(1, Ordering::SeqCst);
                    let begin_s = q.begin_time.unwrap_or(0);
                    let end_s = q.end_time.unwrap_or(0);
                    let mut rows = Vec::new();
                    let mut cur = begin_s - (begin_s % 300) + 300;
                    while cur <= end_s && rows.len() < 420 {
                        rows.push(json!({
                            "t": cur,
                            "o": 2660.0,
                            "h": 2662.0,
                            "l": 2659.0,
                            "c": 2661.0,
                            "v": 100.0
                        }));
                        cur += 300;
                    }
                    Json(json!({ "data": rows }))
                }
            }),
        )
        .route(
            "/api/v4/tradfi/symbols/XAUUSD/tickers",
            get(move || {
                let tc = Arc::clone(&ticker_calls_c);
                async move {
                    tc.fetch_add(1, Ordering::SeqCst);
                    Json(json!({ "data": { "last_price": "2712.34" } }))
                }
            }),
        );

    let gate_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let gate_addr = gate_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(gate_listener, mock_gate).await.unwrap() });

    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    let no_proxy_http = reqwest::Client::builder().no_proxy().build().unwrap();
    state.gate_rest = GateRestClient::with_base(
        no_proxy_http,
        format!("http://{gate_addr}/api/v4"),
    );
    let st_arc = Arc::new(state);
    let app = build_router(Arc::clone(&st_arc));

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let orb: serde_json::Value = client
        .get(format!("http://{addr}/api/desk/orb?symbol=XAUUSD&bypassCache=true"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();

    assert_eq!(orb["symbol"], "XAUUSD");
    assert_eq!(orb["liveState"]["latestPrice"], 2712.34);
    assert!(ticker_calls.load(Ordering::SeqCst) >= 1, "Expected Gate ticker fallback");
    assert!(
        kline_calls.load(Ordering::SeqCst) > 8,
        "Expected 65-day backfill to exceed old 8-chunk / 900-bar cap, got {} chunks",
        kline_calls.load(Ordering::SeqCst)
    );
    let stored = st_arc
        .candle_db
        .query_candles_strict_source(
            &charterm_server::db::candle_db::QueryCandlesFilter {
                symbol: "XAUUSD",
                timeframe: "m5",
                from_ts: None,
                to_ts: None,
                before_ts: None,
                limit: Some(20_000),
                now_ms: chrono::Utc::now().timestamp_millis(),
            },
            charterm_server::db::candle_db::HistoricalCandleSource::Gate,
            1,
        )
        .unwrap()
        .bars;
    assert!(
        stored.len() > 2000,
        "Expected > 2000 backfilled m5 bars in SQLite (previously capped at 900), got {}",
        stored.len()
    );
}
