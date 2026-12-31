use crate::ai::prompts::{immutable_system_prompt, MAX_TOOL_STEPS};
use crate::ai::provider::{
    merge_openai_tools, resolve_google_reasoning_effort, resolve_reasoning_effort, ProviderId,
};
use crate::ai::sanitizer::ChatUiMessage;
use crate::ai::stream_unwrapper::MarkdownStreamUnwrapper;
use crate::ai::tools::{execute_server_tool_with_locale, is_server_tool};
use crate::state::AppState;
use axum::body::Bytes;
use futures_util::future::join_all;
use futures_util::StreamExt;
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::convert::Infallible;
use std::sync::Arc;
use tokio::sync::mpsc;

pub struct ChatLoopConfig {
    pub provider: ProviderId,
    pub model_id: String,
    pub base_url: String,
    pub api_key: String,
    pub key_source: &'static str,
    pub thinking_enabled: bool,
    pub supports_tools: bool,
    pub direct_plan: Option<String>,
    pub is_vi: bool,
    pub messages: Vec<ChatUiMessage>,
    pub client_tools: Option<Value>,
}

#[derive(Default)]
struct PendingToolCall {
    id: String,
    name: String,
    arguments: String,
    thought_signature: Option<String>,
    started_emitted: bool,
}

fn sse_bytes(payload: &Value) -> Bytes {
    let mut line = String::from("data: ");
    line.push_str(&serde_json::to_string(payload).unwrap_or_else(|_| "{}".to_string()));
    line.push_str("\n\n");
    Bytes::from(line)
}

pub fn ui_messages_to_openai(messages: &[ChatUiMessage]) -> Vec<Value> {
    ui_messages_to_openai_for_provider(messages, ProviderId::Google)
}

