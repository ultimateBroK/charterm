pub mod curl_http;
pub mod order_builder;
pub mod symbol_map;
pub mod ws_hub;

use crate::http::guard::{encode_uri_component, write_secret_file_0600};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::Arc;
use std::time::Duration;

pub const PROPR_LIVE_BASE_URL: &str = "https://api.propr.xyz/v1";
pub const PROPR_LIVE_WS_URL: &str = "wss://api.propr.xyz/ws";
pub const PROPR_BETA_BASE_URL: &str = "https://api.beta.propr.xyz/v1";
pub const PROPR_BETA_WS_URL: &str = "wss://api.beta.propr.xyz/ws";
const HYPERLIQUID_INFO_URL: &str = "https://api.hyperliquid.xyz/info";
const PROPR_UNIVERSE_CONFIG_URL: &str = "https://www.propr.xyz/api/universe/config";
const PREFER_CURL_TTL_MS: i64 = 5 * 60_000;
const UNIVERSE_META_TTL_MS: i64 = 5 * 60_000;
const PROPR_MAINTENANCE_MARGIN_RATE: f64 = 0.005;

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

fn first_non_empty_env(keys: &[&str]) -> String {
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

pub fn is_cloudflare_html_challenge(
    status: u16,
    content_type: &str,
    server: &str,
    body: &str,
) -> bool {
    if status != 403 {
        return false;
    }
    let ct = content_type.to_ascii_lowercase();
    let srv = server.to_ascii_lowercase();
    let trimmed = body.trim_start().to_ascii_lowercase();
    let is_html = ct.contains("text/html")
        || trimmed.starts_with("<html")
        || trimmed.starts_with("<!doctype");
    is_html
        && (srv.contains("cloudflare")
            || trimmed.contains("403 forbidden")
            || trimmed.contains("cloudflare"))
}

fn escape_curl_config_value(raw: &str) -> String {
    raw.replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace(['\r', '\n'], "")
}

pub fn build_curl_config_stdin(
    url: &str,
    method: &str,
    creds: &ProprCredentials,
    body_json: Option<&Value>,
) -> String {
    let marker = "__PROPR_HTTP_CODE__:";
    let mut lines = vec![
        format!("url = \"{}\"", escape_curl_config_value(url)),
        format!("request = \"{}\"", escape_curl_config_value(method)),
        "silent".to_string(),
        "show-error".to_string(),
        "max-time = 10".to_string(),
        format!("write-out = \"\\n{marker}%{{http_code}}\""),
        "header = \"Accept: application/json\"".to_string(),
        "header = \"Accept-Language: en\"".to_string(),
        format!(
            "header = \"X-API-Key: {}\"",
            escape_curl_config_value(&creds.api_key)
        ),
    ];
    if let Some(ref bc) = creds.builder_code {
        lines.push(format!(
            "header = \"X-Builder-Code: {}\"",
            escape_curl_config_value(bc)
        ));
    }
    if let Some(b) = body_json {
        lines.push("header = \"Content-Type: application/json\"".to_string());
        lines.push(format!(
            "data-binary = \"{}\"",
            escape_curl_config_value(&b.to_string())
        ));
    } else if method.eq_ignore_ascii_case("POST") {
        lines.push("header = \"Content-Length: 0\"".to_string());
    }
    lines.push(String::new());
    lines.join("\n")
}

pub fn build_public_curl_config_stdin(
    url: &str,
    method: &str,
    body_json: Option<&Value>,
) -> String {
    let marker = "__PROPR_HTTP_CODE__:";
    let mut lines = vec![
        format!("url = \"{}\"", escape_curl_config_value(url)),
        format!("request = \"{}\"", escape_curl_config_value(method)),
        "silent".to_string(),
        "show-error".to_string(),
        "max-time = 10".to_string(),
        format!("write-out = \"\\n{marker}%{{http_code}}\""),
        "header = \"Accept: application/json\"".to_string(),
        "header = \"Accept-Language: en\"".to_string(),
    ];
    if let Some(b) = body_json {
        lines.push("header = \"Content-Type: application/json\"".to_string());
        lines.push(format!(
            "data-binary = \"{}\"",
            escape_curl_config_value(&b.to_string())
        ));
    }
    lines.push(String::new());
    lines.join("\n")
}

async fn curl_ffi_fetch(
    url: String,
    method: String,
    headers: Vec<(String, String)>,
    body: Option<Vec<u8>>,
) -> Result<(u16, String), ProprApiError> {
    tokio::task::spawn_blocking(move || {
        curl_http::curl_ffi_request_blocking(&url, &method, &headers, body.as_deref(), 10)
    })
    .await
    .map_err(|e| ProprApiError {
        status: 502,
        code: Some("CURL_FFI_JOIN_FAILED".into()),
        message: e.to_string(),
    })?
    .map_err(|e| ProprApiError {
        status: 502,
        code: Some("CURL_FFI_FAILED".into()),
        message: e,
    })
}

async fn curl_public_fetch(
    url: &str,
    method: &str,
    body_json: Option<&Value>,
) -> Result<(u16, String), ProprApiError> {
    let mut headers = vec![
        ("Accept".into(), "application/json".into()),
        ("Accept-Language".into(), "en".into()),
    ];
    let body = body_json.map(|b| {
        headers.push(("Content-Type".into(), "application/json".into()));
        b.to_string().into_bytes()
    });
    curl_ffi_fetch(url.to_string(), method.to_string(), headers, body).await
}

async fn curl_fallback_fetch(
    url: &str,
    method: &str,
    creds: &ProprCredentials,
    body_json: Option<&Value>,
) -> Result<(u16, String), ProprApiError> {
    let mut headers = vec![
        ("Accept".into(), "application/json".into()),
        ("Accept-Language".into(), "en".into()),
        ("X-API-Key".into(), creds.api_key.clone()),
    ];
    if let Some(ref bc) = creds.builder_code {
        headers.push(("X-Builder-Code".into(), bc.clone()));
    }
    let body = body_json.map(|b| {
        headers.push(("Content-Type".into(), "application/json".into()));
        b.to_string().into_bytes()
    });
    curl_ffi_fetch(url.to_string(), method.to_string(), headers, body).await
}

pub async fn fetch_public_json_resilient(
    state: &AppState,
    url: &str,
    method: &str,
    body_json: Option<&Value>,
) -> Option<Value> {
    let host_key = extract_host_key(url);
    let now_ms = chrono::Utc::now().timestamp_millis();
    let prefer_curl = state
        .propr_prefer_curl_hosts
        .lock()
        .get(&host_key)
        .copied()
        .is_some_and(|exp| exp > now_ms);
    if prefer_curl {
        let (st, txt) = curl_public_fetch(url, method, body_json)
            .await
            .ok()?;
        if (200..300).contains(&st) {
            return serde_json::from_str::<Value>(&txt).ok();
        }
        return None;
    }

    let m = reqwest::Method::from_bytes(method.as_bytes()).unwrap_or(reqwest::Method::GET);
    let mut req = state
        .http
        .request(m, url)
        .header("Accept", "application/json")
        .timeout(Duration::from_secs(8));
    if let Some(b) = body_json {
        req = req.json(b);
    }
    match req.send().await {
        Ok(resp) => {
            let st = resp.status().as_u16();
            let ct = resp
                .headers()
                .get("content-type")
                .and_then(|v| v.to_str().ok())
                .unwrap_or("")
                .to_string();
            let srv = resp
                .headers()
                .get("server")
                .and_then(|v| v.to_str().ok())
                .unwrap_or("")
                .to_string();
            let txt = resp.text().await.unwrap_or_default();
            if (200..300).contains(&st) {
                return serde_json::from_str::<Value>(&txt).ok();
            }
            if url.starts_with("https://") && is_cloudflare_html_challenge(st, &ct, &srv, &txt) {
                let (cst, ctxt) =
                    curl_public_fetch(url, method, body_json)
                        .await
                        .ok()?;
                if (200..300).contains(&cst) {
                    state
                        .propr_prefer_curl_hosts
                        .lock()
                        .insert(host_key, now_ms + PREFER_CURL_TTL_MS);
                    return serde_json::from_str::<Value>(&ctxt).ok();
                }
            }
            None
        }
        Err(_) if url.starts_with("https://") => {
            let (cst, ctxt) =
                curl_public_fetch(url, method, body_json)
                    .await
                    .ok()?;
            if (200..300).contains(&cst) {
                state
                    .propr_prefer_curl_hosts
                    .lock()
                    .insert(host_key, now_ms + PREFER_CURL_TTL_MS);
                return serde_json::from_str::<Value>(&ctxt).ok();
            }
            None
        }
        Err(_) => None,
    }
}

fn extract_host_key(url: &str) -> String {
    url.split("://")
        .nth(1)
        .unwrap_or(url)
        .split('/')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase()
}

pub async fn propr_request(
    state: &AppState,
    method: &str,
    api_path: &str,
    creds: &ProprCredentials,
    body_json: Option<&Value>,
) -> Result<Value, ProprApiError> {
    let base = state
        .propr_api_base_override
        .as_deref()
        .unwrap_or(&creds.base_url)
        .trim_end_matches('/');
    let norm = if api_path.starts_with('/') {
        api_path.to_string()
    } else {
        format!("/{api_path}")
    };
    let url = format!("{base}{norm}");
    let m = reqwest::Method::from_bytes(method.as_bytes()).unwrap_or(reqwest::Method::GET);
    let is_idempotent = m == reqwest::Method::GET || m == reqwest::Method::HEAD;
    let max_attempts = if is_idempotent { 3 } else { 1 };
    let host_key = extract_host_key(&url);

    let mut last_err = ProprApiError {
        status: 502,
        code: None,
        message: "Unknown error".into(),
    };

    for attempt in 0..max_attempts {
        let now_ms = chrono::Utc::now().timestamp_millis();
        let prefer_curl = {
            let mut hosts = state.propr_prefer_curl_hosts.lock();
            match hosts.get(&host_key).copied() {
                Some(exp) if exp > now_ms => true,
                Some(_) => {
                    hosts.remove(&host_key);
                    false
                }
                None => false,
            }
        };

        let (status, text) = if prefer_curl {
            curl_fallback_fetch(&url, method, creds, body_json).await?
        } else {
            let mut req = state
                .http
                .request(m.clone(), &url)
                .header("Accept", "application/json")
                .header("Accept-Language", "en")
                .header("X-API-Key", &creds.api_key);
            if let Some(ref bc) = creds.builder_code {
                req = req.header("X-Builder-Code", bc);
            }
            if let Some(b) = body_json {
                req = req.json(b);
            }

            match req.send().await {
                Ok(resp) => {
                    let st = resp.status().as_u16();
                    let ct = resp
                        .headers()
                        .get("content-type")
                        .and_then(|v| v.to_str().ok())
                        .unwrap_or("")
                        .to_string();
                    let srv = resp
                        .headers()
                        .get("server")
                        .and_then(|v| v.to_str().ok())
                        .unwrap_or("")
                        .to_string();
                    let txt = resp.text().await.unwrap_or_default();
                    if is_cloudflare_html_challenge(st, &ct, &srv, &txt) {
                        state.propr_prefer_curl_hosts.lock().insert(
                            host_key.clone(),
                            chrono::Utc::now().timestamp_millis() + PREFER_CURL_TTL_MS,
                        );
                        curl_fallback_fetch(&url, method, creds, body_json).await?
                    } else {
                        (st, txt)
                    }
                }
                Err(e) => {
                    if url.starts_with("https://") {
                        if let Ok((st, txt)) = curl_fallback_fetch(&url, method, creds, body_json).await {
                            state.propr_prefer_curl_hosts.lock().insert(
                                host_key.clone(),
                                chrono::Utc::now().timestamp_millis() + PREFER_CURL_TTL_MS,
                            );
                            (st, txt)
                        } else {
                            last_err = ProprApiError {
                                status: 502,
                                code: Some("NETWORK_ERROR".into()),
                                message: e.to_string(),
                            };
                            if is_idempotent && attempt + 1 < max_attempts {
                                tokio::time::sleep(Duration::from_millis(200)).await;
                                continue;
                            }
                            return Err(last_err);
                        }
                    } else {
                        last_err = ProprApiError {
                            status: 502,
                            code: Some("NETWORK_ERROR".into()),
                            message: e.to_string(),
                        };
                        if is_idempotent && attempt + 1 < max_attempts {
                            tokio::time::sleep(Duration::from_millis(200)).await;
                            continue;
                        }
                        return Err(last_err);
                    }
                }
            }
        };

        let parsed: Value =
            serde_json::from_str(&text).unwrap_or_else(|_| Value::String(text.clone()));
        if (200..300).contains(&status) {
            return Ok(parsed);
        }

        let msg = parsed["message"]
            .as_str()
            .or_else(|| parsed["error"].as_str())
            .or_else(|| parsed.as_str())
            .unwrap_or("Propr API error")
            .chars()
            .take(240)
            .collect::<String>();
        let code = parsed["code"]
            .as_str()
            .map(String::from)
            .or_else(|| parsed["code"].as_i64().map(|n| n.to_string()));
        last_err = ProprApiError {
            status,
            code,
            message: msg,
        };

        if is_idempotent && matches!(status, 429 | 502 | 503 | 504) && attempt + 1 < max_attempts {
            tokio::time::sleep(Duration::from_millis(200)).await;
            continue;
        }
        return Err(last_err);
    }

    Err(last_err)
}

pub async fn fetch_propr_live_mark(state: &AppState, symbol: &str) -> Option<f64> {
    let coin = symbol_map::resolve_hyperliquid_coin_strict(symbol)
        .unwrap_or_else(|| symbol_map::resolve_propr_asset(symbol).hl_coin);
    let base = coin.split(':').next_back().unwrap_or(&coin).to_string();
    let ws_marks = state.propr_ws.get_latest_marks();
    if let Some(&px) = ws_marks
        .get(&coin)
        .or_else(|| ws_marks.get(&base))
        .filter(|p| p.is_finite() && **p > 0.0)
    {
        return Some(px);
    }

    let url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__hl_info", b.trim_end_matches('/')))
        .unwrap_or_else(|| HYPERLIQUID_INFO_URL.to_string());
    let payload = if let Some((dex, _)) = coin.split_once(':') {
        json!({ "type": "allMids", "dex": dex })
    } else {
        json!({ "type": "allMids" })
    };
    let val = fetch_public_json_resilient(state, &url, "POST", Some(&payload)).await?;
    val.get(&coin)
        .or_else(|| val.get(&base))
        .and_then(|v| {
            v.as_f64()
                .or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok()))
        })
        .filter(|p| p.is_finite() && *p > 0.0)
}

