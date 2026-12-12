use crate::market::calendar::{build_desk_calendar, CalendarFilterParams};
use crate::market::instruments::resolve_symbol;
use crate::market::pa_config::{build_pa_config, parse_exec_model, parse_setup_type};
use crate::market::schedule::{normalize_timeframe, timeframe_ms};
use crate::market::series_fetcher::{fetch_forex_series, FetchSeriesParams, ForexSeriesData};
use crate::market::session::build_desk_session;
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use charterm_core::price_action::{
    evaluate_live_pa_signal, run_pa_backtest, ExecModel, PaBar,
};
use chrono::DateTime;
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PriceActionQuery {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    #[serde(alias = "htf")]
    pub htf_timeframe: Option<String>,
    #[serde(alias = "balance", alias = "initialBalance")]
    pub account_balance: Option<f64>,
    #[serde(alias = "risk")]
    pub risk_percent: Option<f64>,
    #[serde(alias = "model")]
    pub execution_model: Option<String>,
    pub setup: Option<String>,
    #[serde(alias = "bars")]
    pub bars_count: Option<usize>,
    pub source: Option<String>,
    pub refresh: Option<String>,
    pub bypass_cache: Option<String>,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PriceActionPostBody {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    #[serde(alias = "htf")]
    pub htf_timeframe: Option<String>,
    #[serde(alias = "balance", alias = "initialBalance")]
    pub account_balance: Option<f64>,
    #[serde(alias = "risk")]
    pub risk_percent: Option<f64>,
    #[serde(alias = "model")]
    pub execution_model: Option<String>,
    pub setup: Option<String>,
    #[serde(alias = "bars")]
    pub bars_count: Option<usize>,
    pub source: Option<String>,
    pub bypass_cache: Option<bool>,
}

struct PaExecArgs {
    symbol: String,
    tf: String,
    htf: String,
    balance: f64,
    risk: f64,
    model: ExecModel,
    setup: Option<String>,
    bars_count: usize,
    source: Option<String>,
    bypass: bool,
}

impl From<PriceActionQuery> for PaExecArgs {
    fn from(q: PriceActionQuery) -> Self {
        Self {
            symbol: q.symbol.unwrap_or_else(|| "XAUUSD".to_string()),
            tf: q.timeframe.unwrap_or_else(|| "m15".to_string()),
            htf: q.htf_timeframe.unwrap_or_else(|| "h4".to_string()),
            balance: q
                .account_balance
                .filter(|v| v.is_finite() && *v >= 100.0)
                .unwrap_or(10_000.0),
            risk: q
                .risk_percent
                .filter(|v| v.is_finite() && *v > 0.0)
                .unwrap_or(0.5),
            model: parse_exec_model(q.execution_model.as_deref(), ExecModel::Confirmation),
            setup: q.setup,
            bars_count: q.bars_count.unwrap_or(200),
            source: q.source,
            bypass: matches!(q.refresh.as_deref(), Some("1") | Some("true"))
                || matches!(q.bypass_cache.as_deref(), Some("1") | Some("true")),
        }
    }
}

impl From<PriceActionPostBody> for PaExecArgs {
    fn from(b: PriceActionPostBody) -> Self {
        Self {
            symbol: b.symbol.unwrap_or_else(|| "XAUUSD".to_string()),
            tf: b.timeframe.unwrap_or_else(|| "m15".to_string()),
            htf: b.htf_timeframe.unwrap_or_else(|| "h4".to_string()),
            balance: b
                .account_balance
                .filter(|v| v.is_finite() && *v >= 100.0)
                .unwrap_or(10_000.0),
            risk: b
                .risk_percent
                .filter(|v| v.is_finite() && *v > 0.0)
                .unwrap_or(0.5),
            model: parse_exec_model(b.execution_model.as_deref(), ExecModel::Confirmation),
            setup: b.setup,
            bars_count: b.bars_count.unwrap_or(200),
            source: b.source,
            bypass: b.bypass_cache.unwrap_or(false),
        }
    }
}

fn to_pa_bars(series: &ForexSeriesData) -> Vec<PaBar> {
    series
        .bars
        .iter()
        .map(|b| PaBar {
            ts_ms: b.timestamp as f64,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: b.volume,
        })
        .collect()
}

fn has_news_near(news_ms: &[f64], now_ms: f64) -> bool {
    news_ms
        .iter()
        .any(|&t| (t - now_ms).abs() <= 30.0 * 60_000.0)
}

async fn load_high_impact_news_ms(state: &AppState, bypass: bool) -> Vec<f64> {
    let cal_res = tokio::time::timeout(
        std::time::Duration::from_millis(350),
        build_desk_calendar(
            &state.http,
            &state.forex_cache,
            &state.calendar_stale,
            &state.calendar_endpoints,
            CalendarFilterParams {
                scope: Some("next_24h"),
                currencies: &[],
                min_impact: Some("high"),
                limit: Some(60),
                preferred_source: Some("tradingview"),
                bypass_cache: bypass,
                week_offset: 0,
            },
        ),
    )
    .await;
    match cal_res {
        Ok(Ok(cal)) => cal
            .events
            .into_iter()
            .filter_map(|e| DateTime::parse_from_rfc3339(&e.at).ok())
            .map(|dt| dt.timestamp_millis() as f64)
            .collect(),
        _ => Vec::new(),
    }
}

async fn fetch_ltf_and_htf(
    state: &AppState,
    symbol: &str,
    tf: &str,
    htf: &str,
    limit: usize,
    source: Option<String>,
    bypass: bool,
) -> Result<(ForexSeriesData, Option<ForexSeriesData>), String> {
    let ltf_fut = fetch_forex_series(
        &state.forex_cache,
        &state.candle_db,
        &state.gate_rest,
        FetchSeriesParams {
            symbol: symbol.to_string(),
            timeframe: tf.to_string(),
            lookback_days: None,
            limit: Some(limit),
            before_ts: None,
            source: source.clone(),
            bypass_cache: bypass,
        },
    );
    let htf_fut = fetch_forex_series(
        &state.forex_cache,
        &state.candle_db,
        &state.gate_rest,
        FetchSeriesParams {
            symbol: symbol.to_string(),
            timeframe: htf.to_string(),
            lookback_days: None,
            limit: Some(300),
            before_ts: None,
            source,
            bypass_cache: bypass,
        },
    );
    let (ltf_res, htf_res) = tokio::join!(ltf_fut, htf_fut);
    let ltf = ltf_res?;
    Ok((ltf, htf_res.ok()))
}

async fn execute_signal(state: &AppState, args: PaExecArgs) -> Response {
    let Some(canon_sym) = resolve_symbol(&args.symbol) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": format!("Invalid symbol: {}", args.symbol) })),
        )
            .into_response();
    };
    let (ltf_series, htf_opt) = match fetch_ltf_and_htf(
        state,
        &canon_sym,
        &args.tf,
        &args.htf,
        500,
        args.source,
        args.bypass,
    )
    .await
    {
        Ok(pair) => pair,
        Err(err) => {
            return (StatusCode::BAD_GATEWAY, Json(json!({ "error": err }))).into_response()
        }
    };

    let mut ltf_bars = to_pa_bars(&ltf_series);
    let tf_ms = timeframe_ms(&normalize_timeframe(&args.tf));
    let now_ms = chrono::Utc::now().timestamp_millis();
    if let Some(last) = ltf_bars.last() {
        if (now_ms as f64) < last.ts_ms + (tf_ms as f64) && ltf_bars.len() > 25 {
            ltf_bars.pop();
        }
    }
    let htf_bars = htf_opt.as_ref().map(to_pa_bars).unwrap_or_default();
    let news_ms = load_high_impact_news_ms(state, args.bypass).await;
    let sess = build_desk_session(Some(&canon_sym), chrono::Utc::now());
    let in_kz = !sess.killzones.is_empty();
    let has_news = has_news_near(&news_ms, now_ms as f64);
    let cfg = build_pa_config(
        &canon_sym,
        &args.tf,
        &args.htf,
        args.balance,
        args.risk,
        args.model,
        false,
    );
    let only_setup = parse_setup_type(args.setup.as_deref());

    let out = evaluate_live_pa_signal(
        &ltf_bars,
        &htf_bars,
        args.balance,
        &cfg,
        in_kz,
        has_news,
        only_setup,
    );
    let mut resp = (StatusCode::OK, Json(json!({ "success": true, "data": out }))).into_response();
    resp.headers_mut().insert(
        axum::http::header::CACHE_CONTROL,
        HeaderValue::from_static(if args.bypass {
            "no-store, no-cache, must-revalidate"
        } else {
            "private, max-age=15"
        }),
    );
    resp
}

