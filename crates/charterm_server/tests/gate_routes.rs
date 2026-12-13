use axum::{http::StatusCode, routing::{get, post}, Json, Router};
use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::{json, Value};
use std::path::Path;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn gate_routes_enforce_lan_guard_verify_config_handle_partial_errors_and_report_telegram() {
    let tg_sent = Arc::new(AtomicUsize::new(0));
    let tgs = Arc::clone(&tg_sent);

    let mock_upstream = Router::new()
        .route("/api/v4/wallet/total_balance", get(|| async {
            Json(json!({
                "total": { "currency": "USDT", "amount": "1250.5", "unrealised_pnl": "45.0", "borrowed": "0" },
                "details": { "spot": { "currency": "USDT", "amount": "500" }, "finance": { "currency": "USDT", "amount": "750.5" } }
            }))
        }))
        .route("/api/v4/wallet/fee", get(|| async { Json(json!({ "user_id": 778899 })) }))
        .route("/api/v4/unified/unified_mode", get(|| async { Json(json!({ "mode": "classic" })) }))
        // Deliberately return 403 FORBIDDEN for /stock/users/assets -> must classify "no_permission" cleanly
        .route("/api/v4/stock/users/assets", get(|| async {
            (StatusCode::FORBIDDEN, Json(json!({ "label": "FORBIDDEN", "message": "Stocks permission missing" })))
        }))
        .route("/api/v4/stock/positions", get(|| async { Json(json!({ "data": { "list": [] } })) }))
        .route("/api/v4/stock/transactions", get(|| async { Json(json!({ "data": { "list": [] } })) }))
        .route("/api/v4/earn/uni/lends", get(|| async { Json(json!([{ "currency": "USDT", "amount": "750.5" }])) }))
        .route("/api/v4/spot/accounts", get(|| async { Json(json!([{ "currency": "USDT", "available": "500", "locked": "0" }])) }))
        .route("/api/v4/spot/open_orders", get(|| async { Json(json!([])) }))
        .route("/api/v4/spot/tickers", get(|| async { Json(json!([{ "last": "90000" }])) }))
        .route("/api/v4/futures/usdt/accounts", get(|| async { Json(json!({ "total": "0" })) }))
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
    st.gate_fx_url = format!("http://{up_addr}/fx");
    st.gate_config_path = cfg_path.clone();
    st.telegram_api_base = format!("http://{up_addr}");

    let app = build_router(Arc::new(st));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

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
    assert_eq!(acc_res["history"].as_array().unwrap().len(), 1);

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
