use crate::market::calendar::{build_desk_calendar, CalendarFilterParams};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskCalendarQuery {
    pub scope: Option<String>,
    pub currencies: Option<String>,
    #[serde(alias = "impact")]
    pub min_impact: Option<String>,
    pub limit: Option<usize>,
    pub source: Option<String>,
    pub refresh: Option<String>,
    pub bypass_cache: Option<String>,
    pub week_offset: Option<i32>,
}

pub async fn get_desk_calendar(
    State(state): State<Arc<AppState>>,
    Query(q): Query<DeskCalendarQuery>,
) -> Response {
    let currencies: Vec<String> = q
        .currencies
        .as_deref()
        .unwrap_or("")
        .split([',', ';', ' '])
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .collect();
    let bypass = matches!(q.refresh.as_deref(), Some("1") | Some("true"))
        || matches!(q.bypass_cache.as_deref(), Some("1") | Some("true"));

    match build_desk_calendar(
        &state.http,
        &state.forex_cache,
        &state.calendar_stale,
        &state.calendar_endpoints,
        CalendarFilterParams {
            scope: q.scope.as_deref(),
            currencies: &currencies,
            min_impact: q.min_impact.as_deref(),
            limit: q.limit,
            preferred_source: q.source.as_deref(),
            bypass_cache: bypass,
            week_offset: q.week_offset.unwrap_or(0),
        },
    )
    .await
    {
        Ok(res) => {
            let mut resp = (StatusCode::OK, Json(res)).into_response();
            resp.headers_mut().insert(
                axum::http::header::CACHE_CONTROL,
                HeaderValue::from_static("private, max-age=180"),
            );
            resp
        }
        Err(err) => (StatusCode::BAD_GATEWAY, Json(json!({ "error": err }))).into_response(),
    }
}