async fn execute_backtest(state: &AppState, args: PaExecArgs) -> Response {
    let Some(canon_sym) = resolve_symbol(&args.symbol) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": format!("Invalid symbol: {}", args.symbol) })),
        )
            .into_response();
    };
    let count = args.bars_count.clamp(50, 1000);
    let (ltf_series, htf_opt) = match fetch_ltf_and_htf(
        state,
        &canon_sym,
        &args.tf,
        &args.htf,
        count,
        args.source,
        args.bypass,
    )
    .await
    {
        Ok(pair) => pair,
        Err(err) => {
            return (StatusCode::BAD_GATEWAY, Json(json!({ "error": err }))).into_response()
        }
    };

    let all_ltf = to_pa_bars(&ltf_series);
    let start_idx = all_ltf.len().saturating_sub(count);
    let ltf_bars = all_ltf[start_idx..].to_vec();
    let htf_bars = htf_opt.as_ref().map(to_pa_bars).unwrap_or_default();
    let news_ms = load_high_impact_news_ms(state, args.bypass).await;
    let cfg = build_pa_config(
        &canon_sym,
        &args.tf,
        &args.htf,
        args.balance,
        args.risk,
        args.model,
        false,
    );

    let result = tokio::task::spawn_blocking(move || {
        run_pa_backtest(&ltf_bars, &htf_bars, &cfg, &news_ms)
    })
    .await;

    match result {
        Ok(out) => {
            let mut resp =
                (StatusCode::OK, Json(json!({ "success": true, "data": out }))).into_response();
            resp.headers_mut().insert(
                axum::http::header::CACHE_CONTROL,
                HeaderValue::from_static(if args.bypass {
                    "no-store, no-cache, must-revalidate"
                } else {
                    "private, max-age=60"
                }),
            );
            resp
        }
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": format!("Backtest task failed: {err}") })),
        )
            .into_response(),
    }
}

pub async fn get_price_action_signal(
    State(state): State<Arc<AppState>>,
    Query(q): Query<PriceActionQuery>,
) -> Response {
    execute_signal(&state, q.into()).await
}

pub async fn post_price_action_signal(
    State(state): State<Arc<AppState>>,
    Json(body): Json<PriceActionPostBody>,
) -> Response {
    execute_signal(&state, body.into()).await
}

pub async fn get_price_action_backtest(
    State(state): State<Arc<AppState>>,
    Query(q): Query<PriceActionQuery>,
) -> Response {
    execute_backtest(&state, q.into()).await
}

pub async fn post_price_action_backtest(
    State(state): State<Arc<AppState>>,
    Json(body): Json<PriceActionPostBody>,
) -> Response {
    execute_backtest(&state, body.into()).await
}
