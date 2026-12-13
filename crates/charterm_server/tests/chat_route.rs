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

    // 1. Remote non-LAN request without client key -> 401 API_KEY_REQUIRED even with server key present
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
    assert_eq!(r1.status(), reqwest::StatusCode::UNAUTHORIZED);
    let j1: Value = r1.json().await.unwrap();
    assert_eq!(j1["code"], "API_KEY_REQUIRED");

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
    }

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
    use charterm_server::ai::loop_runner::ui_messages_to_openai;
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
}
