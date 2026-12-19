use crate::ai::tools::server_tool_definitions;
use crate::market::cache::now_ms;
use crate::state::AppState;
use serde_json::{json, Value};
use std::collections::HashSet;

const CLIENT_KEY_AUTH_TTL_MS: i64 = 5 * 60_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProviderId {
    DeepSeek,
    Google,
}

impl ProviderId {
    pub fn from_raw(raw: Option<&str>) -> Self {
        match raw.map(str::trim).map(str::to_ascii_lowercase).as_deref() {
            Some("google") | Some("gemini") | Some("aistudio") => Self::Google,
            _ => Self::DeepSeek,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::DeepSeek => "deepseek",
            Self::Google => "google",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::DeepSeek => "DeepSeek",
            Self::Google => "Google AI Studio",
        }
    }

    pub fn env_key(self) -> &'static str {
        match self {
            Self::DeepSeek => "DEEPSEEK_API_KEY",
            Self::Google => "GEMINI_API_KEY",
        }
    }

    pub fn default_model(self) -> &'static str {
        match self {
            Self::DeepSeek => "deepseek-flash",
            Self::Google => "gemini-4-hydrogen",
        }
    }

    pub fn supports_tools(self) -> bool {
        true
    }
}

pub fn resolve_provider_server_key(state: &AppState, provider: ProviderId) -> String {
    match provider {
        ProviderId::DeepSeek => state
            .ai_server_key_override
            .clone()
            .or_else(|| std::env::var(provider.env_key()).ok())
            .unwrap_or_default()
            .trim()
            .to_string(),
        ProviderId::Google => std::env::var("GEMINI_API_KEY")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .or_else(|| {
                std::env::var("GOOGLE_API_KEY")
                    .ok()
                    .filter(|s| !s.trim().is_empty())
            })
            .unwrap_or_default()
            .trim()
            .to_string(),
    }
}

pub fn resolve_model_id(provider: ProviderId, requested: Option<&str>) -> String {
    let trimmed = requested.map(str::trim).unwrap_or("");
    match provider {
        ProviderId::DeepSeek => std::env::var("DEEPSEEK_MODEL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| provider.default_model().to_string()),
        ProviderId::Google => {
            let cleaned = trimmed.strip_prefix("models/").unwrap_or(trimmed);
            if !cleaned.is_empty() {
                cleaned.to_string()
            } else {
                std::env::var("GEMINI_MODEL")
                    .ok()
                    .map(|s| s.trim().strip_prefix("models/").unwrap_or(s.trim()).to_string())
                    .filter(|s| !s.is_empty())
                    .unwrap_or_else(|| provider.default_model().to_string())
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
        ProviderId::Google => std::env::var("GEMINI_BASE_URL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "https://generativelanguage.googleapis.com/v1beta/openai".to_string())
            .trim_end_matches('/')
            .to_string(),
    }
}

pub fn resolve_google_reasoning_effort_from(
    raw: Option<&str>,
    thinking_enabled: bool,
    model_id: &str,
) -> &'static str {
    let lower = model_id.to_ascii_lowercase();
    let is_legacy_25 = lower.starts_with("gemini-2.5");
    let is_helium = lower.starts_with("gemini-helium");
    let supports_xhigh = is_helium || lower.starts_with("gemini-4");
    if !thinking_enabled {
        return if is_legacy_25 {
            "none"
        } else if is_helium {
            "minimal"
        } else {
            "low"
        };
    }
    let clean = raw.unwrap_or("high").trim().to_ascii_lowercase();
    match clean.as_str() {
        "none" if is_legacy_25 => "none",
        "minimal" if is_helium => "minimal",
        "minimal" | "low" => "low",
        "medium" => "medium",
        "high" => "high",
        "xhigh" | "max" | "ultra" => {
            if supports_xhigh {
                "xhigh"
            } else {
                "high"
            }
        }
        _ => "high",
    }
}

pub fn resolve_google_reasoning_effort(thinking_enabled: bool, model_id: &str) -> &'static str {
    let raw = std::env::var("GEMINI_REASONING_EFFORT").ok();
    resolve_google_reasoning_effort_from(raw.as_deref(), thinking_enabled, model_id)
}

pub fn resolve_thinking_enabled_from(
    thinking_env: Option<&str>,
    effort_env: Option<&str>,
    body_thinking: Option<bool>,
) -> bool {
    match thinking_env.map(str::trim).map(str::to_ascii_lowercase).as_deref() {
        Some("disabled") => false,
        Some("enabled") => true,
        _ => {
            if effort_env
                .map(str::trim)
                .is_some_and(|s| s.eq_ignore_ascii_case("none"))
            {
                return false;
            }
            body_thinking != Some(false)
        }
    }
}

pub fn resolve_thinking_enabled(body_thinking: Option<bool>) -> bool {
    let thinking_env = std::env::var("DEEPSEEK_THINKING").ok();
    let effort_env = std::env::var("DEEPSEEK_REASONING_EFFORT").ok();
    resolve_thinking_enabled_from(thinking_env.as_deref(), effort_env.as_deref(), body_thinking)
}

pub fn resolve_reasoning_effort_from(raw: Option<&str>) -> &'static str {
    let clean = raw.unwrap_or("high").trim().to_ascii_lowercase();
    match clean.as_str() {
        "minimal" | "low" => "low",
        "medium" | "high" | "xhigh" => "high",
        "max" | "ultra" => "max",
        _ => "high",
    }
}

pub fn resolve_reasoning_effort() -> &'static str {
    let raw = std::env::var("DEEPSEEK_REASONING_EFFORT").ok();
    resolve_reasoning_effort_from(raw.as_deref())
}

