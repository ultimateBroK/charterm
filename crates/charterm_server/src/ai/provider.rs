use crate::ai::tools::server_tool_definitions;
use crate::market::cache::now_ms;
use crate::state::AppState;
use serde_json::{json, Value};
use std::collections::HashSet;

const CLIENT_KEY_AUTH_TTL_MS: i64 = 5 * 60_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProviderId {
    DeepSeek,
    LmStudio,
}

impl ProviderId {
    pub fn from_raw(raw: Option<&str>) -> Self {
        match raw.map(str::trim).map(str::to_ascii_lowercase).as_deref() {
            Some("lmstudio") => Self::LmStudio,
            _ => Self::DeepSeek,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::DeepSeek => "deepseek",
            Self::LmStudio => "lmstudio",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::DeepSeek => "DeepSeek",
            Self::LmStudio => "LM Studio",
        }
    }

    pub fn env_key(self) -> &'static str {
        match self {
            Self::DeepSeek => "DEEPSEEK_API_KEY",
            Self::LmStudio => "LMSTUDIO_API_KEY",
        }
    }

    pub fn default_model(self) -> &'static str {
        match self {
            Self::DeepSeek => "deepseek-flash",
            Self::LmStudio => "local-model",
        }
    }

    pub fn supports_tools(self) -> bool {
        self != Self::LmStudio
    }
}

pub fn resolve_model_id(provider: ProviderId, requested: Option<&str>) -> String {
    let trimmed = requested.map(str::trim).unwrap_or("");
    match provider {
        ProviderId::DeepSeek => {
            if trimmed == "deepseek-flash" {
                trimmed.to_string()
            } else {
                provider.default_model().to_string()
            }
        }
        ProviderId::LmStudio => {
            if trimmed.is_empty() {
                std::env::var("LMSTUDIO_MODEL")
                    .ok()
                    .filter(|s| !s.trim().is_empty())
                    .unwrap_or_else(|| provider.default_model().to_string())
            } else {
                trimmed.to_string()
            }
        }
    }
}

pub fn resolve_provider_base_url(state: &AppState, provider: ProviderId) -> String {
    if let Some(ref ovr) = state.ai_base_url_override {
        return ovr.trim_end_matches('/').to_string();
    }
    match provider {
        ProviderId::DeepSeek => std::env::var("DEEPSEEK_BASE_URL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "https://api.deepseek.com".to_string())
            .trim_end_matches('/')
            .to_string(),
        ProviderId::LmStudio => std::env::var("LMSTUDIO_BASE_URL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "http://localhost:1234/v1".to_string())
            .trim_end_matches('/')
            .to_string(),
    }
}

pub fn resolve_thinking_enabled(body_thinking: Option<bool>) -> bool {
    match std::env::var("DEEPSEEK_THINKING").ok().as_deref() {
        Some("disabled") => false,
        Some("enabled") => true,
        _ => body_thinking != Some(false),
    }
}

pub fn resolve_reasoning_effort() -> &'static str {
    let raw = std::env::var("DEEPSEEK_REASONING_EFFORT")
        .unwrap_or_else(|_| "high".to_string())
        .trim()
        .to_ascii_lowercase();
    match raw.as_str() {
        "minimal" | "low" => "low",
        "max" | "ultra" => "max",
        _ => "high",
    }
}

pub async fn is_deepseek_key_valid(state: &AppState, base_url: &str, api_key: &str) -> bool {
    let clean_base = base_url.trim_end_matches('/');
    let cache_key = format!("deepseek:{clean_base}:{api_key}");
    let now = now_ms();
    if let Some(&(ok, expires_at)) = state.ai_key_auth_cache.lock().get(&cache_key) {
        if expires_at > now {
            return ok;
        }
    }

    let url = format!("{clean_base}/models");
    let resp = state
        .http
        .get(&url)
        .header("Authorization", format!("Bearer {api_key}"))
        .timeout(std::time::Duration::from_secs(3))
        .send()
        .await;

    let Ok(r) = resp else {
        return true;
    };
    let status = r.status().as_u16();
    let ok = status != 401 && status != 403;
    let mut cache = state.ai_key_auth_cache.lock();
    if cache.len() >= 128 {
        cache.retain(|_, (_, exp)| *exp > now);
        if cache.len() >= 128 {
            cache.clear();
        }
    }
    cache.insert(cache_key, (ok, now + CLIENT_KEY_AUTH_TTL_MS));
    ok
}

pub fn merge_openai_tools(client_tools: Option<&Value>) -> Vec<Value> {
    let mut defs = server_tool_definitions();
    let mut seen: HashSet<String> = defs
        .iter()
        .filter_map(|d| d["function"]["name"].as_str().map(str::to_string))
        .collect();

    if let Some(obj) = client_tools.and_then(|v| v.as_object()) {
        for (name, schema_val) in obj {
            if seen.contains(name) {
                continue;
            }
            seen.insert(name.clone());
            let description = schema_val["description"]
                .as_str()
                .unwrap_or("Frontend tool");
            let parameters = schema_val
                .get("parameters")
                .or_else(|| schema_val.get("inputSchema"))
                .cloned()
                .unwrap_or_else(|| json!({ "type": "object", "properties": {} }));
            defs.push(json!({
                "type": "function",
                "function": {
                    "name": name,
                    "description": description,
                    "parameters": parameters,
                }
            }));
        }
    }

    defs
}
