use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::json;
use std::path::Path;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn shadow_counterfactuals_evaluates_early_exit_disciplined_and_caches() {
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();

    // Seed XAUUSD m30 post-exit candles around Wed 2026-12-09 10:00Z..22:00Z (non-weekend)
    let base_ts: i64 = 1_796_810_400_000; // Wed 2026-12-09T10:00:00Z
    let m30_bars: Vec<CandleBar> = (0..24)
        .map(|i| {
            let ts = base_ts + i * 1_800_000;
            let mid = 2650.0 + (i as f64) * 2.5;
            CandleBar {
                timestamp: ts,
                open: mid - 0.5,
                high: mid + 3.0,
                low: mid - 1.5,
                close: mid + 1.0,
                volume: 200.0,
            }
        })
        .collect();
    candle_db
        .save_candles_batch("XAUUSD", "m30", &m30_bars, base_ts + 48 * 3_600_000)
        .unwrap();
    // Seed 40 unrelated newer m5 bars at base_ts + 24h so naive max-len selection picks m5 and loses base_ts m30 coverage!
    let newer_m5: Vec<CandleBar> = (0..40)
        .map(|i| CandleBar {
            timestamp: base_ts + 86_400_000 + i * 300_000,
            open: 2700.0,
            high: 2701.0,
            low: 2699.0,
            close: 2700.5,
            volume: 100.0,
        })
        .collect();
    candle_db
        .save_candles_batch("XAUUSD", "m5", &newer_m5, base_ts + 48 * 3_600_000)
        .unwrap();

    let tmp = std::env::temp_dir();
    let mut state = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    state.gate_rest = charterm_server::market::gate_client::GateRestClient::with_base(
        reqwest::Client::new(),
        "http://127.0.0.1:1".into(),
    );
    let app = build_router(Arc::new(state));

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    // Bare MetaQuotes timestamps in winter EET (+2h): 13:00 / 14:00 EET == 11:00Z / 12:00Z (inside m30 window, AND ticket 703 omits openTime & uses fractional sec!)
    let open_ts = chrono::DateTime::from_timestamp_millis(base_ts + 3_600_000 + 2 * 3_600_000)
        .unwrap()
        .format("%Y.%m.%d %H:%M:%S")
        .to_string();
    let close_ts = chrono::DateTime::from_timestamp_millis(base_ts + 2 * 3_600_000 + 2 * 3_600_000)
        .unwrap()
        .format("%Y.%m.%d %H:%M:%S")
        .to_string();
    let frac_close_ts = format!("{close_ts}.250");

    let post_resp: serde_json::Value = client
        .post(format!("http://{addr}/api/mt5/shadow-counterfactuals"))
        .json(&json!({
            "trades": [
                {
                    "ticket": 701,
                    "symbol": "XAUUSDm",
                    "type": "BUY",
                    "volume": 0.1,
                    "openPrice": 2655.0,
                    "closePrice": 2662.0,
                    "sl": 2645.0,
                    "tp": 2685.0,
                    "profit": 70.0,
                    "swap": 0.0,
                    "commission": 0.0,
                    "openTime": open_ts,
                    "closeTime": close_ts
                },
                {
                    "ticket": 702,
                    "symbol": "XAUUSD",
                    "type": "BUY",
                    "volume": 0.1,
                    "openPrice": 2655.0,
                    "closePrice": 2645.1,
                    "sl": 2645.0,
                    "tp": 2685.0,
                    "profit": -99.0,
                    "swap": 0.0,
                    "commission": 0.0,
                    "openTime": open_ts,
                    "closeTime": close_ts
                },
                {
                    "ticket": 703,
                    "symbol": "XAUUSD",
                    "type": "BUY",
                    "volume": 0.1,
                    "openPrice": 2655.0,
                    "closePrice": 2662.0,
                    "sl": 2645.0,
                    "tp": 2685.0,
                    "profit": 70.0,
                    "swap": 0.0,
                    "commission": 0.0,
                    "closeTime": frac_close_ts
                }
            ]
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();

    assert_eq!(post_resp["success"], true);
    assert_eq!(post_resp["stats"]["verified"], 3, "Must keep m30 coverage alongside newer m5 bars and parse EET+missing openTime");
    assert_eq!(post_resp["counterfactuals"]["701"]["outcome"], "HIT_TP_FIRST");
    assert_eq!(post_resp["counterfactuals"]["701"]["verdict"], "EarlyExit");
    assert_eq!(post_resp["counterfactuals"]["702"]["outcome"], "NEITHER_HIT");
    assert_eq!(post_resp["counterfactuals"]["702"]["verdict"], "Disciplined");
    assert_eq!(post_resp["counterfactuals"]["702"]["deltaPnl"], 0.0);
    assert_eq!(post_resp["counterfactuals"]["703"]["outcome"], "HIT_TP_FIRST");

    // Empty GET returns valid structure with 0 total
    let get_resp: serde_json::Value = client
        .get(format!("http://{addr}/api/mt5/shadow-counterfactuals"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(get_resp["success"], true);
    assert_eq!(get_resp["stats"]["total"], 0);
}
