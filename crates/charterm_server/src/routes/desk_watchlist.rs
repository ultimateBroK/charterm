use crate::market::catalog::get_source_symbol_catalog;
use crate::market::instruments::{pair_info, resolve_symbol, DEFAULT_WATCHLIST, MAX_WATCHLIST};
use crate::market::schedule::normalize_timeframe;
use crate::market::series_fetcher::{
    default_lookback_days, fetch_forex_series_for_state, FetchSeriesParams,
};
use crate::routes::prefs::{load_saved_data_source, load_saved_watchlist_symbols};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{header, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tokio::sync::Semaphore;
use tokio::task::JoinSet;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WatchlistQuery {
    pub symbols: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    pub source: Option<String>,
    pub refresh: Option<String>,
    pub bypass_cache: Option<String>,
}

#[derive(Deserialize)]
pub struct SymbolsQuery {
    pub source: Option<String>,
    pub refresh: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskSnapshotRow {
    pub symbol: String,
    pub label: String,
    pub timeframe: String,
    pub last: f64,
    pub change_pct: f64,
    pub range_pct: f64,
    pub volatility_pct: f64,
    pub trend: String,
    pub decimals: u32,
    pub bars: usize,
    pub from: String,
    pub to: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cached: Option<bool>,
    pub spark: Vec<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WatchlistResponse {
    pub items: Vec<DeskSnapshotRow>,
    pub timeframe: String,
    pub fetched_at: String,
}

fn spark_from_closes(closes: &[f64], max_points: usize) -> Vec<f64> {
    if closes.is_empty() || closes.len() <= max_points {
        return closes.to_vec();
    }
    let step = closes.len() as f64 / max_points as f64;
    (0..max_points)
        .map(|i| {
            let idx = ((i as f64) * step).floor() as usize;
            closes[idx.min(closes.len() - 1)]
        })
        .collect()
}

fn parse_watchlist_symbols(raw: Option<&str>) -> Vec<String> {
    let Some(s) = raw.map(str::trim).filter(|s| !s.is_empty()) else {
        return DEFAULT_WATCHLIST.iter().map(|sym| sym.to_string()).collect();
    };
    let mut out = Vec::new();
    for part in s.split([',', ';', ' ']).map(str::trim).filter(|p| !p.is_empty()) {
        if let Some(sym) = resolve_symbol(part) {
            if !out.contains(&sym) {
                out.push(sym);
            }
        }
        if out.len() >= MAX_WATCHLIST {
            break;
        }
    }
    if out.is_empty() {
        DEFAULT_WATCHLIST.iter().map(|sym| sym.to_string()).collect()
    } else {
        out
    }
}

pub async fn get_desk_symbols(
    State(state): State<Arc<AppState>>,
    Query(q): Query<SymbolsQuery>,
) -> Response {
    let source = q
        .source
        .filter(|s| !s.trim().is_empty())
        .or_else(|| load_saved_data_source(&state))
        .unwrap_or_else(|| "gate".to_string());
    let force_refresh = matches!(q.refresh.as_deref(), Some("1") | Some("true"));
    if source.eq_ignore_ascii_case("exness") {
        let mut symbols = Vec::new();
        let mut counts = std::collections::HashMap::new();
        let mut is_fallback = false;
        if let Ok(client) = state.exness_ws.get_or_build_client() {
            if let Ok(list) = crate::exness::market::fetch_instruments(&client, true).await {
                for inst in list {
                    let canonical = crate::exness::symbol_map::canonical_from_exness(&inst);
                    let asset_class = if inst.starts_with("XAU") || inst.starts_with("XAG") || inst.starts_with("XPT") || inst.starts_with("XPD") {
                        "metal"
                    } else if inst.contains("BTC") || inst.contains("ETH") || inst.contains("SOL") || inst.contains("LTC") || inst.contains("XRP") || inst.contains("DOGE") {
                        "crypto"
                    } else if inst.contains("OIL") || inst.contains("GAS") || inst.contains("WTI") {
                        "commodity"
                    } else if matches!(inst.as_str(), "US30" | "USTEC" | "US500" | "DE30" | "AUS200" | "UK100" | "JP225" | "HK50" | "DXY" | "FR40" | "STOXX50") {
                        "index"
                    } else {
                        "forex"
                    };
                    *counts.entry(asset_class.to_string()).or_insert(0usize) += 1;
                    let decimals = if asset_class == "metal" { 3 } else if inst.contains("JPY") { 3 } else if asset_class == "crypto" || asset_class == "index" { 2 } else { 5 };
                    symbols.push(crate::market::catalog::SourceSymbolItem {
                        symbol: canonical.clone(),
                        provider_symbol: inst.clone(),
                        label: if canonical != inst { format!("{canonical} ({inst})") } else { inst },
                        asset_class: asset_class.to_string(),
                        decimals,
                        source: "exness".to_string(),
                        market_type: "cfd".to_string(),
                        has_live_ws: Some(true),
                        icon_url: None,
                    });
                }
            } else {
                is_fallback = true;
            }
        } else {
            is_fallback = true;
        }
        let resp_body = crate::market::catalog::SourceCatalogResponse {
            source: "exness".to_string(),
            total: symbols.len(),
            counts_by_class: counts,
            symbols,
            scanned_at: chrono::Utc::now().to_rfc3339(),
            cached: false,
            fallback: is_fallback.then_some(true),
        };
        return (StatusCode::OK, Json(resp_body)).into_response();
    }
    let catalog = get_source_symbol_catalog(&state, &source, force_refresh).await;
    let mut resp = (StatusCode::OK, Json(catalog)).into_response();
    resp.headers_mut().insert(
        axum::http::header::CACHE_CONTROL,
        HeaderValue::from_static(if force_refresh {
            "no-store, no-cache, must-revalidate"
        } else {
            "private, max-age=120"
        }),
    );
    resp
}

pub async fn get_desk_watchlist(
    State(state): State<Arc<AppState>>,
    Query(q): Query<WatchlistQuery>,
) -> Response {
    let symbols = if q.symbols.as_deref().map(str::trim).is_some_and(|s| !s.is_empty()) {
        parse_watchlist_symbols(q.symbols.as_deref())
    } else if let Some((saved, _)) = load_saved_watchlist_symbols(&state) {
        saved
    } else {
        parse_watchlist_symbols(None)
    };
    let tf = normalize_timeframe(q.timeframe.as_deref().unwrap_or("h1"));
    let bypass = matches!(q.refresh.as_deref(), Some("1") | Some("true"))
        || matches!(q.bypass_cache.as_deref(), Some("1") | Some("true"));
    let effective_source = q
        .source
        .clone()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| load_saved_data_source(&state));
    let lookback_days = default_lookback_days(&tf);
    let sem = Arc::new(Semaphore::new(4));
    let mut join_set = JoinSet::new();

    for (idx, sym) in symbols.iter().enumerate() {
        let state = state.clone();
        let sym = sym.clone();
        let tf = tf.clone();
        let source = effective_source.clone();
        let sem = sem.clone();
        join_set.spawn(async move {
            let _permit = sem.acquire().await.ok();
            let info = pair_info(&sym);
            let row = match fetch_forex_series_for_state(
                &state,
                FetchSeriesParams {
                    symbol: sym.clone(),
                    timeframe: tf.clone(),
                    lookback_days: Some(lookback_days),
                    limit: Some(120),
                    before_ts: None,
                    source,
                    bypass_cache: bypass,
                },
            )
            .await
            {
                Ok(series) => {
                    let closes: Vec<f64> = series.bars.iter().map(|b| b.close).collect();
                    DeskSnapshotRow {
                        symbol: series.symbol,
                        label: series.label,
                        timeframe: tf,
                        last: series.analysis.last,
                        change_pct: series.analysis.change_pct,
                        range_pct: series.analysis.range_pct,
                        volatility_pct: series.analysis.volatility_pct,
                        trend: series.analysis.trend,
                        decimals: info.decimals,
                        bars: series.analysis.bars,
                        from: series.from,
                        to: series.to,
                        cached: Some(series.cached),
                        spark: spark_from_closes(&closes, 36),
                        error: None,
                    }
                }
                Err(err) => DeskSnapshotRow {
                    symbol: sym,
                    label: info.label,
                    timeframe: tf,
                    last: 0.0,
                    change_pct: 0.0,
                    range_pct: 0.0,
                    volatility_pct: 0.0,
                    trend: "sideways".to_string(),
                    decimals: info.decimals,
                    bars: 0,
                    from: String::new(),
                    to: String::new(),
                    cached: None,
                    spark: Vec::new(),
                    error: Some(err),
                },
            };
            (idx, row)
        });
    }

    let mut ordered: Vec<Option<DeskSnapshotRow>> = vec![None; symbols.len()];
    while let Some(Ok((idx, row))) = join_set.join_next().await {
        ordered[idx] = Some(row);
    }
    let items: Vec<DeskSnapshotRow> = ordered.into_iter().flatten().collect();

    let mut resp = (
        StatusCode::OK,
        Json(WatchlistResponse {
            items,
            timeframe: tf,
            fetched_at: chrono::Utc::now().to_rfc3339(),
        }),
    )
        .into_response();
    resp.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-store, no-cache, must-revalidate, max-age=0"),
    );
    resp.headers_mut().insert(
        header::PRAGMA,
        HeaderValue::from_static("no-cache"),
    );
    resp
}
