use crate::market::schedule::normalize_timeframe;
use crate::market::series_fetcher::{fetch_forex_series, FetchSeriesParams};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use charterm_core::backtest::run_backtest;
use charterm_core::smc_scan;
use charterm_core::types::{BacktestOptions, Bar};
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmcQuantQuery {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub action: Option<String>,
    pub rr: Option<f64>,
    pub risk: Option<f64>,
    pub swing_length: Option<usize>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmcQuantPostBody {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub action: Option<String>,
    pub bars: Option<Vec<Bar>>,
    pub options: Option<BacktestOptions>,
}

fn engine_ok_json(payload: serde_json::Value) -> Response {
    let mut resp = (StatusCode::OK, Json(payload)).into_response();
    resp.headers_mut().insert(
        "X-SMC-Engine",
        HeaderValue::from_static("rust-in-process"),
    );
    resp
}

async fn fetch_quant_bars(state: &AppState, symbol: &str, tf: &str) -> Result<Vec<Bar>, String> {
    let series = fetch_forex_series(
        &state.forex_cache,
        &state.candle_db,
        &state.gate_rest,
        FetchSeriesParams {
            symbol: symbol.to_string(),
            timeframe: tf.to_string(),
            lookback_days: None,
            limit: Some(500),
            before_ts: None,
            source: Some("gate".to_string()),
            bypass_cache: false,
        },
    )
    .await?;
    if series.bars.is_empty() {
        return Err("No candle data found".to_string());
    }
    Ok(series
        .bars
        .into_iter()
        .map(|b| Bar {
            time: Some(b.timestamp as f64),
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: Some(b.volume),
        })
        .collect())
}

pub async fn get_desk_smc_quant(
    State(state): State<Arc<AppState>>,
    Query(q): Query<SmcQuantQuery>,
) -> Response {
    let symbol = q.symbol.unwrap_or_else(|| "EURUSD".to_string());
    let tf = normalize_timeframe(q.timeframe.as_deref().unwrap_or("h1"));
    let action = q.action.as_deref().unwrap_or("scan");

    let bars = match fetch_quant_bars(&state, &symbol, &tf).await {
        Ok(b) => b,
        Err(err) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({ "success": false, "error": err })),
            )
                .into_response()
        }
    };

    let swing_len = q.swing_length.unwrap_or(5).clamp(2, 20);
    if action == "backtest" {
        let mut opts = BacktestOptions::default();
        if let Some(rr) = q.rr.filter(|v| v.is_finite() && *v > 0.0) {
            opts.rr_ratio = rr;
        }
        if let Some(risk) = q.risk.filter(|v| v.is_finite() && *v > 0.0) {
            opts.risk_percent = risk;
        }
        opts.swing_length = swing_len;
        let result = run_backtest(&bars, &opts);
        engine_ok_json(json!({ "success": true, "data": result }))
    } else {
        let result = smc_scan(&bars, swing_len);
        engine_ok_json(json!({ "success": true, "data": result }))
    }
}

pub async fn post_desk_smc_quant(
    State(state): State<Arc<AppState>>,
    Json(body): Json<SmcQuantPostBody>,
) -> Response {
    let symbol = body.symbol.unwrap_or_else(|| "EURUSD".to_string());
    let tf = normalize_timeframe(body.timeframe.as_deref().unwrap_or("h1"));
    let action = body.action.as_deref().unwrap_or("scan");

    let bars = match body.bars {
        Some(b) if !b.is_empty() => b,
        _ => match fetch_quant_bars(&state, &symbol, &tf).await {
            Ok(b) => b,
            Err(err) => {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(json!({ "success": false, "error": err })),
                )
                    .into_response()
            }
        },
    };

    if action == "backtest" {
        let opts = body.options.unwrap_or_default();
        let result = run_backtest(&bars, &opts);
        engine_ok_json(json!({ "success": true, "data": result }))
    } else {
        let swing_len = body
            .options
            .as_ref()
            .map(|o| o.swing_length.clamp(2, 20))
            .unwrap_or(5);
        let result = smc_scan(&bars, swing_len);
        engine_ok_json(json!({ "success": true, "data": result }))
    }
}