pub fn ui_messages_to_openai_for_provider(
    messages: &[ChatUiMessage],
    provider: ProviderId,
) -> Vec<Value> {
    let include_reasoning = provider == ProviderId::DeepSeek;
    let mut out = vec![json!({
        "role": "system",
        "content": immutable_system_prompt(),
    })];

    for m in messages {
        if m.role == "user" {
            let mut content_items = Vec::new();
            let mut has_image = false;
            for p in &m.parts {
                match p["type"].as_str() {
                    Some("text") => {
                        if let Some(t) = p["text"].as_str() {
                            if !t.is_empty() {
                                content_items.push(json!({ "type": "text", "text": t }));
                            }
                        }
                    }
                    Some("image") | Some("file") => {
                        if let Some(url) = p["url"].as_str().or_else(|| p["image"].as_str()) {
                            has_image = true;
                            content_items.push(json!({
                                "type": "image_url",
                                "image_url": { "url": url }
                            }));
                        }
                    }
                    _ => {}
                }
            }
            if has_image {
                out.push(json!({ "role": "user", "content": content_items }));
            } else {
                let text: String = content_items
                    .iter()
                    .filter_map(|c| c["text"].as_str())
                    .collect::<Vec<_>>()
                    .join("\n");
                let final_text = if text.is_empty() {
                    m.content.clone().unwrap_or_default()
                } else {
                    text
                };
                out.push(json!({ "role": "user", "content": final_text }));
            }
            continue;
        }

        if m.role == "assistant" {
            let mut text_buf = Vec::<String>::new();
            let mut reasoning_buf = Vec::<String>::new();
            let mut pending_tool_calls = Vec::<Value>::new();
            let mut pending_tool_results = Vec::<Value>::new();

            let flush_tool_group = |out: &mut Vec<Value>,
                                    tb: &mut Vec<String>,
                                    rb: &mut Vec<String>,
                                    tcs: &mut Vec<Value>,
                                    trs: &mut Vec<Value>| {
                if !tcs.is_empty() {
                    let content = if tb.is_empty() {
                        Value::Null
                    } else {
                        json!(std::mem::take(tb).join("\n"))
                    };
                    let mut msg = json!({
                        "role": "assistant",
                        "content": content,
                        "tool_calls": std::mem::take(tcs),
                    });
                    if include_reasoning {
                        msg["reasoning_content"] = json!(std::mem::take(rb).join(""));
                    } else {
                        rb.clear();
                    }
                    out.push(msg);
                    out.extend(std::mem::take(trs));
                }
            };

            for p in &m.parts {
                let p_type = p["type"].as_str().unwrap_or("");
                if p_type == "reasoning" {
                    if let Some(r) = p["text"].as_str().or_else(|| p["reasoning"].as_str()) {
                        if !r.is_empty() {
                            reasoning_buf.push(r.to_string());
                        }
                    }
                } else if p_type == "text" {
                    flush_tool_group(
                        &mut out,
                        &mut text_buf,
                        &mut reasoning_buf,
                        &mut pending_tool_calls,
                        &mut pending_tool_results,
                    );
                    if let Some(t) = p["text"].as_str() {
                        if !t.is_empty() {
                            text_buf.push(t.to_string());
                        }
                    }
                } else if p_type == "tool-invocation"
                    || p_type == "dynamic-tool"
                    || p_type.starts_with("tool-")
                {
                    let tool_name = p["toolName"]
                        .as_str()
                        .or_else(|| {
                            if p_type != "tool-invocation" && p_type != "dynamic-tool" {
                                p_type.strip_prefix("tool-")
                            } else {
                                None
                            }
                        })
                        .unwrap_or("");
                    let call_id = p["toolCallId"].as_str().unwrap_or("");
                    if !tool_name.is_empty() && !call_id.is_empty() {
                        let args_str = p
                            .get("input")
                            .or_else(|| p.get("args"))
                            .map(|v| serde_json::to_string(v).unwrap_or_else(|_| "{}".into()))
                            .unwrap_or_else(|| "{}".into());
                        let result_content = if let Some(res) =
                            p.get("output").or_else(|| p.get("result"))
                        {
                            if let Some(s) = res.as_str() {
                                s.to_string()
                            } else {
                                res["modelBrief"]
                                    .as_str()
                                    .or_else(|| res["summaryVi"].as_str())
                                    .map(str::to_string)
                                    .unwrap_or_else(|| {
                                        serde_json::to_string(res).unwrap_or_default()
                                    })
                            }
                        } else if let Some(err_txt) = p["errorText"].as_str() {
                            format!("ERROR: {err_txt}")
                        } else {
                            "ERROR: tool output unavailable".to_string()
                        };
                        pending_tool_calls.push(json!({
                            "id": call_id,
                            "type": "function",
                            "function": { "name": tool_name, "arguments": args_str }
                        }));
                        pending_tool_results.push(json!({
                            "role": "tool",
                            "tool_call_id": call_id,
                            "content": result_content,
                        }));
                    }
                }
            }

            flush_tool_group(
                &mut out,
                &mut text_buf,
                &mut reasoning_buf,
                &mut pending_tool_calls,
                &mut pending_tool_results,
            );

            let text = if !text_buf.is_empty() {
                text_buf.join("\n")
            } else if out.last().is_some_and(|last| last["role"] == "tool") {
                String::new()
            } else {
                m.content.clone().unwrap_or_default()
            };
            if !text.is_empty() {
                let mut msg = json!({ "role": "assistant", "content": text });
                if include_reasoning {
                    msg["reasoning_content"] = json!(reasoning_buf.join(""));
                }
                out.push(msg);
            }
        }
    }

    out
}