fn hl_interval(tf: &str) -> &'static str {
    match crate::market::schedule::normalize_timeframe(tf).as_str() {
        "m1" => "1m",
        "m3" => "3m",
        "m5" => "5m",
        "m15" => "15m",
        "m30" => "30m",
        "h1" => "1h",
        "h2" => "2h",
        "h4" => "4h",
        "h8" => "8h",
        "h12" => "12h",
        "d1" => "1d",
        "w1" => "1w",
        "mn" => "1M",
        _ => "1h",
    }
}

fn hl_interval_supported(tf: &str) -> bool {
    matches!(
        tf,
        "m1" | "m3" | "m5" | "m15" | "m30" | "h1" | "h2" | "h4" | "h8" | "h12" | "d1" | "w1" | "mn"
    )
}

/// Groups finer Hyperliquid bars into `step_ms` buckets on the plain UTC grid (the grid Hyperliquid
/// itself uses). A leading bucket that starts before the first base bar is partial and dropped.
fn aggregate_utc_grid(
    base: &[crate::db::candle_db::CandleBar],
    step_ms: i64,
) -> Vec<crate::db::candle_db::CandleBar> {
    use crate::db::candle_db::CandleBar;
    let mut out: Vec<CandleBar> = Vec::new();
    let mut first_bucket_complete = true;
    for (idx, b) in base.iter().enumerate() {
        let bucket = b.timestamp.div_euclid(step_ms) * step_ms;
        match out.last_mut() {
            Some(cur) if cur.timestamp == bucket => {
                cur.high = cur.high.max(b.high);
                cur.low = cur.low.min(b.low);
                cur.close = b.close;
                cur.volume += b.volume;
            }
            _ => {
                if idx == 0 {
                    first_bucket_complete = b.timestamp == bucket;
                }
                out.push(CandleBar {
                    timestamp: bucket,
                    open: b.open,
                    high: b.high,
                    low: b.low,
                    close: b.close,
                    volume: b.volume,
                });
            }
        }
    }
    if !first_bucket_complete && out.len() > 1 {
        out.remove(0);
    }
    out
}

