use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::json;
use std::path::Path;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn risk_guard_crud_and_webhook_inject_preserve_invariants() {
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let main_db = MainDb::open_in_memory(&drizzle).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();
    let tmp = std::env::temp_dir();
    let state = Arc::new(AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp));
    let app = build_router(state.clone());

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // 1. Remote POST risk-guard blocked when Host is non-local and no PIN supplied
    let denied = client
        .post(format!("http://{addr}/api/mt5/risk-guard"))
        .header("Host", "192.168.1.50:3000")
        .json(&json!({ "login": 12345, "dailyLimitPct": 4.0 }))
        .send()
        .await
        .unwrap();
    assert_eq!(denied.status(), reqwest::StatusCode::FORBIDDEN);

    // Remote POST webhook blocked with 401 when unauthenticated
    let wh_denied = client
        .post(format!("http://{addr}/api/mt5/webhook"))
        .header("Host", "192.168.1.50:3000")
        .json(&json!({ "account": { "login": 12345, "balance": 10000.0, "equity": 10000.0 } }))
        .send()
        .await
        .unwrap();
    assert_eq!(wh_denied.status(), reqwest::StatusCode::UNAUTHORIZED);

    // 2. Local POST saves account-specific + default config, then partial POST removes null keys
    let saved: serde_json::Value = client
        .post(format!("http://{addr}/api/mt5/risk-guard"))
        .header("Host", "localhost:3000")
        .json(&json!({
            "login": 12345,
            "firmId": "ftmo",
            "customTarget": 1000.0,
            "dailyLimitPct": 5.0
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(saved["ok"], true);
    assert_eq!(saved["config"]["firmId"], "ftmo");
    assert_eq!(saved["config"]["customTarget"], 1000.0);

    let patched: serde_json::Value = client
        .post(format!("http://{addr}/api/mt5/risk-guard"))
        .header("Host", "localhost:3000")
        .json(&json!({
            "login": 12345,
            "customTarget": null,
            "maxDdPct": 10.0
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert!(patched["config"].get("customTarget").is_none());
    assert_eq!(patched["config"]["firmId"], "ftmo");
    assert_eq!(patched["config"]["maxDdPct"], 10.0);

    // 3. GET with unknown login falls back to default key
    let fetched: serde_json::Value = client
        .get(format!("http://{addr}/api/mt5/risk-guard?login=99999"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(fetched["ok"], true);
    assert_eq!(fetched["config"]["firmId"], "ftmo");

    // 4. POST /api/mt5/webhook updates account, positions & history; subsequent empty history preserves prior history
    let wh1: serde_json::Value = client
        .post(format!("http://{addr}/api/mt5/webhook"))
        .header("Host", "localhost:3000")
        .json(&json!({
            "account": {
                "login": "555111",
                "name": "Demo",
                "server": "Broker-Live",
                "currency": "USD",
                "leverage": 500,
                "balance": 10150.0,
                "equity": 10200.0,
                "margin": 100.0,
                "freeMargin": 10100.0,
                "marginLevel": 10200.0,
                "profit": 50.0
            },
            "positions": [{
                "ticket": 1001,
                "symbol": "XAUUSD",
                "type": "BUY",
                "volume": 0.1,
                "openPrice": 2650.0,
                "currentPrice": 2655.0,
                "sl": 2640.0,
                "tp": 2670.0,
                "profit": 50.0,
                "swap": 0.0,
                "commission": 0.0,
                "openTime": "2026.12.10 10:00:00"
            }],
            "history": [{
                "ticket": 900,
                "symbol": "XAUUSD",
                "type": "BUY",
                "volume": 0.1,
                "openPrice": 2600.0,
                "closePrice": 2615.0,
                "sl": 2590.0,
                "tp": 2620.0,
                "profit": 150.0,
                "swap": -2.0,
                "commission": -1.0,
                "openTime": "2026.12.09 08:00:00",
                "closeTime": "2026.12.09 12:00:00"
            }],
            "serverOffsetHours": 2.0
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(wh1["ok"], true);
    assert_eq!(wh1["success"], true);

    let snap1 = state.mt5_worker.latest_snapshot();
    assert_eq!(snap1.history.len(), 1);
    assert_eq!(snap1.server_offset_hours, Some(2.0));
    assert_eq!(snap1.account.as_ref().unwrap().login, 555111);
    assert_eq!(snap1.account.as_ref().unwrap().total_realized_profit, Some(147.0));
    assert_eq!(snap1.account.as_ref().unwrap().initial_balance, Some(10003.0));

    // Empty history glitch on SAME login must preserve prior history AND preserve omitted account metadata + force endpoint="webhook"
    let wh2 = client
        .post(format!("http://{addr}/api/mt5/webhook"))
        .header("Host", "localhost:3000")
        .json(&json!({
            "account": {
                "login": 555111,
                "balance": 10150.0,
                "equity": 10220.0
            },
            "positions": [],
            "history": []
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(wh2.status(), reqwest::StatusCode::OK);
    let snap2 = state.mt5_worker.latest_snapshot();
    assert_eq!(snap2.history.len(), 1, "Empty webhook history must not erase cached history");
    assert_eq!(snap2.endpoint, "webhook");
    assert!(state.mt5_worker.active_endpoint().is_none(), "Webhook endpoint is not an MCP endpoint");
    let acc2 = snap2.account.as_ref().unwrap();
    assert_eq!(acc2.name.as_deref(), Some("Demo"), "Incremental webhook tick must preserve omitted account name");
    assert_eq!(acc2.server, "Broker-Live");
    assert_eq!(acc2.leverage, 500);

    // Switching to a NEW account login with empty history must NOT leak prior account's history
    let wh3 = client
        .post(format!("http://{addr}/api/mt5/webhook"))
        .header("Host", "localhost:3000")
        .json(&json!({
            "account": {
                "login": 666222,
                "server": "Other-Broker",
                "balance": 5000.0,
                "equity": 5000.0
            },
            "positions": [],
            "history": []
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(wh3.status(), reqwest::StatusCode::OK);
    let snap3 = state.mt5_worker.latest_snapshot();
    assert_eq!(snap3.account.as_ref().unwrap().login, 666222);
    assert!(snap3.history.is_empty(), "Login switch must not leak previous account history");
    assert!(snap3.account.as_ref().unwrap().initial_balance.is_none());
}
