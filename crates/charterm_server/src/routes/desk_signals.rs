use crate::db::signal_repo::{
    get_signal_execution_breakdown, get_tracked_signal_by_id, link_execution_to_signal_in_db,
    list_signal_state_events, list_tracked_signals, strip_raw_snapshot_for_view,
    LinkExecutionInput, ListTrackedSignalsFilter,
};
use crate::market::signal_lifecycle::{decorate_tracked_signal, is_terminal_status};
use crate::state::AppState;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ListSignalsQuery {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub setup: Option<String>,
    #[serde(alias = "execution_model")]
    pub execution_model: Option<String>,
    #[serde(alias = "status_group")]
    pub status_group: Option<String>,
    pub status: Option<String>,
    #[serde(alias = "execution_source")]
    pub execution_source: Option<String>,
    pub source: Option<String>,
    pub limit: Option<usize>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkExecutionBody {
    pub execution_source: String,
    pub execution_venue_order_id: String,
    pub actual_fill_price: f64,
    pub mt5_ticket: Option<i64>,
    pub source_divergence_bps: Option<f64>,
}

pub async fn get_desk_signals(
    State(state): State<Arc<AppState>>,
    Query(q): Query<ListSignalsQuery>,
) -> Response {
    let source = q
        .source
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or_else(|| Some("all".to_string()));
    let filter = ListTrackedSignalsFilter {
        symbol: q.symbol,
        timeframe: q.timeframe,
        setup: q.setup,
        execution_model: q.execution_model,
        source,
        execution_source: q.execution_source,
        status_group: q.status_group,
        status: q.status,
        limit: q.limit,
        ..Default::default()
    };

    let st = Arc::clone(&state);
    let result = tokio::task::spawn_blocking(move || {
        let listed = list_tracked_signals(&st.main_db, &filter)?;
        let execution_split = get_signal_execution_breakdown(&st.main_db)?;
        Ok::<_, String>((listed, execution_split))
    })
    .await;

    match result {
        Ok(Ok((listed, execution_split))) => (
            StatusCode::OK,
            Json(json!({
                "success": true,
                "signals": listed.signals,
                "stats": listed.stats,
                "executionSplit": execution_split,
            })),
        )
            .into_response(),
        Ok(Err(err)) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": err })),
        )
            .into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": format!("Signal query task failed: {err}") })),
        )
            .into_response(),
    }
}

pub async fn get_desk_signal_by_id(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Response {
    let st = Arc::clone(&state);
    let id_c = id.clone();
    let result = tokio::task::spawn_blocking(move || {
        let Some(rec) = get_tracked_signal_by_id(&st.main_db, &id_c)? else {
            return Ok::<_, String>(None);
        };
        let events = list_signal_state_events(&st.main_db, &id_c)?;
        let term = is_terminal_status(&rec.status);
        let view = strip_raw_snapshot_for_view(decorate_tracked_signal(&rec, Some(term)));
        Ok(Some((view, events)))
    })
    .await;

    match result {
        Ok(Ok(Some((signal, events)))) => (
            StatusCode::OK,
            Json(json!({
                "success": true,
                "signal": signal,
                "events": events,
            })),
        )
            .into_response(),
        Ok(Ok(None)) => (
            StatusCode::NOT_FOUND,
            Json(json!({ "success": false, "error": "Signal not found" })),
        )
            .into_response(),
        Ok(Err(err)) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": err })),
        )
            .into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": format!("Signal lookup task failed: {err}") })),
        )
            .into_response(),
    }
}

pub async fn post_link_signal_execution(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
    Json(body): Json<LinkExecutionBody>,
) -> Response {
    let now_ms = chrono::Utc::now().timestamp_millis();
    let norm_src = body.execution_source.trim().to_ascii_lowercase();
    let norm_order_id = body.execution_venue_order_id.trim().to_string();
    let input = LinkExecutionInput {
        execution_source: body.execution_source,
        execution_venue_order_id: body.execution_venue_order_id,
        actual_fill_price: body.actual_fill_price,
        mt5_ticket: body.mt5_ticket,
        source_divergence_bps: body.source_divergence_bps,
        now_ms,
    };

    let st = Arc::clone(&state);
    let id_c = id.clone();
    let result = tokio::task::spawn_blocking(move || {
        let signal = link_execution_to_signal_in_db(&st.main_db, &id_c, &input)?;
        let expected_reason = format!("execution_linked:{norm_src}:{norm_order_id}");
        let event = match list_signal_state_events(&st.main_db, &id_c) {
            Ok(events) => events
                .into_iter()
                .rev()
                .find(|e| e.reason.as_deref() == Some(expected_reason.as_str())),
            Err(err) => {
                eprintln!(
                    "[desk_signals] post-commit event lookup failed for {id_c}: {err}"
                );
                None
            }
        };
        Ok::<_, String>((signal, event))
    })
    .await;

    match result {
        Ok(Ok((signal, event))) => (
            StatusCode::OK,
            Json(json!({
                "success": true,
                "signal": signal,
                "event": event,
            })),
        )
            .into_response(),
        Ok(Err(err)) => {
            let status = if err.starts_with("CONFLICT:") {
                StatusCode::CONFLICT
            } else if err.contains("Signal not found") {
                StatusCode::NOT_FOUND
            } else if err.starts_with("Invalid execution_source")
                || err.starts_with("actual_fill_price")
                || err.starts_with("execution_venue_order_id")
                || err.starts_with("source_divergence_bps")
            {
                StatusCode::BAD_REQUEST
            } else {
                StatusCode::INTERNAL_SERVER_ERROR
            };
            (status, Json(json!({ "success": false, "error": err }))).into_response()
        }
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": format!("Link execution task failed: {err}") })),
        )
            .into_response(),
    }
}
