use axum::{
    extract::Path as AxumPath,
    http::StatusCode,
    routing::{get, post, put},
    Json, Router,
};
use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::{json, Value};
use std::path::Path;
use std::sync::Arc;
use tokio::net::TcpListener;

#[tokio::test]
async fn propr_routes_enforce_lan_guard_config_orders_tp_sl_and_sse_stream() {
    let mock_propr = Router::new()
        .route("/users/me", get(|| async { Json(json!({ "userId": "u-99", "profile": { "username": "trader" } })) }))
        .route("/health/services", get(|| async { Json(json!({ "api": "ok" })) }))
        .route("/leverage-limits/effective", get(|| async { Json(json!({ "maxLeverage": 50 })) }))
        .route("/funded-accounts/book-accounts", get(|| async {
            Json(json!({ "data": [{ "accountId": "acc-1", "type": "a_book", "status": "active", "account": { "accountId": "acc-1", "balance": "10000" } }] }))
        }))
        .route("/challenges/attempts", get(|| async { Json(json!({ "data": [] })) }))
        .route("/accounts/{id}/daily-metrics", get(|| async { Json(json!({ "dayPnl": 120.0 })) }))
        .route("/accounts/{id}/positions", get(|| async { Json(json!({ "data": [] })) }))
        .route("/accounts/{id}/trades", get(|| async { Json(json!({ "data": [] })) }))
        .route("/accounts/{id}/margin-config", get(|| async {
            Json(json!({ "configId": "cfg-1", "asset": "xyz:GOLD", "marginMode": "cross", "leverage": 20 }))
        }))
        .route("/accounts/{id}/margin-config/{cid}", put(|| async {
            Json(json!({ "configId": "cfg-1", "asset": "xyz:GOLD", "marginMode": "isolated", "leverage": 10 }))
        }))
        .route(
            "/accounts/{id}/orders",
            get(|| async {
                Json(json!({
                    "data": [
                        { "orderId": "ord-stale", "status": "open", "reduceOnly": true, "positionId": "pos-1", "asset": "xyz:GOLD", "type": "take_profit_market" },
                        { "orderId": "ord-sl", "status": "open", "reduceOnly": true, "positionId": "pos-1", "asset": "xyz:GOLD", "type": "stop_market" }
                    ]
                }))
            })
            .post(|Json(body): Json<Value>| async move {
                Json(json!({ "data": body["orders"] }))
            }),
        )
        .route("/accounts/{id}/orders/{oid}/cancel", post(|AxumPath((_id, oid)): AxumPath<(String, String)>| async move {
            if oid == "ord-stale" {
                (StatusCode::BAD_REQUEST, Json(json!({ "code": "order_status_invalid", "message": "order_status_invalid: already filled" })))
            } else {
                (StatusCode::OK, Json(json!({ "orderId": oid, "status": "cancelled" })))
            }
        }))
        .route("/__hl_info", post(|| async { Json(json!({ "xyz:GOLD": "2650.5" })) }));

    let up_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let up_addr = up_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(up_listener, mock_propr).await.unwrap() });

    let cfg_path = std::env::temp_dir().join(format!("propr-test-cfg-{}.json", std::process::id()));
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
    st.propr_config_path = cfg_path.clone();
    st.propr_api_base_override = Some(format!("http://{up_addr}"));
    let app = build_router(Arc::new(st));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // 1. LAN guard blocks spoofed remote requests on all 5 routes
    for (method, path) in [
        ("GET", "/api/propr/account"),
        ("GET", "/api/propr/config"),
        ("GET", "/api/propr/margin-config?accountId=a&symbol=XAUUSD"),
        ("POST", "/api/propr/orders"),
        ("GET", "/api/propr/stream"),
    ] {
        let req = if method == "POST" {
            client.post(format!("http://{addr}{path}")).json(&json!({}))
        } else {
            client.get(format!("http://{addr}{path}"))
        };
        let resp = req.header("x-forwarded-for", "8.8.8.8").send().await.unwrap();
        assert_eq!(resp.status(), StatusCode::FORBIDDEN, "expected 403 on {method} {path}");
    }

    // 2. Unconfigured baseline checks
    let uncfg_acc: Value = client.get(format!("http://{addr}/api/propr/account")).send().await.unwrap().json().await.unwrap();
    assert_eq!(uncfg_acc["configured"], false);
    let uncfg_mc: Value = client.get(format!("http://{addr}/api/propr/margin-config?accountId=a&symbol=XAUUSD")).send().await.unwrap().json().await.unwrap();
    assert_eq!(uncfg_mc["configured"], false);
    assert_eq!(uncfg_mc["asset"], "xyz:GOLD");
    let uncfg_stream = client.get(format!("http://{addr}/api/propr/stream")).send().await.unwrap();
    assert_eq!(uncfg_stream.status(), StatusCode::BAD_REQUEST);

    // 3. Reject short key (< 12 chars), accept valid pk_live_... key -> verifies /users/me -> never leaks key
    let short = client.post(format!("http://{addr}/api/propr/config")).json(&json!({ "apiKey": "short_key" })).send().await.unwrap();
    assert_eq!(short.status(), StatusCode::BAD_REQUEST);
    let save_ok: Value = client
        .post(format!("http://{addr}/api/propr/config"))
        .json(&json!({ "apiKey": "pk_live_abcdefgh123456" }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(save_ok["configured"], true);
    assert_eq!(save_ok["verified"], true);
    assert_eq!(save_ok["apiKeyPreview"], "pk_l••••3456");

    // 4. GET /api/propr/account & PUT /api/propr/margin-config
    let acc_ok: Value = client.get(format!("http://{addr}/api/propr/account?force=1")).send().await.unwrap().json().await.unwrap();
    assert_eq!(acc_ok["selectedAccountId"], "acc-1");
    let put_mc: Value = client
        .put(format!("http://{addr}/api/propr/margin-config"))
        .json(&json!({ "accountId": "acc-1", "symbol": "XAUUSD", "marginMode": "isolated", "leverage": 10 }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(put_mc["config"]["marginMode"], "isolated");

    // 5. POST /api/propr/orders & PUT TP/SL validation + ignoring stale 400 order_status_invalid
    let post_ord: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "tp", "triggerPrice": 2690.0, "quantity": 0.05 }]
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(post_ord["orders"].as_array().unwrap().len(), 2);

    let bad_tp = client
        .put(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "positionId": "pos-1",
            "positionSide": "long", "quantity": 0.05, "tpPrice": 2600.0, "markPrice": 2650.0
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(bad_tp.status(), StatusCode::BAD_REQUEST);

    let good_tpsl: Value = client
        .put(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "positionId": "pos-1",
            "positionSide": "long", "quantity": 0.05, "tpPrice": 2700.0, "slPrice": 2630.0, "markPrice": 2650.0
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    // ord-stale returned order_status_invalid (ignored cleanly), ord-sl cancelled & counted
    assert_eq!(good_tpsl["cancelledOrderIds"], json!(["ord-sl"]));
    assert_eq!(good_tpsl["orders"].as_array().unwrap().len(), 2);

    // 6. SSE /api/propr/stream emits initial status event cleanly
    let mut sse_resp = client.get(format!("http://{addr}/api/propr/stream")).send().await.unwrap();
    assert_eq!(sse_resp.status(), StatusCode::OK);
    let first_chunk = sse_resp.chunk().await.unwrap().unwrap();
    assert!(String::from_utf8_lossy(&first_chunk).contains("\"type\":\"status\""));

    let _ = std::fs::remove_file(&cfg_path);
}
