use crate::db::candle_db::CandleBar;
use crate::market::freshness::FeedFreshness;
use crate::market::indicators::{build_desk_series_indicators_with_htf, DeskSeriesIndicators};
use crate::market::schedule::normalize_timeframe;
use crate::market::series_fetcher::{
    fetch_forex_series_for_state, fetch_series_with_preview, FetchSeriesParams, ForexSeriesData,
};
use crate::routes::prefs::load_saved_data_source;
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::DateTime;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::sync::Arc;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskSeriesQuery {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub lookback_days: Option<i64>,
    pub limit: Option<usize>,
    #[serde(alias = "before")]
    pub before_ts: Option<i64>,
    pub source: Option<String>,
    pub refresh: Option<String>,
    pub bypass_cache: Option<String>,
    pub candles_only: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CandleDatum {
    pub t: String,
    pub time: i64,
    pub timestamp: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
    pub is_up: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CandleChartPayload {
    pub kind: &'static str,
    pub id: String,
    pub title: String,
    pub description: String,
    pub data: Vec<CandleDatum>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskSeriesSnapshot {
    pub kind: &'static str,
    pub symbol: String,
    pub label: String,
    pub timeframe: String,
    pub from: String,
    pub to: String,
    pub bars: usize,
    pub last: f64,
    pub change_pct: f64,
    pub range_pct: f64,
    pub volatility_pct: f64,
    pub trend: String,
    pub decimals: u32,
    pub cached: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskSeriesResponse {
    pub symbol: String,
    pub label: String,
    pub timeframe: String,
    pub from: String,
    pub to: String,
    pub source: String,
    pub snapshot: DeskSeriesSnapshot,
    pub candle: CandleChartPayload,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub indicators: Option<DeskSeriesIndicators>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub freshness: Option<FeedFreshness>,
    pub fetched_at: String,
}

pub fn build_series_response(series: ForexSeriesData) -> DeskSeriesResponse {
    build_series_response_with_htf(series, None, false)
}

pub fn build_series_response_with_options(
    series: ForexSeriesData,
    candles_only: bool,
) -> DeskSeriesResponse {
    build_series_response_with_htf(series, None, candles_only)
}

pub fn build_series_response_with_htf(
    series: ForexSeriesData,
    htf_bars: Option<&[CandleBar]>,
    candles_only: bool,
) -> DeskSeriesResponse {
    let indicators = if candles_only {
        None
    } else {
        Some(build_desk_series_indicators_with_htf(
            &series.bars,
            htf_bars,
            &series.timeframe,
            series.decimals,
        ))
    };
    let data = series
        .bars
        .iter()
        .map(|b| CandleDatum {
            t: DateTime::from_timestamp_millis(b.timestamp)
                .map(|d| d.format("%Y-%m-%d %H:%M").to_string())
                .unwrap_or_default(),
            time: b.timestamp / 1000,
            timestamp: b.timestamp,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: b.volume,
            is_up: b.close >= b.open,
        })
        .collect();
    let from_short = series.from.get(..10).unwrap_or(&series.from);
    let to_short = series.to.get(..10).unwrap_or(&series.to);
    DeskSeriesResponse {
        symbol: series.symbol.clone(),
        label: series.label.clone(),
        timeframe: series.timeframe.clone(),
        from: series.from.clone(),
        to: series.to.clone(),
        source: series.source.clone(),
        snapshot: DeskSeriesSnapshot {
            kind: "forex_snapshot",
            symbol: series.symbol.clone(),
            label: series.label.clone(),
            timeframe: series.timeframe.clone(),
            from: series.from.clone(),
            to: series.to.clone(),
            bars: series.analysis.bars,
            last: series.analysis.last,
            change_pct: series.analysis.change_pct,
            range_pct: series.analysis.range_pct,
            volatility_pct: series.analysis.volatility_pct,
            trend: series.analysis.trend,
            decimals: series.decimals,
            cached: series.cached,
        },
        candle: CandleChartPayload {
            kind: "candle",
            id: format!("candle-{}-{}", series.symbol, series.timeframe),
            title: format!("{}: {}", series.symbol, series.label),
            description: format!(
                "{} candles, {} to {}, {}",
                series.timeframe.to_uppercase(),
                from_short,
                to_short,
                series.source
            ),
            data,
        },
        indicators,
        freshness: None,
        fetched_at: chrono::Utc::now().to_rfc3339(),
    }
}

pub async fn get_desk_series(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(q): Query<DeskSeriesQuery>,
) -> Response {
    let symbol = q.symbol.unwrap_or_else(|| "XAUUSD".to_string());
    let timeframe = q.timeframe.unwrap_or_else(|| "h1".to_string());
    let no_cache_hdr = headers
        .get(header::CACHE_CONTROL)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|s| s.contains("no-cache"));
    let bypass = matches!(q.refresh.as_deref(), Some("1") | Some("true"))
        || matches!(q.bypass_cache.as_deref(), Some("1") | Some("true"))
        || no_cache_hdr;
    let candles_only = matches!(q.candles_only.as_deref(), Some("1") | Some("true"));
    let source = q
        .source
        .filter(|s| !s.trim().is_empty())
        .or_else(|| load_saved_data_source(&state));

    let norm_tf = normalize_timeframe(&timeframe);
    if source.as_deref()==Some("gate-tradfi"){
        return super::gate_market::series(&state,&symbol,&norm_tf,q.before_ts,q.limit.unwrap_or(500),candles_only).await;
    }
    if source.as_deref()==Some("gate-futures"){
        return super::gate_market::series_futures(&state,&symbol,&norm_tf,q.before_ts,q.limit.unwrap_or(500),candles_only).await;
    }
    let needs_htf_anchor = !candles_only && !matches!(norm_tf.as_str(), "d1" | "w1" | "mn");

    let progressive = headers.get(header::ACCEPT).is_some_and(|v| v == "application/x-ndjson")
        && source.as_deref() == Some("gate")
        && q.before_ts.is_none() && !bypass && !candles_only && q.limit.unwrap_or(0) > 450;
    let (tx, rx) = tokio::sync::oneshot::channel();
    let preview = progressive.then_some(tx);
    let mut result = Box::pin(async move {
        let primary_fut = fetch_series_with_preview(
            &state,
            FetchSeriesParams {
                symbol: symbol.clone(),
                timeframe,
                lookback_days: q.lookback_days,
                limit: q.limit,
                before_ts: q.before_ts,
                source: source.clone(),
                bypass_cache: bypass,
            },
            preview,
        );
        let (series_res, htf_res) = if needs_htf_anchor {
            let htf_fut = fetch_forex_series_for_state(
                &state,
                FetchSeriesParams {
                    symbol: symbol.clone(),
                    timeframe: "d1".to_string(),
                    lookback_days: Some(400),
                    limit: Some(400),
                    before_ts: None,
                    source,
                    bypass_cache: bypass,
                },
            );
            let (p, h) = tokio::join!(primary_fut, htf_fut);
            (p, Some(h))
        } else {
            (primary_fut.await, None)
        };

        let series = series_res?;
        let htf_bars = htf_res.and_then(Result::ok);
        let mut body = build_series_response_with_htf(
            series,
            htf_bars.as_ref().map(|h| h.bars.as_slice()),
            candles_only,
        );
        body.freshness = Some(if body.source == "exness" {
            let now_ms = chrono::Utc::now().timestamp_millis();
            let exn_tick = state.exness_ws.latest_tick(&body.symbol);
            let exn_live = state.exness_ws.live_state();
            crate::market::freshness::compute_feed_freshness(
                crate::market::freshness::FeedFreshnessInput {
                    now_ms,
                    vendor_ts_ms: None,
                    server_rx_ms: exn_tick.map(|t| t.time_ms),
                    is_market_closed: false,
                    is_fallback: false,
                    is_connected: exn_live.connected_ticks,
                    is_replay: false,
                },
            )
        } else {
            state.feed_hub.get_feed_freshness(&body.symbol, chrono::Utc::now().timestamp_millis())
        });
        Ok::<_, String>(body)
    });

    // One request and one upstream fetch. Dropping the HTTP body cancels any remaining work.
    let series_res = tokio::select! {
        full = &mut result => full,
        Ok(head) = rx, if progressive => {
            use futures_util::{stream, StreamExt};
            let first = stream::once(async move {
                let mut bytes = serde_json::to_vec(&build_series_response_with_options(head, true))?;
                bytes.push(b'\n');
                Ok::<_, serde_json::Error>(bytes)
            });
            let last = stream::once(async move {
                let mut bytes = match result.await {
                    Ok(body) => serde_json::to_vec(&body)?,
                    Err(error) => serde_json::to_vec(&json!({ "error": error }))?,
                };
                bytes.push(b'\n');
                Ok::<_, serde_json::Error>(bytes)
            });
            return ([
                (header::CONTENT_TYPE, "application/x-ndjson"),
                (header::CACHE_CONTROL, "no-store"),
                (header::VARY, "Accept"),
            ], axum::body::Body::from_stream(first.chain(last))).into_response();
        }
    };
    match series_res {
        Ok(body) => {
            let mut resp = (StatusCode::OK, Json(body)).into_response();
            resp.headers_mut().insert(
                axum::http::header::CACHE_CONTROL,
                HeaderValue::from_static(if bypass {
                    "no-store, no-cache, must-revalidate"
                } else {
                    "private, max-age=15"
                }),
            );
            resp.headers_mut().insert(header::VARY, HeaderValue::from_static("Accept"));
            resp
        }
        Err(err) => {
            let status = if err.starts_with("Invalid symbol") {
                StatusCode::BAD_REQUEST
            } else {
                StatusCode::BAD_GATEWAY
            };
            (status, Json(json!({ "error": err }))).into_response()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::market::series_fetcher::SeriesAnalysis;

    #[test]
    fn desk_series_response_serializes_freshness_without_spoofing_vendor_ts() {
        use crate::market::freshness::{FeedFreshness, FeedStatus};
        let series = ForexSeriesData {
            symbol: "XAUUSD".into(),
            label: "Gold".into(),
            timeframe: "m5".into(),
            from: "2026-12-23T00:00:00Z".into(),
            to: "2026-12-23T01:00:00Z".into(),
            source: "gate".into(),
            decimals: 2,
            cached: false,
            bars: vec![],
            analysis: SeriesAnalysis {
                bars: 0,
                last: 0.0,
                change_pct: 0.0,
                range_pct: 0.0,
                volatility_pct: 0.0,
                trend: "sideways".into(),
            },
        };
        let mut resp = build_series_response(series);
        resp.freshness = Some(FeedFreshness {
            status: FeedStatus::Delayed,
            vendor_ts_ms: None,
            server_rx_ms: Some(1_797_249_596_000),
            age_ms: Some(4_000),
            age_basis: "server_rx",
        });
        let val = serde_json::to_value(&resp).unwrap();
        assert_eq!(val["freshness"]["status"], "DELAYED");
        assert_eq!(val["freshness"]["ageBasis"], "server_rx");
        assert!(val["freshness"]["vendorTsMs"].is_null());
    }
}
