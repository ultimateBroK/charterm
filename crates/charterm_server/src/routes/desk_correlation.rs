use crate::market::cache::ttl_for_timeframe_ms;
use crate::market::instruments::{resolve_symbol, DEFAULT_WATCHLIST};
use crate::market::schedule::{normalize_timeframe, timeframe_ms};
use crate::market::series_fetcher::{fetch_forex_series_for_state, FetchSeriesParams};
use crate::routes::prefs::load_saved_data_source;
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use charterm_core::correlation::{
    compute_correlation_matrix, CorrelationInput, CorrelationPairOut, CorrelationResultOut,
    SeriesInput,
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::sync::Arc;
use tokio::task::JoinSet;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CorrelationQuery {
    pub symbols: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub lookback_days: Option<i64>,
    pub source: Option<String>,
    pub refresh: Option<String>,
    pub bypass_cache: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskCorrelationResponse {
    pub kind: String,
    pub symbols: Vec<String>,
    pub timeframe: String,
    pub from: String,
    pub to: String,
    pub method: String,
    pub matrix: Vec<Vec<Option<f64>>>,
    pub pairs: Vec<CorrelationPairOut>,
    pub aligned_bars: usize,
    pub note: String,
    pub model_brief: String,
    pub fetched_at: String,
}

fn parse_corr_symbols(raw: Option<&str>) -> Vec<String> {
    let Some(s) = raw.map(str::trim).filter(|s| !s.is_empty()) else {
        return DEFAULT_WATCHLIST
            .iter()
            .take(4)
            .map(|x| x.to_string())
            .collect();
    };
    let mut out = Vec::new();
    for p in s.split([',', ';', ' ']).map(str::trim).filter(|p| !p.is_empty()) {
        if let Some(sym) = resolve_symbol(p) {
            if !out.contains(&sym) {
                out.push(sym);
            }
        }
        if out.len() >= 6 {
            break;
        }
    }
    if out.len() >= 2 {
        out
    } else {
        DEFAULT_WATCHLIST
            .iter()
            .take(4)
            .map(|x| x.to_string())
            .collect()
    }
}

pub async fn get_desk_correlation(
    State(state): State<Arc<AppState>>,
    Query(q): Query<CorrelationQuery>,
) -> Response {
    let symbols = parse_corr_symbols(q.symbols.as_deref());
    let tf = normalize_timeframe(q.timeframe.as_deref().unwrap_or("h1"));
    let lookback_days = q.lookback_days.unwrap_or(30).clamp(2, 365);
    let bypass = matches!(q.refresh.as_deref(), Some("1") | Some("true"))
        || matches!(q.bypass_cache.as_deref(), Some("1") | Some("true"));
    let effective_source = q
        .source
        .clone()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| load_saved_data_source(&state));
    let cache_key = format!(
        "desk_corr:{}:{}:{}:{}",
        symbols.join("_"),
        tf,
        lookback_days,
        effective_source.as_deref().unwrap_or("auto")
    );

    if !bypass {
        if let Some(hit) = state.forex_cache.get(&cache_key) {
            let mut resp = (StatusCode::OK, Json(hit)).into_response();
            resp.headers_mut().insert(
                axum::http::header::CACHE_CONTROL,
                HeaderValue::from_static("private, max-age=120"),
            );
            return resp;
        }
    }

    let mut join_set = JoinSet::new();
    for (idx, sym) in symbols.iter().enumerate() {
        let state = state.clone();
        let sym = sym.clone();
        let tf = tf.clone();
        let source = effective_source.clone();
        join_set.spawn(async move {
            let res = fetch_forex_series_for_state(
                &state,
                FetchSeriesParams {
                    symbol: sym,
                    timeframe: tf,
                    lookback_days: Some(lookback_days),
                    limit: Some(500),
                    before_ts: None,
                    source,
                    bypass_cache: bypass,
                },
            )
            .await;
            (idx, res)
        });
    }

    let mut results = vec![None; symbols.len()];
    while let Some(Ok((idx, res))) = join_set.join_next().await {
        results[idx] = Some(res);
    }

    let mut ok_series = Vec::new();
    let mut errors = Vec::new();
    for item in results.into_iter().flatten() {
        match item {
            Ok(s) => ok_series.push(s),
            Err(e) => errors.push(e),
        }
    }
    if ok_series.len() < 2 {
        let msg = if errors.is_empty() {
            "Need >= 2 valid series for correlation".to_string()
        } else {
            errors.join(" · ")
        };
        return (StatusCode::BAD_GATEWAY, Json(json!({ "error": msg }))).into_response();
    }

    let from = ok_series[0].from.clone();
    let to = ok_series[0].to.clone();
    let inputs: Vec<SeriesInput> = ok_series
        .into_iter()
        .map(|s| SeriesInput {
            symbol: s.symbol,
            timestamps: s.bars.iter().map(|b| b.timestamp as f64).collect(),
            closes: s.bars.into_iter().map(|b| b.close).collect(),
        })
        .collect();

    let computed = compute_correlation_matrix(&CorrelationInput {
        series: inputs,
        tolerance_ms: (timeframe_ms(&tf) as f64) * 0.45,
    });
    match computed {
        CorrelationResultOut::Err { error } => {
            (StatusCode::BAD_REQUEST, Json(json!({ "error": error }))).into_response()
        }
        CorrelationResultOut::Ok(matrix_out) => {
            let dropped = if errors.is_empty() {
                String::new()
            } else {
                format!(" dropped={}", errors.join(";"))
            };
            let pairs_summary: String = matrix_out
                .pairs
                .iter()
                .map(|p| {
                    format!(
                        "{}-{}:{}",
                        p.a,
                        p.b,
                        p.pearson
                            .map(|v| format!("{v:.2}"))
                            .unwrap_or_else(|| "na".to_string())
                    )
                })
                .collect::<Vec<_>>()
                .join(" ");
            let body = DeskCorrelationResponse {
                kind: "forex_correlation".to_string(),
                symbols: matrix_out.symbols,
                timeframe: tf.clone(),
                from,
                to,
                method: matrix_out.method.to_string(),
                matrix: matrix_out.matrix,
                pairs: matrix_out.pairs,
                aligned_bars: matrix_out.aligned_bars,
                note: matrix_out.note,
                model_brief: format!("{pairs_summary}{dropped}"),
                fetched_at: chrono::Utc::now().to_rfc3339(),
            };
            if let Ok(val) = serde_json::to_value(&body) {
                state
                    .forex_cache
                    .set(cache_key, val, ttl_for_timeframe_ms(&tf));
            }
            let mut resp = (StatusCode::OK, Json(body)).into_response();
            resp.headers_mut().insert(
                axum::http::header::CACHE_CONTROL,
                HeaderValue::from_static("private, max-age=120"),
            );
            resp
        }
    }
}
