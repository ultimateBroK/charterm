use axum::http::{header, HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::json;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AuthResult {
    pub authorized: bool,
    pub is_local: bool,
    pub reason: Option<String>,
}

fn is_loopback_ip_or_host(raw: &str) -> bool {
    matches!(
        raw.trim().to_ascii_lowercase().as_str(),
        "localhost" | "127.0.0.1" | "::1" | "[::1]" | "::ffff:127.0.0.1"
    )
}

pub fn is_localhost(headers: &HeaderMap) -> bool {
    let clean_host = headers
        .get(header::HOST)
        .and_then(|v| v.to_str().ok())
        .map(|h| {
            if h.starts_with('[') {
                h.split(']')
                    .next()
                    .map(|p| format!("{}]", p))
                    .unwrap_or_default()
            } else {
                h.split(':').next().unwrap_or("").to_string()
            }
        })
        .unwrap_or_default();

    if let Some(xff) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
        let client_ip = xff.split(',').next().unwrap_or("").trim();
        if !is_loopback_ip_or_host(client_ip) {
            return false;
        }
    }
    if let Some(real_ip) = headers.get("x-real-ip").and_then(|v| v.to_str().ok()) {
        if !is_loopback_ip_or_host(real_ip) {
            return false;
        }
    }

    is_loopback_ip_or_host(&clean_host)
}

pub fn verify_lan_access_with_pin(headers: &HeaderMap, lan_pin_env: Option<&str>) -> AuthResult {
    if is_localhost(headers) {
        return AuthResult {
            authorized: true,
            is_local: true,
            reason: None,
        };
    }

    let trimmed_env = lan_pin_env.map(|s| s.trim()).filter(|s| !s.is_empty());
    let header_pin = headers
        .get("x-lan-pin")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim());
    let bearer_pin = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim())
        .and_then(|s| s.strip_prefix("Bearer ").map(|p| p.trim()));
    let provided = header_pin.or(bearer_pin);

    if let Some(expected_pin) = trimmed_env {
        if provided == Some(expected_pin) {
            return AuthResult {
                authorized: true,
                is_local: false,
                reason: None,
            };
        }
        return AuthResult {
            authorized: false,
            is_local: false,
            reason: Some("LAN_PIN_REQUIRED_OR_INVALID".to_string()),
        };
    }

    AuthResult {
        authorized: false,
        is_local: false,
        reason: Some("LOCALHOST_ONLY_WHEN_NO_LAN_PIN_SET".to_string()),
    }
}

pub fn verify_lan_access(headers: &HeaderMap) -> AuthResult {
    let env_pin = std::env::var("LAN_ACCESS_PIN").ok();
    verify_lan_access_with_pin(headers, env_pin.as_deref())
}

pub fn api_error(status: StatusCode, code: &str, message: &str) -> Response {
    (
        status,
        axum::Json(json!({
            "ok": false,
            "success": false,
            "error": message,
            "code": code,
        })),
    )
        .into_response()
}

pub fn forbidden_response(message: Option<&str>) -> Response {
    let msg = message.unwrap_or("Forbidden: admin actions require localhost or valid LAN_ACCESS_PIN");
    api_error(StatusCode::FORBIDDEN, "FORBIDDEN", msg)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_lan_guard_blocks_spoofed_forwarded_for_and_enforces_pin() {
        let mut h = HeaderMap::new();
        h.insert(header::HOST, "localhost:3000".parse().unwrap());
        assert_eq!(
            verify_lan_access_with_pin(&h, None),
            AuthResult { authorized: true, is_local: true, reason: None }
        );

        h.insert("x-forwarded-for", "8.8.8.8, 127.0.0.1".parse().unwrap());
        let remote_no_pin = verify_lan_access_with_pin(&h, None);
        assert!(!remote_no_pin.authorized);

        let bad_pin = verify_lan_access_with_pin(&h, Some("secret123"));
        assert!(!bad_pin.authorized);
        assert_eq!(bad_pin.reason.as_deref(), Some("LAN_PIN_REQUIRED_OR_INVALID"));

        h.insert("x-lan-pin", "secret123".parse().unwrap());
        assert!(verify_lan_access_with_pin(&h, Some("secret123")).authorized);

        h.remove("x-lan-pin");
        h.insert(header::AUTHORIZATION, "Bearer secret123".parse().unwrap());
        assert!(verify_lan_access_with_pin(&h, Some("secret123")).authorized);
    }
}
