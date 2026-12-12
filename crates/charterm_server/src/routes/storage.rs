use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct StorageKeyQuery {
    pub key: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct StoragePutBody {
    pub key: Option<String>,
    pub value: Option<String>,
}

fn sanitized_client_id(headers: &HeaderMap) -> String {
    let raw = headers
        .get("x-client-id")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .unwrap_or("default");
    let clean: String = raw
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .take(64)
        .collect();
    if clean.is_empty() {
        "default".to_string()
    } else {
        clean
    }
}

fn validate_key(raw: Option<String>) -> Result<String, Response> {
    let Some(k) = raw else {
        return Err(api_error(StatusCode::BAD_REQUEST, "VALIDATION", "Missing key"));
    };
    if k.is_empty() || k.len() > 256 {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION",
            "key must be 1..=256 characters",
        ));
    }
    Ok(k)
}

pub async fn get_storage(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(query): Query<StorageKeyQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some("Truy cập storage yêu cầu localhost hoặc LAN PIN."));
    }
    let key = match validate_key(query.key) {
        Ok(k) => k,
        Err(resp) => return resp,
    };

    let client_id = sanitized_client_id(&headers);
    let scoped = format!("{}:{}", client_id, key);
    let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);

    let mut value = match state.main_db.kv_get(&scoped) {
        Ok(v) => v,
        Err(e) => return api_error(StatusCode::INTERNAL_SERVER_ERROR, "STORAGE_ERROR", &e),
    };

    if key == "charterm:threads" || key == "chat-lab:threads" {
        let is_empty_arr = value
            .as_deref()
            .and_then(|s| serde_json::from_str::<serde_json::Value>(s).ok())
            .and_then(|v| v.as_array().map(|a| a.is_empty()))
            .unwrap_or(false);
        if value.is_none() || is_empty_arr {
            if let Ok(Some(merged)) = state.main_db.kv_get_merged_threads("charterm:threads") {
                value = Some(merged.clone());
                let _ = state.main_db.kv_set(&scoped, &merged, &now_iso);
            }
        }
    } else if value.is_none() {
        let mut fallback = state.main_db.kv_get_fallback(&key).ok().flatten();
        if fallback.is_none() && key.starts_with("charterm:") {
            let legacy_key = format!("chat-lab:{}", &key["charterm:".len()..]);
            let legacy_scoped = format!("{}:{}", client_id, legacy_key);
            fallback = state
                .main_db
                .kv_get(&legacy_scoped)
                .ok()
                .flatten()
                .or_else(|| state.main_db.kv_get_fallback(&legacy_key).ok().flatten());
        }
        if let Some(fb) = fallback {
            value = Some(fb.clone());
            let _ = state.main_db.kv_set(&scoped, &fb, &now_iso);
        }
    }

    Json(json!({ "ok": true, "value": value })).into_response()
}

pub async fn put_storage(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Json(body): Json<StoragePutBody>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some("Truy cập storage yêu cầu localhost hoặc LAN PIN."));
    }
    let key = match validate_key(body.key) {
        Ok(k) => k,
        Err(resp) => return resp,
    };
    let Some(value) = body.value else {
        return api_error(StatusCode::BAD_REQUEST, "VALIDATION", "Missing value");
    };

    let scoped = format!("{}:{}", sanitized_client_id(&headers), key);
    let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    match state.main_db.kv_set(&scoped, &value, &now_iso) {
        Ok(()) => Json(json!({ "ok": true })).into_response(),
        Err(e) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "STORAGE_ERROR", &e),
    }
}

pub async fn delete_storage(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(query): Query<StorageKeyQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some("Truy cập storage yêu cầu localhost hoặc LAN PIN."));
    }
    let key = match validate_key(query.key) {
        Ok(k) => k,
        Err(resp) => return resp,
    };
    let client_id = sanitized_client_id(&headers);
    let scoped = format!("{}:{}", client_id, key);
    if let Err(e) = state.main_db.kv_remove(&scoped) {
        return api_error(StatusCode::INTERNAL_SERVER_ERROR, "STORAGE_ERROR", &e);
    }
    if let Some(rest) = key.strip_prefix("charterm:") {
        let legacy_scoped = format!("{}:chat-lab:{}", client_id, rest);
        let _ = state.main_db.kv_remove(&legacy_scoped);
    }
    Json(json!({ "ok": true })).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use crate::state::GzipLruCache;
    use parking_lot::Mutex;
    use std::path::Path;
    use tokio::net::TcpListener;

    async fn spawn_storage_server() -> String {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let state = Arc::new(AppState {
            main_db: MainDb::open_in_memory(&drizzle_dir).unwrap(),
            candle_db: CandleDb::open_in_memory().unwrap(),
            client_dir: std::env::temp_dir(),
            public_dir: std::env::temp_dir(),
            gzip_cache: Mutex::new(GzipLruCache::new()),
            http: reqwest::Client::new(),
        });
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let app = crate::build_router(state);
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        format!("http://{}", addr)
    }

    #[tokio::test]
    async fn test_storage_roundtrip_and_thread_merge() {
        let base = spawn_storage_server().await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();

        let blocked = client
            .get(format!("{}/api/storage?key=foo", base))
            .header("x-forwarded-for", "8.8.8.8")
            .send()
            .await
            .unwrap();
        assert_eq!(blocked.status(), StatusCode::FORBIDDEN);

        let put_res = client
            .put(format!("{}/api/storage", base))
            .header("x-client-id", "tab/1?alpha")
            .json(&json!({ "key": "charterm:prefs", "value": "{\"a\":1}" }))
            .send()
            .await
            .unwrap();
        assert_eq!(put_res.status(), StatusCode::OK);

        let get_res: serde_json::Value = client
            .get(format!("{}/api/storage?key=charterm:prefs", base))
            .header("x-client-id", "tab/1?alpha")
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert_eq!(get_res["ok"], true);
        assert_eq!(get_res["value"], "{\"a\":1}");

        client
            .put(format!("{}/api/storage", base))
            .header("x-client-id", "old_client")
            .json(&json!({ "key": "chat-lab:threads", "value": "[{\"remoteId\":\"r1\"}]" }))
            .send()
            .await
            .unwrap();
        let merged: serde_json::Value = client
            .get(format!("{}/api/storage?key=charterm:threads", base))
            .header("x-client-id", "fresh_client")
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert!(merged["value"].as_str().unwrap().contains("r1"));

        let del_res = client
            .delete(format!("{}/api/storage?key=charterm:prefs", base))
            .header("x-client-id", "tab/1?alpha")
            .send()
            .await
            .unwrap();
        assert_eq!(del_res.status(), StatusCode::OK);
    }
}