pub async fn fetch_hyperliquid_klines(
    state: &AppState,
    symbol: &str,
    timeframe: &str,
    count: usize,
    before_ts: Option<i64>,
) -> Result<Vec<crate::db::candle_db::CandleBar>, String> {
    let Some(coin) = symbol_map::resolve_hyperliquid_coin_strict(symbol) else {
        return Ok(Vec::new());
    };
    let tf = crate::market::schedule::normalize_timeframe(timeframe);
    if !hl_interval_supported(&tf) {
        // Hyperliquid has no m2/m10/m45/h3 interval. Never fall back to 1h and label it with the
        // requested timeframe: build it from a finer interval on the UTC grid instead.
        let Some((base_tf, mult)) = crate::market::series_fetcher::resample_source_tf(&tf) else {
            return Err(format!("Hyperliquid does not support timeframe {tf}"));
        };
        let step_ms = crate::market::schedule::timeframe_ms(&tf).max(60_000);
        let want = count.clamp(50, 5000);
        let base = Box::pin(fetch_hyperliquid_klines(
            state,
            symbol,
            base_tf,
            want.saturating_mul(mult).min(5000),
            before_ts,
        ))
        .await?;
        let mut bars = aggregate_utc_grid(&base, step_ms);
        if bars.len() > want {
            bars = bars.split_off(bars.len() - want);
        }
        return Ok(bars);
    }
    let interval = hl_interval(&tf);
    let step_ms = crate::market::schedule::timeframe_ms(&tf).max(60_000);
    let count = count.clamp(50, 5000);
    let end_ms = before_ts
        .map(|b| (b - 1).max(0))
        .unwrap_or_else(|| chrono::Utc::now().timestamp_millis());
    let mult = if coin.starts_with("xyz:") { 1.5 } else { 1.1 };
    let span_ms = ((step_ms as f64) * (count as f64) * mult).ceil() as i64;
    let start_ms = (end_ms - span_ms).max(0);

    let url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__hl_info", b.trim_end_matches('/')))
        .unwrap_or_else(|| HYPERLIQUID_INFO_URL.to_string());
    let payload = json!({
        "type": "candleSnapshot",
        "req": {
            "coin": coin,
            "interval": interval,
            "startTime": start_ms,
            "endTime": end_ms,
        }
    });
    let val = fetch_public_json_resilient(state, &url, "POST", Some(&payload))
        .await
        .ok_or_else(|| "Hyperliquid candleSnapshot request failed".to_string())?;
    let arr: Vec<Value> = serde_json::from_value(val)
        .map_err(|e| format!("Hyperliquid candleSnapshot parse failed: {e}"))?;

    let mut bars = Vec::with_capacity(arr.len());
    for item in arr {
        let Some(ts) = item.get("t").and_then(|v| v.as_i64()) else {
            continue;
        };
        if ts <= 0 || before_ts.is_some_and(|b| ts >= b) {
            continue;
        }
        let o = to_f64(&item["o"], f64::NAN);
        let h = to_f64(&item["h"], f64::NAN);
        let l = to_f64(&item["l"], f64::NAN);
        let c = to_f64(&item["c"], f64::NAN);
        let v = to_f64(&item["v"], 0.0).max(0.0);
        if let Some((ro, rh, rl, rc)) = crate::market::schedule::sanitize_ohlc_values(o, h, l, c) {
            bars.push(crate::db::candle_db::CandleBar {
                timestamp: ts,
                open: ro,
                high: rh,
                low: rl,
                close: rc,
                volume: v,
            });
        }
    }
    bars.sort_by_key(|b| b.timestamp);
    bars.dedup_by_key(|b| b.timestamp);
    if bars.len() > count {
        bars = bars.split_off(bars.len() - count);
    }
    Ok(bars)
}

