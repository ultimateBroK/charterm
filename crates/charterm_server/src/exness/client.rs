use crate::exness::config::ExnessCredentials;
use crate::exness::limits::{ExnessLimits, ExnessRateLimiter};
use crate::exness::signing::ExnessSigner;
use chrono::Utc;
use parking_lot::Mutex;
use reqwest::header::{HeaderMap, HeaderValue, CONTENT_TYPE, USER_AGENT};
use reqwest::{Client, Method};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::sync::Arc;
use std::time::Duration;

const CLIENT_USER_AGENT: &str = "Charterm/1.0";
const LIMITS_TTL_MS: i64 = 5 * 60 * 1000;
const DISCOVERY_TIMEOUT: Duration = Duration::from_secs(4);
const DEFAULT_REQUEST_TIMEOUT: Duration = Duration::from_secs(12);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessApiError {
    pub status: u16,
    pub code: Option<i64>,
    pub error_message: String,
    pub description: Option<String>,
    pub cloudflare_blocked: bool,
}

impl std::fmt::Display for ExnessApiError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        if let Some(code) = self.code {
            write!(f, "Exness HTTP {} ({code}: {})", self.status, self.error_message)
        } else {
            write!(f, "Exness HTTP {}: {}", self.status, self.error_message)
        }
    }
}

impl std::error::Error for ExnessApiError {}

impl ExnessApiError {
    pub fn local(message: impl Into<String>) -> Self {
        Self {
            status: 400,
            code: None,
            error_message: message.into(),
            description: None,
            cloudflare_blocked: false,
        }
    }
}

pub struct ExnessClient {
    http: Client,
    creds: ExnessCredentials,
    signer: Arc<ExnessSigner>,
    access_point: tokio::sync::Mutex<Option<String>>,
    preferred_discovery_url: Mutex<Option<String>>,
    limits: Mutex<Option<ExnessLimits>>,
    limiter: ExnessRateLimiter,
}

impl ExnessClient {
    pub fn new(http: Client, creds: ExnessCredentials) -> Result<Self, String> {
        let signer = Arc::new(ExnessSigner::from_key_text(&creds.api_key, &creds.private_key)?);
        Ok(Self {
            http,
            creds,
            signer,
            access_point: tokio::sync::Mutex::new(None),
            preferred_discovery_url: Mutex::new(None),
            limits: Mutex::new(None),
            limiter: ExnessRateLimiter::default(),
        })
    }

    pub fn account_id(&self) -> &str {
        &self.creds.account_id
    }

    pub fn signer(&self) -> Arc<ExnessSigner> {
        self.signer.clone()
    }

    pub fn discovery_base_url(&self) -> &str {
        &self.creds.discovery_base_url
    }

    pub fn cached_limits(&self) -> Option<ExnessLimits> {
        self.limits.lock().clone()
    }

    pub async fn resolve_access_point(&self, force_refresh: bool) -> Result<String, ExnessApiError> {
        let mut guard = self.access_point.lock().await;
        if !force_refresh {
            if let Some(ref ap) = *guard {
                return Ok(ap.clone());
            }
        }
        let path = format!("/v1/trading/access-point?account_id={}", self.creds.account_id);
        let preferred = self.preferred_discovery_url.lock().clone();
        let candidates = discovery_candidates(&self.creds.discovery_base_url, preferred.as_deref());
        let mut last_err: Option<ExnessApiError> = None;

        for base_url in candidates {
            let res = self
                .send_signed_raw_with_timeout(
                    &base_url,
                    Method::GET,
                    &path,
                    &[],
                    "",
                    DISCOVERY_TIMEOUT,
                )
                .await;
            match res {
                Ok((_, json)) => {
                    let ap = json["access_point"]
                        .as_str()
                        .map(|s| s.trim().trim_end_matches('/').to_string())
                        .filter(|s| !s.is_empty())
                        .ok_or_else(|| ExnessApiError {
                            status: 502,
                            code: None,
                            error_message: "DISCOVERY_MISSING_ACCESS_POINT".to_string(),
                            description: Some("Access point response did not contain access_point".to_string()),
                            cloudflare_blocked: false,
                        })?;
                    *self.preferred_discovery_url.lock() = Some(base_url);
                    *guard = Some(ap.clone());
                    return Ok(ap);
                }
                Err(err) => {
                    let retryable = should_fallback_discovery(&err);
                    last_err = Some(err);
                    if !retryable {
                        break;
                    }
                }
            }
        }

        Err(last_err.unwrap_or_else(|| ExnessApiError::local("DISCOVERY_NO_CANDIDATES")))
    }

