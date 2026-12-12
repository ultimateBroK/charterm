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