pub async fn fetch_propr_asset_trading_meta(state: &AppState, asset_or_symbol: &str) -> Value {
    let preset = symbol_map::resolve_propr_asset(asset_or_symbol);
    let lookup = preset.asset.to_ascii_uppercase();
    let now = chrono::Utc::now().timestamp_millis();

    if let Some((expires_at, cached_map)) = state.propr_universe_cache.lock().clone() {
        if expires_at > now {
            return cached_map
                .get(&lookup)
                .cloned()
                .unwrap_or(Value::Null);
        }
    }

    let url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__universe/config", b.trim_end_matches('/')))
        .unwrap_or_else(|| PROPR_UNIVERSE_CONFIG_URL.to_string());

    if let Some(val) = fetch_public_json_resilient(state, &url, "GET", None).await {
        if let Some(arr) = val.get("data").and_then(|v| v.as_array()) {
                    let mut map_obj = serde_json::Map::new();
                    for item in arr {
                        let Some(asset) = item.get("asset").and_then(|a| a.as_str()) else {
                            continue;
                        };
                        let maker = to_f64(&item["feeSchedule"]["maker"], 0.00015);
                        let taker = to_f64(&item["feeSchedule"]["taker"], 0.00045);
                        let max_notional = item["maxOrderNotionalValue"]
                            .as_f64()
                            .or_else(|| {
                                item["maxOrderNotionalValue"]
                                    .as_str()
                                    .and_then(|s| s.parse::<f64>().ok())
                            })
                            .filter(|v| v.is_finite() && *v > 0.0);
                        let status = item
                            .get("status")
                            .and_then(|s| s.as_str())
                            .unwrap_or("whitelisted");
                        map_obj.insert(
                            asset.to_ascii_uppercase(),
                            json!({
                                "asset": asset,
                                "makerFeeRate": maker,
                                "takerFeeRate": taker,
                                "maxOrderNotionalValue": max_notional,
                                "status": status
                            }),
                        );
                    }
                    let map_val = Value::Object(map_obj);
                    let res = map_val.get(&lookup).cloned().unwrap_or(Value::Null);
                    *state.propr_universe_cache.lock() =
                        Some((now + UNIVERSE_META_TTL_MS, map_val));
                    return res;
        }
    }

    state
        .propr_universe_cache
        .lock()
        .as_ref()
        .and_then(|(_, map)| map.get(&lookup).cloned())
        .unwrap_or(Value::Null)
}

