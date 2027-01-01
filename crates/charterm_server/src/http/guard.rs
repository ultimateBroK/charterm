use axum::extract::{ConnectInfo, FromRequestParts};
use axum::http::request::Parts;
use axum::http::{header, HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::json;
use std::convert::Infallible;
use std::net::{IpAddr, SocketAddr};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AuthResult {
    pub authorized: bool,
    pub is_local: bool,
    pub reason: Option<String>,
}

pub struct OptionalPeerIp(pub Option<IpAddr>);

impl<S: Send + Sync> FromRequestParts<S> for OptionalPeerIp {
    type Rejection = Infallible;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let ip = parts
            .extensions
            .get::<ConnectInfo<SocketAddr>>()
            .map(|ci| ci.0.ip());
        Ok(Self(ip))
    }
}

fn is_loopback_ip_or_host(raw: &str) -> bool {
    matches!(
        raw.trim().to_ascii_lowercase().as_str(),
        "localhost" | "127.0.0.1" | "::1" | "[::1]" | "::ffff:127.0.0.1"
    )
}

pub fn is_localhost(headers: &HeaderMap, peer_ip: Option<IpAddr>) -> bool {
    if let Some(ip) = peer_ip {
        if !ip.to_canonical().is_loopback() {
            return false;
        }
    }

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

/// Length-hiding constant-time byte slice comparison for API keys, PINs, and webhook secrets.
pub fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    let mut diff = a.len() ^ b.len();
    let max_len = a.len().max(b.len());
    for i in 0..max_len {
        let ba = if i < a.len() { a[i] } else { 0 };
        let bb = if i < b.len() { b[i] } else { 0 };
        diff |= (ba ^ bb) as usize;
    }
    diff == 0
}

