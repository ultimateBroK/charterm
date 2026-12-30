use axum::{
    extract::{Path as AxumPath, Query as AxumQuery},
    http::StatusCode,
    routing::{get, post},
    Json, Router,
};
use charterm_server::build_router;
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use futures_util::SinkExt;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::Path;
use std::sync::Arc;
use tokio::net::TcpListener;
use tokio_tungstenite::tungstenite::Message as WsMessage;

#[tokio::test]
async fn propr_routes_enforce_lan_guard_config_orders_tp_sl_and_sse_stream() {
    let mock_propr = Router::new()
        .route("/users/me", get(|| async { Json(json!({ "userId": "u-99", "profile": { "username": "trader" } })) }))
        .route("/health/services", get(|| async { Json(json!({ "api": "ok" })) }))
        .route("/leverage-limits/effective", get(|| async { Json(json!({ "defaults": { "crypto": 2 }, "overrides": { "xyz:GOLD": 8 } })) }))
        .route("/book-account-issuances", get(|| async {
            Json(json!({ "data": [{ "accountId": "acc-1", "type": "a_book", "status": "active", "drawdownType": "trailing", "maxDrawdownPercent": "6", "maxDailyLossPercent": "3", "initialBalance": "10000", "account": { "accountId": "acc-1", "balance": "10250", "highWaterMark": "10300" } }] }))
        }))
        .route("/challenge-attempts", get(|| async { Json(json!({ "data": [] })) }))
        .route("/accounts/{id}/daily-metrics", get(|| async { Json(json!({ "startingBalance": "10000", "startingIsolatedPositionMargin": "0" })) }))
        .route("/accounts/{id}/positions", get(|| async {
            Json(json!({
                "data": [
                    { "positionId": "pos-1", "status": "open", "asset": "xyz:GOLD", "base": "GOLD", "quote": "USDC", "exchange": "hyperliquid", "positionSide": "long", "marginMode": "cross", "leverage": 10, "quantity": "0.1", "entryPrice": "2640", "markPrice": "2650", "marginUsed": "26.4", "realizedPnl": "0" },
                    { "positionId": "pos-0", "status": "closed", "asset": "xyz:GOLD", "base": "GOLD", "quote": "USDC", "exchange": "hyperliquid", "positionSide": "long", "marginMode": "cross", "leverage": 10, "quantity": "0", "entryPrice": "2600", "markPrice": "2610", "marginUsed": "0", "realizedPnl": "25" }
                ]
            }))
        }))
        .route("/accounts/{id}/trades", get(|| async { Json(json!({ "data": [] })) }))
        .route("/accounts/{id}/margin-config/{asset_or_cid}", get(|| async {
            Json(json!({ "configId": "cfg-1", "asset": "xyz:GOLD", "marginMode": "cross", "leverage": 20 }))
        }).put(|| async {
            Json(json!({ "configId": "cfg-1", "asset": "xyz:GOLD", "marginMode": "isolated", "leverage": 10 }))
        }))
        .route(
            "/accounts/{id}/orders",
            get(|AxumQuery(q): AxumQuery<HashMap<String, String>>| async move {
                let mut orders = vec![
                    json!({ "orderId": "ord-stale", "status": "open", "reduceOnly": true, "positionId": "pos-1", "asset": "xyz:GOLD", "type": "take_profit_market" }),
                    json!({ "orderId": "ord-sl", "status": "open", "reduceOnly": true, "positionId": "pos-1", "asset": "xyz:GOLD", "side": "sell", "type": "stop_market", "quantity": 0.1, "triggerPrice": 2600.0 })
                ];
                if q.get("status").map(String::as_str) == Some("open") {
                    orders.push(json!({ "orderId": "ord-open-1", "status": "open", "reduceOnly": false, "asset": "xyz:GOLD", "type": "limit" }));
                }
                Json(json!({ "data": orders }))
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
        .route("/__hl_info", post(|Json(body): Json<Value>| async move {
            assert_eq!(body["dex"], "xyz", "HIP-3 xyz:* mark lookup must pass dex=xyz");
            Json(json!({ "xyz:GOLD": "2650.5" }))
        }))
        .route("/__universe/config", get(|| async {
            Json(json!({ "data": [
                { "asset": "xyz:GOLD", "status": "whitelisted", "maxOrderNotionalValue": "50000", "feeSchedule": { "maker": "0.00015", "taker": "0.00045" } },
                { "asset": "xyz:SILVER", "feeSchedule": { "maker": "0.00015" } }
            ] }))
        }));

    let ws_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let ws_addr = ws_listener.local_addr().unwrap();
    let (ws_q_tx, mut ws_q_rx) = tokio::sync::mpsc::channel::<String>(4);
    tokio::spawn(async move {
        if let Ok((stream, _)) = ws_listener.accept().await {
            if let Ok(mut ws) = tokio_tungstenite::accept_async(stream).await {
                let _ = ws.send(WsMessage::Text(json!({
                    "type": "mark.updated",
                    "data": { "marks": { "hyperliquid": { "xyz:GOLD": "2662.25" } } },
                    "timestamp": 1700000001000i64
                }).to_string().into())).await;
                while let Some(msg) = ws_q_rx.recv().await {
                    if ws.send(WsMessage::Text(msg.into())).await.is_err() {
                        break;
                    }
                }
            }
        }
    });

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
    st.propr_ws_url_override = Some(format!("ws://{ws_addr}"));
    st.propr_risk_cache.lock().insert(
        "acc-1".to_string(),
        charterm_server::propr::safety::AccountRiskSnapshot {
            daily_loss_used_pct: Some(0.2),
            open_risk_pct: Some(0.5),
            open_margin_pct: None,
            equity: Some(10_000.0),
        },
    );
    let feed_hub = st.feed_hub.clone();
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
        ("GET", "/api/propr/safety"),
        ("PUT", "/api/propr/safety"),
        ("GET", "/api/propr/stream"),
    ] {
        let req = if method == "POST" {
            client.post(format!("http://{addr}{path}")).json(&json!({}))
        } else if method == "PUT" {
            client.put(format!("http://{addr}{path}")).json(&json!({}))
        } else {
            client.get(format!("http://{addr}{path}"))
        };
        let resp = req.header("x-forwarded-for", "8.8.8.8").send().await.unwrap();
        assert_eq!(resp.status(), StatusCode::FORBIDDEN, "expected 403 on {method} {path}");
    }

    // 2. Unconfigured baseline checks (all include ok: true & full unconfigured fields)
    let uncfg_acc: Value = client.get(format!("http://{addr}/api/propr/account")).send().await.unwrap().json().await.unwrap();
    assert_eq!(uncfg_acc["ok"], true);
    assert_eq!(uncfg_acc["configured"], false);
    assert!(uncfg_acc["closedPositions"].is_array());
    assert!(uncfg_acc["derivedPositions"].is_array());
    let uncfg_mc: Value = client.get(format!("http://{addr}/api/propr/margin-config?accountId=a&symbol=XAUUSD")).send().await.unwrap().json().await.unwrap();
    assert_eq!(uncfg_mc["ok"], true);
    assert_eq!(uncfg_mc["configured"], false);
    assert_eq!(uncfg_mc["asset"], "xyz:GOLD");
    assert_eq!(uncfg_mc["tradingMeta"]["asset"], "xyz:GOLD");
    let uncfg_stream = client.get(format!("http://{addr}/api/propr/stream")).send().await.unwrap();
    assert_eq!(uncfg_stream.status(), StatusCode::BAD_REQUEST);

    // 3. Reject short key (< 12 chars), accept valid pk_live_... key -> verifies /users/me -> never leaks key or raw builderCode
    let short = client.post(format!("http://{addr}/api/propr/config")).json(&json!({ "apiKey": "short_key" })).send().await.unwrap();
    assert_eq!(short.status(), StatusCode::BAD_REQUEST);
    let save_ok: Value = client
        .post(format!("http://{addr}/api/propr/config"))
        .json(&json!({ "apiKey": "pk_live_abcdefgh123456", "builderCode": "bld_secret_9876" }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(save_ok["ok"], true);
    assert_eq!(save_ok["configured"], true);
    assert_eq!(save_ok["verified"], true);
    assert_eq!(save_ok["apiKeyPreview"], "pk_l••••3456");
    assert_eq!(save_ok["hasBuilderCode"], true);
    assert!(save_ok.get("builderCode").is_none());
    assert!(save_ok["builderCodePreview"].as_str().unwrap_or("").contains("••••"));
    assert!(save_ok["availableEnvs"].is_object());

    // 4. GET /api/propr/account & PUT /api/propr/margin-config (normalized summary, derivedPositions, derivedRisk, closedPositions)
    let acc_ok: Value = client.get(format!("http://{addr}/api/propr/account?force=1")).send().await.unwrap().json().await.unwrap();
    assert_eq!(acc_ok["ok"], true);
    assert_eq!(acc_ok["selectedAccountId"], "acc-1");
    assert_eq!(acc_ok["selectedAccount"]["kind"], "funded_a_book");
    assert_eq!(acc_ok["selectedAccount"]["balance"], 10250.0);
    assert_eq!(acc_ok["selectedAccount"]["drawdownType"], "trailing");
    assert_eq!(acc_ok["openPositions"].as_array().unwrap().len(), 1);
    assert_eq!(acc_ok["closedPositions"].as_array().unwrap().len(), 1);
    assert_eq!(acc_ok["derivedPositions"].as_array().unwrap().len(), 1);
    assert!(acc_ok["derivedRisk"]["equity"].as_f64().unwrap() > 10250.0);

    let mc_get: Value = client.get(format!("http://{addr}/api/propr/margin-config?accountId=acc-1&symbol=XAUUSD")).send().await.unwrap().json().await.unwrap();
    assert_eq!(mc_get["ok"], true);
    assert_eq!(mc_get["config"]["configId"], "cfg-1");
    assert_eq!(mc_get["tradingMeta"]["takerFeeRate"], 0.00045);
    assert_eq!(mc_get["tradingMeta"]["takerFeeRateEstimated"], false);
    let no_taker: Value = client.get(format!("http://{addr}/api/propr/margin-config?accountId=acc-1&symbol=XAGUSD")).send().await.unwrap().json().await.unwrap();
    assert_eq!(no_taker["tradingMeta"]["takerFeeRateEstimated"], true);

    let put_mc: Value = client
        .put(format!("http://{addr}/api/propr/margin-config"))
        .json(&json!({ "accountId": "acc-1", "symbol": "XAUUSD", "marginMode": "isolated", "leverage": 10 }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(put_mc["ok"], true);
    assert_eq!(put_mc["config"]["marginMode"], "isolated");

    // 5. POST /api/propr/orders (with fresh quote, tight WS spread, SL risk & risk cache), idempotency replay/conflict, safety kill switch, DELETE ?all=1, & PUT TP/SL validation
    let mut spread_sse = client
        .get(format!("http://{addr}/api/propr/stream"))
        .send()
        .await
        .unwrap();
    let _ = ws_q_tx
        .send(
            json!({
                "type": "quote.updated",
                "data": { "quotes": { "hyperliquid": { "xyz:GOLD": { "bid": "2649.8", "ask": "2650.2" } } } },
                "timestamp": chrono::Utc::now().timestamp_millis()
            })
            .to_string(),
        )
        .await;
    {
        let mut sbuf = String::new();
        let deadline = tokio::time::Instant::now() + std::time::Duration::from_secs(3);
        while tokio::time::Instant::now() < deadline {
            if let Ok(Ok(Some(chunk))) = tokio::time::timeout(std::time::Duration::from_millis(500), spread_sse.chunk()).await {
                sbuf.push_str(&String::from_utf8_lossy(&chunk));
                if sbuf.contains("\"2650.2\"") {
                    break;
                }
            }
        }
        assert!(sbuf.contains("\"2650.2\""), "expected tight quote on SSE: {sbuf}");
    }
    feed_hub.ingest_tick(
        "XAUUSD",
        2650.0,
        chrono::Utc::now().timestamp_millis(),
        charterm_server::market::aggregator::CandleSource::ProprWs,
    );
    let post_ord: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .header("Idempotency-Key", "route-test-idem-1")
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2650.0,
            "conditionalLegs": [
                { "kind": "tp", "triggerPrice": 2690.0, "quantity": 0.05 },
                { "kind": "sl", "triggerPrice": 2640.0, "quantity": 0.05 }
            ]
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(post_ord["ok"], true);
    assert_eq!(post_ord["orders"].as_array().unwrap().len(), 3);

    let replayed: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .header("Idempotency-Key", "route-test-idem-1")
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2650.0,
            "conditionalLegs": [
                { "kind": "tp", "triggerPrice": 2690.0, "quantity": 0.05 },
                { "kind": "sl", "triggerPrice": 2640.0, "quantity": 0.05 }
            ]
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(replayed["ok"], true);
    assert_eq!(replayed["replayed"], true);

    let conflict_resp = client
        .post(format!("http://{addr}/api/propr/orders"))
        .header("Idempotency-Key", "route-test-idem-1")
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.10, "markPrice": 2650.0
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(conflict_resp.status(), StatusCode::CONFLICT);

    // Volatile markPrice change still replays identically
    let mark_retry: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .header("Idempotency-Key", "route-test-idem-1")
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2651.25,
            "conditionalLegs": [
                { "kind": "tp", "triggerPrice": 2690.0, "quantity": 0.05 },
                { "kind": "sl", "triggerPrice": 2640.0, "quantity": 0.05 }
            ]
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(mark_retry["replayed"], true);

    // Mutating deterministic order-intent fields with same Idempotency-Key must return 409
    for mismatched in [
        json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "tp", "triggerPrice": 2695.0, "quantity": 0.05 }]
        }),
        json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2650.0
        }),
        json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2650.0, "timeInForce": "ioc",
            "conditionalLegs": [{ "kind": "tp", "triggerPrice": 2690.0, "quantity": 0.05 }]
        }),
        json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2650.0, "positionSide": "short",
            "conditionalLegs": [{ "kind": "tp", "triggerPrice": 2690.0, "quantity": 0.05 }]
        }),
        json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2650.0, "positionId": "pos-99",
            "conditionalLegs": [{ "kind": "tp", "triggerPrice": 2690.0, "quantity": 0.05 }]
        }),
    ] {
        let resp = client
            .post(format!("http://{addr}/api/propr/orders"))
            .header("Idempotency-Key", "route-test-idem-1")
            .json(&mismatched)
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::CONFLICT, "expected 409 for {mismatched}");
    }

    // Enable kill switch via PUT /api/propr/safety -> blocks opening order (423), allows reduceOnly (200)
    let bad_safety = client
        .put(format!("http://{addr}/api/propr/safety"))
        .json(&json!({
            "killSwitch": false,
            "maxQuoteAgeMs": -1,
            "maxDeviationBps": 150.0,
            "maxSpreadBps": 80.0,
            "maxOpenRiskPct": 5.0,
            "maxDailyLossPct": 3.0
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(bad_safety.status(), StatusCode::BAD_REQUEST);

    let put_safety: Value = client
        .put(format!("http://{addr}/api/propr/safety"))
        .json(&json!({
            "killSwitch": true,
            "maxQuoteAgeMs": 10000,
            "maxDeviationBps": 150.0,
            "maxSpreadBps": 80.0,
            "maxOpenRiskPct": 5.0,
            "maxDailyLossPct": 3.0
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(put_safety["ok"], true);
    assert_eq!(put_safety["config"]["killSwitch"], true);

    let blocked_open = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "chase", "side": "buy",
            "quantity": 0.05, "markPrice": 2650.0
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(blocked_open.status(), StatusCode::LOCKED);

    let allowed_reduce = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "market", "side": "sell",
            "quantity": 0.05, "reduceOnly": true, "positionSide": "long"
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(allowed_reduce.status(), StatusCode::OK);

    // closePosition=true without reduceOnly=true must be rejected with 400
    let spoof_close_resp = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "market", "side": "sell",
            "quantity": 0.05, "closePosition": true, "reduceOnly": false, "positionSide": "long"
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(spoof_close_resp.status(), StatusCode::BAD_REQUEST);

    // Blank Idempotency-Key header falls back to body.idempotencyKey
    let blank_hdr_1: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .header("Idempotency-Key", "   ")
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "market", "side": "sell",
            "quantity": 0.05, "reduceOnly": true, "positionSide": "long",
            "idempotencyKey": "body-fallback-key-1"
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(blank_hdr_1["ok"], true);
    let blank_hdr_2: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .header("Idempotency-Key", "   ")
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "orderKind": "market", "side": "sell",
            "quantity": 0.05, "reduceOnly": true, "positionSide": "long",
            "idempotencyKey": "body-fallback-key-1"
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(blank_hdr_2["ok"], true);
    assert_eq!(blank_hdr_2["replayed"], true);

    let safety_get: Value = client
        .get(format!("http://{addr}/api/propr/safety"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(safety_get["ok"], true);
    assert!(safety_get["auditLog"].as_array().unwrap().len() >= 4);

    let del_all: Value = client
        .delete(format!("http://{addr}/api/propr/orders?accountId=acc-1&all=1"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(del_all["ok"], true);
    assert!(del_all["cancelledCount"].as_u64().unwrap() >= 2);

    let neg_tp_no_mark = client
        .put(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "positionId": "pos-1",
            "positionSide": "long", "quantity": 0.05, "tpPrice": -10.0
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(neg_tp_no_mark.status(), StatusCode::BAD_REQUEST);

    let bad_leg_kind = client
        .put(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-1", "symbol": "XAUUSD", "positionId": "pos-1",
            "positionSide": "long", "quantity": 0.05,
            "conditionalLegs": [{ "kind": "invalid", "triggerPrice": 2600.0, "quantity": 0.05 }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(bad_leg_kind.status(), StatusCode::BAD_REQUEST);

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
    assert_eq!(good_tpsl["ok"], true);
    // ord-stale returned order_status_invalid (ignored cleanly), ord-sl cancelled & counted
    assert_eq!(good_tpsl["cancelledOrderIds"], json!(["ord-sl"]));
    assert_eq!(good_tpsl["orders"].as_array().unwrap().len(), 2);

    // 6. SSE /api/propr/stream connects over WS, forwards mark.updated & top-level order.filled without wrapping
    let mut sse_resp = client.get(format!("http://{addr}/api/propr/stream")).send().await.unwrap();
    assert_eq!(sse_resp.status(), StatusCode::OK);
    let _ = ws_q_tx
        .send(
            json!({
                "type": "order.filled",
                "data": { "orderId": "ord-ws-1" },
                "timestamp": 1700000002000i64
            })
            .to_string(),
        )
        .await;
    let mut sse_buf = String::new();
    let mut got_order_filled = false;
    let deadline = tokio::time::Instant::now() + std::time::Duration::from_secs(3);
    while tokio::time::Instant::now() < deadline {
        match tokio::time::timeout(std::time::Duration::from_millis(500), sse_resp.chunk()).await {
            Ok(Ok(Some(chunk))) => {
                sse_buf.push_str(&String::from_utf8_lossy(&chunk));
                if sse_buf.contains("\"type\":\"order.filled\"") {
                    got_order_filled = true;
                    break;
                }
            }
            _ => break,
        }
    }
    assert!(sse_buf.contains("\"type\":\"status\""));
    assert!(sse_buf.contains("\"type\":\"mark.updated\""), "expected live mark.updated event, got: {sse_buf}");
    assert!(got_order_filled, "expected top-level order.filled event, got: {sse_buf}");

    let _ = std::fs::remove_file(&cfg_path);
}

#[tokio::test]
async fn propr_orders_enforce_ws_spread_and_sl_order_risk_cap_and_preserve_reduce_only() {
    let mock_propr = Router::new()
        .route(
            "/accounts/{id}/orders",
            post(|Json(body): Json<Value>| async move { Json(json!({ "data": body["orders"] })) }),
        );
    let up_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let up_addr = up_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(up_listener, mock_propr).await.unwrap() });

    let (ws_cmd_tx, mut ws_cmd_rx) = tokio::sync::mpsc::channel::<String>(4);
    let ws_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let ws_addr = ws_listener.local_addr().unwrap();
    tokio::spawn(async move {
        if let Ok((stream, _)) = ws_listener.accept().await {
            if let Ok(mut ws) = tokio_tungstenite::accept_async(stream).await {
                while let Some(msg) = ws_cmd_rx.recv().await {
                    if ws.send(WsMessage::Text(msg.into())).await.is_err() {
                        break;
                    }
                }
            }
        }
    });

    let cfg_path = std::env::temp_dir().join(format!(
        "propr-safety-test-cfg-{}.json",
        std::process::id()
    ));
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
    st.propr_ws_url_override = Some(format!("ws://{ws_addr}"));
    let state = Arc::new(st);
    let app = build_router(Arc::clone(&state));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // Save config without /users/me check
    let save_cfg = client
        .post(format!("http://{addr}/api/propr/config"))
        .json(&json!({ "apiKey": "pk_live_safetytest123456", "testConnection": false }))
        .send()
        .await
        .unwrap();
    assert_eq!(save_cfg.status(), StatusCode::OK);

    // Seed fresh tick so STALE_QUOTE does not trigger
    state.feed_hub.ingest_tick(
        "XAUUSD",
        2650.0,
        chrono::Utc::now().timestamp_millis(),
        charterm_server::market::aggregator::CandleSource::ProprWs,
    );

    // Connect Propr WS via SSE stream and push a wide quote (~152.6 bps > default 80 bps)
    let mut sse_resp = client
        .get(format!("http://{addr}/api/propr/stream"))
        .send()
        .await
        .unwrap();
    assert_eq!(sse_resp.status(), StatusCode::OK);
    ws_cmd_tx
        .send(
            json!({
                "type": "quote.updated",
                "data": { "quotes": { "hyperliquid": { "xyz:GOLD": { "bid": "2600.0", "ask": "2640.0" } } } },
                "timestamp": chrono::Utc::now().timestamp_millis()
            })
            .to_string(),
        )
        .await
        .unwrap();

    async fn wait_for_sse(sse_resp: &mut reqwest::Response, needle: &str) -> bool {
        let mut buf = String::new();
        let deadline = tokio::time::Instant::now() + std::time::Duration::from_secs(3);
        while tokio::time::Instant::now() < deadline {
            match tokio::time::timeout(std::time::Duration::from_millis(500), sse_resp.chunk()).await {
                Ok(Ok(Some(chunk))) => {
                    buf.push_str(&String::from_utf8_lossy(&chunk));
                    if buf.contains(needle) {
                        return true;
                    }
                }
                _ => break,
            }
        }
        false
    }
    assert!(wait_for_sse(&mut sse_resp, "\"2640.0\"").await, "expected wide quote on SSE");

    // 1. Opening order blocked with 422 ABNORMAL_SPREAD
    let wide_resp = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-risk", "symbol": "XAUUSD", "orderKind": "market", "side": "buy",
            "quantity": 0.1, "markPrice": 2650.0
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(wide_resp.status(), StatusCode::UNPROCESSABLE_ENTITY);
    let wide_json: Value = wide_resp.json().await.unwrap();
    assert_eq!(wide_json["code"], "ABNORMAL_SPREAD");

    // 2. reduceOnly bypasses ABNORMAL_SPREAD
    let reduce_wide = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-risk", "symbol": "XAUUSD", "orderKind": "market", "side": "sell",
            "quantity": 0.1, "reduceOnly": true, "positionSide": "long"
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(reduce_wide.status(), StatusCode::OK);

    // 3. Push tight quote (~3.77 bps) and seed equity + open risk at 4.8% (cap 5.0%)
    ws_cmd_tx
        .send(
            json!({
                "type": "quote.updated",
                "data": { "quotes": { "hyperliquid": { "xyz:GOLD": { "bid": "2649.5", "ask": "2650.5" } } } },
                "timestamp": chrono::Utc::now().timestamp_millis()
            })
            .to_string(),
        )
        .await
        .unwrap();
    assert!(wait_for_sse(&mut sse_resp, "\"2650.5\"").await, "expected tight quote on SSE");

    *state.propr_cache.lock() = Some(json!({
        "selectedAccountId": "acc-risk",
        "derivedRisk": { "dailyLossUsedPct": 0.5, "equity": 10000.0 },
        "derivedPositions": [{
            "asset": "xyz:GOLD",
            "positionSide": "long",
            "quantity": 10.0,
            "entryPrice": 2650.0,
            "marginUsed": 999.0
        }],
        "openOrders": [{
            "asset": "xyz:GOLD",
            "side": "sell",
            "orderKind": "stop_market",
            "reduceOnly": true,
            "quantity": 10.0, "triggerPrice": 2602.0
        }]
    }));
    // Open SL risk: |2650 - 2602| * 10 / 10000 * 100 = 4.8% (ignores marginUsed=999.0)

    // Order risk: |2650 - 2620| * 1.0 / 10000 * 100 = 0.3% => projected 5.1% > 5.0%
    let over_risk = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-risk", "symbol": "XAUUSD", "orderKind": "market", "side": "buy",
            "quantity": 1.0, "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "sl", "triggerPrice": 2620.0, "quantity": 1.0 }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(over_risk.status(), StatusCode::FORBIDDEN);
    let over_risk_json: Value = over_risk.json().await.unwrap();
    assert_eq!(over_risk_json["code"], "OPEN_RISK_CAP");

    // Post-invalidation: retained propr_risk_cache preserves equity & open_risk_pct
    *state.propr_cache.lock() = None;
    let over_risk_after_clear = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-risk", "symbol": "XAUUSD", "orderKind": "market", "side": "buy",
            "quantity": 1.0, "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "sl", "triggerPrice": 2620.0, "quantity": 1.0 }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(over_risk_after_clear.status(), StatusCode::FORBIDDEN);

    // Order risk within cap: |2650 - 2640| * 1.0 / 10000 * 100 = 0.1% => projected 4.9% <= 5.0%
    let ok_risk = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-risk", "symbol": "XAUUSD", "orderKind": "market", "side": "buy",
            "quantity": 1.0, "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "sl", "triggerPrice": 2640.0, "quantity": 1.0 }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(ok_risk.status(), StatusCode::OK);

    // reduceOnly bypasses OPEN_RISK_CAP even with large SL distance
    let reduce_ok = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-risk", "symbol": "XAUUSD", "orderKind": "market", "side": "sell",
            "quantity": 1.0, "reduceOnly": true, "positionSide": "long"
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(reduce_ok.status(), StatusCode::OK);

    drop(sse_resp);
    drop(ws_cmd_tx);
    let _ = std::fs::remove_file(&cfg_path);
}

#[tokio::test]
async fn propr_orders_auto_links_filled_order_to_signal_and_preserves_order_on_link_error() {
    use charterm_server::db::candle_db::HistoricalCandleSource;
    use charterm_server::db::signal_repo::{
        get_tracked_signal_by_id, list_signal_state_events, sync_playbook_signal_lifecycle,
        SyncPlaybookSignalInput,
    };
    use charterm_server::routes::desk_price_action::{
        PriceActionScorecard, PriceActionSignalOut, ScorecardItem,
    };

    let mock_propr = Router::new().route(
        "/accounts/{id}/orders",
        post(|Json(body): Json<Value>| async move {
            let orders: Vec<Value> = body["orders"]
                .as_array()
                .cloned()
                .unwrap_or_default()
                .into_iter()
                .enumerate()
                .map(|(idx, mut o)| {
                    if let Some(obj) = o.as_object_mut() {
                        let oid = format!("propr-fill-{}", obj["intentId"].as_str().unwrap_or(&idx.to_string()));
                        obj.insert("orderId".into(), json!(oid));
                        obj.insert("status".into(), json!("filled"));
                        obj.insert("filledQuantity".into(), obj["quantity"].clone());
                        obj.insert("avgFillPrice".into(), json!("2651.325"));
                    }
                    o
                })
                .collect();
            Json(json!({ "data": orders }))
        }),
    );

    let up_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let up_addr = up_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(up_listener, mock_propr).await.unwrap() });

    let cfg_path = std::env::temp_dir().join(format!(
        "propr-autolink-test-cfg-{}.json",
        std::process::id()
    ));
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
    let (auto_ws_tx, mut auto_ws_rx) = tokio::sync::mpsc::channel::<String>(8);
    let auto_ws_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let auto_ws_addr = auto_ws_listener.local_addr().unwrap();
    tokio::spawn(async move {
        if let Ok((stream, _)) = auto_ws_listener.accept().await {
            if let Ok(mut ws) = tokio_tungstenite::accept_async(stream).await {
                while let Some(msg) = auto_ws_rx.recv().await {
                    if ws.send(WsMessage::Text(msg.into())).await.is_err() {
                        break;
                    }
                }
            }
        }
    });
    st.propr_ws_url_override = Some(format!("ws://{auto_ws_addr}"));
    st.propr_risk_cache.lock().insert(
        "acc-auto".to_string(),
        charterm_server::propr::safety::AccountRiskSnapshot {
            daily_loss_used_pct: Some(0.2),
            open_risk_pct: Some(0.5),
            open_margin_pct: None,
            equity: Some(10_000.0),
        },
    );
    let state = Arc::new(st);

    let now_ms = chrono::Utc::now().timestamp_millis();
    state.feed_hub.ingest_tick(
        "XAUUSD",
        2650.0,
        now_ms,
        charterm_server::market::aggregator::CandleSource::ProprWs,
    );
    let confirmed_ms = now_ms - 300_000;
    let sig = PriceActionSignalOut {
        symbol: "XAUUSD".to_string(),
        timeframe: "m5".to_string(),
        htf_timeframe: "h1".to_string(),
        stance: "buy".to_string(),
        setup: "trend_pullback".to_string(),
        setup_name_vi: "Hồi quy",
        setup_name_en: "Trend Pullback",
        execution_model: "confirmation",
        execution_status: "in_zone",
        confirmed_bar_time: confirmed_ms,
        entry_price: 2650.0,
        entry_min: 2649.0,
        entry_max: 2651.0,
        stop_loss: 2640.0,
        take_profit1: 2670.0,
        take_profit2: 2680.0,
        rr_ratio: 2.0,
        invalidation: "SL".to_string(),
        invalidation_vi: "SL".to_string(),
        lot_size: 0.1,
        risk_usd: 100.0,
        risk_percent: 1.0,
        account_balance: 10_000.0,
        scorecard: PriceActionScorecard {
            total_score: 8,
            max_possible_score: 9,
            grade: "A",
            direction: "buy".to_string(),
            htf_bias: "bullish".to_string(),
            executable: true,
            suggested_risk_pct: 1.0,
            action_vi: "Vào lệnh",
            action_en: "Execute",
            items: vec![ScorecardItem {
                id: "htf",
                name: "HTF",
                name_vi: "HTF",
                max_score: 2,
                score: 2,
                reason: "ok".to_string(),
                reason_vi: "ok".to_string(),
            }],
        },
        executable: true,
        notes_vi: vec![],
        notes_en: vec![],
        timestamp: confirmed_ms,
        outcome: None,
        alternatives: None,
    };
    let sig_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_ms + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    let app = build_router(Arc::clone(&state));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    let save_cfg = client
        .post(format!("http://{addr}/api/propr/config"))
        .json(&json!({ "apiKey": "pk_live_autolink123456", "testConnection": false }))
        .send()
        .await
        .unwrap();
    assert_eq!(save_cfg.status(), StatusCode::OK);

    // Seed fresh tight WS quotes for XAUUSD and EURUSD so strict safety checks pass
    let mut auto_sse = client
        .get(format!("http://{addr}/api/propr/stream"))
        .send()
        .await
        .unwrap();
    let _ = auto_ws_tx
        .send(
            json!({
                "type": "quote.updated",
                "data": { "quotes": { "hyperliquid": {
                    "xyz:GOLD": { "bid": "2649.8", "ask": "2650.2" },
                    "xyz:EUR": { "bid": "1.0849", "ask": "1.0851" },
                    "EURUSD": { "bid": "1.0849", "ask": "1.0851" }
                } } },
                "timestamp": chrono::Utc::now().timestamp_millis()
            })
            .to_string(),
        )
        .await;
    {
        let mut abuf = String::new();
        let deadline = tokio::time::Instant::now() + std::time::Duration::from_secs(3);
        while tokio::time::Instant::now() < deadline {
            if let Ok(Ok(Some(chunk))) = tokio::time::timeout(std::time::Duration::from_millis(500), auto_sse.chunk()).await {
                abuf.push_str(&String::from_utf8_lossy(&chunk));
                if abuf.contains("\"1.0851\"") {
                    break;
                }
            }
        }
        assert!(abuf.contains("\"1.0851\""), "expected auto-link WS quotes on SSE: {abuf}");
    }

    // 1. Filled order with valid signalId auto-links execution and records source_divergence_bps
    let ok_resp = client
        .post(format!("http://{addr}/api/propr/orders"))
        .header("Idempotency-Key", "autolink-idem-1")
        .json(&json!({
            "accountId": "acc-auto",
            "symbol": "XAUUSD",
            "orderKind": "market",
            "side": "buy",
            "quantity": 0.1,
            "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "sl", "triggerPrice": 2640.0, "quantity": 0.1 }],
            "signalId": sig_id,
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(ok_resp.status(), StatusCode::OK);
    let ok_json: Value = ok_resp.json().await.unwrap();
    assert_eq!(ok_json["ok"], true);
    assert_eq!(ok_json["filledPrice"], 2651.325);
    assert_eq!(ok_json["signalLink"]["linked"], true);
    assert_eq!(ok_json["signalLink"]["verifiedByBroker"], true);

    let linked_rec = get_tracked_signal_by_id(&state.main_db, &sig_id).unwrap().unwrap();
    assert_eq!(linked_rec.execution_source.as_deref(), Some("propr"));
    assert_eq!(linked_rec.actual_fill_price, Some(2651.325));
    let expected_order_id = ok_json["signalLink"]["executionVenueOrderId"].as_str().unwrap();
    assert_eq!(
        linked_rec.execution_venue_order_id.as_deref(),
        Some(expected_order_id)
    );
    let div_bps = linked_rec.source_divergence_bps.unwrap();
    assert!((div_bps - 5.0).abs() < 1e-6, "expected +5.0 bps divergence, got {div_bps}");
    let events = list_signal_state_events(&state.main_db, &sig_id).unwrap();
    assert!(events
        .iter()
        .any(|e| e.reason.as_deref().is_some_and(|r| r.starts_with("execution_linked_verified:propr:"))));

    // 2. Retry with same Idempotency-Key WITHOUT signalId replays cleanly (hash compatibility preserved).
    let replay_json: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .header("Idempotency-Key", "autolink-idem-1")
        .json(&json!({
            "accountId": "acc-auto",
            "symbol": "XAUUSD",
            "orderKind": "market",
            "side": "buy",
            "quantity": 0.1,
            "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "sl", "triggerPrice": 2640.0, "quantity": 0.1 }]
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(replay_json["ok"], true);
    assert_eq!(replay_json["replayed"], true);

    // 3. Filled order with missing signalId still returns HTTP 200 ok=true and logs link error in audit log.
    let err_link_resp = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-auto",
            "symbol": "XAUUSD",
            "orderKind": "market",
            "side": "buy",
            "quantity": 0.1,
            "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "sl", "triggerPrice": 2640.0, "quantity": 0.1 }],
            "signalId": "sig_does_not_exist"
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(err_link_resp.status(), StatusCode::OK);
    let err_link_json: Value = err_link_resp.json().await.unwrap();
    assert_eq!(err_link_json["ok"], true);
    assert_eq!(err_link_json["signalLink"]["linked"], false);

    let safety_get: Value = client
        .get(format!("http://{addr}/api/propr/safety"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    let logs = safety_get["auditLog"].as_array().unwrap();
    assert!(
        logs.iter().any(|l| l["railBlockedReason"]
            .as_str()
            .is_some_and(|r| r.contains("signal_link_error:") && r.contains("Signal not found"))),
        "expected audit log to capture signal_link_error, got: {logs:?}"
    );

    // 4. Auto-link rejects mismatched symbol, mismatched side, and reduceOnly exit while keeping HTTP 200 ok=true.
    let sig_2_ms = confirmed_ms + 300_000;
    let mut sig_2 = sig.clone();
    sig_2.symbol = "XAUUSD".to_string();
    sig_2.timeframe = "m15".to_string();
    sig_2.confirmed_bar_time = sig_2_ms;
    sig_2.timestamp = sig_2_ms;
    let sig_2_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m15",
        signal: &sig_2,
        ltf_bars: &[],
        live_bar: None,
        now_ms: sig_2_ms + 1_000,
        main_db: &state.main_db,
        candle_db: Some(&state.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;

    state.feed_hub.ingest_tick(
        "EURUSD",
        1.0850,
        now_ms,
        charterm_server::market::aggregator::CandleSource::ProprWs,
    );
    let sym_mismatch: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-auto", "symbol": "EURUSD", "orderKind": "market", "side": "buy",
            "quantity": 0.1, "markPrice": 1.0850,
            "conditionalLegs": [{ "kind": "sl", "triggerPrice": 1.0800, "quantity": 0.1 }],
            "signalId": sig_2_id
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(sym_mismatch["ok"], true);
    assert_eq!(sym_mismatch["signalLink"]["linked"], false);

    let side_mismatch: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-auto", "symbol": "XAUUSD", "orderKind": "market", "side": "sell",
            "quantity": 0.1, "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "sl", "triggerPrice": 2660.0, "quantity": 0.1 }],
            "signalId": sig_2_id
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(side_mismatch["ok"], true);
    assert_eq!(side_mismatch["signalLink"]["linked"], false);

    let reduce_only_resp: Value = client
        .post(format!("http://{addr}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-auto", "symbol": "XAUUSD", "orderKind": "market", "side": "buy",
            "quantity": 0.1, "reduceOnly": true, "positionSide": "short", "signalId": sig_2_id
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(reduce_only_resp["ok"], true);
    assert_eq!(reduce_only_resp["signalLink"]["linked"], false);

    assert!(get_tracked_signal_by_id(&state.main_db, &sig_2_id)
        .unwrap()
        .unwrap()
        .actual_fill_price
        .is_none());

    // 5. Missing filled entry orderId (even when an unfilled SL leg has an orderId) fails link cleanly without 500.
    let mock_no_entry_id = Router::new().route(
        "/accounts/{id}/orders",
        post(|| async {
            Json(json!({
                "data": [
                    { "status": "filled", "filledQuantity": "0.1", "avgFillPrice": "2650.5", "reduceOnly": false },
                    { "orderId": "leg-sl-99", "status": "open", "reduceOnly": true }
                ]
            }))
        }),
    );
    let no_id_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let no_id_addr = no_id_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(no_id_listener, mock_no_entry_id).await.unwrap() });
    let mut st_no_id = AppState::for_test(
        MainDb::open_in_memory(&drizzle_dir).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        std::env::temp_dir(),
        std::env::temp_dir(),
        std::env::temp_dir(),
    );
    let no_id_cfg = std::env::temp_dir().join(format!(
        "propr-autolink-noid-cfg-{}.json",
        std::process::id()
    ));
    st_no_id.propr_config_path = no_id_cfg.clone();
    st_no_id.propr_api_base_override = Some(format!("http://{no_id_addr}"));
    let (noid_ws_tx, mut noid_ws_rx) = tokio::sync::mpsc::channel::<String>(4);
    let noid_ws_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let noid_ws_addr = noid_ws_listener.local_addr().unwrap();
    tokio::spawn(async move {
        if let Ok((stream, _)) = noid_ws_listener.accept().await {
            if let Ok(mut ws) = tokio_tungstenite::accept_async(stream).await {
                while let Some(msg) = noid_ws_rx.recv().await {
                    if ws.send(WsMessage::Text(msg.into())).await.is_err() {
                        break;
                    }
                }
            }
        }
    });
    st_no_id.propr_ws_url_override = Some(format!("ws://{noid_ws_addr}"));
    st_no_id.propr_risk_cache.lock().insert(
        "acc-auto".to_string(),
        charterm_server::propr::safety::AccountRiskSnapshot {
            daily_loss_used_pct: Some(0.2),
            open_risk_pct: Some(0.5),
            open_margin_pct: None,
            equity: Some(10_000.0),
        },
    );
    let state_no_id = Arc::new(st_no_id);
    state_no_id.feed_hub.ingest_tick(
        "XAUUSD",
        2650.0,
        now_ms,
        charterm_server::market::aggregator::CandleSource::ProprWs,
    );
    let sig_no_id = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
        symbol: "XAUUSD",
        timeframe: "m5",
        signal: &sig,
        ltf_bars: &[],
        live_bar: None,
        now_ms: confirmed_ms + 1_000,
        main_db: &state_no_id.main_db,
        candle_db: Some(&state_no_id.candle_db),
        candle_source: Some(HistoricalCandleSource::Gate),
    })
    .unwrap()
    .open_signal
    .unwrap()
    .id;
    let app_no_id = build_router(Arc::clone(&state_no_id));
    let l_no_id = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr_no_id = l_no_id.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(l_no_id, app_no_id).await.unwrap() });
    let _ = client
        .post(format!("http://{addr_no_id}/api/propr/config"))
        .json(&json!({ "apiKey": "pk_live_noidtest123456", "testConnection": false }))
        .send()
        .await
        .unwrap();
    let mut noid_sse = client
        .get(format!("http://{addr_no_id}/api/propr/stream"))
        .send()
        .await
        .unwrap();
    let _ = noid_ws_tx
        .send(
            json!({
                "type": "quote.updated",
                "data": { "quotes": { "hyperliquid": { "xyz:GOLD": { "bid": "2649.8", "ask": "2650.2" } } } },
                "timestamp": chrono::Utc::now().timestamp_millis()
            })
            .to_string(),
        )
        .await;
    {
        let mut nbuf = String::new();
        let deadline = tokio::time::Instant::now() + std::time::Duration::from_secs(3);
        while tokio::time::Instant::now() < deadline {
            if let Ok(Ok(Some(chunk))) = tokio::time::timeout(std::time::Duration::from_millis(500), noid_sse.chunk()).await {
                nbuf.push_str(&String::from_utf8_lossy(&chunk));
                if nbuf.contains("\"2650.2\"") {
                    break;
                }
            }
        }
        assert!(nbuf.contains("\"2650.2\""), "expected no-id WS quote on SSE: {nbuf}");
    }
    let no_id_resp: Value = client
        .post(format!("http://{addr_no_id}/api/propr/orders"))
        .json(&json!({
            "accountId": "acc-auto", "symbol": "XAUUSD", "orderKind": "market", "side": "buy",
            "quantity": 0.1, "markPrice": 2650.0,
            "conditionalLegs": [{ "kind": "sl", "triggerPrice": 2640.0, "quantity": 0.1 }],
            "signalId": sig_no_id
        }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(no_id_resp["ok"], true);
    assert_eq!(no_id_resp["signalLink"]["linked"], false);
    assert!(get_tracked_signal_by_id(&state_no_id.main_db, &sig_no_id)
        .unwrap()
        .unwrap()
        .actual_fill_price
        .is_none());

    let _ = std::fs::remove_file(&no_id_cfg);
    let _ = std::fs::remove_file(&cfg_path);
}
