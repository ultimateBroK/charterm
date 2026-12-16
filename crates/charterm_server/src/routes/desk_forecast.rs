use crate::http::guard::api_error;
use crate::market::schedule::normalize_timeframe;
use crate::market::series_fetcher::{fetch_forex_series_for_state, FetchSeriesParams};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use charterm_core::forecast::{run_forecast, ForecastConfig};
use charterm_core::types::Bar;
use serde::Deserialize;
use std::sync::Arc;

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DeskForecastQuery {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub horizon: Option<usize>,
    pub lookback: Option<usize>,
    #[serde(alias = "confidenceThreshold")]
    pub confidence: Option<f64>,
    pub swing_length: Option<usize>,
    #[serde(alias = "end_time")]
    pub end_time: Option<f64>,
    pub source: Option<String>,
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DeskForecastPostBar {
    #[serde(alias = "timestamp")]
    pub time: Option<f64>,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: Option<f64>,
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DeskForecastPostBody {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub horizon: Option<usize>,
    pub lookback: Option<usize>,
    #[serde(alias = "confidence")]
    pub confidence_threshold: Option<f64>,
    pub swing_length: Option<usize>,
    #[serde(alias = "end_time")]
    pub end_time: Option<f64>,
    pub source: Option<String>,
    pub bars: Option<Vec<DeskForecastPostBar>>,
}

fn to_unix_seconds(t: f64) -> f64 {
    if t > 1e11 {
        t / 1000.0
    } else {
        t
    }
}

fn build_config(
    horizon: Option<usize>,
    lookback: Option<usize>,
    confidence: Option<f64>,
    swing_length: Option<usize>,
) -> ForecastConfig {
    let def = ForecastConfig::default();
    ForecastConfig {
        horizon: horizon.unwrap_or(def.horizon),
        lookback: lookback.unwrap_or(def.lookback),
        confidence_threshold: confidence.unwrap_or(def.confidence_threshold),
        swing_length: swing_length.unwrap_or(def.swing_length),
        cooldown_bars: def.cooldown_bars,
    }
    .sanitized()
}

pub async fn get_desk_forecast(
    State(state): State<Arc<AppState>>,
    Query(q): Query<DeskForecastQuery>,
) -> Response {
    let symbol = q.symbol.unwrap_or_else(|| "XAUUSD".to_string());
    let tf = normalize_timeframe(q.timeframe.as_deref().unwrap_or("m15"));
    let cfg = build_config(q.horizon, q.lookback, q.confidence, q.swing_length);
    let target_bars = (cfg.lookback + cfg.horizon + 200).clamp(400, 3000);
    let before_ts_ms = q.end_time.and_then(|et| {
        if et.is_finite() && et > 0.0 {
            let ms = if et > 1e11 { et } else { et * 1000.0 };
            Some(ms as i64 + 1)
        } else {
            None
        }
    });

    let series = match fetch_forex_series_for_state(
        &state,
        FetchSeriesParams {
            symbol,
            timeframe: tf,
            lookback_days: None,
            limit: Some(target_bars),
            before_ts: before_ts_ms,
            source: q.source,
            bypass_cache: false,
        },
    )
    .await
    {
        Ok(s) => s,
        Err(err) => return api_error(StatusCode::BAD_GATEWAY, "FORECAST_FETCH_FAILED", &err),
    };

    let bars: Vec<Bar> = series
        .bars
        .into_iter()
        .map(|b| Bar {
            time: Some((b.timestamp as f64) / 1000.0),
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: Some(b.volume),
        })
        .collect();

    let result = match tokio::task::spawn_blocking(move || run_forecast(&bars, &cfg)).await {
        Ok(res) => res,
        Err(e) => {
            return api_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "FORECAST_WORKER_FAILED",
                &format!("Forecast worker panicked: {e}"),
            )
        }
    };
    Json(result).into_response()
}

pub async fn post_desk_forecast(
    State(state): State<Arc<AppState>>,
    Json(body): Json<DeskForecastPostBody>,
) -> Response {
    let cfg = build_config(
        body.horizon,
        body.lookback,
        body.confidence_threshold,
        body.swing_length,
    );

    if let Some(raw_bars) = body.bars {
        let end_sec = body.end_time.map(to_unix_seconds);
        let mut bars: Vec<Bar> = raw_bars
            .into_iter()
            .enumerate()
            .filter_map(|(idx, b)| {
                if !b.open.is_finite()
                    || !b.high.is_finite()
                    || !b.low.is_finite()
                    || !b.close.is_finite()
                {
                    return None;
                }
                let t_sec = b.time.map(to_unix_seconds).unwrap_or(idx as f64);
                if let Some(es) = end_sec {
                    if t_sec > es {
                        return None;
                    }
                }
                Some(Bar {
                    time: Some(t_sec),
                    open: b.open,
                    high: b.high,
                    low: b.low,
                    close: b.close,
                    volume: b.volume,
                })
            })
            .collect();
        let max_keep = (cfg.lookback + cfg.horizon + 400).clamp(600, 3500);
        if bars.len() > max_keep {
            bars.drain(0..(bars.len() - max_keep));
        }
        let result = match tokio::task::spawn_blocking(move || run_forecast(&bars, &cfg)).await {
            Ok(res) => res,
            Err(e) => {
                return api_error(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "FORECAST_WORKER_FAILED",
                    &format!("Forecast worker panicked: {e}"),
                )
            }
        };
        return Json(result).into_response();
    }

    get_desk_forecast(
        State(state),
        Query(DeskForecastQuery {
            symbol: body.symbol,
            timeframe: body.timeframe,
            horizon: body.horizon,
            lookback: body.lookback,
            confidence: body.confidence_threshold,
            swing_length: body.swing_length,
            end_time: body.end_time,
            source: body.source,
        }),
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::to_bytes;

    #[tokio::test]
    async fn post_desk_forecast_with_bars_returns_valid_forecast_json() {
        let drizzle_dir = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        let state = Arc::new(AppState::for_test(
            crate::db::main_db::MainDb::open_in_memory(&drizzle_dir).unwrap(),
            crate::db::candle_db::CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        ));
        let bars: Vec<DeskForecastPostBar> = (0..180)
            .map(|i| {
                let c = 2000.0 + (i as f64 * 0.2).sin() * 6.0 + (i as f64) * 0.1;
                DeskForecastPostBar {
                    time: Some(1_700_000_000.0 + (i as f64) * 900.0),
                    open: c - 0.5,
                    high: c + 1.2,
                    low: c - 1.1,
                    close: c,
                    volume: Some(150.0),
                }
            })
            .collect();

        let resp = post_desk_forecast(
            State(state),
            Json(DeskForecastPostBody {
                horizon: Some(10),
                lookback: Some(300),
                confidence_threshold: Some(0.56),
                bars: Some(bars),
                ..Default::default()
            }),
        )
        .await;

        assert_eq!(resp.status(), StatusCode::OK);
        let bytes = to_bytes(resp.into_body(), 1024 * 1024).await.unwrap();
        let val: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(val["success"], true);
        assert_eq!(val["ready"], true);
        assert_eq!(val["series"].as_array().unwrap().len(), 180);
        assert!(val["trajectory"]["points"].as_array().unwrap().len() == 10);
    }
}
