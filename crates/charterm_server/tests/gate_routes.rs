use axum::{
    extract::Query as AxumQuery,
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn gate_routes_enforce_lan_guard_verify_config_handle_partial_errors_and_report_telegram() {
    let tg_sent = Arc::new(AtomicUsize::new(0));
    let tgs = Arc::clone(&tg_sent);
    let fail_total_balance = Arc::new(AtomicBool::new(false));
    let ftb = Arc::clone(&fail_total_balance);

    let mock_upstream = Router::new()
        .route("/api/v4/tradfi/symbols", get(|| async {
            Json(json!({"data":{"list":[
                {"symbol":"XAUUSD","category_id":1,"price_precision":2},
                {"symbol":"XAUUSD20","is_base":false,"category_id":1,"price_precision":2},
                {"symbol":"BTCUSD","category_id":13,"price_precision":1},
                {"symbol":"AAPL","category_id":2,"price_precision":2}
            ]}}))
        }))
        .route("/api/v4/tradfi/symbols/XAUUSD/tickers", get(|| async {
            Json(json!({"timestamp":1798397641632_i64,"data":{
                "bid_price":"3636.69","ask_price":"3636.78","status":"open","trade_mode":"4",
                "price_change":"0.28","close_time":1798398600
            }}))
        }))
        .route("/api/v4/tradfi/symbols/XAUUSD/klines", get(|| async {
            Json(json!({"data":{"list":[{"t":1798137900,"o":"3636.69","h":"3636.69","l":"3636.25","c":"3636.25"}]}}))
        }))
        .route("/api/v4/wallet/total_balance", get(move |AxumQuery(q): AxumQuery<HashMap<String, String>>| {
            let ftb = Arc::clone(&ftb);
            async move {
                if ftb.load(Ordering::SeqCst) {
                    return (StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "label": "UPSTREAM_DOWN", "message": "temporary outage" }))).into_response();
                }
                if q.get("currency").map(String::as_str) == Some("BTC") {
                    Json(json!({ "total": { "currency": "BTC", "amount": "0.025", "unrealised_pnl": "0", "borrowed": "0" }, "details": {} })).into_response()
                } else {
                    Json(json!({
                        "total": { "currency": "USDT", "amount": "2250.5", "unrealised_pnl": "45.0", "borrowed": "0" },
                        "details": { "spot": { "currency": "USDT", "amount": "1500" }, "finance": { "currency": "USDT", "amount": "750.5" } }
                    })).into_response()
                }
            }
        }))
        .route("/api/v4/wallet/fee", get(|| async { Json(json!({ "user_id": 778899, "taker_fee": "0.002", "maker_fee": "0.002" })) }))
        .route("/api/v4/unified/unified_mode", get(|| async { Json(json!({ "mode": "classic" })) }))
        // Deliberately return 403 FORBIDDEN for /stock/users/assets -> must classify "no_permission" cleanly
        .route("/api/v4/stock/users/assets", get(|| async {
            (StatusCode::FORBIDDEN, Json(json!({ "label": "FORBIDDEN", "message": "Stocks permission missing" })))
        }))
        .route("/api/v4/stock/positions", get(|| async {
            Json(json!({
                "data": {
                    "list": [{
                        "symbol": "AAPL",
                        "symbol_desc": "Apple Inc",
                        "exchange": "NASDAQ",
                        "volume": "2",
                        "avg_cost_price": "200",
                        "last_price": "225",
                        "position_pnl": "50",
                        "today_pnl": "10",
                        "pnl_rate": "12.5"
                    }]
                }
            }))
        }))
        .route("/api/v4/stock/orders", get(|| async {
            Json(json!({ "data": { "list": [{ "order_id": "so-1", "symbol": "MSFT", "side": 0, "status": 1, "volume": "1" }] } }))
        }))
        .route("/api/v4/stock/orders/history", get(|| async {
            Json(json!({ "data": { "list": [{ "order_id": "so-old", "symbol": "AAPL", "side": 0, "status": 2, "volume": "2" }] } }))
        }))
        .route("/api/v4/stock/transactions", get(|AxumQuery(q): AxumQuery<HashMap<String, String>>| async move {
            let page = q.get("page").map(String::as_str).unwrap_or("1");
            if page == "2" {
                Json(json!({ "data": { "total_page": 2, "list": [{ "ref_id": "tx-2", "type": "dividend", "symbol": "AAPL", "change": "3.5", "time": 1700001000 }] } }))
            } else {
                Json(json!({ "data": { "total_page": 2, "list": [{ "ref_id": "tx-1", "type": "dividend", "symbol": "AAPL", "change": "1.5", "time": 1700000000 }] } }))
            }
        }))
        .route("/api/v4/earn/uni/lends", get(|| async { Json(json!([{ "currency": "USDT", "amount": "750.5" }, { "currency": "ETH", "amount": "0.5" }])) }))
        .route("/api/v4/earn/uni/interest_records", get(|| async { Json(json!([{ "currency": "USDT", "interest": "1.2", "actual_rate": "0.04", "status": 1, "create_time": 1700000000 }])) }))
        .route("/api/v4/earn/uni/lend_records", get(|| async { Json(json!([{ "currency": "USDT", "amount": "750.5", "type": "lend", "create_time": 1700000000 }])) }))
        .route("/api/v4/spot/accounts", get(|| async { Json(json!([{ "currency": "ETH", "available": "0.5", "locked": "0" }])) }))
        .route("/api/v4/spot/open_orders", get(|| async { Json(json!([])) }))
        .route("/api/v4/spot/tickers", get(|AxumQuery(q): AxumQuery<HashMap<String, String>>| async move {
            let pair = q.get("currency_pair").map(String::as_str).unwrap_or("");
            if pair == "ETH_USDT" {
                Json(json!([{ "last": "2000" }]))
            } else {
                Json(json!([{ "last": "90000" }]))
            }
        }))
        .route("/api/v4/wallet/small_balance", get(|| async { Json(json!([{ "currency": "GT", "available_balance": "0.1", "estimated_as_usdt": "0.9" }])) }))
        .route("/api/v4/wallet/deposits", get(|| async { Json(json!([{ "id": "dep-1", "currency": "USDT", "amount": "100", "status": "DONE", "timestamp": 1700000000 }])) }))
        .route("/api/v4/wallet/withdrawals", get(|| async { Json(json!([])) }))
        .route("/api/v4/futures/usdt/accounts", get(|| async { Json(json!({ "total": "250", "available": "200" })) }))
        .route("/api/v4/futures/usdt/positions", get(|| async { Json(json!([{ "contract": "BTC_USDT", "size": 5 }])) }))
        .route("/api/v4/tradfi/users/assets", get(|| async { Json(json!({ "data": { "equity": 100 } })) }))
        .route("/fx", get(|| async { Json(json!({ "rates": { "VND": 25400.0 } })) }))
        .route("/botGATE_TG/sendMessage", post(move |Json(b): Json<Value>| {
            tgs.fetch_add(1, Ordering::SeqCst);
            async move {
                assert!(b["text"].as_str().unwrap_or("").contains("778899"));
                Json(json!({ "ok": true, "result": { "message_id": 501 } }))
            }
        }));

    let up_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let up_addr = up_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(up_listener, mock_upstream).await.unwrap() });

    let cfg_path = std::env::temp_dir().join(format!("gate-test-cfg-{}.json", std::process::id()));
    let _ = std::fs::remove_file(&cfg_path);

    let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir();
    let mut st = AppState::for_test(
        MainDb::open_in_memory(&drizzle_dir).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        tmp.clone(),
        tmp.clone(),
        tmp,
    );
    st.gate_api_base = format!("http://{up_addr}/api/v4");
    st.gate_rest = charterm_server::market::gate_client::GateRestClient::with_base(
        reqwest::Client::builder().no_proxy().build().unwrap(), st.gate_api_base.clone(),
    );
    st.gate_fx_url = format!("http://{up_addr}/fx");
    st.gate_config_path = cfg_path.clone();
    st.telegram_api_base = format!("http://{up_addr}");

    let app = build_router(Arc::new(st));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let catalog:Value = client.get(format!("http://{addr}/api/gate/market?catalog=true"))
        .send().await.unwrap().json().await.unwrap();
    let items=catalog["symbols"].as_array().unwrap();
    // The demo ticket selects leverage separately from the base contract.
    assert_eq!(items.len(), 3);
    assert!(items.iter().any(|item| item["symbol"] == "XAUUSD"));
    assert!(items.iter().any(|item| item["symbol"] == "BTCUSD"));
    assert!(items.iter().all(|item| item["marketType"]=="tradfi"));
    assert!(!items.iter().any(|item| item["symbol"] == "XAUUSD20"));
    assert!(items.iter().any(|item| item["symbol"]=="AAPL" && item["assetClass"]=="equity"));
    assert_eq!(client.get(format!("http://{addr}/api/gate/market?symbol=BTC_USDT"))
        .send().await.unwrap().status(),StatusCode::BAD_REQUEST);
    let market = format!("http://{addr}/api/gate/market?symbol=XAUUSD");
    let response = client.get(&market).send().await.unwrap();
    assert_eq!(response.headers()["cache-control"], "no-store");
    let q: Value = response.json().await.unwrap();
    assert_eq!(q["bid"], 3636.69);
    assert_eq!(q["ask"], 3636.78);
    assert_eq!(q["closesAt"], 1798398600000_i64);
    let candles: Value = client.get(format!("{market}&tf=m15")).send().await.unwrap().json().await.unwrap();
    assert_eq!(candles["candles"][0]["close"], 3636.25);
    assert_eq!(client.get(format!("{market}&tf=bad")).send().await.unwrap().status(), StatusCode::BAD_REQUEST);

    // 1. LAN guard blocks spoofed remote XFF across all 4 routes
    for (method, path) in [
        ("GET", "/api/gate/account"),
        ("GET", "/api/gate/config"),
        ("GET", "/api/gate/history"),
        ("POST", "/api/gate/telegram-report"),
    ] {
        let req = if method == "POST" {
            client.post(format!("http://{addr}{path}")).json(&json!({}))
        } else {
            client.get(format!("http://{addr}{path}"))
        };
        let resp = req.header("x-forwarded-for", "8.8.8.8").send().await.unwrap();
        assert_eq!(resp.status(), StatusCode::FORBIDDEN, "expected 403 on {method} {path}");
    }

    // 2. Reject short keys < 8 chars
    let short_res = client
        .post(format!("http://{addr}/api/gate/config"))
        .json(&json!({ "apiKey": "short", "apiSecret": "short" }))
        .send()
        .await
        .unwrap();
    assert_eq!(short_res.status(), StatusCode::BAD_REQUEST);

    // 3. Save valid config -> verifies upstream -> saves 0o600 -> never returns apiSecret
    let save_res: Value = client
        .post(format!("http://{addr}/api/gate/config"))
        .json(&json!({ "apiKey": "gatekey123456", "apiSecret": "gatesecret987654" }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(save_res["configured"], true);
    assert_eq!(save_res["apiKeyPreview"], "gate••••3456");
    assert_eq!(save_res["verified"], true);

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mode = std::fs::metadata(&cfg_path).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode, 0o600);
    }

    let get_cfg = client.get(format!("http://{addr}/api/gate/config")).send().await.unwrap().text().await.unwrap();
    assert!(!get_cfg.contains("gatesecret987654"));
    assert!(!get_cfg.contains("gatekey123456"));

    // 4. GET /api/gate/account succeeds even though /stock/users/assets returned 403
    let acc_res: Value = client
        .get(format!("http://{addr}/api/gate/account?refresh=1&range=24h"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(acc_res["configured"], true);
    assert_eq!(acc_res["snapshot"]["accountUid"], 778899);
    assert_eq!(acc_res["snapshot"]["modules"]["stockAssets"]["state"], "no_permission");
    assert_eq!(acc_res["snapshot"]["stockPositions"][0]["pnlRatePct"], 12.5);
    assert_eq!(acc_res["snapshot"]["stockOpenOrders"].as_array().unwrap().len(), 1);
    assert_eq!(acc_res["snapshot"]["stockOrderHistory"].as_array().unwrap().len(), 1);
    assert_eq!(acc_res["snapshot"]["stockTransactions"].as_array().unwrap().len(), 2);
    assert_eq!(acc_res["snapshot"]["metrics"]["totalDividendsUsdt"], 5.0);
    assert_eq!(acc_res["snapshot"]["spotBalances"][0]["priceUsdt"], 2000.0);
    assert_eq!(acc_res["snapshot"]["spotBalances"][0]["valueUsdt"], 1000.0);
    assert!(!acc_res["snapshot"]["earnInterestRecords"].as_array().unwrap().is_empty());
    assert!(!acc_res["snapshot"]["smallBalances"].as_array().unwrap().is_empty());
    assert!(!acc_res["snapshot"]["deposits"].as_array().unwrap().is_empty());
    assert!(!acc_res["snapshot"]["metrics"]["walletAllocations"].as_array().unwrap().is_empty());
    assert_eq!(acc_res["snapshot"]["futures"]["openPositionsCount"], 1);
    assert!(acc_res["snapshot"]["tradfiAssets"].is_object());
    assert_eq!(acc_res["history"].as_array().unwrap().len(), 1);

    // 4b. Outage on /wallet/total_balance preserves stale snapshot & does NOT overwrite SQLite with $0
    fail_total_balance.store(true, Ordering::SeqCst);
    let stale_res: Value = client
        .get(format!("http://{addr}/api/gate/account?refresh=1&range=24h"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(stale_res["stale"], true);
    assert_eq!(stale_res["snapshot"]["metrics"]["totalNavUsdt"], 2250.5);
    assert_eq!(stale_res["history"].as_array().unwrap().len(), 1);
    fail_total_balance.store(false, Ordering::SeqCst);

    // 5. GET /api/gate/history
    let hist_res: Value = client
        .get(format!("http://{addr}/api/gate/history?uid=778899&range=24h"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(hist_res["points"].as_array().unwrap().len(), 1);

    // 6. POST /api/gate/telegram-report
    let tg_res: Value = client
        .post(format!("http://{addr}/api/gate/telegram-report"))
        .json(&json!({ "botToken": "GATE_TG", "chatId": "-9001" }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(tg_res["success"], true);
    assert_eq!(tg_sent.load(Ordering::SeqCst), 1);

    let _ = std::fs::remove_file(&cfg_path);
}