    pub async fn ensure_limits(&self, force_refresh: bool) -> Result<ExnessLimits, ExnessApiError> {
        let now_ms = Utc::now().timestamp_millis();
        if !force_refresh {
            if let Some(cached) = self.limits.lock().clone() {
                if now_ms - cached.fetched_at_ms < LIMITS_TTL_MS {
                    return Ok(cached);
                }
            }
        }
        let ap = self.resolve_access_point(false).await?;
        let path = format!("/v1/configuration/accounts/{}/limits", self.creds.account_id);
        let (_, json) = self.send_signed_raw(&ap, Method::GET, &path, &[], "").await?;
        let parsed = ExnessLimits::from_api_json(&json, now_ms);
        *self.limits.lock() = Some(parsed.clone());
        Ok(parsed)
    }

    pub async fn signed_get_json(
        &self,
        operation_id: &str,
        path_with_query: &str,
    ) -> Result<(u16, Value), ExnessApiError> {
        let ap = self.resolve_access_point(false).await?;
        let limits = self.limits.lock().clone().unwrap_or_default();
        self.limiter.acquire(operation_id, &limits).await;
        self.send_signed_raw(&ap, Method::GET, path_with_query, &[], "").await
    }

    pub async fn signed_mutate_json(
        &self,
        operation_id: &str,
        method: Method,
        path_with_query: &str,
        body: Option<&Value>,
        idempotency_key: &str,
    ) -> Result<(u16, Value), ExnessApiError> {
        let ap = self.resolve_access_point(false).await?;
        let limits = self.limits.lock().clone().unwrap_or_default();
        self.limiter.acquire(operation_id, &limits).await;
        let bytes = match body {
            Some(v) => serde_json::to_vec(v).map_err(|e| ExnessApiError::local(e.to_string()))?,
            None => Vec::new(),
        };
        self.send_signed_raw(&ap, method, path_with_query, &bytes, idempotency_key)
            .await
    }

    pub async fn build_ws_url_and_headers(
        &self,
        path: &str,
    ) -> Result<(String, HeaderMap), ExnessApiError> {
        let ap = self.resolve_access_point(false).await?;
        let ws_base = if let Some(rest) = ap.strip_prefix("https://") {
            format!("wss://{rest}")
        } else if let Some(rest) = ap.strip_prefix("http://") {
            format!("ws://{rest}")
        } else {
            ap.clone()
        };
        let url = format!("{ws_base}{path}");
        let signed = self.signer.sign_request("GET", path, b"", "");
        let headers = signed_headers_to_map(&signed, false)?;
        Ok((url, headers))
    }

    async fn send_signed_raw(
        &self,
        base_url: &str,
        method: Method,
        path_with_query: &str,
        body: &[u8],
        idempotency_key: &str,
    ) -> Result<(u16, Value), ExnessApiError> {
        self.send_signed_raw_with_timeout(
            base_url,
            method,
            path_with_query,
            body,
            idempotency_key,
            DEFAULT_REQUEST_TIMEOUT,
        )
        .await
    }

    async fn send_signed_raw_with_timeout(
        &self,
        base_url: &str,
        method: Method,
        path_with_query: &str,
        body: &[u8],
        idempotency_key: &str,
        timeout: Duration,
    ) -> Result<(u16, Value), ExnessApiError> {
        let signed = self
            .signer
            .sign_request(method.as_str(), path_with_query, body, idempotency_key);
        let headers = signed_headers_to_map(&signed, !body.is_empty())?;
        // Concatenate exact path+query so reqwest cannot reorder or re-encode query parameters.
        let url = format!("{}{}", base_url.trim_end_matches('/'), path_with_query);

        let mut req = self
            .http
            .request(method, &url)
            .timeout(timeout)
            .headers(headers);
        if !body.is_empty() {
            req = req.body(body.to_vec());
        }

        let res = req.send().await.map_err(|e| ExnessApiError {
            status: 503,
            code: None,
            error_message: format!("NETWORK_ERROR: {e}"),
            description: None,
            cloudflare_blocked: false,
        })?;
        let status = res.status().as_u16();
        let text = res.text().await.unwrap_or_default();
        parse_exness_response(status, &text)
    }
}

pub fn discovery_candidates(primary: &str, preferred: Option<&str>) -> Vec<String> {
    let mut out = Vec::with_capacity(2);
    let push_unique = |list: &mut Vec<String>, url: &str| {
        let trimmed = url.trim().trim_end_matches('/');
        if !trimmed.is_empty() && !list.iter().any(|existing| existing.eq_ignore_ascii_case(trimmed)) {
            list.push(trimmed.to_string());
        }
    };
    if let Some(p) = preferred {
        push_unique(&mut out, p);
    }
    push_unique(&mut out, primary);
    if primary
        .trim()
        .trim_end_matches('/')
        .eq_ignore_ascii_case(crate::exness::config::DEFAULT_EXNESS_DISCOVERY_URL)
    {
        push_unique(&mut out, crate::exness::config::ALT_EXNESS_DISCOVERY_URL);
    }
    out
}

fn should_fallback_discovery(err: &ExnessApiError) -> bool {
    err.cloudflare_blocked || err.error_message.starts_with("NETWORK_ERROR:")
}

