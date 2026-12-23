use super::config::{ProprApiError, ProprCredentials};
use super::curl_http;
use crate::state::AppState;
use serde_json::Value;
use std::time::Duration;

const PREFER_CURL_TTL_MS: i64 = 5 * 60_000;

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

pub(crate) fn escape_curl_config_value(raw: &str) -> String {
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

#[cfg(test)]
mod tests {
    use super::super::config::{PROPR_LIVE_BASE_URL, PROPR_LIVE_WS_URL};
    use super::*;
    use serde_json::json;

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