pub fn translate_stream_error(
    raw_msg: &str,
    provider: ProviderId,
    key_source: &str,
    is_vi: bool,
) -> String {
    if raw_msg.contains("Unauthorized")
        || raw_msg.contains("401")
        || raw_msg.contains("invalid_api_key")
        || raw_msg.contains("Authentication")
    {
        let label = provider.label();
        let hint_vi = if key_source == "client" {
            "Key đang dùng được lưu trong Cài đặt trình duyệt (Settings). Hãy kiểm tra hoặc xóa để dùng key từ .env.local."
        } else {
            "Hãy kiểm tra lại key trong Cài đặt (Settings) hoặc file .env.local."
        };
        let hint_en = if key_source == "client" {
            "Using the key saved in browser Settings; clear or update it to use .env.local."
        } else {
            "Check your API Key in Settings or .env.local."
        };
        return if is_vi {
            format!("[Lỗi Xác Thực 401] API Key không hợp lệ hoặc đã hết hạn cho provider \"{label}\". {hint_vi}")
        } else {
            format!("[Auth Error 401] Invalid or expired API Key for \"{label}\". {hint_en}")
        };
    }

    let lower = raw_msg.to_ascii_lowercase();
    if lower.contains("context size")
        || lower.contains("context length")
        || lower.contains("exceeds the available context")
        || lower.contains("too many tokens")
        || lower.contains("token limit")
    {
        return if is_vi {
            format!(
                "[Lỗi Giới Hạn Context] Request vượt quá giới hạn context hiện tại của mô hình ({raw_msg}). Hãy rút gọn nội dung hoặc tạo đoạn chat mới."
            )
        } else {
            format!(
                "[Context Limit Error] Request exceeds the model's context length ({raw_msg}). Shorten the prompt or start a new chat."
            )
        };
    }

    if provider == ProviderId::Google && (raw_msg.contains("429") || lower.contains("resource_exhausted") || lower.contains("quota")) {
        return if is_vi {
            format!(
                "[Lỗi Hạn Mức Google AI Studio 429] Đã vượt quá quota hoặc rate limit của Gemini API ({raw_msg}). Vui lòng thử lại sau hoặc chuyển sang model Flash-Lite."
            )
        } else {
            format!(
                "[Google AI Studio Quota Error 429] Gemini API rate limit or quota exceeded ({raw_msg}). Retry shortly or switch to a Flash-Lite model."
            )
        };
    }

    if provider == ProviderId::Google && raw_msg.contains("400") && lower.contains("thought_signature") {
        return if is_vi {
            format!(
                "[Lỗi Google AI Studio 400] Thiếu thought_signature cho lượt gọi công cụ nối tiếp ({raw_msg}). Hãy tạo đoạn chat mới và thử lại."
            )
        } else {
            format!(
                "[Google AI Studio Error 400] Missing thought_signature on multi-turn tool call ({raw_msg}). Start a new chat and retry."
            )
        };
    }

    if raw_msg.trim().is_empty() {
        if is_vi {
            "Đã xảy ra lỗi.".into()
        } else {
            "An error occurred.".into()
        }
    } else {
        raw_msg.to_string()
    }
}

async fn emit(tx: &mpsc::Sender<Result<Bytes, Infallible>>, v: Value) -> bool {
    tx.send(Ok(sse_bytes(&v))).await.is_ok()
}

async fn emit_done(tx: &mpsc::Sender<Result<Bytes, Infallible>>) {
    let _ = tx.send(Ok(Bytes::from_static(b"data: [DONE]\n\n"))).await;
}

