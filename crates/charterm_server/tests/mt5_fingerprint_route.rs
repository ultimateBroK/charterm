use charterm_server::build_router;
use charterm_server::db::candle_db::{CandleBar, CandleDb};
use charterm_server::db::main_db::MainDb;
use charterm_server::mt5::types::{Mt5AccountSummary, Mt5HistoryTrade};
use charterm_server::state::AppState;
use std::path::Path;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn strategy_fingerprint_normalizes_dominant_symbol_and_analyzes_6_tfs() {
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();

    let now_base: i64 = 1_796_810_400_000; // Wed 2026-12-09T10:00:00Z
    for (tf, step, n) in [
        ("h4", 14_400_000_i64, 90),
        ("h1", 3_600_000_i64, 160),
        ("m15", 900_000_i64, 240),
    ] {
        let bars: Vec<CandleBar> = (0..n)
            .map(|i| {
                let p = 2620.0 + (i as f64) * 0.4;
                CandleBar {
                    timestamp: now_base - (n - i) * step,
                    open: p,
                    high: p + 3.0,
                    low: p - 2.0,
                    close: p + 1.5,
                    volume: 200.0,
                }
            })
            .collect();
        candle_db
            .save_candles_batch("XAUUSD", tf, &bars, now_base + 60_000)
            .unwrap();
    }

    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(
        main_db,
        candle_db,
        tmp.clone(),
        tmp.clone(),
        tmp,
    ));
    let account = Mt5AccountSummary {
        login: 100200,
        name: Some("Finger".into()),
        broker: "MetaTrader 5".into(),
        server: "Live".into(),
        currency: "USD".into(),
        balance: 10200.0,
        equity: 10200.0,
        margin: 0.0,
        free_margin: 10200.0,
        margin_level: 0.0,
        floating_profit: 0.0,
        leverage: 400,
        is_live: true,
        initial_balance: Some(10000.0),
        total_realized_profit: Some(200.0),
        last_updated: "2026-12-10T00:00:00Z".into(),
    };
    let history = vec![
        Mt5HistoryTrade {
            ticket: 44,
            symbol: "XAUUSD".into(),
            side: "BUY".into(),
            volume: 0.2,
            open_price: 2642.0,
            close_price: 2649.0,
            sl: Some(2635.0),
            tp: Some(2655.0),
            profit: 140.0,
            swap: 0.0,
            commission: 0.0,
            open_time: Some("2026.12.08 17:00:00".into()),
            close_time: "2026.12.08 18:30:00".into(),
            comment: None,
        },
        Mt5HistoryTrade {
            ticket: 43,
            symbol: "EURUSD".into(),
            side: "SELL".into(),
            volume: 0.5,
            open_price: 1.085,
            close_price: 1.080,
            sl: Some(1.090),
            tp: Some(1.075),
            profit: 250.0,
            swap: 0.0,
            commission: 0.0,
            open_time: Some("2026.12.08 18:00:00".into()),
            close_time: "2026.12.08 19:00:00".into(),
            comment: None,
        },
        Mt5HistoryTrade {
            ticket: 42,
            symbol: "XAUUSDm".into(),
            side: "BUY".into(),
            volume: 0.1,
            open_price: 2635.0,
            close_price: 2648.0,
            sl: Some(2628.0),
            tp: Some(2650.0),
            profit: 130.0,
            swap: 0.0,
            commission: 0.0,
            open_time: Some("2026.12.08 14:00:00".into()),
            close_time: "2026.12.08 16:30:00".into(),
            comment: None,
        },
    ];
    let positions = vec![charterm_server::mt5::types::Mt5Position {
        ticket: 99,
        symbol: "EURUSD".into(),
        side: "BUY".into(),
        volume: 0.2,
        open_price: 1.082,
        current_price: 1.083,
        sl: 1.078,
        tp: 1.090,
        profit: 20.0,
        swap: 0.0,
        commission: 0.0,
        open_time: "2026.12.09 09:00:00".into(),
        comment: None,
    }];
    state
        .mt5_worker
        .apply_webhook_payload(account, positions, history, Some(0.0))
        .await;

    let app = build_router(state);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder()
        .no_proxy()
        .build()
        .unwrap();
    let resp: serde_json::Value = client
        .get(format!("http://{addr}/api/mt5/strategy-fingerprint"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();

    assert_eq!(resp["success"], true);
    assert_eq!(resp["dataSource"], "gate");
    assert_eq!(resp["dataStatus"], "OK");
    assert_eq!(resp["account"]["login"], 100200);
    assert_eq!(resp["report"]["symbol"], "XAUUSD");
    assert_eq!(resp["report"]["totalTrades"], 2, "Must exclude non-target EURUSD trades");
    assert_eq!(resp["report"]["openPositions"].as_array().unwrap().len(), 0);
    let trades = resp["report"]["trades"].as_array().unwrap();
    assert_eq!(trades.len(), 2);
    assert_eq!(trades[0]["ticket"], 42, "Must sort target trades ascending by open time");

    // Explicit ?source=propr with no propr bars must report INSUFFICIENT_DATA, never mix gate bars.
    let propr_resp: serde_json::Value = client
        .get(format!("http://{addr}/api/mt5/strategy-fingerprint?source=propr"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(propr_resp["dataSource"], "propr");
    assert_eq!(propr_resp["dataStatus"], "INSUFFICIENT_DATA");

    // Unknown source must be rejected with 400 INVALID_SOURCE.
    let bad_resp = client
        .get(format!("http://{addr}/api/mt5/strategy-fingerprint?source=bogus"))
        .send()
        .await
        .unwrap();
    assert_eq!(bad_resp.status(), reqwest::StatusCode::BAD_REQUEST);
    assert_eq!(trades[1]["ticket"], 44);
}
