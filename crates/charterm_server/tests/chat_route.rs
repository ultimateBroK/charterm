use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use charterm_server::db::candle_db::CandleDb;
use charterm_server::db::main_db::MainDb;
use charterm_server::state::AppState;
use serde_json::{json, Value};
use std::sync::{
    atomic::{AtomicUsize, Ordering},
    Arc,
};
use tokio::sync::Mutex as AsyncMutex;

#[derive(Default)]
struct MockUpstreamState {
    chat_calls: AtomicUsize,
    models_calls: AtomicUsize,
    recorded_chat_bodies: AsyncMutex<Vec<Value>>,
    reject_bad_client_key_on_models: bool,
    mode: AsyncMutex<String>,
}

async fn mock_models(
    State(st): State<Arc<MockUpstreamState>>,
    headers: HeaderMap,
) -> Response {
    st.models_calls.fetch_add(1, Ordering::SeqCst);
    let auth = headers
        .get("authorization")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    if st.reject_bad_client_key_on_models && auth.contains("bad-client-key") {
        return (
            StatusCode::UNAUTHORIZED,
            Json(json!({ "error": { "message": "invalid api key" } })),
        )
            .into_response();
    }
    Json(json!({ "data": [{ "id": "deepseek-flash" }] })).into_response()
}

fn sse_frame(v: Value) -> String {
    format!("data: {}\n\n", serde_json::to_string(&v).unwrap())
}

