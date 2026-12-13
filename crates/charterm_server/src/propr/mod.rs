pub mod order_builder;
pub mod symbol_map;
pub mod ws_hub;

use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::Path;
use std::sync::Arc;
use std::time::Duration;

pub const PROPR_LIVE_BASE_URL: &str = "https://api.propr.xyz/v1";
pub const PROPR_LIVE_WS_URL: &str = "wss://api.propr.xyz/ws";
pub const PROPR_BETA_BASE_URL: &str = "https://api.beta.propr.xyz/v1";
pub const PROPR_BETA_WS_URL: &str = "wss://api.beta.propr.xyz/ws";
const HYPERLIQUID_INFO_URL: &str = "https://api.hyperliquid.xyz/info";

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
pub struct ProprConfigStatus {
    pub configured: bool,
    pub source: String,
    pub env: String,
    pub env_label: String,
    pub api_key_preview: Option<String>,
    pub builder_code: Option<String>,
    pub base_url: String,
    pub ws_url: String,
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
    }
    "live".into()
}

pub fn resolve_propr_urls(env: &str, override_base: Option<&str>) -> (String, String) {
    let (def_base, def_ws) = if env == "beta" {
        (PROPR_BETA_BASE_URL, PROPR_BETA_WS_URL)
    } else {
        (PROPR_LIVE_BASE_URL, PROPR_LIVE_WS_URL)
    };
    let base = override_base
        .map(|s| s.trim().trim_end_matches('/').to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| def_base.to_string());
    (base, def_ws.to_string())
}

pub fn mask_propr_key(key: &str) -> Option<String> {
    crate::gate::mask_api_key(Some(key))
}

pub fn load_propr_credentials(state: &AppState) -> (Option<ProprCredentials>, String) {
    let path: &Path = &state.propr_config_path;
    if path.exists() {
        if let Ok(raw) = std::fs::read_to_string(path) {
            if let Ok(v) = serde_json::from_str::<Value>(&raw) {
                let k = v["apiKey"].as_str().map(str::trim).unwrap_or("");
                if !k.is_empty() {
                    let env = resolve_propr_environment(v["env"].as_str(), Some(k));
                    let (def_base, def_ws) = resolve_propr_urls(&env, v["baseUrl"].as_str());
                    return (
                        Some(ProprCredentials {
                            api_key: k.into(),
                            builder_code: v["builderCode"].as_str().map(str::trim).filter(|s| !s.is_empty()).map(String::from),
                            env,
                            base_url: state.propr_api_base_override.clone().unwrap_or(def_base),
                            ws_url: v["wsUrl"].as_str().map(String::from).unwrap_or(def_ws),
                            updated_at: v["updatedAt"].as_str().map(String::from),
                        }),
                        "file".into(),
                    );
                }
            }
        }
    }

    let env_k = std::env::var("PROPR_API_KEY").unwrap_or_default();
    if !env_k.trim().is_empty() {
        let env = resolve_propr_environment(None, Some(&env_k));
        let (def_base, def_ws) = resolve_propr_urls(&env, None);
        return (
            Some(ProprCredentials {
                api_key: env_k.trim().into(),
                builder_code: std::env::var("PROPR_BUILDER_CODE").ok().filter(|s| !s.trim().is_empty()),
                env,
                base_url: state.propr_api_base_override.clone().unwrap_or(def_base),
                ws_url: def_ws,
                updated_at: None,
            }),
            "env".into(),
        );
    }

    (None, "none".into())
}

pub fn save_propr_credentials(state: &AppState, creds: &ProprCredentials) -> Result<ProprConfigStatus, String> {
    let path = &state.propr_config_path;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(parent, std::fs::Permissions::from_mode(0o700));
        }
    }
    let updated_at = chrono::Utc::now().to_rfc3339();
    let payload = json!({
        "apiKey": creds.api_key,
        "builderCode": creds.builder_code,
        "env": creds.env,
        "baseUrl": creds.base_url,
        "wsUrl": creds.ws_url,
        "updatedAt": updated_at,
    });
    std::fs::write(path, serde_json::to_string_pretty(&payload).unwrap_or_default())
        .map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600));
    }
    *state.propr_cache.lock() = None;
    Ok(ProprConfigStatus {
        configured: true,
        source: "file".into(),
        env: creds.env.clone(),
        env_label: if creds.env == "beta" { "Beta".into() } else { "Live".into() },
        api_key_preview: mask_propr_key(&creds.api_key),
        builder_code: creds.builder_code.clone(),
        base_url: creds.base_url.clone(),
        ws_url: creds.ws_url.clone(),
        updated_at: Some(updated_at),
    })
}

