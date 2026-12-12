use crate::market::cache::ttl_for_timeframe_ms;
use crate::market::instruments::resolve_symbol;
use crate::market::pa_config::{default_htf_for, default_swing_length, desk_analyze_lookback};
use crate::market::schedule::normalize_timeframe;
use crate::market::series_fetcher::{fetch_forex_series, FetchSeriesParams, ForexSeriesData};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use charterm_core::ict_smc::{
    analyze_ict_smc, IctBar, IctDrawOnLiquidity, IctFvgZone, IctLiquidityPool, IctNearestLevels,
    IctOrderBlockZone, IctPremiumDiscount, IctSmcOptions, IctSmcResult, IctStructureEvent,
    IctSwingPoint,
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::sync::Arc;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskSmcQuery {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub htf_timeframe: Option<String>,
    pub lookback_days: Option<i64>,
    pub source: Option<String>,
    pub refresh: Option<String>,
    pub bypass_cache: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LastStructureLite {
    #[serde(rename = "type")]
    pub kind: String,
    pub direction: String,
    pub level: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MtfSummary {
    pub htf_timeframe: String,
    pub htf_bias: String,
    pub ltf_bias: String,
    pub confluence: String,
    pub narrative: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub htf_last_structure: Option<LastStructureLite>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ltf_last_structure: Option<LastStructureLite>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub htf_zone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub htf_position: Option<f64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskSmcResponse {
    pub kind: &'static str,
    pub symbol: String,
    pub label: String,
    pub timeframe: String,
    pub from: String,
    pub to: String,
    pub last: f64,
    pub decimals: u32,
    pub swing_length: usize,
    pub bars: usize,
    pub swings: Vec<IctSwingPoint>,
    pub structure: Vec<IctStructureEvent>,
    pub fvg: Vec<IctFvgZone>,
    pub order_blocks: Vec<IctOrderBlockZone>,
    pub liquidity: Vec<IctLiquidityPool>,
    pub draw_on_liquidity: IctDrawOnLiquidity,
    pub premium_discount: Option<IctPremiumDiscount>,
    pub nearest_levels: IctNearestLevels,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mtf: Option<MtfSummary>,
    pub model_brief: String,
    pub fetched_at: String,
}

fn to_ict_bars(series: &ForexSeriesData) -> Vec<IctBar> {
    series
        .bars
        .iter()
        .map(|b| IctBar {
            timestamp: b.timestamp as f64,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: Some(b.volume),
        })
        .collect()
}

fn infer_bias(smc: &IctSmcResult) -> &'static str {
    if let Some(last) = smc.structure.first() {
        return match last.direction {
            "bull" => "bullish",
            "bear" => "bearish",
            _ => "neutral",
        };
    }
    if let Some(ref pd) = smc.premium_discount {
        if pd.zone == "discount" && pd.position < 0.4 {
            return "bullish";
        }
        if pd.zone == "premium" && pd.position > 0.6 {
            return "bearish";
        }
    }
    "neutral"
}

fn compute_mtf_summary(
    ltf: &IctSmcResult,
    htf: &IctSmcResult,
    htf_tf: &str,
    ltf_tf: &str,
) -> MtfSummary {
    let htf_bias = infer_bias(htf);
    let ltf_bias = infer_bias(ltf);
    let confluence = if htf_bias == "bullish" && ltf_bias == "bullish" {
        "aligned_bull"
    } else if htf_bias == "bearish" && ltf_bias == "bearish" {
        "aligned_bear"
    } else if htf_bias == "neutral" && ltf_bias == "neutral" {
        "neutral"
    } else {
        "mixed"
    };
    let htf_zone = htf.premium_discount.as_ref().map(|p| p.zone.to_string());
    let htf_position = htf.premium_discount.as_ref().map(|p| p.position);
    let narrative = format!(
        "HTF ({}) {} [{}] vs LTF ({}) {} -> {}",
        htf_tf.to_uppercase(),
        htf_bias,
        htf_zone.as_deref().unwrap_or("neutral"),
        ltf_tf.to_uppercase(),
        ltf_bias,
        confluence
    );
    MtfSummary {
        htf_timeframe: htf_tf.to_string(),
        htf_bias: htf_bias.to_string(),
        ltf_bias: ltf_bias.to_string(),
        confluence: confluence.to_string(),
        narrative,
        htf_last_structure: htf.structure.first().map(|s| LastStructureLite {
            kind: s.kind.to_string(),
            direction: s.direction.to_string(),
            level: s.level,
        }),
        ltf_last_structure: ltf.structure.first().map(|s| LastStructureLite {
            kind: s.kind.to_string(),
            direction: s.direction.to_string(),
            level: s.level,
        }),
        htf_zone,
        htf_position,
    }
}

pub async fn get_desk_smc(
    State(state): State<Arc<AppState>>,
    Query(q): Query<DeskSmcQuery>,
) -> Response {
    let raw_sym = q.symbol.as_deref().unwrap_or("XAUUSD");
    let Some(symbol) = resolve_symbol(raw_sym) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": format!("Invalid symbol: {raw_sym}") })),
        )
            .into_response();
    };
    let tf = normalize_timeframe(q.timeframe.as_deref().unwrap_or("h1"));
    let htf_tf = match q.htf_timeframe.as_deref().map(str::trim) {
        Some("") | Some("none") => None,
        Some(raw) => Some(normalize_timeframe(raw)),
        None => default_htf_for(&tf).map(str::to_string),
    };
    let lookback_days = q.lookback_days.unwrap_or_else(|| desk_analyze_lookback(&tf));
    let source = q.source.clone();
    let bypass = matches!(q.refresh.as_deref(), Some("1") | Some("true"))
        || matches!(q.bypass_cache.as_deref(), Some("1") | Some("true"));

    let cache_key = format!(
        "desk_smc:{}:{}:{}:{}:{}",
        symbol,
        tf,
        htf_tf.as_deref().unwrap_or("none"),
        lookback_days,
        source.as_deref().unwrap_or("default")
    );
    if !bypass {
        if let Some(hit) = state.forex_cache.get(&cache_key) {
            let mut resp = (StatusCode::OK, Json(hit)).into_response();
            resp.headers_mut().insert(
                axum::http::header::CACHE_CONTROL,
                HeaderValue::from_static("private, max-age=45"),
            );
            return resp;
        }
    }

    let need_htf = htf_tf.as_deref().is_some_and(|h| h != tf);
    let source_htf = source.clone();
    let htf_fut = async {
        if let Some(ref h) = htf_tf {
            if need_htf {
                let htf_lb = desk_analyze_lookback(h);
                return fetch_forex_series(
                    &state.forex_cache,
                    &state.candle_db,
                    &state.gate_rest,
                    FetchSeriesParams {
                        symbol: symbol.clone(),
                        timeframe: h.clone(),
                        lookback_days: Some(htf_lb),
                        limit: Some(500),
                        before_ts: None,
                        source: source_htf,
                        bypass_cache: bypass,
                    },
                )
                .await
                .ok();
            }
        }
        None
    };

    let ltf_fut = fetch_forex_series(
        &state.forex_cache,
        &state.candle_db,
        &state.gate_rest,
        FetchSeriesParams {
            symbol: symbol.clone(),
            timeframe: tf.clone(),
            lookback_days: Some(lookback_days),
            limit: Some(1000),
            before_ts: None,
            source,
            bypass_cache: bypass,
        },
    );

    let (ltf_res, htf_opt) = tokio::join!(ltf_fut, htf_fut);
    let series = match ltf_res {
        Ok(s) => s,
        Err(err) => {
            return (StatusCode::BAD_GATEWAY, Json(json!({ "error": err }))).into_response();
        }
    };

    let swing_len = default_swing_length(&tf);
    let ict_bars = to_ict_bars(&series);
    let smc = analyze_ict_smc(
        &ict_bars,
        &IctSmcOptions {
            swing_length: swing_len,
            decimals: series.decimals,
            ..IctSmcOptions::default()
        },
    );

    let mtf = htf_opt.and_then(|hs| {
        let h_name = htf_tf.as_deref()?;
        let h_bars = to_ict_bars(&hs);
        let h_smc = analyze_ict_smc(
            &h_bars,
            &IctSmcOptions {
                swing_length: default_swing_length(h_name),
                decimals: series.decimals,
                ..IctSmcOptions::default()
            },
        );
        Some(compute_mtf_summary(&smc, &h_smc, h_name, &tf))
    });

    let active_fvg = smc.fvg.iter().filter(|f| !f.mitigated).count();
    let active_obs = smc
        .order_blocks
        .iter()
        .filter(|o| o.status == "active")
        .count();
    let zone = smc
        .premium_discount
        .as_ref()
        .map(|p| p.zone)
        .unwrap_or("equilibrium");
    let mut model_brief = format!(
        "{} {} last={} | zone={} | struct={} | fvg_active={} | ob_active={}",
        series.symbol,
        series.timeframe.to_uppercase(),
        series.analysis.last,
        zone,
        smc.structure.len(),
        active_fvg,
        active_obs
    );
    if let Some(ref m) = mtf {
        model_brief = format!("{model_brief} || MTF: {}", m.narrative);
    }

    let body = DeskSmcResponse {
        kind: "forex_smc",
        symbol: series.symbol,
        label: series.label,
        timeframe: series.timeframe,
        from: series.from,
        to: series.to,
        last: series.analysis.last,
        decimals: series.decimals,
        swing_length: smc.swing_length,
        bars: smc.bars,
        swings: smc.swings,
        structure: smc.structure,
        fvg: smc.fvg,
        order_blocks: smc.order_blocks,
        liquidity: smc.liquidity,
        draw_on_liquidity: smc.draw_on_liquidity,
        premium_discount: smc.premium_discount,
        nearest_levels: smc.nearest_levels,
        mtf,
        model_brief,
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
        HeaderValue::from_static(if bypass {
            "no-store, no-cache, must-revalidate"
        } else {
            "private, max-age=45"
        }),
    );
    resp
}