async fn mock_chat_completions(
    State(st): State<Arc<MockUpstreamState>>,
    Json(body): Json<Value>,
) -> Response {
    let call_idx = st.chat_calls.fetch_add(1, Ordering::SeqCst);
    st.recorded_chat_bodies.lock().await.push(body);
    let mode = st.mode.lock().await.clone();

    let mut sse = String::new();
    if mode == "frontend_tool" {
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": {
                "role": "assistant",
                "tool_calls": [{
                    "index": 0,
                    "id": "call_fe_1",
                    "type": "function",
                    "function": { "name": "render_widget", "arguments": "{\"symbol\":\"XAUUSD\"}" }
                }]
            }}]
        })));
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": {}, "finish_reason": "tool_calls" }]
        })));
        sse.push_str("data: [DONE]\n\n");
    } else if mode == "simple_ok" {
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": { "role": "assistant", "content": "Server fallback OK" } }]
        })));
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": {}, "finish_reason": "stop" }]
        })));
        sse.push_str("data: [DONE]\n\n");
    } else if call_idx == 0 {
        // Turn 1: reasoning delta + split tool_calls JSON arguments
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": { "role": "assistant", "reasoning_content": "Thinking..." } }]
        })));
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": {
                "tool_calls": [{
                    "index": 0,
                    "id": "call_size_1",
                    "type": "function",
                    "function": { "name": "account_size", "arguments": "{\"symbol\":\"XAUUSD\",\"entryPrice\":2650.0," }
                }]
            }}]
        })));
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": {
                "tool_calls": [{
                    "index": 0,
                    "function": { "arguments": "\"slPrice\":2640.0,\"riskPercent\":1.0,\"accountBalance\":10000.0}" }
                }]
            }}]
        })));
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": {}, "finish_reason": "tool_calls" }]
        })));
        sse.push_str("data: [DONE]\n\n");
    } else {
        // Turn 2: wrapped markdown fence split across chunks
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": { "role": "assistant", "content": "```markdown\nBUY XAUUSD " } }]
        })));
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": { "content": "0.10 lot" } }]
        })));
        sse.push_str(&sse_frame(json!({
            "choices": [{ "index": 0, "delta": {}, "finish_reason": "stop" }],
            "usage": { "prompt_tokens": 100, "completion_tokens": 20, "prompt_cache_hit_tokens": 80 }
        })));
        sse.push_str("data: [DONE]\n\n");
    }

    (
        StatusCode::OK,
        [(axum::http::header::CONTENT_TYPE, "text/event-stream")],
        sse,
    )
        .into_response()
}

async fn spawn_mock_upstream(reject_bad_client_key: bool, mode: &str) -> (String, Arc<MockUpstreamState>) {
    let mock_st = Arc::new(MockUpstreamState {
        reject_bad_client_key_on_models: reject_bad_client_key,
        mode: AsyncMutex::new(mode.to_string()),
        ..Default::default()
    });
    let app = Router::new()
        .route("/models", get(mock_models))
        .route("/chat/completions", post(mock_chat_completions))
        .with_state(mock_st.clone());
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    (format!("http://{addr}"), mock_st)
}

fn spawn_charterm(base_url: String, server_key: Option<String>) -> (String, Arc<AppState>) {
    let drizzle_dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir().join(format!("charterm-chat-test-{}", std::process::id()));
    let _ = std::fs::create_dir_all(&tmp);
    let mut state = AppState::for_test(
        MainDb::open_in_memory(&drizzle_dir).unwrap(),
        CandleDb::open_in_memory().unwrap(),
        tmp.clone(),
        tmp.clone(),
        tmp,
    );
    state.ai_base_url_override = Some(base_url);
    state.ai_server_key_override = server_key;
    let arc_state = Arc::new(state);
    let app = charterm_server::build_router(arc_state.clone());
    let std_listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
    std_listener.set_nonblocking(true).unwrap();
    let addr = std_listener.local_addr().unwrap();
    let listener = tokio::net::TcpListener::from_std(std_listener).unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    (format!("http://{addr}"), arc_state)
}

fn parse_sse_chunks(body: &str) -> Vec<Value> {
    body.lines()
        .filter_map(|l| l.strip_prefix("data: "))
        .filter(|d| *d != "[DONE]")
        .filter_map(|d| serde_json::from_str::<Value>(d).ok())
        .collect()
}

#[tokio::test]
async fn chat_route_handles_auth_slash_fallback_multistep_tools_and_frontend_tools() {
    let (mock_url, mock_st) = spawn_mock_upstream(true, "multi_step").await;
    let (base, _st) = spawn_charterm(mock_url, Some("sk-server-valid".into()));
    let client = reqwest::Client::builder().no_proxy().build().unwrap();

    // 1. Remote non-LAN request without LAN PIN -> 403 FORBIDDEN from centralized route policy
    //    (blocks unauthenticated callers from receiving injected server/account context)
    let r1 = client
        .post(format!("{base}/api/chat"))
        .header("x-forwarded-for", "8.8.8.8")
        .header("host", "charterm.example.com")
        .json(&json!({
            "messages": [{ "id": "1", "role": "user", "parts": [{ "type": "text", "text": "hi" }] }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(r1.status(), reqwest::StatusCode::FORBIDDEN);
    let j1: Value = r1.json().await.unwrap();
    assert_eq!(j1["code"], "FORBIDDEN");

    // 2. /help on localhost -> 200 instant slash, x-slash-instant: 1, 0 upstream calls
    let r2 = client
        .post(format!("{base}/api/chat"))
        .json(&json!({
            "locale": "vi",
            "messages": [{ "id": "1", "role": "user", "parts": [{ "type": "text", "text": "/help" }] }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(r2.status(), reqwest::StatusCode::OK);
    assert_eq!(
        r2.headers().get("x-slash-instant").and_then(|v| v.to_str().ok()),
        Some("1")
    );
    let b2 = r2.text().await.unwrap();
    assert!(b2.contains("/plan"));
    assert_eq!(mock_st.chat_calls.load(Ordering::SeqCst), 0);

    // 3. Multi-step tool call loop + markdown unwrap + reasoning chunks + exact UIMessageChunks
    let r4 = client
        .post(format!("{base}/api/chat"))
        .json(&json!({
            "locale": "vi",
            "activeSymbol": "XAUUSD",
            "messages": [{ "id": "u1", "role": "user", "parts": [{ "type": "text", "text": "Tính lot mua XAUUSD SL 10 giá" }] }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(r4.status(), reqwest::StatusCode::OK);
    assert_eq!(
        r4.headers().get("x-vercel-ai-ui-message-stream").and_then(|v| v.to_str().ok()),
        Some("v1")
    );
    let b4 = r4.text().await.unwrap();
    let chunks4 = parse_sse_chunks(&b4);
    let types4: Vec<&str> = chunks4.iter().filter_map(|c| c["type"].as_str()).collect();
    for expected in [
        "start",
        "start-step",
        "reasoning-start",
        "reasoning-delta",
        "reasoning-end",
        "tool-input-start",
        "tool-input-delta",
        "tool-input-available",
        "tool-output-available",
        "finish-step",
        "text-start",
        "text-delta",
        "text-end",
        "finish",
    ] {
        assert!(types4.contains(&expected), "missing chunk {expected} in {types4:?}");
    }
    let full_text4: String = chunks4
        .iter()
        .filter(|c| c["type"] == "text-delta")
        .filter_map(|c| c["delta"].as_str())
        .collect();
    assert_eq!(full_text4, "BUY XAUUSD 0.10 lot");
    assert!(!full_text4.contains("```markdown"));

    {
        let recorded = mock_st.recorded_chat_bodies.lock().await;
        assert_eq!(recorded.len(), 2);
        assert_eq!(recorded[0]["messages"][0]["role"], "system");
        let turn2_msgs = recorded[1]["messages"].as_array().unwrap();
        assert!(turn2_msgs.iter().any(|m| m["role"] == "tool"));
        let assistant_tc = turn2_msgs
            .iter()
            .find(|m| m["role"] == "assistant" && m["tool_calls"].is_array())
            .expect("missing assistant tool_calls message");
        assert_eq!(assistant_tc["reasoning_content"], "Thinking...");
    }
    assert!(
        chunks4.iter().any(|c| c["type"] == "tool-output-available"
            && c["output"]["recommendedLot"].as_f64().is_some()
            && c["output"]["targetRiskDollars"].as_f64().is_some()
            && c["output"]["scenarios"][0]["recommendedLot"].as_f64().is_some()),
        "account_size tool output must include recommendedLot and targetRiskDollars for CalculatePositionSizeRender"
    );

    // 4. Bad client key fallback on localhost
    *mock_st.mode.lock().await = "simple_ok".to_string();
    let r3 = client
        .post(format!("{base}/api/chat"))
        .json(&json!({
            "apiKey": "bad-client-key",
            "messages": [{ "id": "u1", "role": "user", "parts": [{ "type": "text", "text": "hello" }] }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(r3.status(), reqwest::StatusCode::OK);
    assert!(mock_st.models_calls.load(Ordering::SeqCst) >= 1);
    assert!(r3.text().await.unwrap().contains("Server fallback OK"));

    // 5. Frontend-only tool stops step cleanly without server error
    *mock_st.mode.lock().await = "frontend_tool".to_string();
    let r5 = client
        .post(format!("{base}/api/chat"))
        .json(&json!({
            "tools": {
                "render_widget": {
                    "description": "Render chart widget on client",
                    "parameters": { "type": "object", "properties": { "symbol": { "type": "string" } } }
                }
            },
            "messages": [{ "id": "u1", "role": "user", "parts": [{ "type": "text", "text": "show widget" }] }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(r5.status(), reqwest::StatusCode::OK);
    let b5 = r5.text().await.unwrap();
    let chunks5 = parse_sse_chunks(&b5);
    assert!(chunks5.iter().any(|c| c["type"] == "tool-input-available" && c["toolName"] == "render_widget"));
    assert!(!chunks5.iter().any(|c| c["type"] == "tool-output-error"));
    assert!(b5.contains("data: [DONE]"));
}

#[tokio::test]
async fn chat_route_preserves_split_utf8_and_multiturn_tool_order() {
    use axum::body::Body;
    use futures_util::stream;
    use charterm_server::ai::loop_runner::{ui_messages_to_openai, ui_messages_to_openai_for_provider};
    use charterm_server::ai::provider::ProviderId;
    use charterm_server::ai::sanitizer::ChatUiMessage;

    // 1. Multi-byte UTF-8 'ă' and '🟢' split across chunk boundary
    async fn mock_split_utf8() -> Response {
        let frame1 = "data: {\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"content\":\"Tăng 🟢\"}}]}\n\n".as_bytes().to_vec();
        let split_at = frame1
            .windows("Tăng".len())
            .position(|w| w == "Tăng".as_bytes())
            .unwrap()
            + 2; // right inside multi-byte 'ă'
        let (part_a, part_b) = frame1.split_at(split_at);
        let done = b"data: {\"choices\":[{\"index\":0,\"delta\":{},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n".to_vec();
        let body = Body::from_stream(stream::iter(vec![
            Ok::<_, std::io::Error>(axum::body::Bytes::from(part_a.to_vec())),
            Ok(axum::body::Bytes::from(part_b.to_vec())),
            Ok(axum::body::Bytes::from(done)),
        ]));
        (
            StatusCode::OK,
            [(axum::http::header::CONTENT_TYPE, "text/event-stream")],
            body,
        )
            .into_response()
    }

    let app = Router::new().route("/chat/completions", post(mock_split_utf8));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let (base, _st) = spawn_charterm(format!("http://{addr}"), Some("sk-valid".into()));
    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let resp = client
        .post(format!("{base}/api/chat"))
        .json(&json!({
            "messages": [{ "id": "u1", "role": "user", "parts": [{ "type": "text", "text": "hi" }] }]
        }))
        .send()
        .await
        .unwrap();
    let body_txt = resp.text().await.unwrap();
    let chunks = parse_sse_chunks(&body_txt);
    let txt: String = chunks
        .iter()
        .filter(|c| c["type"] == "text-delta")
        .filter_map(|c| c["delta"].as_str())
        .collect();
    assert_eq!(txt, "Tăng 🟢");
    assert!(!txt.contains('\u{FFFD}'));

    // 2. Multi-turn ui_messages_to_openai ordering & tool-error synthesis
    let mapped = ui_messages_to_openai(&[ChatUiMessage {
        id: "a1".into(),
        role: "assistant".into(),
        content: None,
        parts: vec![
            json!({ "type": "tool-invocation", "toolName": "market_scan", "toolCallId": "c1", "state": "output-error", "input": {}, "errorText": "timeout" }),
            json!({ "type": "step-start" }),
            json!({ "type": "text", "text": "Final answer" }),
        ],
    }]);
    let roles: Vec<&str> = mapped.iter().filter_map(|m| m["role"].as_str()).collect();
    assert_eq!(roles, vec!["system", "assistant", "tool", "assistant"]);
    assert_eq!(mapped[3]["content"], "Final answer");

    let ds_mapped = ui_messages_to_openai_for_provider(
        &[ChatUiMessage {
            id: "a_ds".into(),
            role: "assistant".into(),
            content: None,
            parts: vec![
                json!({ "type": "reasoning", "text": "Step reasoning" }),
                json!({ "type": "tool-invocation", "toolName": "market_scan", "toolCallId": "c1", "state": "output-available", "input": {}, "output": "ok" }),
                json!({ "type": "text", "text": "Done" }),
            ],
        }],
        ProviderId::DeepSeek,
    );
    assert_eq!(ds_mapped[1]["reasoning_content"], "Step reasoning");
    assert_eq!(ds_mapped[3]["reasoning_content"], "");
}

#[tokio::test]
async fn server_tools_emit_complete_frontend_renderer_schemas() {
    use charterm_server::ai::tools::execute_server_tool;
    use charterm_server::db::candle_db::CandleBar;
    use charterm_server::market::gate_client::GateRestClient;

    let drizzle_dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
    let tmp = std::env::temp_dir().join(format!("charterm-tools-ui-{}", std::process::id()));
    let _ = std::fs::create_dir_all(&tmp);
    let main_db = MainDb::open_in_memory(&drizzle_dir).unwrap();
    let candle_db = CandleDb::open_in_memory().unwrap();

    // Keep even M5 fixtures inside their seven-day lookback, ending on a weekday at noon UTC.
    use chrono::Datelike;
    let now = chrono::Utc::now();
    let now_ms = now.timestamp_millis();
    let yesterday = now.date_naive() - chrono::Duration::days(1);
    let weekday = yesterday.weekday().num_days_from_monday();
    let day = yesterday - chrono::Duration::days(weekday.saturating_sub(4) as i64);
    let aligned = day.and_hms_opt(12, 0, 0).unwrap().and_utc().timestamp_millis();
    let mut xau_m15 = Vec::new();
    let mut eur_m15 = Vec::new();
    let mut xau_h4 = Vec::new();
    let mut xau_m5 = Vec::new();
    for i in 0..120i64 {
        let t15 = aligned - (119 - i) * 900_000;
        let base = 2640.0 + ((i as f64) * 0.25).sin() * 4.0 + (i as f64) * 0.12;
        xau_m15.push(CandleBar {
            timestamp: t15,
            open: base,
            high: base + 1.8,
            low: base - 1.2,
            close: base + 0.9,
            volume: 100.0,
        });
        let ebase = 1.08 + ((i as f64) * 0.2).sin() * 0.002 + (i as f64) * 0.0001;
        eur_m15.push(CandleBar {
            timestamp: t15,
            open: ebase,
            high: ebase + 0.001,
            low: ebase - 0.001,
            close: ebase + 0.0004,
            volume: 100.0,
        });
        let t5 = aligned - (119 - i) * 300_000;
        xau_m5.push(CandleBar {
            timestamp: t5,
            open: base,
            high: base + 1.2,
            low: base - 0.9,
            close: base + 0.5,
            volume: 80.0,
        });
    }
    for i in 0..50i64 {
        let th4 = aligned - (49 - i) * 14_400_000;
        let base = 2620.0 + (i as f64) * 0.6;
        xau_h4.push(CandleBar {
            timestamp: th4,
            open: base,
            high: base + 4.0,
            low: base - 2.0,
            close: base + 2.5,
            volume: 400.0,
        });
    }
    candle_db.save_candles_batch("XAUUSD", "m15", &xau_m15, now_ms).unwrap();
    candle_db.save_candles_batch("XAUUSD", "h1", &xau_h4, now_ms).unwrap();
    candle_db.save_candles_batch("XAUUSD", "m30", &xau_m15, now_ms).unwrap();
    candle_db.save_candles_batch("XAUUSD", "h4", &xau_h4, now_ms).unwrap();
    candle_db.save_candles_batch("XAUUSD", "m5", &xau_m5, now_ms).unwrap();
    candle_db.save_candles_batch("EURUSD", "m15", &eur_m15, now_ms).unwrap();

    // Mock Propr upstream returning realistic Propr API payload
    let propr_app = Router::new()
        .route("/health/services", get(|| async { Json(json!({ "api": "ok" })) }))
        .route("/users/me", get(|| async { Json(json!({ "userId": "u1", "profile": { "username": "trader" } })) }))
        .route("/leverage-limits/effective", get(|| async { Json(json!({ "defaults": { "crypto": 2 }, "overrides": { "xyz:GOLD": 8 } })) }))
        .route("/book-account-issuances", get(|| async { Json(json!({ "data": [] })) }))
        .route(
            "/challenge-attempts",
            get(|| async {
                Json(json!({
                    "data": [{
                        "accountId": "urn:prp-account:trial",
                        "type": "free_trial",
                        "status": "active",
                        "label": "Free Trial",
                        "phaseName": "Phase 1",
                        "initialBalance": "5000",
                        "phaseStartingBalance": "5000",
                        "drawdownType": "static",
                        "maxDailyLossPercent": "3",
                        "maxDrawdownPercent": "6",
                        "profitTargetPercent": "10",
                        "account": {
                            "accountId": "urn:prp-account:trial",
                            "balance": "5000.14",
                            "highWaterMark": "5025",
                            "isolatedPositionMargin": "0",
                            "crossPositionMargin": "0",
                            "isolatedOrderMargin": "0",
                            "crossOrderMargin": "0"
                        }
                    }]
                }))
            }),
        )
        .route("/accounts/{id}/daily-metrics", get(|| async { Json(json!({ "startingBalance": "5000.14", "startingIsolatedPositionMargin": "0" })) }))
        .route("/accounts/{id}/positions", get(|| async { Json(json!({ "data": [] })) }))
        .route("/accounts/{id}/orders", get(|| async { Json(json!({ "data": [] })) }))
        .route(
            "/accounts/{id}/trades",
            get(|| async {
                Json(json!({
                    "data": [{
                        "tradeId": "t1",
                        "asset": "xyz:GOLD",
                        "side": "buy",
                        "type": "close",
                        "quantity": "1.5",
                        "price": "3750.3",
                        "fee": "0.67",
                        "realizedPnl": "12.5",
                        "executedAt": "2026-12-10T10:00:00.000Z"
                    }]
                }))
            }),
        );
    let propr_listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let propr_addr = propr_listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(propr_listener, propr_app).await.unwrap() });

    let cfg_path = tmp.join("propr-config.json");
    std::fs::write(
        &cfg_path,
        serde_json::to_string(&json!({
            "env": "live",
            "apiKey": "pk_live_test_123456"
        }))
        .unwrap(),
    )
    .unwrap();

    let mut state = AppState::for_test(main_db, candle_db, tmp.clone(), tmp.clone(), tmp);
    let gate_http = reqwest::Client::builder().no_proxy().build().unwrap();
    state.gate_rest = GateRestClient::with_base(gate_http, "http://127.0.0.1:1".into());
    state.propr_config_path = cfg_path;
    state.propr_api_base_override = Some(format!("http://{propr_addr}"));
    let st = Arc::new(state);

    // 1. market_analyze -> chart + snapshot + levels.kind
    let ma = execute_server_tool(&st, "market_analyze", json!({ "symbol": "XAUUSD", "timeframe": "m15" })).await;
    assert!(!ma.is_error, "market_analyze failed: {}", ma.model_text);
    assert_eq!(ma.ui_output["chart"]["kind"], "candle");
    assert_eq!(ma.ui_output["snapshot"]["kind"], "forex_snapshot");
    assert_eq!(ma.ui_output["levels"]["kind"], "forex_levels");

    // 2. market_plan structure + score + full (Pure Price Action & S/R, zero SMC)
    let pa_struct = execute_server_tool(&st, "market_plan", json!({ "symbol": "XAUUSD", "timeframe": "m15", "mode": "structure" })).await;
    assert_eq!(pa_struct.ui_output["kind"], "forex_pa");
    assert!(pa_struct.ui_output["swingBias"].as_str().is_some());
    assert!(pa_struct.ui_output["sr"]["levels"].is_array());
    assert!(pa_struct.ui_output["candle"].is_object());

    let pa_score = execute_server_tool(&st, "market_plan", json!({ "symbol": "XAUUSD", "timeframe": "m15", "mode": "score" })).await;
    assert_eq!(pa_score.ui_output["kind"], "forex_interpret");
    assert!(pa_score.ui_output["signal"].as_str().is_some());
    assert!(pa_score.ui_output["score"].as_i64().is_some());

    let pa_full = execute_server_tool(&st, "market_plan", json!({ "symbol": "XAUUSD", "timeframe": "m15", "htfTimeframe": "h4", "mode": "full" })).await;
    assert_eq!(pa_full.ui_output["kind"], "market_plan_full");
    assert_eq!(pa_full.ui_output["pa"]["kind"], "forex_pa");
    for frame in ["H4", "H1", "M30", "M5"] {
        let card = &pa_full.ui_output[format!("pa{frame}")];
        assert_eq!(card["kind"], "forex_pa", "{frame}: {}", pa_full.model_text);
        assert_eq!(card["timeframe"], frame.to_ascii_lowercase());
    }
    assert_eq!(pa_full.ui_output["paH4"]["last"], xau_h4.last().unwrap().close);
    assert_eq!(pa_full.ui_output["modelBrief"], pa_full.model_text);
    assert!(pa_full.ui_output.get("paM15").is_none());
    assert_eq!(pa_full.ui_output["score"]["kind"], "forex_interpret");
    assert_eq!(pa_full.ui_output["session"]["kind"], "forex_session");

    // 3. market_compare + market_scan + market_session
    let cmp = execute_server_tool(&st, "market_compare", json!({ "symbols": ["XAUUSD", "EURUSD"], "timeframe": "m15", "mode": "correlation" })).await;
    assert!(cmp.ui_output["matrix"].is_array());
    assert!(cmp.ui_output["pairs"].is_array());

    let scan = execute_server_tool(&st, "market_scan", json!({ "targets": [{ "symbol": "XAUUSD", "timeframe": "m15" }], "minConfluence": 0.0 })).await;
    assert!(scan.ui_output["topSetups"][0]["entryPrice"].as_f64().is_some());
    assert!(scan.ui_output["topSetups"][0]["stopLoss"].as_f64().is_some());
    assert!(scan.ui_output["topSetups"][0]["takeProfit"].as_f64().is_some());

    let sess = execute_server_tool(&st, "market_session", json!({ "symbol": "XAUUSD", "timeframe": "m15" })).await;
    assert_eq!(sess.ui_output["kind"], "forex_session");
    assert!(sess.ui_output["sessionStats"].is_array());
    assert!(sess.ui_output["killzoneStats"].is_array());

    // 5. propr_account + account_journal(source=propr)
    let prp = execute_server_tool(&st, "propr_account", json!({ "action": "overview", "forceRefresh": true })).await;
    assert!(!prp.is_error);
    assert!(prp.ui_output["risk"].is_object());
    assert!(prp.ui_output["risk"]["equity"].as_f64().unwrap_or(0.0) > 4000.0);
    assert!(prp.ui_output["accounts"].is_array());
    assert!(prp.ui_output["tradeSummary"]["closedCount"].is_u64());

    let jrn = execute_server_tool(&st, "account_journal", json!({ "source": "propr", "period": "all", "includeJournal": true })).await;
    assert!(!jrn.is_error);
    assert_eq!(jrn.ui_output["stats"]["totalTrades"], 1);
    assert!(jrn.ui_output["stats"]["netProfit"].as_f64().is_some());
    assert_eq!(jrn.ui_output["trades"].as_array().map(|a| a.len()), Some(1));
}

#[tokio::test]
async fn google_provider_sends_reasoning_effort_and_echoes_thought_signature() {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Mutex;

    #[derive(Clone, Default)]
    struct CaptureState {
        calls: Arc<AtomicUsize>,
        bodies: Arc<Mutex<Vec<Value>>>,
    }

    async fn mock_google_chat(
        axum::extract::State(cap): axum::extract::State<CaptureState>,
        Json(body): Json<Value>,
    ) -> Response {
        cap.bodies.lock().unwrap().push(body);
        let n = cap.calls.fetch_add(1, Ordering::SeqCst);
        let sse = if n == 0 {
            let chunk = json!({
                "choices": [{
                    "delta": {
                        "tool_calls": [{
                            "id": "call_gg_1",
                            "type": "function",
                            "extra_content": {
                                "google": {
                                    "thought_signature": "sig_abc_123"
                                }
                            },
                            "function": {
                                "name": "market_session",
                                "arguments": "{\"symbol\":\"XAUUSD\",\"timeframe\":\"m15\"}"
                            }
                        }]
                    }
                }]
            });
            format!("data: {chunk}\n\ndata: [DONE]\n\n")
        } else {
            let chunk = json!({
                "choices": [{ "delta": { "content": "London session active." } }]
            });
            format!("data: {chunk}\n\ndata: [DONE]\n\n")
        };
        (
            StatusCode::OK,
            [(axum::http::header::CONTENT_TYPE, "text/event-stream")],
            sse,
        )
            .into_response()
    }

    let cap = CaptureState::default();
    let app = Router::new()
        .route("/chat/completions", post(mock_google_chat))
        .with_state(cap.clone());
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let (base, _st) = spawn_charterm(format!("http://{addr}"), None);
    let client = reqwest::Client::builder().no_proxy().build().unwrap();
    let resp = client
        .post(format!("{base}/api/chat"))
        .json(&json!({
            "provider": "google",
            "modelId": "gemini-4-hydrogen",
            "apiKey": "AIza-test-key",
            "thinking": true,
            "messages": [{ "id": "u1", "role": "user", "parts": [{ "type": "text", "text": "session?" }] }]
        }))
        .send()
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    assert_eq!(
        resp.headers().get("x-ai-provider").and_then(|v| v.to_str().ok()),
        Some("google")
    );
    assert_eq!(
        resp.headers().get("x-ai-model").and_then(|v| v.to_str().ok()),
        Some("gemini-4-hydrogen")
    );
    let body_txt = resp.text().await.unwrap();
    assert!(body_txt.contains("London session active."));

    let captured = cap.bodies.lock().unwrap();
    assert_eq!(captured.len(), 2);
    assert_eq!(captured[0]["reasoning_effort"], "high");
    assert!(captured[0].get("thinking").is_none());
    let assistant_with_tc = captured[1]["messages"]
        .as_array()
        .unwrap()
        .iter()
        .find(|m| m["role"] == "assistant" && m["tool_calls"].is_array())
        .expect("assistant tool_calls message present on turn 2");
    assert_eq!(
        assistant_with_tc["tool_calls"][0]["extra_content"]["google"]["thought_signature"],
        "sig_abc_123"
    );
}