pub fn get_propr_config_status(state: &AppState) -> ProprConfigStatus {
    let (creds_opt, src) = load_propr_credentials(state);
    match creds_opt {
        Some(c) => ProprConfigStatus {
            configured: true,
            source: src,
            env_label: if c.env == "beta" { "Beta".into() } else { "Live".into() },
            env: c.env,
            api_key_preview: mask_propr_key(&c.api_key),
            builder_code: c.builder_code,
            base_url: c.base_url,
            ws_url: c.ws_url,
            updated_at: c.updated_at,
        },
        None => {
            let env = resolve_propr_environment(None, None);
            let (base, ws) = resolve_propr_urls(&env, state.propr_api_base_override.as_deref());
            ProprConfigStatus {
                configured: false,
                source: "none".into(),
                env_label: if env == "beta" { "Beta".into() } else { "Live".into() },
                env,
                api_key_preview: None,
                builder_code: None,
                base_url: base,
                ws_url: ws,
                updated_at: None,
            }
        }
    }
}

pub fn is_cloudflare_html_challenge(status: u16, content_type: &str, server: &str, body: &str) -> bool {
    if status != 403 {
        return false;
    }
    let ct = content_type.to_ascii_lowercase();
    let srv = server.to_ascii_lowercase();
    let trimmed = body.trim_start().to_ascii_lowercase();
    let is_html = ct.contains("text/html") || trimmed.starts_with("<html") || trimmed.starts_with("<!doctype");
    is_html && (srv.contains("cloudflare") || trimmed.contains("403 forbidden") || trimmed.contains("cloudflare"))
}

async fn curl_fallback_fetch(
    url: &str,
    method: &str,
    creds: &ProprCredentials,
    body_json: Option<&Value>,
) -> Result<(u16, String), ProprApiError> {
    let marker = "__PROPR_HTTP_CODE__:";
    let mut cmd = tokio::process::Command::new("curl");
    cmd.args([
        "-sS",
        "-X",
        method,
        url,
        "--max-time",
        "10",
        "-H",
        "Accept: application/json",
        "-H",
        "Accept-Language: en",
        "-H",
        &format!("X-API-Key: {}", creds.api_key),
        "-w",
        &format!("\n{marker}%{{http_code}}"),
    ]);
    if let Some(ref bc) = creds.builder_code {
        cmd.args(["-H", &format!("X-Builder-Code: {bc}")]);
    }
    if let Some(b) = body_json {
        cmd.args(["-H", "Content-Type: application/json", "--data-binary", &b.to_string()]);
    }
    let output = cmd.output().await.map_err(|e| ProprApiError {
        status: 502,
        code: Some("CURL_SPAWN_FAILED".into()),
        message: e.to_string(),
    })?;
    let raw = String::from_utf8_lossy(&output.stdout).into_owned();
    let (body_txt, code) = match raw.rsplit_once(marker) {
        Some((b, c)) => (b.trim().to_string(), c.trim().parse::<u16>().unwrap_or(502)),
        None => {
            return Err(ProprApiError {
                status: 502,
                code: Some("CURL_INVALID_OUTPUT".into()),
                message: String::from_utf8_lossy(&output.stderr).into_owned(),
            });
        }
    };
    Ok((code, body_txt))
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

    let mut last_err = ProprApiError {
        status: 502,
        code: None,
        message: "Unknown error".into(),
    };

    for attempt in 0..3 {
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

        let (status, text) = match req.send().await {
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
                    curl_fallback_fetch(&url, method, creds, body_json).await?
                } else {
                    (st, txt)
                }
            }
            Err(e) => {
                last_err = ProprApiError {
                    status: 502,
                    code: Some("NETWORK_ERROR".into()),
                    message: e.to_string(),
                };
                if attempt < 2 {
                    tokio::time::sleep(Duration::from_millis(200)).await;
                    continue;
                }
                return Err(last_err);
            }
        };

        let parsed: Value = serde_json::from_str(&text).unwrap_or_else(|_| Value::String(text.clone()));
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
        last_err = ProprApiError { status, code, message: msg };

        if matches!(status, 429 | 502 | 503 | 504) && attempt < 2 {
            tokio::time::sleep(Duration::from_millis(200)).await;
            continue;
        }
        return Err(last_err);
    }

    Err(last_err)
}

pub async fn fetch_propr_live_mark(state: &AppState, symbol: &str) -> Option<f64> {
    let preset = symbol_map::resolve_propr_asset(symbol);
    let url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__hl_info", b.trim_end_matches('/')))
        .unwrap_or_else(|| HYPERLIQUID_INFO_URL.to_string());
    let resp = state
        .http
        .post(url)
        .json(&json!({ "type": "allMids" }))
        .send()
        .await
        .ok()?;
    let val: Value = resp.json().await.ok()?;
    val.get(&preset.hl_coin)
        .or_else(|| val.get(&preset.base))
        .and_then(|v| v.as_f64().or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok())))
        .filter(|p| p.is_finite() && *p > 0.0)
}

