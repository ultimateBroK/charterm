use crate::http::guard::write_secret_file_0600;
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::path::Path;

pub const PROPR_LIVE_BASE_URL: &str = "https://api.propr.xyz/v1";
pub const PROPR_LIVE_WS_URL: &str = "wss://api.propr.xyz/ws";
pub const PROPR_BETA_BASE_URL: &str = "https://api.beta.propr.xyz/v1";
pub const PROPR_BETA_WS_URL: &str = "wss://api.beta.propr.xyz/ws";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprCredentials {
    pub api_key: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub builder_code: Option<String>,
    pub env: String,
    pub base_url: String,
    pub ws_url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprAvailableEnvs {
    pub live: bool,
    pub beta: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprConfigStatus {
    pub configured: bool,
    pub source: String,
    pub env: String,
    pub env_label: String,
    pub api_key_preview: Option<String>,
    pub builder_code_preview: Option<String>,
    pub has_builder_code: bool,
    pub base_url: String,
    pub ws_url: String,
    pub available_envs: ProprAvailableEnvs,
    pub updated_at: Option<String>,
}

#[derive(Debug, Clone)]
pub struct ProprApiError {
    pub status: u16,
    pub code: Option<String>,
    pub message: String,
}

impl ProprApiError {
    pub fn is_unauthorized(&self) -> bool {
        self.status == 401
    }
}

pub(crate) fn first_non_empty_env(keys: &[&str]) -> String {
    for key in keys {
        if let Ok(v) = std::env::var(key) {
            let trimmed = v.trim();
            if !trimmed.is_empty() {
                return trimmed.to_string();
            }
        }
    }
    String::new()
}

fn pick_non_conflicting_generic_url(
    raw_url: &str,
    env: &str,
    has_explicit_env: bool,
    live_canonical: &str,
    beta_canonical: &str,
) -> Option<String> {
    let clean = raw_url.trim().trim_end_matches('/').to_string();
    if clean.is_empty() {
        return None;
    }
    if has_explicit_env {
        let opposite = if env == "beta" {
            live_canonical.trim_end_matches('/')
        } else {
            beta_canonical.trim_end_matches('/')
        };
        if clean == opposite {
            return None;
        }
    }
    Some(clean)
}

pub fn get_available_env_flags() -> ProprAvailableEnvs {
    let generic_key = first_non_empty_env(&["PROPR_API_KEY"]);
    let has_live = !first_non_empty_env(&["PROPR_LIVE_API_KEY", "PROPR_API_KEY_LIVE"]).is_empty()
        || generic_key.starts_with("pk_live_");
    let has_beta = !first_non_empty_env(&["PROPR_BETA_API_KEY", "PROPR_API_KEY_BETA"]).is_empty()
        || generic_key.starts_with("pk_beta_");
    ProprAvailableEnvs {
        live: has_live,
        beta: has_beta,
    }
}

pub fn resolve_propr_environment(explicit_env: Option<&str>, api_key: Option<&str>) -> String {
    if let Some(e) = explicit_env.map(|s| s.trim().to_ascii_lowercase()) {
        if e == "beta" || e == "live" {
            return e;
        }
    }
    if let Some(k) = api_key {
        if k.trim().starts_with("pk_beta_") {
            return "beta".into();
        }
        if k.trim().starts_with("pk_live_") {
            return "live".into();
        }
    }
    if let Ok(env_v) = std::env::var("PROPR_ENV") {
        if env_v.trim().eq_ignore_ascii_case("beta") {
            return "beta".into();
        }
        if env_v.trim().eq_ignore_ascii_case("live") {
            return "live".into();
        }
    }
    if api_key.is_none_or(|k| k.trim().is_empty())
        && !first_non_empty_env(&["PROPR_BETA_API_KEY", "PROPR_API_KEY_BETA"]).is_empty()
        && first_non_empty_env(&["PROPR_LIVE_API_KEY", "PROPR_API_KEY_LIVE"]).is_empty()
    {
        return "beta".into();
    }
    "live".into()
}

pub fn resolve_propr_urls(
    env: &str,
    override_base: Option<&str>,
    override_ws: Option<&str>,
) -> (String, String) {
    let (def_base, def_ws) = if env == "beta" {
        (PROPR_BETA_BASE_URL, PROPR_BETA_WS_URL)
    } else {
        (PROPR_LIVE_BASE_URL, PROPR_LIVE_WS_URL)
    };
    let base = override_base
        .map(|s| s.trim().trim_end_matches('/').to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| def_base.to_string());
    let ws = override_ws
        .map(|s| s.trim().trim_end_matches('/').to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| def_ws.to_string());
    (base, ws)
}

pub fn mask_propr_key(key: &str) -> Option<String> {
    crate::gate::mask_api_key(Some(key))
}

pub fn default_leverage_limits() -> Value {
    json!({
        "defaults": {
            "crypto": 2,
            "equity": 4,
            "pre_ipo": 4,
            "index": 5,
            "commodity": 5,
            "fx": 25
        },
        "overrides": {
            "BTC": 10,
            "ETH": 10,
            "SOL": 10,
            "xyz:SP500": 10,
            "xyz:XYZ100": 10,
            "xyz:GOLD": 8,
            "xyz:SILVER": 8,
            "xyz:CL": 8,
            "xyz:BRENTOIL": 8
        }
    })
}

pub fn load_propr_credentials(state: &AppState) -> (Option<ProprCredentials>, String) {
    load_propr_credentials_for_paths(
        &state.propr_config_path,
        state.propr_api_base_override.as_deref(),
        state.propr_ws_url_override.as_deref(),
    )
}

pub fn load_propr_credentials_for_paths(
    path: &Path,
    api_base_override: Option<&str>,
    ws_url_override: Option<&str>,
) -> (Option<ProprCredentials>, String) {
    let explicit_env = std::env::var("PROPR_ENV")
        .ok()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| s == "beta" || s == "live");
    let has_explicit_env = explicit_env.is_some();

    if path.exists() {
        if let Ok(raw) = std::fs::read_to_string(path) {
            if let Ok(v) = serde_json::from_str::<Value>(&raw) {
                let k = v["apiKey"].as_str().map(str::trim).unwrap_or("");
                if !k.is_empty() {
                    let env = resolve_propr_environment(v["env"].as_str(), Some(k));
                    let (def_base, def_ws) =
                        resolve_propr_urls(&env, v["baseUrl"].as_str(), v["wsUrl"].as_str());
                    return (
                        Some(ProprCredentials {
                            api_key: k.into(),
                            builder_code: v["builderCode"]
                                .as_str()
                                .map(str::trim)
                                .filter(|s| !s.is_empty())
                                .map(String::from),
                            env,
                            base_url: api_base_override.map(String::from).unwrap_or(def_base),
                            ws_url: ws_url_override.map(String::from).unwrap_or(def_ws),
                            updated_at: v["updatedAt"].as_str().map(String::from),
                        }),
                        "file".into(),
                    );
                }
            }
        }
    }

    let env = resolve_propr_environment(explicit_env.as_deref(), None);
    let is_beta = env == "beta";
    let scoped_key = if is_beta {
        first_non_empty_env(&["PROPR_BETA_API_KEY", "PROPR_API_KEY_BETA"])
    } else {
        first_non_empty_env(&["PROPR_LIVE_API_KEY", "PROPR_API_KEY_LIVE"])
    };
    let generic_key = first_non_empty_env(&["PROPR_API_KEY"]);
    let chosen_key = if !scoped_key.is_empty() {
        scoped_key
    } else {
        generic_key
    };
    if !chosen_key.is_empty() {
        let final_env = if explicit_env.is_none() {
            resolve_propr_environment(None, Some(&chosen_key))
        } else {
            env
        };
        let is_b = final_env == "beta";
        let scoped_builder = if is_b {
            first_non_empty_env(&["PROPR_BETA_BUILDER_CODE", "PROPR_BUILDER_CODE_BETA"])
        } else {
            first_non_empty_env(&["PROPR_LIVE_BUILDER_CODE", "PROPR_BUILDER_CODE_LIVE"])
        };
        let builder_code = if !scoped_builder.is_empty() {
            Some(scoped_builder)
        } else {
            first_non_empty_env(&["PROPR_BUILDER_CODE"])
                .into_non_empty_opt()
        };
        let scoped_base = if is_b {
            first_non_empty_env(&["PROPR_BETA_API_BASE_URL", "PROPR_BETA_API_URL"])
        } else {
            first_non_empty_env(&["PROPR_LIVE_API_BASE_URL", "PROPR_LIVE_API_URL"])
        };
        let generic_base = first_non_empty_env(&["PROPR_API_BASE_URL", "PROPR_API_URL"]);
        let env_base = if !scoped_base.is_empty() {
            Some(scoped_base)
        } else {
            pick_non_conflicting_generic_url(
                &generic_base,
                &final_env,
                has_explicit_env,
                PROPR_LIVE_BASE_URL,
                PROPR_BETA_BASE_URL,
            )
        };
        let scoped_ws = if is_b {
            first_non_empty_env(&["PROPR_BETA_WS_URL"])
        } else {
            first_non_empty_env(&["PROPR_LIVE_WS_URL"])
        };
        let generic_ws = first_non_empty_env(&["PROPR_WS_URL"]);
        let env_ws = if !scoped_ws.is_empty() {
            Some(scoped_ws)
        } else {
            pick_non_conflicting_generic_url(
                &generic_ws,
                &final_env,
                has_explicit_env,
                PROPR_LIVE_WS_URL,
                PROPR_BETA_WS_URL,
            )
        };
        let (def_base, def_ws) =
            resolve_propr_urls(&final_env, env_base.as_deref(), env_ws.as_deref());
        return (
            Some(ProprCredentials {
                api_key: chosen_key,
                builder_code,
                env: final_env,
                base_url: api_base_override.map(String::from).unwrap_or(def_base),
                ws_url: ws_url_override.map(String::from).unwrap_or(def_ws),
                updated_at: None,
            }),
            "env".into(),
        );
    }

    (None, "none".into())
}

trait IntoNonEmptyOpt {
    fn into_non_empty_opt(self) -> Option<String>;
}

impl IntoNonEmptyOpt for String {
    fn into_non_empty_opt(self) -> Option<String> {
        let t = self.trim();
        if t.is_empty() {
            None
        } else {
            Some(t.to_string())
        }
    }
}

pub fn save_propr_credentials(
    state: &AppState,
    creds: &ProprCredentials,
) -> Result<ProprConfigStatus, String> {
    let updated_at = chrono::Utc::now().to_rfc3339();
    let payload = json!({
        "apiKey": creds.api_key,
        "builderCode": creds.builder_code,
        "env": creds.env,
        "baseUrl": creds.base_url,
        "wsUrl": creds.ws_url,
        "updatedAt": updated_at,
    });
    let raw = serde_json::to_string_pretty(&payload).unwrap_or_default();
    write_secret_file_0600(&state.propr_config_path, &raw)?;
    *state.propr_cache.lock() = None;
    Ok(ProprConfigStatus {
        configured: true,
        source: "file".into(),
        env: creds.env.clone(),
        env_label: if creds.env == "beta" {
            "Beta".into()
        } else {
            "Live".into()
        },
        api_key_preview: mask_propr_key(&creds.api_key),
        builder_code_preview: creds.builder_code.as_deref().and_then(mask_propr_key),
        has_builder_code: creds.builder_code.as_ref().is_some_and(|s| !s.is_empty()),
        base_url: creds.base_url.clone(),
        ws_url: creds.ws_url.clone(),
        available_envs: get_available_env_flags(),
        updated_at: Some(updated_at),
    })
}

pub fn get_propr_config_status(state: &AppState) -> ProprConfigStatus {
    let (creds_opt, src) = load_propr_credentials(state);
    let available_envs = get_available_env_flags();
    match creds_opt {
        Some(c) => ProprConfigStatus {
            configured: true,
            source: src,
            env_label: if c.env == "beta" {
                "Beta".into()
            } else {
                "Live".into()
            },
            env: c.env,
            api_key_preview: mask_propr_key(&c.api_key),
            builder_code_preview: c.builder_code.as_deref().and_then(mask_propr_key),
            has_builder_code: c.builder_code.as_ref().is_some_and(|s| !s.is_empty()),
            base_url: c.base_url,
            ws_url: c.ws_url,
            available_envs,
            updated_at: c.updated_at,
        },
        None => {
            let env = resolve_propr_environment(None, None);
            let (base, ws) = resolve_propr_urls(
                &env,
                state.propr_api_base_override.as_deref(),
                state.propr_ws_url_override.as_deref(),
            );
            ProprConfigStatus {
                configured: false,
                source: "none".into(),
                env_label: if env == "beta" {
                    "Beta".into()
                } else {
                    "Live".into()
                },
                env,
                api_key_preview: None,
                builder_code_preview: None,
                has_builder_code: false,
                base_url: base,
                ws_url: ws,
                available_envs,
                updated_at: None,
            }
        }
    }
}
