use crate::http::guard::{forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::mt5::counterfactual::{
    build_signal_vs_execution_summary, evaluate_batch_counterfactuals,
};
use crate::mt5::types::Mt5HistoryTrade;
use crate::state::AppState;
use axum::body::Bytes;
use axum::extract::{Query, State};
use axum::http::{HeaderMap, StatusCode};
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

async fn compute_signal_comparison(state: Arc<AppState>, trades: Vec<Mt5HistoryTrade>) -> Value {
    let res = tokio::task::spawn_blocking(move || {
        build_signal_vs_execution_summary(&state.main_db, &trades)
    })
    .await;
    match res {
        Ok(Ok(summary)) => serde_json::to_value(summary).unwrap_or(Value::Null),
        _ => Value::Null,
    }
}

pub async fn get_mt5_shadow_counterfactuals(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<ShadowQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để xem dữ liệu counterfactual MT5.",
        ));
    }
    let force_refresh = matches!(q.force_refresh.as_deref(), Some("1") | Some("true"));
    let snap = state.mt5_worker.latest_snapshot();
    let end = snap.history.len().min(MAX_BATCH_TRADES);
    let trades_slice = &snap.history[..end];
    let result = evaluate_batch_counterfactuals(
        Arc::clone(&state),
        trades_slice,
        snap.server_offset_hours,
        force_refresh,
    )
    .await;
    let signal_comparison =
        compute_signal_comparison(Arc::clone(&state), trades_slice.to_vec()).await;

    let mut payload = serde_json::to_value(&result).unwrap_or_else(|_| json!({}));
    if let Some(obj) = payload.as_object_mut() {
        obj.insert("success".into(), Value::Bool(true));
        obj.insert("signalComparison".into(), signal_comparison);
    }
    Json(payload).into_response()
}

pub async fn post_mt5_shadow_counterfactuals(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    raw_body: Bytes,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để tính và lưu counterfactual MT5.",
        ));
    }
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
    let trades_vec = body.trades.unwrap_or(snap.history);
    let end = trades_vec.len().min(MAX_BATCH_TRADES);
    let trades_slice = &trades_vec[..end];
    let offset = body
        .server_offset_hours
        .filter(|v| v.is_finite())
        .or(snap.server_offset_hours);

    let result = evaluate_batch_counterfactuals(
        Arc::clone(&state),
        trades_slice,
        offset,
        body.force_refresh.unwrap_or(false),
    )
    .await;
    let signal_comparison =
        compute_signal_comparison(Arc::clone(&state), trades_slice.to_vec()).await;

    let mut payload = serde_json::to_value(&result).unwrap_or_else(|_| json!({}));
    if let Some(obj) = payload.as_object_mut() {
        obj.insert("success".into(), Value::Bool(true));
        obj.insert("signalComparison".into(), signal_comparison);
    }
    Json(payload).into_response()
}
