use crate::ai::context::{assemble_dynamic_request_context, inject_trailing_request_context};
use crate::ai::loop_runner::{spawn_openai_chat_loop, ChatLoopConfig};
use crate::ai::provider::{
    is_provider_key_valid, resolve_model_id, resolve_provider_base_url,
    resolve_provider_server_key, resolve_thinking_enabled, ProviderId,
};
use crate::ai::sanitizer::{
    extract_last_user_text, normalize_incoming_messages, sanitize_messages_for_provider,
};
use crate::ai::slash_commands::resolve_instant_slash_reply;
use crate::ai::tools::prefetch_slash_analysis_for_non_tools;
use crate::http::guard::{verify_lan_access_req, OptionalPeerIp};
use crate::state::AppState;
use axum::body::Body;
use axum::extract::State;
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::{json, Value};
use std::sync::Arc;
use tokio_stream::wrappers::ReceiverStream;

// Only an unambiguous first turn may skip model-based tool selection.
fn direct_plan_symbol(messages: &[crate::ai::sanitizer::ChatUiMessage], text: &str) -> Option<String> {
    let [user] = messages else { return None };
    if user.role != "user" || user.parts.iter().any(|p| p["type"] != "text") {
        return None;
    }
    let mut words = text.split_whitespace();
    let command = words.next()?.to_ascii_lowercase();
    let ticker = words.next()?;
    if !matches!(command.as_str(), "plan" | "/plan") || words.next().is_some()
        || !ticker.bytes().all(|b| b.is_ascii_alphanumeric())
    {
        return None;
    }
    let symbol = crate::market::instruments::resolve_symbol(ticker)?;
    crate::market::instruments::all_known_pairs().iter()
        .any(|p| p.symbol == symbol).then_some(symbol)
}

fn resolve_request_locale(body_locale: Option<&str>, headers: &HeaderMap) -> &'static str {
    if let Some(raw) = body_locale.map(str::trim) {
        if raw.eq_ignore_ascii_case("vi") {
            return "vi";
        }
        if raw.eq_ignore_ascii_case("en") {
            return "en";
        }
    }
    if let Some(h) = headers.get("x-locale").and_then(|v| v.to_str().ok()) {
        if h.trim().eq_ignore_ascii_case("vi") {
            return "vi";
        }
        if h.trim().eq_ignore_ascii_case("en") {
            return "en";
        }
    }
    if let Some(cookie) = headers.get(header::COOKIE).and_then(|v| v.to_str().ok()) {
        for part in cookie.split(';') {
            if let Some(val) = part.trim().strip_prefix("charterm:locale=") {
                if val.trim().eq_ignore_ascii_case("vi") {
                    return "vi";
                }
                if val.trim().eq_ignore_ascii_case("en") {
                    return "en";
                }
            }
        }
    }
    let accept = headers
        .get(header::ACCEPT_LANGUAGE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_ascii_lowercase();
    if accept.starts_with("vi") || accept.contains(",vi") {
        "vi"
    } else {
        "en"
    }
}

fn extract_client_api_key(body: &Value, headers: &HeaderMap) -> String {
    if let Some(k) = body["apiKey"].as_str().map(str::trim).filter(|s| !s.is_empty()) {
        return k.to_string();
    }
    for h_name in ["x-api-key", "x-provider-key"] {
        if let Some(k) = headers
            .get(h_name)
            .and_then(|v| v.to_str().ok())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            return k.to_string();
        }
    }
    if let Some(auth) = headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()) {
        if let Some(token) = auth.strip_prefix("Bearer ") {
            let trimmed = token.trim();
            if !trimmed.is_empty() {
                return trimmed.to_string();
            }
        }
    }
    String::new()
}