fn to_f64(val: &Value, fallback: f64) -> f64 {
    val.as_f64()
        .or_else(|| val.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
        .filter(|x| x.is_finite())
        .unwrap_or(fallback)
}

fn resolve_propr_localized_text(val: &Value, fallback: &str) -> String {
    if let Some(s) = val.as_str() {
        let t = s.trim();
        if !t.is_empty() {
            return t.to_string();
        }
    }
    if let Some(obj) = val.as_object() {
        for pref in ["en", "vi"] {
            if let Some(s) = obj.get(pref).and_then(|v| v.as_str()) {
                let t = s.trim();
                if !t.is_empty() {
                    return t.to_string();
                }
            }
        }
        for v in obj.values() {
            if let Some(s) = v.as_str() {
                let t = s.trim();
                if !t.is_empty() {
                    return t.to_string();
                }
            }
        }
    }
    fallback.to_string()
}

fn map_issuance_to_summary(item: &Value) -> Option<Value> {
    let acc = &item["account"];
    let account_id = item["accountId"]
        .as_str()
        .or_else(|| acc["accountId"].as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())?
        .to_string();
    let raw_type = item["type"]
        .as_str()
        .or_else(|| acc["type"].as_str())
        .unwrap_or("b_book")
        .to_ascii_lowercase();
    let kind = if raw_type == "a_book" {
        "funded_a_book"
    } else {
        "funded_b_book"
    };
    let acc_bal = to_f64(&acc["balance"], f64::NAN);
    let init_bal = to_f64(
        &item["initialBalance"],
        to_f64(
            &item["startingBalance"],
            if acc_bal.is_finite() { acc_bal } else { 0.0 },
        ),
    );
    let balance = if acc_bal.is_finite() {
        acc_bal
    } else {
        init_bal
    };
    let dd_type = if item["drawdownType"]
        .as_str()
        .is_some_and(|s| s.eq_ignore_ascii_case("trailing"))
    {
        "trailing"
    } else {
        "static"
    };
    Some(json!({
        "accountId": account_id,
        "kind": kind,
        "status": resolve_propr_localized_text(&item["status"], "active"),
        "label": resolve_propr_localized_text(&acc["label"], if kind == "funded_a_book" { "Funded A-Book" } else { "Funded B-Book" }),
        "slug": kind,
        "phaseName": if kind == "funded_a_book" { "A-Book Funded" } else { "B-Book Funded" },
        "exchange": resolve_propr_localized_text(&acc["exchange"], "hyperliquid"),
        "currency": resolve_propr_localized_text(&acc["currency"], "USDC"),
        "initialBalance": init_bal,
        "phaseStartingBalance": to_f64(&item["startingBalance"], init_bal),
        "balance": balance,
        "highWaterMark": to_f64(&acc["highWaterMark"], init_bal.max(balance)),
        "crossPositionMargin": to_f64(&acc["crossPositionMargin"], 0.0),
        "crossOrderMargin": to_f64(&acc["crossOrderMargin"], 0.0),
        "isolatedPositionMargin": to_f64(&acc["isolatedPositionMargin"], 0.0),
        "isolatedOrderMargin": to_f64(&acc["isolatedOrderMargin"], 0.0),
        "drawdownType": dd_type,
        "maxDrawdownPercent": to_f64(&item["maxDrawdownPercent"], 6.0),
        "maxDailyLossPercent": to_f64(&item["maxDailyLossPercent"], 3.0),
        "profitTargetPercent": null,
        "profitSplitPercent": if !item["profitSplitPercent"].is_null() { to_f64(&item["profitSplitPercent"], 80.0) } else { 80.0 },
        "kycRequired": true,
        "startedAt": item.get("createdAt").or_else(|| acc.get("createdAt")).cloned().unwrap_or(Value::Null),
        "updatedAt": acc.get("updatedAt").or_else(|| item.get("updatedAt")).cloned().unwrap_or(Value::Null)
    }))
}

fn map_attempt_to_summary(item: &Value) -> Option<Value> {
    let acc = &item["account"];
    let account_id = item["accountId"]
        .as_str()
        .or_else(|| acc["accountId"].as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())?
        .to_string();

    let phases = item["phases"].as_array();
    let current_pid = item["currentPhaseId"].as_str();
    let active_phase = phases.and_then(|arr| {
        current_pid
            .and_then(|id| arr.iter().find(|p| p["attemptPhaseId"].as_str() == Some(id)))
            .or_else(|| arr.iter().find(|p| p["status"].as_str() == Some("active")))
            .or_else(|| arr.first())
    });
    let ch_phases = item["challenge"]["phases"].as_array();
    let active_pid = active_phase.and_then(|p| p["phaseId"].as_str());
    let active_order = active_phase.and_then(|p| p["order"].as_i64());
    let phase_cfg = ch_phases.and_then(|arr| {
        active_pid
            .and_then(|id| arr.iter().find(|p| p["phaseId"].as_str() == Some(id)))
            .or_else(|| active_order.and_then(|o| arr.iter().find(|p| p["order"].as_i64() == Some(o))))
            .or_else(|| arr.first())
    });

    let acc_bal = to_f64(&acc["balance"], f64::NAN);
    let phase_start_opt = active_phase
        .map(|p| to_f64(&p["startingBalance"], f64::NAN))
        .filter(|v| v.is_finite());
    let init_bal = item["challenge"]["initialBalance"]
        .as_f64()
        .or_else(|| {
            item["challenge"]["initialBalance"]
                .as_str()
                .and_then(|s| s.parse::<f64>().ok())
        })
        .or(phase_start_opt)
        .or_else(|| acc_bal.is_finite().then_some(acc_bal))
        .unwrap_or(0.0);
    let phase_start = phase_start_opt.unwrap_or(init_bal);
    let balance = if acc_bal.is_finite() {
        acc_bal
    } else {
        init_bal
    };
    let label = {
        let a_lbl = resolve_propr_localized_text(&acc["label"], "");
        if !a_lbl.is_empty() {
            a_lbl
        } else {
            resolve_propr_localized_text(&item["challenge"]["name"], "Propr Challenge")
        }
    };
    let default_phase = format!("Phase {}", active_order.unwrap_or(1));
    let phase_name = phase_cfg
        .map(|p| resolve_propr_localized_text(&p["name"], &default_phase))
        .unwrap_or(default_phase);
    let slug = resolve_propr_localized_text(&item["challenge"]["slug"], "");
    let exchange = {
        let a_ex = resolve_propr_localized_text(&acc["exchange"], "");
        if !a_ex.is_empty() {
            a_ex
        } else {
            resolve_propr_localized_text(&item["challenge"]["exchange"], "hyperliquid")
        }
    };
    let currency = {
        let a_cur = resolve_propr_localized_text(&acc["currency"], "");
        if !a_cur.is_empty() {
            a_cur
        } else {
            resolve_propr_localized_text(&item["challenge"]["currency"], "USDC")
        }
    };
    let dd_type = if phase_cfg.is_some_and(|p| {
        p["drawdownType"]
            .as_str()
            .is_some_and(|s| s.eq_ignore_ascii_case("trailing"))
    }) {
        "trailing"
    } else {
        "static"
    };
    let profit_target = phase_cfg
        .and_then(|p| (!p["profitTargetPercent"].is_null()).then(|| to_f64(&p["profitTargetPercent"], 10.0)));

    Some(json!({
        "accountId": account_id,
        "kind": "challenge",
        "status": resolve_propr_localized_text(&item["status"], "active"),
        "label": label,
        "slug": if slug.is_empty() { Value::Null } else { json!(slug) },
        "phaseName": phase_name,
        "exchange": exchange,
        "currency": currency,
        "initialBalance": init_bal,
        "phaseStartingBalance": phase_start,
        "balance": balance,
        "highWaterMark": to_f64(&acc["highWaterMark"], init_bal.max(balance)),
        "crossPositionMargin": to_f64(&acc["crossPositionMargin"], 0.0),
        "crossOrderMargin": to_f64(&acc["crossOrderMargin"], 0.0),
        "isolatedPositionMargin": to_f64(&acc["isolatedPositionMargin"], 0.0),
        "isolatedOrderMargin": to_f64(&acc["isolatedOrderMargin"], 0.0),
        "drawdownType": dd_type,
        "maxDrawdownPercent": phase_cfg.map(|p| to_f64(&p["maxDrawdownPercent"], 6.0)).unwrap_or(6.0),
        "maxDailyLossPercent": phase_cfg.map(|p| to_f64(&p["maxDailyLossPercent"], 3.0)).unwrap_or(3.0),
        "profitTargetPercent": profit_target,
        "profitSplitPercent": null,
        "kycRequired": false,
        "startedAt": item.get("startedAt").or_else(|| item.get("createdAt")).cloned().unwrap_or(Value::Null),
        "updatedAt": acc.get("updatedAt").or_else(|| item.get("updatedAt")).cloned().unwrap_or(Value::Null)
    }))
}

fn sort_accounts_by_priority(accounts: &mut [Value]) {
    let rank = |a: &Value| -> u8 {
        let is_active = a["status"]
            .as_str()
            .is_some_and(|s| s.eq_ignore_ascii_case("active"));
        let kind = a["kind"].as_str().unwrap_or("");
        let is_funded = kind == "funded_a_book" || kind == "funded_b_book";
        if is_funded && is_active {
            0
        } else if !is_funded && is_active {
            1
        } else if is_funded {
            2
        } else {
            3
        }
    };
    accounts.sort_by_key(|a| rank(a));
}

fn compute_breach_price(
    equity_limit: f64,
    equity: f64,
    mark: f64,
    qty: f64,
    is_long: bool,
) -> Option<f64> {
    let abs_qty = qty.abs();
    if !equity_limit.is_finite() || !equity.is_finite() || !mark.is_finite() || abs_qty <= 0.0 {
        return None;
    }
    let buffer = equity - equity_limit;
    if buffer <= 0.0 {
        return None;
    }
    let offset = buffer / abs_qty;
    let price = if is_long { mark - offset } else { mark + offset };
    Some(price.max(0.0))
}

pub fn derive_propr_live_metrics(
    account: &Value,
    open_positions: &[Value],
    daily_metrics: &Value,
    marks: &HashMap<String, f64>,
) -> (Vec<Value>, Value) {
    let mmr = PROPR_MAINTENANCE_MARGIN_RATE;
    struct Interim<'a> {
        raw: &'a Value,
        is_long: bool,
        entry_price: f64,
        break_even_price: f64,
        mark_price: f64,
        qty: f64,
        leverage: f64,
        margin_used: f64,
        unrealized_pnl: f64,
        realized_pnl: f64,
        notional_value: f64,
        roe: f64,
        maint_margin: f64,
        isolated_liq: f64,
        fees: f64,
        funding: f64,
    }

    let mut interim = Vec::with_capacity(open_positions.len());
    for p in open_positions {
        let qty = to_f64(&p["quantity"], 0.0).abs();
        let st = p["status"].as_str().unwrap_or("");
        if st != "open" || qty <= 0.0 {
            continue;
        }
        let pos_side = p["positionSide"].as_str().unwrap_or("long");
        let is_long = pos_side != "short";
        let sign = if is_long { 1.0 } else { -1.0 };
        let entry_price = to_f64(&p["entryPrice"], 0.0);
        let rest_mark = to_f64(&p["markPrice"], entry_price);
        let asset = p["asset"].as_str().unwrap_or("");
        let base = p["base"].as_str().unwrap_or("");
        let live_mark = marks
            .get(asset)
            .or_else(|| marks.get(base))
            .copied()
            .filter(|m| m.is_finite() && *m > 0.0)
            .unwrap_or_else(|| {
                if rest_mark.is_finite() && rest_mark > 0.0 {
                    rest_mark
                } else {
                    entry_price
                }
            });
        let leverage = to_f64(&p["leverage"], 1.0).max(1.0);
        let margin_used = to_f64(&p["marginUsed"], 0.0);
        let unrealized_pnl = sign * qty * (live_mark - entry_price);
        let notional_value = qty * live_mark;
        let roe = if margin_used > 0.0 {
            unrealized_pnl / margin_used
        } else {
            0.0
        };
        let maint_margin = notional_value * mmr;
        let inv = 1.0 / leverage;
        let isolated_liq = if is_long {
            (entry_price * (1.0 - inv + mmr)).max(0.0)
        } else {
            (entry_price * (1.0 + inv - mmr)).max(0.0)
        };
        interim.push(Interim {
            raw: p,
            is_long,
            entry_price,
            break_even_price: to_f64(&p["breakEvenPrice"], entry_price),
            mark_price: live_mark,
            qty,
            leverage,
            margin_used,
            unrealized_pnl,
            realized_pnl: to_f64(&p["realizedPnl"], 0.0),
            notional_value,
            roe,
            maint_margin,
            isolated_liq,
            fees: to_f64(&p["cumulativeTradingFees"], 0.0),
            funding: to_f64(&p["cumulativeFunding"], 0.0),
        });
    }

    let total_unrealized: f64 = interim.iter().map(|i| i.unrealized_pnl).sum();
    let cross_unrealized: f64 = interim
        .iter()
        .filter(|i| i.raw["marginMode"].as_str() == Some("cross"))
        .map(|i| i.unrealized_pnl)
        .sum();
    let total_mm: f64 = interim.iter().map(|i| i.maint_margin).sum();

    let balance = to_f64(&account["balance"], 0.0);
    let iso_pos_margin = to_f64(&account["isolatedPositionMargin"], 0.0);
    let cross_pos_margin = to_f64(&account["crossPositionMargin"], 0.0);
    let cross_ord_margin = to_f64(&account["crossOrderMargin"], 0.0);
    let iso_ord_margin = to_f64(&account["isolatedOrderMargin"], 0.0);

    let equity = balance + total_unrealized + iso_pos_margin;
    let cross_wallet = balance + cross_unrealized;
    let available_balance =
        (cross_wallet - cross_pos_margin - cross_ord_margin - iso_ord_margin).max(0.0);
    let margin_ratio = if cross_wallet <= 0.0 {
        1.0
    } else {
        total_mm / cross_wallet
    };

    let initial_balance = to_f64(&account["initialBalance"], balance).max(1.0);
    let phase_start = {
        let p = to_f64(&account["phaseStartingBalance"], initial_balance);
        if p > 0.0 {
            p
        } else {
            initial_balance
        }
        .max(1.0)
    };
    let high_water_mark = to_f64(&account["highWaterMark"], initial_balance).max(equity);
    let max_dd_pct = to_f64(&account["maxDrawdownPercent"], 6.0);
    let max_daily_pct = to_f64(&account["maxDailyLossPercent"], 3.0);
    let dd_type = account["drawdownType"].as_str().unwrap_or("static");

    let dd_amount = (max_dd_pct / 100.0) * initial_balance;
    let dd_limit = if dd_type == "trailing" {
        (high_water_mark - dd_amount).min(initial_balance)
    } else {
        initial_balance - dd_amount
    };

    let daily_start = if !daily_metrics.is_null() {
        to_f64(&daily_metrics["startingBalance"], balance)
    } else {
        balance
    };
    let daily_iso = if !daily_metrics.is_null() {
        to_f64(&daily_metrics["startingIsolatedPositionMargin"], 0.0)
    } else {
        0.0
    };
    let daily_loss_base = (daily_start + daily_iso).max(1.0);
    let daily_limit = if max_daily_pct > 0.0 {
        daily_loss_base - (max_daily_pct / 100.0) * daily_loss_base
    } else {
        0.0
    };

    let dd_ref = if dd_type == "trailing" {
        high_water_mark
    } else {
        phase_start
    };
    let dd_used_pct = ((dd_ref - equity).max(0.0) / phase_start) * 100.0;
    let daily_used_pct = if max_daily_pct > 0.0 {
        ((daily_loss_base - equity).max(0.0) / daily_loss_base) * 100.0
    } else {
        0.0
    };
    let profit_target_pct_val = ((equity - phase_start) / phase_start) * 100.0;
    let profit_target_cfg = account["profitTargetPercent"]
        .as_f64()
        .filter(|v| v.is_finite() && *v > 0.0);
    let profit_target_eq = profit_target_cfg.map(|p| phase_start * (1.0 + p / 100.0));
    let profit_remaining = profit_target_eq.map(|eq| (eq - equity).max(0.0));

    let daily_buf = if max_daily_pct > 0.0 {
        equity - daily_limit
    } else {
        f64::INFINITY
    };
    let dd_buf = equity - dd_limit;
    let binding_limit = if max_daily_pct > 0.0 && daily_buf <= dd_buf {
        "daily"
    } else {
        "drawdown"
    };
    let binding_buf = if binding_limit == "daily" {
        daily_buf
    } else {
        dd_buf
    };
    let peak_util = (if max_daily_pct > 0.0 {
        daily_used_pct / max_daily_pct
    } else {
        0.0
    })
    .max(if max_dd_pct > 0.0 {
        dd_used_pct / max_dd_pct
    } else {
        0.0
    });
    let status_tone = if binding_buf <= 0.0 || peak_util >= 0.8 {
        "danger"
    } else if peak_util >= 0.5 {
        "warn"
    } else {
        "safe"
    };

    let derived_positions: Vec<Value> = interim
        .iter()
        .map(|item| {
            let mut liq = item.isolated_liq;
            if item.raw["marginMode"].as_str() == Some("cross") && item.qty > 0.0 {
                let other_mm = total_mm - item.maint_margin;
                let wallet_excl = cross_wallet - item.unrealized_pnl;
                liq = if item.is_long {
                    ((item.entry_price * item.qty + other_mm - wallet_excl)
                        / (item.qty * (1.0 - mmr)))
                        .max(0.0)
                } else {
                    ((wallet_excl + item.entry_price * item.qty - other_mm)
                        / (item.qty * (1.0 + mmr)))
                        .max(0.0)
                };
            }
            let daily_breach = if max_daily_pct > 0.0 {
                compute_breach_price(daily_limit, equity, item.mark_price, item.qty, item.is_long)
            } else {
                None
            };
            let dd_breach =
                compute_breach_price(dd_limit, equity, item.mark_price, item.qty, item.is_long);

            json!({
                "positionId": item.raw["positionId"],
                "asset": item.raw["asset"],
                "base": item.raw["base"],
                "quote": item.raw["quote"],
                "exchange": item.raw["exchange"],
                "positionSide": item.raw["positionSide"],
                "marginMode": item.raw["marginMode"],
                "leverage": item.leverage,
                "quantity": item.qty,
                "entryPrice": item.entry_price,
                "breakEvenPrice": item.break_even_price,
                "markPrice": item.mark_price,
                "marginUsed": item.margin_used,
                "unrealizedPnl": item.unrealized_pnl,
                "realizedPnl": item.realized_pnl,
                "notionalValue": item.notional_value,
                "roe": item.roe,
                "maintMargin": item.maint_margin,
                "liquidationPrice": liq,
                "dailyBreachPrice": daily_breach,
                "drawdownBreachPrice": dd_breach,
                "cumulativeTradingFees": item.fees,
                "cumulativeFunding": item.funding
            })
        })
        .collect();

    let risk = json!({
        "balance": balance,
        "equity": equity,
        "crossWallet": cross_wallet,
        "availableBalance": available_balance,
        "totalUnrealizedPnl": total_unrealized,
        "crossUnrealizedPnl": cross_unrealized,
        "totalMaintMargin": total_mm,
        "marginRatio": margin_ratio,
        "highWaterMark": high_water_mark,
        "initialBalance": initial_balance,
        "phaseStartingBalance": phase_start,
        "dailyLossBase": daily_loss_base,
        "dailyLimit": daily_limit,
        "dailyBufferUsd": if daily_buf.is_finite() { daily_buf } else { dd_buf },
        "dailyLossUsedPct": daily_used_pct,
        "ddAmount": dd_amount,
        "ddLimit": dd_limit,
        "ddBufferUsd": dd_buf,
        "drawdownUsedPct": dd_used_pct,
        "drawdownType": dd_type,
        "maxDrawdownPercent": max_dd_pct,
        "maxDailyLossPercent": max_daily_pct,
        "profitTargetPercent": profit_target_cfg,
        "profitTargetPct": profit_target_pct_val,
        "profitTargetEquity": profit_target_eq,
        "profitRemainingUsd": profit_remaining,
        "bindingLimit": binding_limit,
        "bindingBufferUsd": binding_buf,
        "statusTone": status_tone
    });

    (derived_positions, risk)
}

