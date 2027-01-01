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

const EXNESS_CATALOG_CACHE_KEY: &str = "catalog:v3:exness";
const EXNESS_CATALOG_TTL_MS: i64 = 15 * 60_000;

fn exness_asset_rank(ac: &str) -> usize {
    match ac {
        "metal" => 0,
        "forex" => 1,
        "index" => 2,
        "commodity" => 3,
        "equity" => 4,
        "crypto" => 5,
        _ => 99,
    }
}

fn exness_featured_rank(canonical: &str, inst: &str) -> u32 {
    match inst {
        "XAUUSD" | "EURUSD" | "USTEC" | "USOIL" | "BTCUSD" => 1,
        "XAUUSD247" | "GBPUSD" | "US500" | "UKOIL" | "ETHUSD" => 2,
        "XAGUSD" | "USDJPY" | "US30" | "XNGUSD" | "BTCUSDT" => 3,
        "XPTUSD" | "USDCHF" | "DE30" | "BTCXAU" => 4,
        "XPDUSD" | "AUDUSD" | "UK100" | "BTCXAG" => 5,
        "XCUUSD" | "USDCAD" | "JP225" | "ETHBTC" => 6,
        "XALUSD" | "NZDUSD" | "HK50" => 7,
        "EURJPY" | "DXY" => 8,
        "GBPJPY" | "AUS200" => 9,
        "EURGBP" | "FR40" => 10,
        "STOXX50" => 11,
        "USTEC_x100" => 12,
        "US500_x100" => 13,
        "US30_x10" => 14,
        _ => match canonical {
            "XAUUSD" => 1,
            _ => 9999,
        },
    }
}