fn stream_response_headers(resp: &mut Response, provider: &str, model_id: &str, instant: bool) {
    let h = resp.headers_mut();
    h.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("text/event-stream; charset=utf-8"),
    );
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
    h.insert(header::CONNECTION, HeaderValue::from_static("keep-alive"));
    h.insert(
        "x-vercel-ai-ui-message-stream",
        HeaderValue::from_static("v1"),
    );
    h.insert("x-accel-buffering", HeaderValue::from_static("no"));
    if let Ok(val) = HeaderValue::from_str(provider) {
        h.insert("x-ai-provider", val);
    }
    if let Ok(val) = HeaderValue::from_str(model_id) {
        h.insert("x-ai-model", val);
    }
    if instant {
        h.insert("x-slash-instant", HeaderValue::from_static("1"));
    }
}

pub async fn post_chat(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    body_res: Result<Json<Value>, axum::extract::rejection::JsonRejection>,
) -> Response {
    let Json(body) = match body_res {
        Ok(v) => v,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({ "error": "Invalid JSON body", "code": "VALIDATION" })),
            )
                .into_response();
        }
    };

    let Some(raw_messages) = body["messages"].as_array().cloned() else {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "messages must be an array", "code": "VALIDATION" })),
        )
            .into_response();
    };

    let locale = resolve_request_locale(body["locale"].as_str(), &headers);
    let is_vi = locale == "vi";
    let api_key = extract_client_api_key(&body, &headers);
    let allow_server_keys = verify_lan_access_req(&headers, peer_ip).authorized;

    if !allow_server_keys && api_key.is_empty() {
        return (
            StatusCode::UNAUTHORIZED,
            Json(json!({
                "error": if is_vi {
                    "Truy cập từ thiết bị ngoài LAN yêu cầu nhập API key riêng trong Cài đặt (Settings) để sử dụng."
                } else {
                    "Remote access outside localhost requires your own API key in Settings."
                },
                "code": "API_KEY_REQUIRED",
            })),
        )
            .into_response();
    }

    let raw_provider = body["provider"]
        .as_str()
        .or_else(|| headers.get("x-ai-provider").and_then(|v| v.to_str().ok()));
    let provider = ProviderId::from_raw(raw_provider);
    let model_id = resolve_model_id(
        provider,
        body["modelId"]
            .as_str()
            .or_else(|| headers.get("x-ai-model").and_then(|v| v.to_str().ok())),
    );
    let thinking_enabled = resolve_thinking_enabled(body["thinking"].as_bool());

    let normalized = normalize_incoming_messages(raw_messages);
    let last_user_text = extract_last_user_text(&normalized);

    if let Some(instant) = resolve_instant_slash_reply(&last_user_text, locale) {
        let mut sse = String::new();
        for chunk in [
            json!({ "type": "start" }),
            json!({ "type": "text-start", "id": "instant-slash" }),
            json!({ "type": "text-delta", "id": "instant-slash", "delta": instant }),
            json!({ "type": "text-end", "id": "instant-slash" }),
            json!({ "type": "finish", "finishReason": "stop" }),
        ] {
            sse.push_str("data: ");
            sse.push_str(&serde_json::to_string(&chunk).unwrap_or_default());
            sse.push_str("\n\n");
        }
        sse.push_str("data: [DONE]\n\n");
        let mut resp = Response::new(Body::from(sse));
        *resp.status_mut() = StatusCode::OK;
        stream_response_headers(&mut resp, provider.as_str(), &model_id, true);
        return resp;
    }

    let supports_tools = provider.supports_tools();
    let active_symbol = body["activeSymbol"]
        .as_str()
        .or_else(|| body["symbol"].as_str())
        .or_else(|| headers.get("x-active-symbol").and_then(|v| v.to_str().ok()))
        .or_else(|| headers.get("x-symbol").and_then(|v| v.to_str().ok()));
    let active_tf = body["activeTimeframe"]
        .as_str()
        .or_else(|| headers.get("x-active-timeframe").and_then(|v| v.to_str().ok()));

    let direct_plan = if provider == ProviderId::DeepSeek && supports_tools {
        direct_plan_symbol(&normalized, &last_user_text)
    } else {
        None
    };
    let cleaned = sanitize_messages_for_provider(normalized.clone(), provider.as_str(), &model_id);
    let mut base_messages = if cleaned.is_empty() { normalized } else { cleaned };

    let prefetched = if !supports_tools {
        prefetch_slash_analysis_for_non_tools(&state, &last_user_text, active_symbol).await
    } else {
        None
    };

    let mut trailing_ctx = assemble_dynamic_request_context(
        &state,
        &last_user_text,
        active_symbol,
        active_tf,
        body["system"].as_str(),
        prefetched.as_deref(),
        direct_plan.as_deref(),
    )
    .await;
    trailing_ctx.push_str(if is_vi {
        "\n\n[Ngôn ngữ phản hồi: Tiếng Việt]\nTrả lời hoàn toàn bằng tiếng Việt tự nhiên. Chỉ giữ nguyên mã cặp tiền, khung thời gian và thuật ngữ chuẩn (Entry/SL/TP/R:R/ATR)."
    } else {
        "\n\n[Output language: English]\nReply strictly in English. Do not mix Vietnamese into prose, headings, labels, or explanations."
    });
    inject_trailing_request_context(&mut base_messages, &trailing_ctx);

    let server_key = if allow_server_keys {
        resolve_provider_server_key(&state, provider)
    } else {
        String::new()
    };

    let base_url = resolve_provider_base_url(&state, provider);
    let mut effective_key = if !api_key.is_empty() {
        api_key.clone()
    } else {
        server_key.clone()
    };
    let mut key_source: &'static str = if !api_key.is_empty() {
        "client"
    } else if !server_key.is_empty() {
        "server-env"
    } else {
        "none"
    };

    if allow_server_keys
        && !server_key.is_empty()
        && !api_key.is_empty()
        && api_key != server_key
        && !is_provider_key_valid(&state, provider, &base_url, &api_key).await
    {
        effective_key = server_key;
        key_source = "server-env-fallback";
    }

    if effective_key.is_empty() {
        let label = provider.label();
        let env_var = provider.env_key();
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({
                "error": if is_vi {
                    format!("Thiếu API Key cho provider \"{label}\". Vui lòng mở Cài đặt (Settings) để nhập API Key hoặc cấu hình {env_var} trong file .env.local.")
                } else {
                    format!("Missing API Key for provider \"{label}\". Open Settings to enter an API Key or set {env_var} in .env.local.")
                },
                "code": "API_KEY_REQUIRED",
                "hint": if is_vi {
                    format!("Mở Cài đặt -> chọn provider \"{label}\" -> nhập API Key.")
                } else {
                    format!("Open Settings -> select \"{label}\" -> enter API Key.")
                },
            })),
        )
            .into_response();
    }

    let rx = spawn_openai_chat_loop(
        state,
        ChatLoopConfig {
            provider,
            model_id: model_id.clone(),
            base_url,
            api_key: effective_key,
            key_source,
            thinking_enabled,
            supports_tools,
            direct_plan,
            is_vi,
            messages: base_messages,
            client_tools: body.get("tools").cloned(),
        },
    );

    let mut resp = Response::new(Body::from_stream(ReceiverStream::new(rx)));
    *resp.status_mut() = StatusCode::OK;
    stream_response_headers(&mut resp, provider.as_str(), &model_id, false);
    resp
}

#[test]
fn fast_plan_requires_a_standalone_text_command_and_known_symbol() {
    let mut user: crate::ai::sanitizer::ChatUiMessage = serde_json::from_value(
        json!({"role":"user", "parts":[{"type":"text","text":"plan BTCUSD"}]})
    ).unwrap();
    for text in ["plan BTCUSD", " /PLAN btcusd "] {
        assert_eq!(direct_plan_symbol(std::slice::from_ref(&user), text).as_deref(), Some("BTCUSD"));
    }
    for text in ["plan", "plan BTCUSD h1", "plan BTCUSD news", "plan tomorrow", "buy BTCUSD"] {
        assert!(direct_plan_symbol(std::slice::from_ref(&user), text).is_none());
    }
    assert!(direct_plan_symbol(&[user.clone(), user.clone()], "plan BTCUSD").is_none());
    user.parts.push(json!({"type":"image"}));
    assert!(direct_plan_symbol(&[user], "plan BTCUSD").is_none());
}
