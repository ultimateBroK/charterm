use crate::mt5::counterfactual::evaluate_batch_counterfactuals;
use crate::mt5::types::Mt5HistoryTrade;
use crate::state::AppState;
use axum::body::Bytes;
use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::Arc;

const MAX_BATCH_TRADES: usize = 500;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShadowQuery {
    pub force_refresh: Option<String>,
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ShadowPostBody {
    pub trades: Option<Vec<Mt5HistoryTrade>>,
    pub server_offset_hours: Option<f64>,
    pub force_refresh: Option<bool>,
}

pub async fn get_mt5_shadow_counterfactuals(
    State(state): State<Arc<AppState>>,
    Query(q): Query<ShadowQuery>,
) -> Response {
    let force_refresh = matches!(q.force_refresh.as_deref(), Some("1") | Some("true"));
    let snap = state.mt5_worker.latest_snapshot();
    let end = snap.history.len().min(MAX_BATCH_TRADES);
    let result = evaluate_batch_counterfactuals(
        &state.main_db,
        &state.candle_db,
        &state.gate_rest,
        &snap.history[..end],
        snap.server_offset_hours,
        force_refresh,
    )
    .await;

    let mut payload = serde_json::to_value(&result).unwrap_or_else(|_| json!({}));
    if let Some(obj) = payload.as_object_mut() {
        obj.insert("success".into(), Value::Bool(true));
    }
    Json(payload).into_response()
}

pub async fn post_mt5_shadow_counterfactuals(
    State(state): State<Arc<AppState>>,
    raw_body: Bytes,
) -> Response {
    let body: ShadowPostBody = if raw_body.is_empty() {
        ShadowPostBody::default()
    } else {
        match serde_json::from_slice(&raw_body) {
            Ok(parsed) => parsed,
            Err(e) => {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(json!({ "success": false, "error": format!("Invalid JSON body: {e}") })),
                )
                    .into_response();
            }
        }
    };

    let snap = state.mt5_worker.latest_snapshot();
    let trades_slice = body.trades.unwrap_or(snap.history);
    let end = trades_slice.len().min(MAX_BATCH_TRADES);
    let offset = body
        .server_offset_hours
        .filter(|v| v.is_finite())
        .or(snap.server_offset_hours);

    let result = evaluate_batch_counterfactuals(
        &state.main_db,
        &state.candle_db,
        &state.gate_rest,
        &trades_slice[..end],
        offset,
        body.force_refresh.unwrap_or(false),
    )
    .await;

    let mut payload = serde_json::to_value(&result).unwrap_or_else(|_| json!({}));
    if let Some(obj) = payload.as_object_mut() {
        obj.insert("success".into(), Value::Bool(true));
    }
    Json(payload).into_response()
}