/// Classifies an Exness instrument using verified live `/conditions` categories & `point_digits`.
fn classify_exness_instrument(inst: &str) -> (&'static str, u32, String) {
    let upper = inst.trim().to_ascii_uppercase();
    let (ac, digits, label): (&'static str, u32, Option<&'static str>) = match upper.as_str() {
        // Metals (precious & industrial)
        "XAUUSD" => ("metal", 3, Some("Gold vs US Dollar")),
        "XAUUSD247" => ("metal", 3, Some("Gold vs US Dollar 24/7")),
        "XAUEUR" => ("metal", 3, Some("Gold vs Euro")),
        "XAUAUD" => ("metal", 3, Some("Gold vs Australian Dollar")),
        "XAUGBP" => ("metal", 3, Some("Gold vs Great Britain Pound")),
        "XAGUSD" => ("metal", 3, Some("Silver vs US Dollar")),
        "XAGEUR" => ("metal", 3, Some("Silver vs Euro")),
        "XAGAUD" => ("metal", 3, Some("Silver vs Australian Dollar")),
        "XAGGBP" => ("metal", 3, Some("Silver vs Great Britain Pound")),
        "XAGJPY" => ("metal", 2, Some("Silver vs Japanese Yen")),
        "XPTUSD" => ("metal", 2, Some("Platinum")),
        "XPDUSD" => ("metal", 2, Some("Palladium")),
        "XALUSD" => ("metal", 2, Some("Aluminum vs US Dollar")),
        "XCUUSD" => ("metal", 2, Some("Copper vs US Dollar")),
        "XNIUSD" => ("metal", 2, Some("Nickel vs US Dollar")),
        "XPBUSD" => ("metal", 2, Some("Lead vs US Dollar")),
        "XZNUSD" => ("metal", 2, Some("Zinc vs US Dollar")),
        // Energies / Commodities
        "USOIL" => ("commodity", 3, Some("Crude Oil (WTI)")),
        "UKOIL" => ("commodity", 3, Some("Crude Oil Brent")),
        "XNGUSD" => ("commodity", 4, Some("Natural Gas vs US Dollar")),
        // Indices (incl. leveraged x10 / x100 contracts)
        "US30" => ("index", 1, Some("US Wall Street 30 Index")),
        "US30_X10" => ("index", 1, Some("US Wall Street 30 Index (x10)")),
        "US500" => ("index", 2, Some("US SPX 500 Index")),
        "US500_X100" => ("index", 2, Some("US SPX 500 Index (x100)")),
        "USTEC" => ("index", 2, Some("US Tech 100 Index")),
        "USTEC_X100" => ("index", 2, Some("US Tech 100 Index (x100)")),
        "DE30" => ("index", 1, Some("Germany 30 Index")),
        "AUS200" => ("index", 2, Some("Australia S&P ASX 200 Index")),
        "UK100" => ("index", 2, Some("UK 100 Index")),
        "JP225" => ("index", 1, Some("Japan 225 Index")),
        "HK50" => ("index", 1, Some("Hong Kong 50 Index")),
        "FR40" => ("index", 2, Some("France 40 Index")),
        "STOXX50" => ("index", 2, Some("EU Stocks 50 Index")),
        "DXY" => ("index", 3, Some("US Dollar Index")),
        // Crypto
        "BTCUSD" => ("crypto", 2, Some("Bitcoin vs US Dollar")),
        "BTCUSDT" => ("crypto", 2, Some("Bitcoin vs US Dollar Tether")),
        "BTCJPY" => ("crypto", 0, Some("Bitcoin vs Japanese Yen")),
        "BTCTHB" => ("crypto", 0, Some("Bitcoin vs Thai Baht")),
        "BTCZAR" => ("crypto", 0, Some("Bitcoin vs South African Rand")),
        "BTCXAG" => ("crypto", 3, Some("Bitcoin vs Silver")),
        "BTCXAU" => ("crypto", 5, Some("Bitcoin vs Gold")),
        "ETHUSD" => ("crypto", 2, Some("Ethereum vs US Dollar")),
        "ETHBTC" => ("crypto", 6, Some("Ethereum vs Bitcoin")),
        _ if upper.starts_with("XAU") || upper.starts_with("XAG") => ("metal", 3, None),
        _ if upper.starts_with("XPT")
            || upper.starts_with("XPD")
            || upper.starts_with("XAL")
            || upper.starts_with("XCU")
            || upper.starts_with("XNI")
            || upper.starts_with("XPB")
            || upper.starts_with("XZN") =>
        {
            ("metal", 2, None)
        }
        _ if upper.contains("OIL") || upper.starts_with("XNG") || upper.contains("GAS") => {
            ("commodity", 3, None)
        }
        _ if upper.starts_with("BTC")
            || upper.starts_with("ETH")
            || upper.starts_with("SOL")
            || upper.starts_with("LTC")
            || upper.starts_with("XRP")
            || upper.starts_with("BCH")
            || upper.starts_with("DOGE") =>
        {
            ("crypto", 2, None)
        }
        _ if upper.ends_with("JPY") => ("forex", 3, None),
        _ => ("forex", 5, None),
    };
    let resolved_label = match label {
        Some(text) => text.to_string(),
        None if upper.len() == 6 && upper.chars().all(|c| c.is_ascii_alphabetic()) => {
            format!("{} / {}", &upper[..3], &upper[3..])
        }
        None => inst.to_string(),
    };
    (ac, digits, resolved_label)
}