pub fn spawn_openai_chat_loop(
    state: Arc<AppState>,
    cfg: ChatLoopConfig,
) -> mpsc::Receiver<Result<Bytes, Infallible>> {
    let (tx, rx) = mpsc::channel::<Result<Bytes, Infallible>>(128);

    tokio::spawn(async move {
        let turn_start = std::time::Instant::now();
        let mut total_tool_calls: usize = 0;
        let mut total_prompt_tokens: u64 = 0;
        let mut total_completion_tokens: u64 = 0;

        if !emit(&tx, json!({ "type": "start" })).await {
            return;
        }

        let mut openai_messages = ui_messages_to_openai_for_provider(&cfg.messages, cfg.provider);
        // For a plain plan command the tool and its arguments are already fully known.
        // Keep the same UI events and provider transcript as a model-selected tool.
        if let Some(symbol) = &cfg.direct_plan {
            let id = format!("plan_{}", chrono::Utc::now().timestamp_micros());
            let args = json!({"symbol": symbol, "mode": "full", "timeframe": "m15"});
            for event in [
                json!({"type":"start-step"}),
                json!({"type":"tool-input-start", "toolCallId":id, "toolName":"market_plan"}),
                json!({"type":"tool-input-available", "toolCallId":id, "toolName":"market_plan", "input":args}),
            ] {
                if !emit(&tx, event).await { return; }
            }
            let out = tokio::select! {
                _ = tx.closed() => return,
                out = execute_server_tool_with_locale(&state, "market_plan", args.clone(), cfg.is_vi) => out,
            };
            total_tool_calls += 1;
            let status = if out.is_error { "err" } else { "ok" };
            crate::http::logging::info("tool", format!(
                "market_plan(symbol={symbol} timeframe=m15 mode=full) -> {status} {}ms direct",
                turn_start.elapsed().as_millis()
            ));
            if !emit(&tx, json!({
                "type":"tool-output-available", "toolCallId":id, "output":out.ui_output
            })).await || !emit(&tx, json!({"type":"finish-step"})).await {
                return;
            }
            openai_messages.push(json!({
                "role":"assistant", "content": null, "reasoning_content":"",
                "tool_calls":[{"id":id, "type":"function",
                    "function":{"name":"market_plan", "arguments":args.to_string()}}]
            }));
            openai_messages.push(json!({
                "role":"tool", "tool_call_id":id, "content":out.model_text
            }));
        }
        // Keep tools enabled even after direct_plan executes step 1: omitting
        // `tools` while `tool_calls`/`role: "tool"` history is present causes
        // DeepSeek to leak raw DSML markup into `delta.content` on follow-up
        // calls such as `market_calendar`.
        let tools_payload = if cfg.supports_tools {
            merge_openai_tools(cfg.client_tools.as_ref())
        } else {
            Vec::new()
        };
        let completions_url = format!("{}/chat/completions", cfg.base_url.trim_end_matches('/'));
        let effort = resolve_reasoning_effort();
        let google_effort = resolve_google_reasoning_effort(cfg.thinking_enabled, &cfg.model_id);
        let active_effort = if cfg.provider == ProviderId::DeepSeek {
            if cfg.thinking_enabled { effort } else { "off" }
        } else {
            google_effort
        };
        crate::http::logging::info(
            "chat",
            format!(
                "start provider={} model={} key={} effort={active_effort} tools={} msgs={}",
                cfg.provider.as_str(),
                cfg.model_id,
                cfg.key_source,
                tools_payload.len(),
                cfg.messages.len()
            ),
        );

        for step in 0..MAX_TOOL_STEPS {
            if !emit(&tx, json!({ "type": "start-step" })).await {
                return;
            }

            let mut body = json!({
                "model": cfg.model_id,
                "messages": openai_messages,
                "stream": true,
                "stream_options": { "include_usage": true },
            });
            if !tools_payload.is_empty() {
                body["tools"] = Value::Array(tools_payload.clone());
            }
            if cfg.provider == ProviderId::DeepSeek {
                body["thinking"] = json!({
                    "type": if cfg.thinking_enabled { "enabled" } else { "disabled" }
                });
                if cfg.thinking_enabled {
                    body["reasoning_effort"] = json!(effort);
                }
            } else if cfg.provider == ProviderId::Google {
                body["reasoning_effort"] = json!(google_effort);
            }

            let resp = match state
                .http
                .post(&completions_url)
                .header("Authorization", format!("Bearer {}", cfg.api_key))
                .timeout(std::time::Duration::from_secs(300))
                .json(&body)
                .send()
                .await
            {
                Ok(r) => r,
                Err(e) => {
                    let msg = translate_stream_error(
                        &e.to_string(),
                        cfg.provider,
                        cfg.key_source,
                        cfg.is_vi,
                    );
                    let _ = emit(&tx, json!({ "type": "error", "errorText": msg })).await;
                    let _ = emit(&tx, json!({ "type": "finish-step" })).await;
                    let _ = emit(&tx, json!({ "type": "finish", "finishReason": "error" })).await;
                    emit_done(&tx).await;
                    return;
                }
            };

            if !resp.status().is_success() {
                let status = resp.status().as_u16();
                let err_body = resp.text().await.unwrap_or_default();
                let raw = format!("HTTP {status}: {err_body}");
                let msg = translate_stream_error(&raw, cfg.provider, cfg.key_source, cfg.is_vi);
                let _ = emit(&tx, json!({ "type": "error", "errorText": msg })).await;
                let _ = emit(&tx, json!({ "type": "finish-step" })).await;
                let _ = emit(&tx, json!({ "type": "finish", "finishReason": "error" })).await;
                emit_done(&tx).await;
                return;
            }

            let reasoning_id = format!("r_{step}");
            let text_id = format!("t_{step}");
            let mut reasoning_open = false;
            let mut reasoning_accum = String::new();
            let mut text_open = false;
            let mut text_accum = String::new();
            let mut unwrapper = MarkdownStreamUnwrapper::new();
            let mut pending_calls: BTreeMap<usize, PendingToolCall> = BTreeMap::new();
            let mut raw_buf: Vec<u8> = Vec::new();
            let mut stream_err: Option<String> = None;

            let mut byte_stream = resp.bytes_stream();
            loop {
                let next_chunk = byte_stream.next().await;
                let mut eof = false;
                match next_chunk {
                    Some(Ok(bytes)) => raw_buf.extend_from_slice(&bytes),
                    Some(Err(e)) => {
                        stream_err = Some(e.to_string());
                        break;
                    }
                    None => eof = true,
                }

                loop {
                    let line_bytes: Vec<u8> =
                        if let Some(pos) = raw_buf.iter().position(|b| *b == b'\n') {
                            let drained: Vec<u8> = raw_buf.drain(..=pos).collect();
                            drained[..drained.len() - 1].to_vec()
                        } else if eof && !raw_buf.is_empty() {
                            std::mem::take(&mut raw_buf)
                        } else {
                            break;
                        };

                    let line_owned = String::from_utf8_lossy(&line_bytes);
                    let line = line_owned.trim_end_matches('\r');
                    let Some(data) = line.strip_prefix("data:") else {
                        continue;
                    };
                    let data = data.trim();
                    if data.is_empty() || data == "[DONE]" {
                        continue;
                    }
                    let Ok(parsed) = serde_json::from_str::<Value>(data) else {
                        continue;
                    };
                    if let Some(usage) = parsed.get("usage").and_then(Value::as_object) {
                        if let Some(pt) = usage.get("prompt_tokens").and_then(Value::as_u64) {
                            total_prompt_tokens += pt;
                        }
                        if let Some(ct) = usage.get("completion_tokens").and_then(Value::as_u64) {
                            total_completion_tokens += ct;
                        }
                    }
                    let Some(choice) = parsed["choices"].as_array().and_then(|c| c.first()) else {
                        continue;
                    };
                    let delta = &choice["delta"];

                    if let Some(rc) = delta["reasoning_content"]
                        .as_str()
                        .or_else(|| delta["reasoning"].as_str())
                    {
                        if !rc.is_empty() {
                            if !reasoning_open {
                                reasoning_open = true;
                                if !emit(
                                    &tx,
                                    json!({ "type": "reasoning-start", "id": reasoning_id }),
                                )
                                .await
                                {
                                    return;
                                }
                            }
                            if !emit(
                                &tx,
                                json!({ "type": "reasoning-delta", "id": reasoning_id, "delta": rc }),
                            )
                            .await
                            {
                                return;
                            }
                            reasoning_accum.push_str(rc);
                        }
                    }

                    if let Some(tc) = delta["content"].as_str() {
                        if reasoning_open && !tc.is_empty() {
                            reasoning_open = false;
                            if !emit(
                                &tx,
                                json!({ "type": "reasoning-end", "id": reasoning_id }),
                            )
                            .await
                            {
                                return;
                            }
                        }
                        if let Some(clean_delta) = unwrapper.push(tc) {
                            if !clean_delta.is_empty() {
                                if !text_open {
                                    text_open = true;
                                    if !emit(
                                        &tx,
                                        json!({ "type": "text-start", "id": text_id }),
                                    )
                                    .await
                                    {
                                        return;
                                    }
                                }
                                text_accum.push_str(&clean_delta);
                                if !emit(
                                    &tx,
                                    json!({ "type": "text-delta", "id": text_id, "delta": clean_delta }),
                                )
                                .await
                                {
                                    return;
                                }
                            }
                        }
                    }

                    if let Some(calls) = delta["tool_calls"].as_array() {
                        for call in calls {
                            let idx = if let Some(explicit) = call["index"].as_u64() {
                                explicit as usize
                            } else if let Some(id) = call["id"].as_str().filter(|s| !s.is_empty()) {
                                pending_calls
                                    .iter()
                                    .find(|(_, v)| v.id == id)
                                    .map(|(k, _)| *k)
                                    .unwrap_or_else(|| {
                                        pending_calls.keys().next_back().map_or(0, |k| k + 1)
                                    })
                            } else {
                                pending_calls.keys().next_back().copied().unwrap_or(0)
                            };
                            let entry = pending_calls.entry(idx).or_default();
                            if let Some(id) = call["id"].as_str() {
                                if !id.is_empty() {
                                    entry.id = id.to_string();
                                }
                            }
                            if let Some(name) = call["function"]["name"].as_str() {
                                if !name.is_empty() {
                                    entry.name = name.to_string();
                                }
                            }
                            if let Some(sig) =
                                call["extra_content"]["google"]["thought_signature"].as_str()
                            {
                                if !sig.is_empty() {
                                    entry.thought_signature = Some(sig.to_string());
                                }
                            }
                            if entry.id.is_empty() {
                                entry.id = format!("call_{step}_{idx}");
                            }
                            if !entry.started_emitted && !entry.name.is_empty() {
                                entry.started_emitted = true;
                                if !emit(
                                    &tx,
                                    json!({
                                        "type": "tool-input-start",
                                        "toolCallId": entry.id,
                                        "toolName": entry.name,
                                    }),
                                )
                                .await
                                {
                                    return;
                                }
                            }
                            if let Some(arg_delta) = call["function"]["arguments"].as_str() {
                                if !arg_delta.is_empty() {
                                    entry.arguments.push_str(arg_delta);
                                    if !emit(
                                        &tx,
                                        json!({
                                            "type": "tool-input-delta",
                                            "toolCallId": entry.id,
                                            "inputTextDelta": arg_delta,
                                        }),
                                    )
                                    .await
                                    {
                                        return;
                                    }
                                }
                            }
                        }
                    }
                }

                if eof {
                    break;
                }
            }

            if reasoning_open && !emit(&tx, json!({ "type": "reasoning-end", "id": reasoning_id })).await {
                return;
            }
            if let Some(tail) = unwrapper.finish() {
                if !tail.is_empty() {
                    if !text_open {
                        text_open = true;
                        if !emit(&tx, json!({ "type": "text-start", "id": text_id })).await {
                            return;
                        }
                    }
                    text_accum.push_str(&tail);
                    if !emit(
                        &tx,
                        json!({ "type": "text-delta", "id": text_id, "delta": tail }),
                    )
                    .await
                    {
                        return;
                    }
                }
            }
            if text_open && !emit(&tx, json!({ "type": "text-end", "id": text_id })).await {
                return;
            }

            if let Some(raw_err) = stream_err {
                let msg =
                    translate_stream_error(&raw_err, cfg.provider, cfg.key_source, cfg.is_vi);
                crate::http::logging::error(
                    "chat",
                    format!(
                        "error provider={} model={} step={} err={raw_err}",
                        cfg.provider.as_str(),
                        cfg.model_id,
                        step + 1
                    ),
                );
                let _ = emit(&tx, json!({ "type": "error", "errorText": msg })).await;
                let _ = emit(&tx, json!({ "type": "finish-step" })).await;
                let _ = emit(&tx, json!({ "type": "finish", "finishReason": "error" })).await;
                emit_done(&tx).await;
                return;
            }

            if pending_calls.is_empty() {
                let dur = crate::http::logging::format_duration_ms(turn_start.elapsed().as_millis() as u64);
                let tok_info = if total_prompt_tokens > 0 || total_completion_tokens > 0 {
                    format!(" tok={total_prompt_tokens}+{total_completion_tokens}")
                } else {
                    String::new()
                };
                crate::http::logging::info(
                    "chat",
                    format!(
                        "done  provider={} model={} steps={} tools={total_tool_calls} reason=stop{tok_info} {dur}",
                        cfg.provider.as_str(),
                        cfg.model_id,
                        step + 1
                    ),
                );
                let _ = emit(&tx, json!({ "type": "finish-step" })).await;
                let _ = emit(&tx, json!({ "type": "finish", "finishReason": "stop" })).await;
                emit_done(&tx).await;
                return;
            }

            let mut parsed_calls: Vec<(String, String, String, Value, Option<String>)> = Vec::new();
            let mut has_frontend_only_tool = false;
            for (_idx, tc) in pending_calls {
                if tc.name.is_empty() {
                    continue;
                }
                let args: Value = if tc.arguments.trim().is_empty() {
                    json!({})
                } else {
                    serde_json::from_str(&tc.arguments).unwrap_or_else(|_| json!({}))
                };
                if !is_server_tool(&tc.name) {
                    has_frontend_only_tool = true;
                }
                let _ = emit(
                    &tx,
                    json!({
                        "type": "tool-input-available",
                        "toolCallId": tc.id,
                        "toolName": tc.name,
                        "input": args,
                    }),
                )
                .await;
                parsed_calls.push((tc.id, tc.name, tc.arguments, args, tc.thought_signature));
            }

            let openai_tool_calls: Vec<Value> = parsed_calls
                .iter()
                .map(|(id, name, raw_args, _, thought_sig)| {
                    let mut obj = json!({
                        "id": id,
                        "type": "function",
                        "function": { "name": name, "arguments": raw_args }
                    });
                    if cfg.provider == ProviderId::Google {
                        if let Some(sig) = thought_sig {
                            obj["extra_content"] = json!({
                                "google": {
                                    "thought_signature": sig
                                }
                            });
                        }
                    }
                    obj
                })
                .collect();

            let mut assistant_msg = json!({
                "role": "assistant",
                "content": if text_accum.is_empty() { Value::Null } else { json!(text_accum) },
                "tool_calls": openai_tool_calls,
            });
            if cfg.provider == ProviderId::DeepSeek {
                assistant_msg["reasoning_content"] = json!(reasoning_accum);
            }
            openai_messages.push(assistant_msg);

            let is_vi_turn = cfg.is_vi;
            let futs = parsed_calls.iter().map(|(id, name, _, args, _)| {
                let st = Arc::clone(&state);
                let id_c = id.clone();
                let name_c = name.clone();
                let args_c = args.clone();
                async move {
                    if !is_server_tool(&name_c) {
                        crate::http::logging::info("tool", format!("client-handoff {name_c}"));
                        return None;
                    }
                    let arg_summary = crate::http::logging::summarize_tool_args(&args_c);
                    let t_tool = std::time::Instant::now();
                    let out = execute_server_tool_with_locale(&st, &name_c, args_c, is_vi_turn).await;
                    let t_ms = t_tool.elapsed().as_millis() as u64;
                    let dur = crate::http::logging::format_duration_ms(t_ms);
                    let status = if out.is_error { "err" } else { "ok" };
                    let bytes = out.model_text.len();
                    let line = if arg_summary.is_empty() {
                        format!("{name_c} -> {status} {dur} ({bytes}B)")
                    } else {
                        format!("{name_c}({arg_summary}) -> {status} {dur} ({bytes}B)")
                    };
                    if out.is_error {
                        crate::http::logging::warn("tool", line);
                    } else {
                        crate::http::logging::info("tool", line);
                    }
                    Some((id_c, out))
                }
            });
            total_tool_calls += parsed_calls.len();

            let outputs = join_all(futs).await;
            for item in outputs.into_iter().flatten() {
                let (call_id, out) = item;
                let _ = emit(
                    &tx,
                    json!({
                        "type": "tool-output-available",
                        "toolCallId": call_id,
                        "output": out.ui_output,
                    }),
                )
                .await;
                openai_messages.push(json!({
                    "role": "tool",
                    "tool_call_id": call_id,
                    "content": out.model_text,
                }));
            }

            if !emit(&tx, json!({ "type": "finish-step" })).await {
                return;
            }
            if has_frontend_only_tool || step + 1 >= MAX_TOOL_STEPS {
                let reason = if has_frontend_only_tool {
                    "tool-calls"
                } else {
                    "length"
                };
                let dur = crate::http::logging::format_duration_ms(turn_start.elapsed().as_millis() as u64);
                crate::http::logging::info(
                    "chat",
                    format!(
                        "done  provider={} model={} steps={} tools={total_tool_calls} reason={reason} {dur}",
                        cfg.provider.as_str(),
                        cfg.model_id,
                        step + 1
                    ),
                );
                let _ = emit(&tx, json!({ "type": "finish", "finishReason": reason })).await;
                emit_done(&tx).await;
                return;
            }
        }
    });

    rx
}