pub fn signed_headers_to_map(
    signed: &crate::exness::signing::ExnessSignedHeaders,
    has_json_body: bool,
) -> Result<HeaderMap, ExnessApiError> {
    let mut map = HeaderMap::new();
    let insert = |m: &mut HeaderMap, k: &'static str, v: &str| -> Result<(), ExnessApiError> {
        let hv = HeaderValue::from_str(v).map_err(|e| ExnessApiError::local(format!("header {k}: {e}")))?;
        m.insert(k, hv);
        Ok(())
    };
    map.insert(USER_AGENT, HeaderValue::from_static(CLIENT_USER_AGENT));
    insert(&mut map, "exn-api-key", &signed.api_key)?;
    insert(&mut map, "exn-idempotency-key", &signed.idempotency_key)?;
    insert(&mut map, "exn-timestamp", &signed.timestamp)?;
    insert(&mut map, "exn-sign-version", signed.sign_version)?;
    insert(&mut map, "exn-data", &signed.data)?;
    insert(&mut map, "exn-sign", &signed.sign)?;
    if has_json_body {
        map.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
    }
    Ok(map)
}

pub fn parse_exness_response(status: u16, text: &str) -> Result<(u16, Value), ExnessApiError> {
    let parsed: Option<Value> = if text.trim().is_empty() {
        Some(Value::Object(serde_json::Map::new()))
    } else {
        serde_json::from_str(text).ok()
    };

    if (200..300).contains(&status) {
        return Ok((status, parsed.unwrap_or(Value::Null)));
    }

    if let Some(json) = parsed {
        let cf_block = json["cloudflare_error"].as_bool().unwrap_or(false)
            || json["error_code"].as_i64() == Some(1010);
        let code = json["code"].as_i64().or_else(|| json["error_code"].as_i64());
        let error_message = json["error_message"]
            .as_str()
            .or_else(|| json["message"].as_str())
            .unwrap_or(if cf_block { "CLOUDFLARE_BLOCKED_1010" } else { "EXNESS_API_ERROR" })
            .to_string();
        let description = json["description"].as_str().map(ToString::to_string);
        return Err(ExnessApiError {
            status,
            code,
            error_message,
            description,
            cloudflare_blocked: cf_block,
        });
    }

    let snippet: String = text.chars().take(180).collect();
    let looks_html = snippet.to_ascii_lowercase().contains("<html") || snippet.to_ascii_lowercase().contains("cloudflare");
    Err(ExnessApiError {
        status,
        code: None,
        error_message: if looks_html {
            "EDGE_HTML_FORBIDDEN_OR_ERROR".to_string()
        } else if snippet.is_empty() {
            format!("HTTP_{status}")
        } else {
            snippet
        },
        description: None,
        cloudflare_blocked: status == 403 && looks_html,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn discovery_candidates_fall_back_and_prioritize_preferred() {
        assert_eq!(
            discovery_candidates("https://api.exness.com", None),
            vec!["https://api.exness.com", "https://api.exness-api.com"]
        );
        assert_eq!(
            discovery_candidates("https://api.exness.com", Some("https://api.exness-api.com")),
            vec!["https://api.exness-api.com", "https://api.exness.com"]
        );
        assert_eq!(
            discovery_candidates("https://custom.example", None),
            vec!["https://custom.example"]
        );
    }

    #[test]
    fn fallback_triggers_only_on_network_or_cloudflare() {
        assert!(should_fallback_discovery(&ExnessApiError {
            status: 503,
            code: None,
            error_message: "NETWORK_ERROR: timed out".to_string(),
            description: None,
            cloudflare_blocked: false,
        }));
        assert!(should_fallback_discovery(&ExnessApiError {
            status: 403,
            code: Some(1010),
            error_message: "CLOUDFLARE_BLOCKED_1010".to_string(),
            description: None,
            cloudflare_blocked: true,
        }));
        assert!(!should_fallback_discovery(&ExnessApiError {
            status: 401,
            code: Some(1000),
            error_message: "AUTH_INVALID_API_KEY".to_string(),
            description: None,
            cloudflare_blocked: false,
        }));
    }

    #[test]
    fn detects_cloudflare_1010_and_structured_error() {
        let err = parse_exness_response(
            403,
            r#"{"cloudflare_error":true,"error_code":1010,"message":"Access denied"}"#,
        )
        .unwrap_err();
        assert!(err.cloudflare_blocked);
        assert_eq!(err.code, Some(1010));

        let err2 = parse_exness_response(
            400,
            r#"{"code":3001,"error_message":"REQUEST_INVALID_PARAMETERS","description":"Fix query"}"#,
        )
        .unwrap_err();
        assert!(!err2.cloudflare_blocked);
        assert_eq!(err2.code, Some(3001));
        assert_eq!(err2.error_message, "REQUEST_INVALID_PARAMETERS");
    }
}
