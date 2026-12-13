use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatUiMessage {
    #[serde(default)]
    pub id: String,
    pub role: String,
    #[serde(default)]
    pub content: Option<String>,
    #[serde(default)]
    pub parts: Vec<serde_json::Value>,
}

pub fn is_model_vision_capable(provider: &str, _model_id: &str) -> bool {
    provider == "deepseek"
}

fn is_text_part(p: &serde_json::Value) -> Option<&str> {
    if p["type"].as_str() != Some("text") {
        return None;
    }
    let text = p["text"].as_str()?;
    if text.trim().is_empty() {
        None
    } else {
        Some(text)
    }
}

fn is_media_part(p: &serde_json::Value) -> bool {
    matches!(p["type"].as_str(), Some("image" | "file"))
}

fn is_supported_image_part(p: &serde_json::Value) -> bool {
    match p["type"].as_str() {
        Some("image") => true,
        Some("file") => {
            let mime = p["mediaType"]
                .as_str()
                .or_else(|| p["mimeType"].as_str())
                .unwrap_or("")
                .trim()
                .to_ascii_lowercase();
            matches!(
                mime.as_str(),
                "image/jpeg" | "image/jpg" | "image/png" | "image/gif" | "image/webp"
            )
        }
        _ => false,
    }
}

pub fn normalize_incoming_messages(raw_messages: Vec<serde_json::Value>) -> Vec<ChatUiMessage> {
    raw_messages
        .into_iter()
        .enumerate()
        .filter_map(|(idx, raw)| {
            let role = raw["role"].as_str()?.trim().to_string();
            let id = raw["id"]
                .as_str()
                .map(str::to_string)
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| format!("msg-{idx}"));
            let content = raw["content"].as_str().map(str::to_string);
            let parts = if let Some(arr) = raw["parts"].as_array() {
                arr.clone()
            } else if let Some(text) = raw["text"].as_str() {
                vec![json!({ "type": "text", "text": text })]
            } else if let Some(c) = raw["content"].as_str() {
                vec![json!({ "type": "text", "text": c })]
            } else if let Some(arr) = raw["content"].as_array() {
                arr.clone()
            } else {
                Vec::new()
            };
            Some(ChatUiMessage {
                id,
                role,
                content,
                parts,
            })
        })
        .collect()
}

pub fn sanitize_messages_for_provider(
    messages: Vec<ChatUiMessage>,
    provider: &str,
    model_id: &str,
) -> Vec<ChatUiMessage> {
    if provider == "lmstudio" {
        let mut cleaned = Vec::new();
        for m in messages {
            if !matches!(m.role.as_str(), "user" | "assistant") {
                continue;
            }
            let joined: String = m
                .parts
                .iter()
                .filter_map(is_text_part)
                .collect::<Vec<_>>()
                .join("\n");
            let text_content = if !joined.trim().is_empty() {
                joined.trim().to_string()
            } else {
                m.content.as_deref().unwrap_or("").trim().to_string()
            };
            if !text_content.is_empty() {
                cleaned.push(ChatUiMessage {
                    id: m.id,
                    role: m.role,
                    content: None,
                    parts: vec![json!({ "type": "text", "text": text_content })],
                });
            }
        }
        return cleaned;
    }

    let is_vision = is_model_vision_capable(provider, model_id);
    if !is_vision {
        return messages
            .into_iter()
            .map(|mut m| {
                if m.role == "user" && !m.parts.is_empty() {
                    let filtered: Vec<_> =
                        m.parts.into_iter().filter(|p| !is_media_part(p)).collect();
                    m.parts = if filtered.is_empty() {
                        vec![json!({ "type": "text", "text": "" })]
                    } else {
                        filtered
                    };
                }
                m
            })
            .collect();
    }

    messages
        .into_iter()
        .map(|mut m| {
            if m.role == "user" && !m.parts.is_empty() {
                let filtered: Vec<_> = m
                    .parts
                    .into_iter()
                    .filter(|p| !is_media_part(p) || is_supported_image_part(p))
                    .collect();
                m.parts = if filtered.is_empty() {
                    vec![json!({ "type": "text", "text": "" })]
                } else {
                    filtered
                };
            }
            m
        })
        .collect()
}

pub fn extract_last_user_text(messages: &[ChatUiMessage]) -> String {
    let Some(last_user) = messages.iter().rev().find(|m| m.role == "user") else {
        return String::new();
    };
    let part_text = last_user
        .parts
        .iter()
        .filter_map(is_text_part)
        .collect::<Vec<_>>()
        .join("\n");
    if !part_text.trim().is_empty() {
        return part_text;
    }
    last_user.content.clone().unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitizer_strips_tool_parts_for_lmstudio_and_keeps_png_for_deepseek() {
        let msgs = vec![
            ChatUiMessage {
                id: "u1".to_string(),
                role: "user".to_string(),
                content: None,
                parts: vec![
                    json!({ "type": "text", "text": "Analyze chart" }),
                    json!({ "type": "file", "mediaType": "image/png", "url": "data:image/png;base64,AA==" }),
                    json!({ "type": "file", "mediaType": "application/pdf", "url": "data:application/pdf;base64,BB==" }),
                ],
            },
            ChatUiMessage {
                id: "a1".to_string(),
                role: "assistant".to_string(),
                content: None,
                parts: vec![
                    json!({ "type": "tool-invocation", "toolName": "market_analyze", "toolCallId": "call_1", "state": "output-available", "input": {}, "output": {} }),
                    json!({ "type": "text", "text": "XAUUSD bullish" }),
                ],
            },
        ];

        let lm = sanitize_messages_for_provider(msgs.clone(), "lmstudio", "local-model");
        assert_eq!(lm.len(), 2);
        assert_eq!(lm[0].parts, vec![json!({ "type": "text", "text": "Analyze chart" })]);
        assert_eq!(lm[1].parts, vec![json!({ "type": "text", "text": "XAUUSD bullish" })]);

        let ds = sanitize_messages_for_provider(msgs, "deepseek", "deepseek-flash");
        assert_eq!(ds[0].parts.len(), 2);
        assert_eq!(ds[0].parts[1]["mediaType"], "image/png");
        assert_eq!(ds[1].parts.len(), 2);
    }
}