pub async fn fetch_propr_snapshot(
    state: &Arc<AppState>,
    creds: &ProprCredentials,
    requested_account_id: Option<&str>,
    force_refresh: bool,
) -> Result<Value, ProprApiError> {
    let now_ms = chrono::Utc::now().timestamp_millis();
    if !force_refresh {
        if let Some(cached) = state.propr_cache.lock().clone() {
            if cached["fetchedAt"].as_i64().is_some_and(|t| now_ms - t < 5_000)
                && requested_account_id.is_none_or(|id| cached["selectedAccountId"].as_str() == Some(id))
            {
                return Ok(cached);
            }
        }
    }

    let (health_res, user_res, lev_res, funded_res, challenge_res) = tokio::join!(
        propr_request(state, "GET", "/health/services", creds, None),
        propr_request(state, "GET", "/users/me", creds, None),
        propr_request(state, "GET", "/leverage-limits/effective", creds, None),
        propr_request(state, "GET", "/funded-accounts/book-accounts?limit=50", creds, None),
        propr_request(state, "GET", "/challenges/attempts?limit=50", creds, None),
    );
    let user = user_res?;
    let health = health_res.ok();
    let lev = lev_res.unwrap_or_else(|_| json!({}));

    let mut accounts: Vec<Value> = Vec::new();
    let mut seen_ids = std::collections::HashSet::new();
    for v in [funded_res, challenge_res].into_iter().flatten() {
        if let Some(arr) = v["data"].as_array() {
            for item in arr {
                let acc_id = item["accountId"]
                    .as_str()
                    .or_else(|| item["account"]["accountId"].as_str())
                    .unwrap_or("")
                    .to_string();
                if acc_id.is_empty() || !seen_ids.insert(acc_id.clone()) {
                    continue;
                }
                let mut summary = item.clone();
                if let Some(obj) = summary.as_object_mut() {
                    obj.insert("accountId".into(), json!(acc_id));
                }
                accounts.push(summary);
            }
        }
    }

    let selected_id = requested_account_id
        .filter(|id| accounts.iter().any(|a| a["accountId"].as_str() == Some(*id)))
        .map(String::from)
        .or_else(|| accounts.first().and_then(|a| a["accountId"].as_str()).map(String::from));

    let mut open_positions: Vec<Value> = Vec::new();
    let mut recent_orders: Vec<Value> = Vec::new();
    let mut open_orders: Vec<Value> = Vec::new();
    let mut trades: Vec<Value> = Vec::new();
    let mut daily_metrics = Value::Null;
    let mut marks: HashMap<String, f64> = state.propr_ws.get_latest_marks();

    if let Some(ref aid) = selected_id {
        let p_dm = format!("/accounts/{aid}/daily-metrics");
        let p_pos = format!("/accounts/{aid}/positions?limit=100");
        let p_ord = format!("/accounts/{aid}/orders?limit=50");
        let p_tr = format!("/accounts/{aid}/trades?limit=100");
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
                for p in arr {
                    let qty = p["quantity"].as_f64().or_else(|| p["quantity"].as_str().and_then(|s| s.parse().ok())).unwrap_or(0.0);
                    let st = p["status"].as_str().unwrap_or("");
                    if qty > 0.0 && st != "closed" {
                        open_positions.push(p.clone());
                    }
                    if let (Some(ast), Some(mp)) = (
                        p["asset"].as_str(),
                        p["markPrice"].as_f64().or_else(|| p["markPrice"].as_str().and_then(|s| s.parse().ok())),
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
                    .filter(|o| matches!(o["status"].as_str(), Some("open" | "pending" | "partially_filled")))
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

    let selected_acc = selected_id
        .as_deref()
        .and_then(|id| accounts.iter().find(|a| a["accountId"].as_str() == Some(id)))
        .cloned();

    let snapshot = json!({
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
        "openOrders": open_orders,
        "recentOrders": recent_orders,
        "trades": trades,
        "marks": marks,
        "error": null
    });
    *state.propr_cache.lock() = Some(snapshot.clone());
    Ok(snapshot)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_cloudflare_html_challenge_detection() {
        assert!(is_cloudflare_html_challenge(403, "text/html", "cloudflare", "<html>403 Forbidden</html>"));
        assert!(!is_cloudflare_html_challenge(403, "application/json", "cloudflare", "{\"error\":\"nope\"}"));
    }
}