fn build_exness_catalog_response(list: Vec<String>) -> crate::market::catalog::SourceCatalogResponse {
    let mut counts: std::collections::HashMap<String, usize> = [
        ("metal", 0),
        ("forex", 0),
        ("index", 0),
        ("commodity", 0),
        ("equity", 0),
        ("crypto", 0),
    ]
    .into_iter()
    .map(|(k, v)| (k.to_string(), v))
    .collect();
    let mut symbols = Vec::with_capacity(list.len());
    for inst in list {
        let canonical = crate::exness::symbol_map::canonical_from_exness(&inst);
        let (asset_class, decimals, label) = classify_exness_instrument(&inst);
        *counts.entry(asset_class.to_string()).or_insert(0usize) += 1;
        symbols.push(crate::market::catalog::SourceSymbolItem {
            symbol: canonical,
            provider_symbol: inst,
            label,
            asset_class: asset_class.to_string(),
            decimals,
            source: "exness".to_string(),
            market_type: "cfd".to_string(),
            has_live_ws: Some(true),
            icon_url: None,
        });
    }
    symbols.sort_by(|a, b| {
        exness_asset_rank(&a.asset_class)
            .cmp(&exness_asset_rank(&b.asset_class))
            .then_with(|| {
                exness_featured_rank(&a.symbol, &a.provider_symbol)
                    .cmp(&exness_featured_rank(&b.symbol, &b.provider_symbol))
            })
            .then_with(|| a.provider_symbol.cmp(&b.provider_symbol))
    });
    crate::market::catalog::SourceCatalogResponse {
        source: "exness".to_string(),
        total: symbols.len(),
        counts_by_class: counts,
        symbols,
        scanned_at: chrono::Utc::now().to_rfc3339(),
        cached: false,
        fallback: None,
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
        if !force_refresh {
            if let Some(hit) = state.forex_cache.get(EXNESS_CATALOG_CACHE_KEY) {
                if let Ok(mut parsed) =
                    serde_json::from_value::<crate::market::catalog::SourceCatalogResponse>(hit)
                {
                    parsed.cached = true;
                    return (StatusCode::OK, Json(parsed)).into_response();
                }
            }
        }
        let resp_body = match state.exness_ws.get_or_build_client() {
            Ok(client) => match crate::exness::market::fetch_instruments(&client, true).await {
                Ok(list) => {
                    let body = build_exness_catalog_response(list);
                    if let Ok(val) = serde_json::to_value(&body) {
                        state
                            .forex_cache
                            .set(EXNESS_CATALOG_CACHE_KEY.to_string(), val, EXNESS_CATALOG_TTL_MS);
                    }
                    body
                }
                Err(_) => {
                    let mut fallback = build_exness_catalog_response(Vec::new());
                    fallback.fallback = Some(true);
                    fallback
                }
            },
            Err(_) => {
                let mut fallback = build_exness_catalog_response(Vec::new());
                fallback.fallback = Some(true);
                fallback
            }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_exness_metals_energies_indices_and_crypto_accurately() {
        let input = vec![
            "EURUSD",
            "XAUUSD",
            "XAUUSD247",
            "XALUSD",
            "XCUUSD",
            "XNIUSD",
            "XPBUSD",
            "XZNUSD",
            "USOIL",
            "UKOIL",
            "XNGUSD",
            "US30_x10",
            "US500_x100",
            "USTEC_x100",
            "DXY",
            "FR40",
            "STOXX50",
            "BTCJPY",
            "BTCXAG",
            "BTCXAU",
            "ETHBTC",
        ]
        .into_iter()
        .map(String::from)
        .collect();

        let catalog = build_exness_catalog_response(input);
        let find = |inst: &str| {
            catalog
                .symbols
                .iter()
                .find(|s| s.provider_symbol == inst)
                .unwrap_or_else(|| panic!("missing {inst}"))
        };

        assert_eq!(catalog.total, 21);
        assert_eq!(catalog.counts_by_class.get("metal"), Some(&7));
        assert_eq!(catalog.counts_by_class.get("commodity"), Some(&3));
        assert_eq!(catalog.counts_by_class.get("index"), Some(&6));
        assert_eq!(catalog.counts_by_class.get("crypto"), Some(&4));
        assert_eq!(catalog.counts_by_class.get("forex"), Some(&1));

        assert_eq!(catalog.symbols[0].provider_symbol, "XAUUSD");
        assert_eq!(find("XAUUSD247").asset_class, "metal");
        assert_eq!(find("XCUUSD").decimals, 2);
        assert_eq!(find("XZNUSD").asset_class, "metal");
        assert_eq!(find("XNGUSD").asset_class, "commodity");
        assert_eq!(find("XNGUSD").decimals, 4);
        assert_eq!(find("USOIL").decimals, 3);
        assert_eq!(find("US30_x10").asset_class, "index");
        assert_eq!(find("US30_x10").symbol, "US30_x10");
        assert_eq!(find("US500_x100").asset_class, "index");
        assert_eq!(find("USTEC_x100").asset_class, "index");
        assert_eq!(find("DXY").decimals, 3);
        assert_eq!(find("BTCJPY").decimals, 0);
        assert_eq!(find("BTCXAG").decimals, 3);
        assert_eq!(find("BTCXAU").decimals, 5);
        assert_eq!(find("ETHBTC").decimals, 6);
        assert_eq!(find("EURUSD").label, "EUR / USD");
    }
}
