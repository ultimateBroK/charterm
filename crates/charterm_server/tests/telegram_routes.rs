use axum::{body::Bytes, routing::post, Json, Router};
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
async fn telegram_routes_enforce_lan_guard_and_dispatch_demo_charts_and_texts() {
    let text_count = Arc::new(AtomicUsize::new(0));
    let photo_count = Arc::new(AtomicUsize::new(0));
    let tc = Arc::clone(&text_count);
    let pc = Arc::clone(&photo_count);

    let mock_tg = Router::new()
        .route(
            "/botTEST_TOKEN/sendMessage",
            post(move |Json(b): Json<Value>| {
                let n = tc.fetch_add(1, Ordering::SeqCst);
                async move {
                    assert!(b.get("text").is_some());
                    (axum::http::StatusCode::OK, Json(json!({ "ok": true, "result": { "message_id": 100 + n } })))
                }
            }),
        )
        .route(
            "/botTEST_TOKEN/sendPhoto",
            post(move |raw: Bytes| {
                let n = pc.fetch_add(1, Ordering::SeqCst);
                async move {
                    assert!(raw.windows(8).any(|w| w == b"\x89PNG\r\n\x1a\n"));
                    (axum::http::StatusCode::OK, Json(json!({ "ok": true, "result": { "message_id": 200 + n } })))
                }
            }),
        );
    let tg_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let tg_addr = tg_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(tg_listener, mock_tg).await.unwrap() });

    let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir();
    let mut st = AppState::for_test(
        MainDb::open_in_memory(&drizzle_dir).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        tmp.clone(),
        tmp.clone(),
        tmp,
    );
    st.gate_rest = charterm_server::market::gate_client::GateRestClient::with_base(
        reqwest::Client::new(),
        "http://127.0.0.1:1".into(),
    );
    st.telegram_api_base = format!("http://{tg_addr}");
    let app = build_router(Arc::new(st));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // 1. LAN guard blocks spoofed X-Forwarded-For across Telegram endpoints
    for ep in [
        "/api/telegram/test",
        "/api/telegram/test-chart",
        "/api/telegram/send-positions",
        "/api/telegram/send-direct-positions",
        "/api/telegram/send-position-charts",
        "/api/telegram/send-account-growth",
    ] {
        let resp = client
            .post(format!("http://{addr}{ep}"))
            .header("x-forwarded-for", "8.8.8.8")
            .json(&json!({}))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), reqwest::StatusCode::FORBIDDEN, "expected 403 on {ep}");
    }

    // 2. Missing botToken / chatId -> 400 VALIDATION_ERROR
    let bad = client
        .post(format!("http://{addr}/api/telegram/test"))
        .json(&json!({ "botToken": "", "chatId": "" }))
        .send()
        .await
        .unwrap();
    assert_eq!(bad.status(), reqwest::StatusCode::BAD_REQUEST);

    // 3. /api/telegram/test
    let ok_test: Value = client
        .post(format!("http://{addr}/api/telegram/test"))
        .json(&json!({ "botToken": "TEST_TOKEN", "chatId": "-1001" }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(ok_test["success"], true);
    assert_eq!(text_count.load(Ordering::SeqCst), 1);

    // 4. /api/telegram/test-chart (synthetic fallback renders PNG offline)
    let ok_tc: Value = client
        .post(format!("http://{addr}/api/telegram/test-chart"))
        .json(&json!({ "botToken": "TEST_TOKEN", "chatId": "-1001", "symbol": "XYZTEST", "type": "BUY" }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(ok_tc["success"], true);
    assert!(photo_count.load(Ordering::SeqCst) >= 1);

    // 5. /api/telegram/send-position-charts (demo: true) & /send-account-growth (demo: true)
    let ok_charts: Value = client
        .post(format!("http://{addr}/api/telegram/send-position-charts"))
        .json(&json!({ "botToken": "TEST_TOKEN", "chatId": "-1001", "demo": true }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(ok_charts["success"], true);
    assert_eq!(ok_charts["sent"], 2);

    let ok_growth: Value = client
        .post(format!("http://{addr}/api/telegram/send-account-growth"))
        .json(&json!({ "botToken": "TEST_TOKEN", "chatId": "-1001", "demo": true }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(ok_growth["success"], true);

    // 6. Live MT5 endpoints return 503 when MT5 worker is disconnected, or 200 after webhook inject
    let unavail = client
        .post(format!("http://{addr}/api/telegram/send-positions"))
        .json(&json!({ "botToken": "TEST_TOKEN", "chatId": "-1001" }))
        .send()
        .await
        .unwrap();
    assert_eq!(unavail.status(), reqwest::StatusCode::SERVICE_UNAVAILABLE);

    // Inject live account + position via /api/mt5/webhook then test send-positions & send-direct-positions
    let inj = client
        .post(format!("http://{addr}/api/mt5/webhook"))
        .json(&json!({
            "account": {
                "login": 99001, "broker": "Test", "server": "Demo", "currency": "USD",
                "balance": 10000.0, "equity": 10050.0, "margin": 100.0, "freeMargin": 9950.0,
                "marginLevel": 10050.0, "floatingProfit": 50.0, "leverage": 100, "isLive": true,
                "lastUpdated": "2026-12-11T12:00:00Z"
            },
            "positions": [{
                "ticket": 55501, "symbol": "XAUUSD", "type": "BUY", "volume": 0.1,
                "openPrice": 2650.0, "currentPrice": 2655.0, "sl": 2640.0, "tp": 2670.0,
                "profit": 50.0, "swap": 0.0, "commission": -1.0, "openTime": "2026-12-11T12:00:00Z"
            }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(inj.status(), reqwest::StatusCode::OK);

    let ok_sp: Value = client
        .post(format!("http://{addr}/api/telegram/send-positions"))
        .json(&json!({ "botToken": "TEST_TOKEN", "chatId": "-1001" }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(ok_sp["success"], true);

    let ok_sdp: Value = client
        .post(format!("http://{addr}/api/telegram/send-direct-positions"))
        .json(&json!({ "botToken": "TEST_TOKEN", "chatId": "-1001" }))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(ok_sdp["success"], true);
}