pub fn unconfigured_propr_snapshot() -> Value {
    json!({
        "ok": true,
        "configured": false,
        "fetchedAt": chrono::Utc::now().timestamp_millis(),
        "stale": false,
        "env": "live",
        "health": null,
        "user": null,
        "accounts": [],
        "selectedAccountId": null,
        "selectedAccount": null,
        "dailyMetrics": null,
        "leverageLimits": default_leverage_limits(),
        "openPositions": [],
        "closedPositions": [],
        "openOrders": [],
        "recentOrders": [],
        "trades": [],
        "derivedPositions": [],
        "derivedRisk": null,
        "marks": {},
        "error": null
    })
}

pub async fn fetch_propr_snapshot(
    state: &Arc<AppState>,
    creds: &ProprCredentials,
    requested_account_id: Option<&str>,
    force_refresh: bool,
) -> Result<Value, ProprApiError> {
    let now_ms = chrono::Utc::now().timestamp_millis();
    let cached_prev = state.propr_cache.lock().clone();
    if !force_refresh {
        if let Some(ref cached) = cached_prev {
            if cached["fetchedAt"].as_i64().is_some_and(|t| now_ms - t < 5_000)
                && requested_account_id
                    .is_none_or(|id| cached["selectedAccountId"].as_str() == Some(id))
            {
                return Ok(cached.clone());
            }
        }
    }

    let (health_res, user_res, lev_res, funded_res, challenge_res) = tokio::join!(
        propr_request(state, "GET", "/health/services", creds, None),
        propr_request(state, "GET", "/users/me", creds, None),
        propr_request(state, "GET", "/leverage-limits/effective", creds, None),
        propr_request(state, "GET", "/book-account-issuances?limit=50", creds, None),
        propr_request(state, "GET", "/challenge-attempts?limit=50", creds, None),
    );
    let user = match user_res {
        Ok(u) => u,
        Err(err) => {
            if let Some(mut stale) = cached_prev {
                if let Some(obj) = stale.as_object_mut() {
                    obj.insert("stale".into(), json!(true));
                    obj.insert("error".into(), json!(err.message));
                }
                return Ok(stale);
            }
            return Err(err);
        }
    };
    let health = health_res.ok();
    let lev = lev_res.unwrap_or_else(|_| default_leverage_limits());

    let mut accounts: Vec<Value> = Vec::new();
    let mut seen_ids = HashSet::new();
    if let Ok(v) = funded_res {
        if let Some(arr) = v["data"].as_array() {
            for item in arr {
                if let Some(summary) = map_issuance_to_summary(item) {
                    if let Some(id) = summary["accountId"].as_str() {
                        if seen_ids.insert(id.to_string()) {
                            accounts.push(summary);
                        }
                    }
                }
            }
        }
    }
    if let Ok(v) = challenge_res {
        if let Some(arr) = v["data"].as_array() {
            for item in arr {
                if let Some(summary) = map_attempt_to_summary(item) {
                    if let Some(id) = summary["accountId"].as_str() {
                        if seen_ids.insert(id.to_string()) {
                            accounts.push(summary);
                        }
                    }
                }
            }
        }
    }
    sort_accounts_by_priority(&mut accounts);

    let selected_id = requested_account_id
        .filter(|id| accounts.iter().any(|a| a["accountId"].as_str() == Some(*id)))
        .map(String::from)
        .or_else(|| {
            accounts
                .first()
                .and_then(|a| a["accountId"].as_str())
                .map(String::from)
        });

    let mut all_positions: Vec<Value> = Vec::new();
    let mut recent_orders: Vec<Value> = Vec::new();
    let mut open_orders: Vec<Value> = Vec::new();
    let mut trades: Vec<Value> = Vec::new();
    let mut daily_metrics = Value::Null;
    let mut marks: HashMap<String, f64> = state.propr_ws.get_latest_marks();

    if let Some(ref aid) = selected_id {
        let enc_aid = encode_uri_component(aid);
        let p_dm = format!("/accounts/{enc_aid}/daily-metrics");
        let p_pos = format!("/accounts/{enc_aid}/positions?limit=100");
        let p_ord = format!("/accounts/{enc_aid}/orders?limit=50");
        let p_tr = format!("/accounts/{enc_aid}/trades?limit=100");
        let (dm_r, pos_r, ord_r, tr_r) = tokio::join!(
            propr_request(state, "GET", &p_dm, creds, None),
            propr_request(state, "GET", &p_pos, creds, None),
            propr_request(state, "GET", &p_ord, creds, None),
            propr_request(state, "GET", &p_tr, creds, None),
        );
        if let Ok(dm) = dm_r {
            daily_metrics = dm;
        }
        if let Ok(pos) = pos_r {
            if let Some(arr) = pos["data"].as_array() {
                all_positions = arr.clone();
                for p in arr {
                    if let (Some(ast), Some(mp)) = (
                        p["asset"].as_str(),
                        p["markPrice"]
                            .as_f64()
                            .or_else(|| p["markPrice"].as_str().and_then(|s| s.parse().ok())),
                    ) {
                        if mp > 0.0 {
                            marks.entry(ast.into()).or_insert(mp);
                        }
                    }
                }
            }
        }
        if let Ok(ord) = ord_r {
            if let Some(arr) = ord["data"].as_array() {
                recent_orders = arr.clone();
                open_orders = arr
                    .iter()
                    .filter(|o| {
                        matches!(
                            o["status"].as_str(),
                            Some("open" | "pending" | "partially_filled")
                        )
                    })
                    .cloned()
                    .collect();
            }
        }
        if let Ok(tr) = tr_r {
            if let Some(arr) = tr["data"].as_array() {
                trades = arr.clone();
            }
        }
    }

    let mut open_positions: Vec<Value> = Vec::new();
    let mut open_pos_ids: HashSet<String> = HashSet::new();
    for p in &all_positions {
        let qty = to_f64(&p["quantity"], 0.0).abs();
        let st = p["status"].as_str().unwrap_or("");
        if st == "open" && qty > 0.0 {
            if let Some(pid) = p["positionId"].as_str() {
                open_pos_ids.insert(pid.to_string());
            }
            open_positions.push(p.clone());
        }
    }
    let closed_positions: Vec<Value> = all_positions
        .iter()
        .filter(|p| {
            p["positionId"]
                .as_str()
                .is_none_or(|pid| !open_pos_ids.contains(pid))
        })
        .cloned()
        .collect();

    let selected_acc = selected_id
        .as_deref()
        .and_then(|id| accounts.iter().find(|a| a["accountId"].as_str() == Some(id)))
        .cloned();

    let (derived_positions, derived_risk) = match selected_acc.as_ref() {
        Some(acc) => derive_propr_live_metrics(acc, &open_positions, &daily_metrics, &marks),
        None => (Vec::new(), Value::Null),
    };

    let snapshot = json!({
        "ok": true,
        "configured": true,
        "fetchedAt": now_ms,
        "stale": false,
        "env": creds.env,
        "health": health,
        "user": user,
        "accounts": accounts,
        "selectedAccountId": selected_id,
        "selectedAccount": selected_acc,
        "dailyMetrics": daily_metrics,
        "leverageLimits": lev,
        "openPositions": open_positions,
        "closedPositions": closed_positions,
        "openOrders": open_orders,
        "recentOrders": recent_orders,
        "trades": trades,
        "derivedPositions": derived_positions,
        "derivedRisk": derived_risk,
        "marks": marks,
        "error": null
    });
    *state.propr_cache.lock() = Some(snapshot.clone());
    Ok(snapshot)
}

