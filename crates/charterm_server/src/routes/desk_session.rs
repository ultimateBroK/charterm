use crate::market::session::build_desk_session;
use axum::extract::Query;
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct DeskSessionQuery {
    pub symbol: Option<String>,
}

pub async fn get_desk_session(Query(q): Query<DeskSessionQuery>) -> Response {
    let payload = build_desk_session(q.symbol.as_deref(), chrono::Utc::now());
    let mut resp = (StatusCode::OK, Json(payload)).into_response();
    resp.headers_mut().insert(
        axum::http::header::CACHE_CONTROL,
        HeaderValue::from_static("no-store, no-cache, must-revalidate"),
    );
    resp
}