pub async fn is_provider_key_valid(
    state: &AppState,
    provider: ProviderId,
    base_url: &str,
    api_key: &str,
) -> bool {
    let clean_base = base_url.trim_end_matches('/');
    let cache_key = format!("{}:{clean_base}:{api_key}", provider.as_str());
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deepseek_reasoning_effort_matches_official_mapping() {
        assert_eq!(resolve_reasoning_effort_from(None), "high");
        assert_eq!(resolve_reasoning_effort_from(Some("minimal")), "low");
        assert_eq!(resolve_reasoning_effort_from(Some("low")), "low");
        assert_eq!(resolve_reasoning_effort_from(Some("medium")), "high");
        assert_eq!(resolve_reasoning_effort_from(Some("high")), "high");
        assert_eq!(resolve_reasoning_effort_from(Some("xhigh")), "high");
        assert_eq!(resolve_reasoning_effort_from(Some("max")), "max");
        assert_eq!(resolve_reasoning_effort_from(Some("ultra")), "max");
        assert_eq!(resolve_reasoning_effort_from(Some("unknown")), "high");
    }

    #[test]
    fn deepseek_thinking_honors_none_effort_and_env_overrides() {
        assert!(resolve_thinking_enabled_from(None, None, None));
        assert!(!resolve_thinking_enabled_from(None, Some("none"), None));
        assert!(resolve_thinking_enabled_from(Some("enabled"), Some("none"), Some(false)));
        assert!(!resolve_thinking_enabled_from(Some("disabled"), Some("max"), Some(true)));
        assert!(!resolve_thinking_enabled_from(None, Some("high"), Some(false)));
    }

    #[test]
    fn provider_id_parses_google_aliases_and_defaults_to_deepseek() {
        assert_eq!(ProviderId::from_raw(Some("google")), ProviderId::Google);
        assert_eq!(ProviderId::from_raw(Some("gemini")), ProviderId::Google);
        assert_eq!(ProviderId::from_raw(Some("aistudio")), ProviderId::Google);
        assert_eq!(ProviderId::from_raw(Some("lmstudio")), ProviderId::DeepSeek);
        assert_eq!(ProviderId::from_raw(None), ProviderId::DeepSeek);
        assert_eq!(ProviderId::Google.default_model(), "gemini-4-hydrogen");
        assert!(ProviderId::Google.supports_tools());
    }

    #[test]
    fn google_reasoning_effort_respects_model_generation() {
        assert_eq!(resolve_google_reasoning_effort_from(None, true, "gemini-4-hydrogen"), "high");
        assert_eq!(resolve_google_reasoning_effort_from(Some("xhigh"), true, "gemini-4-hydrogen"), "xhigh");
        assert_eq!(resolve_google_reasoning_effort_from(Some("max"), true, "gemini-3.8-flash"), "high");
        assert_eq!(resolve_google_reasoning_effort_from(Some("medium"), true, "gemini-3.8-flash"), "medium");
        assert_eq!(resolve_google_reasoning_effort_from(Some("minimal"), true, "gemini-4-hydrogen"), "low");
        // Gemini 3/4 cannot disable thinking with "none" — falls back to "low"
        assert_eq!(resolve_google_reasoning_effort_from(None, false, "gemini-4-hydrogen"), "low");
        assert_eq!(resolve_google_reasoning_effort_from(None, false, "gemini-3.8-flash"), "low");
        assert_eq!(resolve_google_reasoning_effort_from(None, true, "gemini-helium"), "high");
        assert_eq!(resolve_google_reasoning_effort_from(Some("xhigh"), true, "gemini-helium"), "xhigh");
        assert_eq!(resolve_google_reasoning_effort_from(Some("minimal"), true, "gemini-helium"), "minimal");
        assert_eq!(resolve_google_reasoning_effort_from(None, false, "gemini-helium"), "minimal");
        assert_eq!(resolve_google_reasoning_effort_from(None, false, "gemini-2.5-flash"), "none");
    }

    #[test]
    fn resolve_model_id_strips_models_prefix_for_google() {
        assert_eq!(
            resolve_model_id(ProviderId::Google, Some("models/gemini-3.8-flash")),
            "gemini-3.8-flash"
        );
        assert_eq!(
            resolve_model_id(ProviderId::Google, Some("gemini-4-neon")),
            "gemini-4-neon"
        );
    }
}