#[cfg(test)]
mod hl_resample_tests {
    use super::{aggregate_utc_grid, hl_interval_supported};
    use crate::db::candle_db::CandleBar;

    fn bar(ts: i64, o: f64, h: f64, l: f64, c: f64) -> CandleBar {
        CandleBar { timestamp: ts, open: o, high: h, low: l, close: c, volume: 1.0 }
    }

    #[test]
    fn unsupported_intervals_are_flagged_not_mapped_to_1h() {
        for tf in ["m2", "m10", "m45", "h3"] {
            assert!(!hl_interval_supported(tf), "{tf}");
        }
        for tf in ["m1", "h4", "d1", "w1"] {
            assert!(hl_interval_supported(tf), "{tf}");
        }
    }

    #[test]
    fn aggregate_utc_grid_builds_h3_and_drops_partial_leading_bucket() {
        let h = 3_600_000_i64;
        // 02:00Z is the tail of the 00:00Z h3 bucket (partial); 03:00..05:00 is a full bucket.
        let base = vec![
            bar(2 * h, 10.0, 11.0, 9.0, 10.5),
            bar(3 * h, 20.0, 22.0, 19.0, 21.0),
            bar(4 * h, 21.0, 25.0, 20.0, 24.0),
            bar(5 * h, 24.0, 24.5, 18.0, 19.5),
            bar(6 * h, 19.5, 20.0, 19.0, 19.8),
        ];
        let out = aggregate_utc_grid(&base, 3 * h);
        assert_eq!(out.len(), 2);
        assert_eq!(out[0].timestamp, 3 * h);
        assert_eq!((out[0].open, out[0].high, out[0].low, out[0].close), (20.0, 25.0, 18.0, 19.5));
        assert_eq!(out[0].volume, 3.0);
        assert_eq!(out[1].timestamp, 6 * h);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_cloudflare_html_challenge_detection_and_curl_config_stdin() {
        assert!(is_cloudflare_html_challenge(
            403,
            "text/html",
            "cloudflare",
            "<html>403 Forbidden</html>"
        ));
        assert!(!is_cloudflare_html_challenge(
            403,
            "application/json",
            "cloudflare",
            "{\"error\":\"nope\"}"
        ));
        let creds = ProprCredentials {
            api_key: "pk_live_secret_xyz".into(),
            builder_code: Some("bld_123".into()),
            env: "live".into(),
            base_url: PROPR_LIVE_BASE_URL.into(),
            ws_url: PROPR_LIVE_WS_URL.into(),
            updated_at: None,
        };
        let cfg = build_curl_config_stdin("https://api.propr.xyz/v1/users/me", "GET", &creds, None);
        assert!(cfg.contains("header = \"X-API-Key: pk_live_secret_xyz\""));
        assert!(cfg.contains("header = \"X-Builder-Code: bld_123\""));

        let post_empty = build_curl_config_stdin(
            "https://api.propr.xyz/v1/accounts/acc/orders/ord/cancel",
            "POST",
            &creds,
            None,
        );
        assert!(post_empty.contains("header = \"Content-Length: 0\""));

        let payload = json!({ "type": "allMids" });
        let pub_cfg =
            build_public_curl_config_stdin("https://api.hyperliquid.xyz/info", "POST", Some(&payload));
        assert!(pub_cfg.contains("data-binary = \"{\\\"type\\\":\\\"allMids\\\"}\""));
    }
}
