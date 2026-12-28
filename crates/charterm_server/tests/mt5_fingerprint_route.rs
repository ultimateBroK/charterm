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

#[tokio::test]
async fn post_strategy_fingerprint_supports_propr_iso_trades_without_mt5_snapshot() {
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
            .save_candles_batch_for_source("XAUUSD", tf, "propr", &bars, now_base + 60_000)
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

    // Seed MT5 snapshot so we can prove POST with provider="propr" never leaks MT5 trades.
    let mt5_account = Mt5AccountSummary {
        login: 999999,
        name: Some("MT5 Leak Guard".into()),
        broker: "MetaTrader 5".into(),
        server: "Live".into(),
        currency: "USD".into(),
        balance: 10000.0,
        equity: 10000.0,
        margin: 0.0,
        free_margin: 10000.0,
        margin_level: 0.0,
        floating_profit: 0.0,
        leverage: 100,
        is_live: true,
        initial_balance: Some(10000.0),
        total_realized_profit: Some(0.0),
        last_updated: "2026-12-10T00:00:00Z".into(),
    };
    state
        .mt5_worker
        .apply_webhook_payload(
            mt5_account,
            vec![],
            vec![Mt5HistoryTrade {
                ticket: 777,
                symbol: "EURUSD".into(),
                side: "BUY".into(),
                volume: 1.0,
                open_price: 1.1,
                close_price: 1.11,
                sl: Some(1.09),
                tp: Some(1.12),
                profit: 1000.0,
                swap: 0.0,
                commission: 0.0,
                open_time: Some("2026.12.08 12:00:00".into()),
                close_time: "2026.12.08 13:00:00".into(),
                comment: None,
            }],
            Some(2.0),
        )
        .await;

    let app = build_router(state);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let resp: serde_json::Value = client
        .post(format!("http://{addr}/api/mt5/strategy-fingerprint"))
        .json(&serde_json::json!({
            "provider": "propr",
            "trades": [
                {
                    "ticket": 100001,
                    "symbol": "XAUUSD",
                    "type": "BUY",
                    "volume": 0.004,
                    "openPrice": 2650.0,
                    "closePrice": 2662.0,
                    "profit": 48.0,
                    "swap": 0.0,
                    "commission": -0.5,
                    "openTime": "2026-12-08T14:00:00.000Z",
                    "closeTime": "2026-12-08T16:30:00.000Z"
                },
                {
                    "ticket": 100002,
                    "symbol": "XAUUSD",
                    "type": "SELL",
                    "volume": 0.004,
                    "openPrice": 2665.0,
                    "closePrice": 2658.0,
                    "profit": 28.0,
                    "swap": 0.0,
                    "commission": -0.5,
                    "openTime": "2026-12-08T17:00:00.000Z",
                    "closeTime": "2026-12-08T18:15:00.000Z"
                },
                {
                    "ticket": 100003,
                    "symbol": "BTCUSD",
                    "type": "BUY",
                    "volume": 0.002,
                    "openPrice": 95000.0,
                    "closePrice": 95500.0,
                    "profit": 10.0,
                    "swap": 0.0,
                    "commission": -0.2,
                    "openTime": "2026-12-08T19:00:00.000Z",
                    "closeTime": "2026-12-08T20:00:00.000Z"
                }
            ]
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();

    assert_eq!(resp["success"], true);
    assert_eq!(resp["provider"], "propr");
    assert_eq!(resp["dataSource"], "propr");
    assert_eq!(resp["dataStatus"], "OK");
    assert_eq!(resp["report"]["symbol"], "XAUUSD");
    assert_eq!(resp["report"]["totalTrades"], 2);
    assert_eq!(resp["report"]["brokerOffsetHours"], 0.0);
    assert_eq!(resp["report"]["sizingDna"]["dominantLot"], 0.004);
    assert!(
        !resp["report"]["dominantStrategy"]["titleEn"]
            .as_str()
            .unwrap()
            .contains("0.0R"),
        "Missing SL/TP must not render misleading 0.0R label"
    );
    let syms = resp["availableSymbols"].as_array().unwrap();
    assert_eq!(syms.len(), 2);
    assert_eq!(syms[0]["symbol"], "XAUUSD");
    assert_eq!(syms[0]["count"], 2);
    assert_eq!(syms[1]["symbol"], "BTCUSD");
    assert_eq!(syms[1]["count"], 1);

    // Explicit empty Propr trades must NOT fall back to MT5 snapshot.
    let empty_resp: serde_json::Value = client
        .post(format!("http://{addr}/api/mt5/strategy-fingerprint"))
        .json(&serde_json::json!({
            "provider": "propr",
            "trades": []
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(empty_resp["success"], true);
    assert_eq!(empty_resp["report"]["totalTrades"], 0);
    assert_eq!(empty_resp["availableSymbols"].as_array().unwrap().len(), 0);

    // Invalid provider rejected with 400.
    let bad_provider = client
        .post(format!("http://{addr}/api/mt5/strategy-fingerprint"))
        .json(&serde_json::json!({ "provider": "invalid_broker", "trades": [] }))
        .send()
        .await
        .unwrap();
    assert_eq!(bad_provider.status(), reqwest::StatusCode::BAD_REQUEST);
}