pub fn verify_lan_access_with_peer(
    headers: &HeaderMap,
    peer_ip: Option<IpAddr>,
    lan_pin_env: Option<&str>,
) -> AuthResult {
    if is_localhost(headers, peer_ip) {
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
        .map(|s| s.trim())
        .filter(|s| !s.is_empty());
    let bearer_pin = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim())
        .and_then(|s| s.strip_prefix("Bearer ").map(|p| p.trim()))
        .filter(|s| !s.is_empty());
    let provided = header_pin.or(bearer_pin);

    if let Some(expected_pin) = trimmed_env {
        if provided.is_some_and(|p| constant_time_eq(p.as_bytes(), expected_pin.as_bytes())) {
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

pub fn verify_lan_access_with_pin(headers: &HeaderMap, lan_pin_env: Option<&str>) -> AuthResult {
    verify_lan_access_with_peer(headers, None, lan_pin_env)
}

pub fn verify_lan_access_req(headers: &HeaderMap, peer_ip: Option<IpAddr>) -> AuthResult {
    let env_pin = std::env::var("LAN_ACCESS_PIN").ok();
    verify_lan_access_with_peer(headers, peer_ip, env_pin.as_deref())
}

pub fn verify_lan_access(headers: &HeaderMap) -> AuthResult {
    verify_lan_access_req(headers, None)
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

pub fn verify_webhook_secret_with_pin(
    headers: &HeaderMap,
    peer_ip: Option<IpAddr>,
    secret_env: Option<&str>,
) -> bool {
    let expected = secret_env.map(str::trim).filter(|s| !s.is_empty());
    let Some(secret) = expected else {
        let env_pin = std::env::var("LAN_ACCESS_PIN").ok();
        return verify_lan_access_with_peer(headers, peer_ip, env_pin.as_deref()).authorized;
    };
    let header_secret = headers
        .get("x-webhook-secret")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let bearer_secret = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .and_then(|s| s.strip_prefix("Bearer ").map(str::trim))
        .filter(|s| !s.is_empty());
    header_secret
        .or(bearer_secret)
        .is_some_and(|p| constant_time_eq(p.as_bytes(), secret.as_bytes()))
}

pub fn verify_webhook_secret_req(headers: &HeaderMap, peer_ip: Option<IpAddr>) -> bool {
    let secret = std::env::var("MT5_WEBHOOK_SECRET").ok();
    verify_webhook_secret_with_pin(headers, peer_ip, secret.as_deref())
}

pub fn unauthorized_response(message: Option<&str>) -> Response {
    let msg = message.unwrap_or("Invalid webhook secret or unauthorized request.");
    api_error(StatusCode::UNAUTHORIZED, "UNAUTHORIZED", msg)
}

/// Percent-encodes a single URI path segment or query parameter (matches JS `encodeURIComponent`).
pub fn encode_uri_component(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for b in raw.as_bytes() {
        let is_unreserved = b.is_ascii_alphanumeric()
            || matches!(b, b'-' | b'_' | b'.' | b'!' | b'~' | b'*' | b'\'' | b'(' | b')');
        if is_unreserved {
            out.push(*b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

/// Atomically writes or replaces a credential file with `0o600` permissions on creation.
pub fn write_secret_file_0600(path: &std::path::Path, contents: &str) -> Result<(), String> {
    use std::io::Write;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(parent, std::fs::Permissions::from_mode(0o700));
        }
    }
    let tmp_path = path.with_extension(format!(
        "{}.tmp",
        path.extension()
            .and_then(|e| e.to_str())
            .unwrap_or("secret")
    ));
    let mut opts = std::fs::OpenOptions::new();
    opts.write(true).create(true).truncate(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.mode(0o600);
    }
    let mut file = opts.open(&tmp_path).map_err(|e| e.to_string())?;
    file.write_all(contents.as_bytes()).map_err(|e| e.to_string())?;
    file.flush().map_err(|e| e.to_string())?;
    drop(file);
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&tmp_path, std::fs::Permissions::from_mode(0o600));
    }
    std::fs::rename(&tmp_path, path).map_err(|e| e.to_string())?;
    Ok(())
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

        // Non-loopback peer IP must be blocked even with Host: localhost and NO forwarding headers
        let mut spoof_host = HeaderMap::new();
        spoof_host.insert(header::HOST, "localhost:3000".parse().unwrap());
        let remote_peer = "192.168.1.50".parse::<std::net::IpAddr>().unwrap();
        let peer_blocked = verify_lan_access_with_peer(&spoof_host, Some(remote_peer), None);
        assert!(!peer_blocked.authorized);
        assert!(!peer_blocked.is_local);

        // Dual-stack IPv4-mapped loopback peer (::ffff:127.0.0.1) and native IPv6 loopback (::1) must stay local
        let mut v4_mapped_headers = HeaderMap::new();
        v4_mapped_headers.insert(header::HOST, "localhost:3000".parse().unwrap());
        let mapped_loopback = "::ffff:127.0.0.1".parse::<std::net::IpAddr>().unwrap();
        assert_eq!(
            verify_lan_access_with_peer(&v4_mapped_headers, Some(mapped_loopback), None),
            AuthResult { authorized: true, is_local: true, reason: None }
        );
        let v6_loopback = "::1".parse::<std::net::IpAddr>().unwrap();
        assert_eq!(
            verify_lan_access_with_peer(&v4_mapped_headers, Some(v6_loopback), None),
            AuthResult { authorized: true, is_local: true, reason: None }
        );
        let mapped_remote = "::ffff:192.168.1.50".parse::<std::net::IpAddr>().unwrap();
        assert!(!verify_lan_access_with_peer(&v4_mapped_headers, Some(mapped_remote), None).authorized);

        // Non-loopback peer IP WITH valid PIN is authorized as non-local
        spoof_host.insert("x-lan-pin", "secret123".parse().unwrap());
        let peer_with_pin = verify_lan_access_with_peer(&spoof_host, Some(remote_peer), Some("secret123"));
        assert!(peer_with_pin.authorized);
        assert!(!peer_with_pin.is_local);
    }

    #[test]
    fn test_constant_time_eq_handles_equal_mismatch_and_lengths() {
        assert!(constant_time_eq(b"secret123", b"secret123"));
        assert!(!constant_time_eq(b"secret123", b"secret124"));
        assert!(!constant_time_eq(b"secret12", b"secret123"));
        assert!(!constant_time_eq(b"", b"a"));
        assert!(constant_time_eq(b"", b""));
    }
}
