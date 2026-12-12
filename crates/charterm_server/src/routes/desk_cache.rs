use crate::http::guard::{forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

#[derive(Deserialize)]
pub struct DeleteCacheQuery {
    pub key: Option<String>,
    pub prefix: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeleteCacheResponse {
    pub ok: bool,
    pub removed: usize,
    pub stats: crate::market::cache::CacheStats,
}

fn no_store_json<T: Serialize>(body: T) -> Response {
    let mut resp = (StatusCode::OK, Json(body)).into_response();
    resp.headers_mut().insert(
        axum::http::header::CACHE_CONTROL,
        HeaderValue::from_static("no-store, no-cache, must-revalidate"),
    );
    resp
}

pub async fn get_cache_stats(State(state): State<Arc<AppState>>) -> Response {
    no_store_json(state.forex_cache.stats())
}

pub async fn delete_cache(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<DeleteCacheQuery>,
) -> Response {
    let auth = verify_lan_access_req(&headers, peer_ip);
    if !auth.authorized {
        return forbidden_response(auth.reason.as_deref());
    }
    let removed = if let Some(key) = q.key.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        usize::from(state.forex_cache.delete(key))
    } else if let Some(prefix) = q.prefix.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        state.forex_cache.purge(Some(prefix))
    } else {
        state.forex_cache.purge(None)
    };
    no_store_json(DeleteCacheResponse {
        ok: true,
        removed,
        stats: state.forex_cache.stats(),
    })
}
