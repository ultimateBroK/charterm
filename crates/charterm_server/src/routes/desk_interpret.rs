use crate::market::instruments::resolve_symbol;
use crate::market::interpret::{run_interpret, InterpretInput};
use crate::state::AppState;
use axum::extract::State;
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;
use std::sync::Arc;

pub async fn post_desk_interpret(
    State(state): State<Arc<AppState>>,
    Json(input): Json<InterpretInput>,
) -> Response {
    let valid_symbol = input
        .symbol
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty() && s.len() <= 32)
        .and_then(resolve_symbol)
        .is_some();
    let valid_tf = input
        .timeframe
        .as_deref()
        .map(str::trim)
        .is_some_and(|s| !s.is_empty() && s.len() <= 16);
    let valid_last = input.last.is_some_and(|v| v.is_finite() && v > 0.0);
    if !valid_symbol || !valid_tf || !valid_last || input.smc.is_none() {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({
                "error": "Missing or invalid symbol, timeframe, last, or smc payload",
                "code": "VALIDATION"
            })),
        )
            .into_response();
    }

    let out = run_interpret(
        &state.http,
        Some(&state.decision),
        state.interpret_llm_base.as_deref(),
        state.interpret_llm_key.as_deref(),
        &input,
    )
    .await;
    let mut resp = (StatusCode::OK, Json(out)).into_response();
    resp.headers_mut().insert(
        axum::http::header::CACHE_CONTROL,
        HeaderValue::from_static("no-store, no-cache, must-revalidate"),
    );
    resp
}
