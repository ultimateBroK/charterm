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
    let valid_symbol = input.symbol.as_deref().is_some_and(|s| !s.trim().is_empty());
    let valid_tf = input
        .timeframe
        .as_deref()
        .is_some_and(|s| !s.trim().is_empty());
    let valid_last = input.last.is_some_and(f64::is_finite);
    if !valid_symbol || !valid_tf || !valid_last || input.smc.is_none() {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({
                "error": "Missing symbol, timeframe, last, or smc payload",
                "code": "VALIDATION"
            })),
        )
            .into_response();
    }

    let out = run_interpret(
        &state.http,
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
