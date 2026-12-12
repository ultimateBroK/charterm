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

const MIN_QUANT_BARS: usize = 20;
const MAX_QUANT_BARS: usize = 20_000;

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
    pub swing_length: Option<usize>,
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

fn validate_custom_bars(bars: &[Bar]) -> Result<(), String> {
    if bars.len() < MIN_QUANT_BARS {
        return Err(format!(
            "At least {MIN_QUANT_BARS} candle bars required (got {})",
            bars.len()
        ));
    }
    if bars.len() > MAX_QUANT_BARS {
        return Err(format!(
            "Too many candle bars (max {MAX_QUANT_BARS}, got {})",
            bars.len()
        ));
    }
    for (idx, b) in bars.iter().enumerate() {
        if !b.open.is_finite()
            || !b.high.is_finite()
            || !b.low.is_finite()
            || !b.close.is_finite()
            || b.open <= 0.0
            || b.high <= 0.0
            || b.low <= 0.0
            || b.close <= 0.0
            || b.high < b.low
        {
            return Err(format!("Invalid OHLC values at bar index {idx}"));
        }
    }
    Ok(())
}

fn sanitize_backtest_opts(raw: BacktestOptions) -> BacktestOptions {
    let def = BacktestOptions::default();
    BacktestOptions {
        initial_balance: if raw.initial_balance.is_finite() && raw.initial_balance >= 100.0 {
            raw.initial_balance.min(100_000_000.0)
        } else {
            def.initial_balance
        },
        risk_percent: if raw.risk_percent.is_finite() && raw.risk_percent > 0.0 {
            raw.risk_percent.clamp(0.05, 5.0)
        } else {
            def.risk_percent
        },
        rr_ratio: if raw.rr_ratio.is_finite() && raw.rr_ratio > 0.0 {
            raw.rr_ratio.clamp(0.5, 10.0)
        } else {
            def.rr_ratio
        },
        swing_length: raw.swing_length.clamp(2, 20),
    }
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
    if series.bars.len() < MIN_QUANT_BARS {
        return Err(format!(
            "Insufficient candle data (need {MIN_QUANT_BARS}, got {})",
            series.bars.len()
        ));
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

async fn run_quant_action(bars: Vec<Bar>, action: String, swing_len: usize, opts: BacktestOptions) -> Response {
    let res = tokio::task::spawn_blocking(move || {
        if action == "backtest" {
            let out = run_backtest(&bars, &opts);
            serde_json::to_value(out)
        } else {
            let out = smc_scan(&bars, swing_len);
            serde_json::to_value(out)
        }
    })
    .await;

    match res {
        Ok(Ok(val)) => engine_ok_json(json!({ "success": true, "data": val })),
        Ok(Err(e)) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": e.to_string() })),
        )
            .into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": format!("Quant worker panicked: {e}") })),
        )
            .into_response(),
    }
}

pub async fn get_desk_smc_quant(
    State(state): State<Arc<AppState>>,
    Query(q): Query<SmcQuantQuery>,
) -> Response {
    let symbol = q.symbol.unwrap_or_else(|| "EURUSD".to_string());
    let tf = normalize_timeframe(q.timeframe.as_deref().unwrap_or("h1"));
    let action = q.action.unwrap_or_else(|| "scan".to_string());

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
    let raw_opts = BacktestOptions {
        rr_ratio: q.rr.unwrap_or(2.5),
        risk_percent: q.risk.unwrap_or(1.0),
        swing_length: swing_len,
        ..BacktestOptions::default()
    };
    run_quant_action(bars, action, swing_len, sanitize_backtest_opts(raw_opts)).await
}

pub async fn post_desk_smc_quant(
    State(state): State<Arc<AppState>>,
    Json(body): Json<SmcQuantPostBody>,
) -> Response {
    let symbol = body.symbol.unwrap_or_else(|| "EURUSD".to_string());
    let tf = normalize_timeframe(body.timeframe.as_deref().unwrap_or("h1"));
    let action = body.action.unwrap_or_else(|| "scan".to_string());

    let bars = match body.bars {
        Some(b) => {
            if let Err(msg) = validate_custom_bars(&b) {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(json!({ "success": false, "error": msg })),
                )
                    .into_response();
            }
            b
        }
        None => match fetch_quant_bars(&state, &symbol, &tf).await {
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

    let swing_len = body
        .swing_length
        .or_else(|| body.options.as_ref().map(|o| o.swing_length))
        .unwrap_or(5)
        .clamp(2, 20);
    let opts = sanitize_backtest_opts(body.options.unwrap_or_default());
    run_quant_action(bars, action, swing_len, opts).await
}
