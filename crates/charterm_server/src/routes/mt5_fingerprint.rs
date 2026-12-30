use crate::db::candle_db::{
    CandleBar, CandleQueryStatus, HistoricalCandleSource, QueryCandlesFilter,
};
use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::mt5::counterfactual::{
    default_eet_offset_hours, normalize_mt5_symbol, parse_trade_date_ms,
};
use crate::mt5::types::{Mt5HistoryTrade, Mt5Position};
use crate::state::AppState;
use axum::body::Bytes;
use axum::extract::{Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use charterm_core::market_structure::IctBar;
use charterm_core::strategy_fingerprint::{
    analyze_strategy_fingerprint, FingerprintInputPayload, FingerprintPositionInput,
    FingerprintTradeInput,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;

const MAX_FINGERPRINT_TRADES: usize = 500;
const MAX_FINGERPRINT_POSITIONS: usize = 100;

#[derive(Debug, Deserialize, Default)]
pub struct FingerprintQuery {
    pub symbol: Option<String>,
    pub source: Option<String>,
    pub provider: Option<String>,
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct FingerprintPostBody {
    pub symbol: Option<String>,
    pub source: Option<String>,
    pub provider: Option<String>,
    pub server_offset_hours: Option<f64>,
    pub account: Option<Value>,
    pub trades: Option<Vec<Mt5HistoryTrade>>,
    pub positions: Option<Vec<Mt5Position>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SymbolCount {
    symbol: String,
    count: usize,
}

fn to_ict_bars(bars: &[CandleBar]) -> Vec<IctBar> {
    bars.iter()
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

fn normalize_provider(raw: Option<&str>) -> Option<&'static str> {
    match raw.map(|s| s.trim().to_ascii_lowercase()).as_deref() {
        None | Some("") => None,
        Some("mt5") => Some("mt5"),
        Some("propr") => Some("propr"),
        Some("demo") | Some("gate") | Some("gate-demo") => Some("demo"),
        _ => None,
    }
}

fn resolve_candle_source(
    explicit_source: Option<&str>,
    provider: &str,
) -> Result<HistoricalCandleSource, Response> {
    match explicit_source {
        Some(raw) if !raw.trim().is_empty() => HistoricalCandleSource::parse_strict(raw)
            .ok_or_else(|| {
                api_error(
                    StatusCode::BAD_REQUEST,
                    "INVALID_SOURCE",
                    "Invalid candle source; expected gate, propr, or mt5",
                )
            }),
        _ => Ok(if provider == "propr" {
            HistoricalCandleSource::Propr
        } else {
            HistoricalCandleSource::Gate
        }),
    }
}

async fn run_fingerprint_analysis(
    state: Arc<AppState>,
    history: Vec<Mt5HistoryTrade>,
    positions: Vec<Mt5Position>,
    offset_opt: Option<f64>,
    requested_symbol: Option<&str>,
    candle_source: HistoricalCandleSource,
    provider: &str,
    source_label: &str,
    account_json: Value,
) -> Response {
    let history_len = history.len().min(MAX_FINGERPRINT_TRADES);
    let history: Vec<Mt5HistoryTrade> = history.into_iter().take(history_len).collect();
    let positions: Vec<Mt5Position> = positions.into_iter().take(MAX_FINGERPRINT_POSITIONS).collect();
    let total_history_count = history.len();

    let requested = requested_symbol
        .map(normalize_mt5_symbol)
        .filter(|s| !s.is_empty());

    let mut counts: HashMap<String, usize> = HashMap::new();
    for h in &history {
        let s = normalize_mt5_symbol(&h.symbol);
        if !s.is_empty() {
            *counts.entry(s).or_insert(0) += 1;
        }
    }
    for p in &positions {
        let s = normalize_mt5_symbol(&p.symbol);
        if !s.is_empty() {
            counts.entry(s).or_insert(0);
        }
    }

    let mut available_symbols: Vec<SymbolCount> = counts
        .iter()
        .map(|(symbol, &count)| SymbolCount {
            symbol: symbol.clone(),
            count,
        })
        .collect();
    available_symbols.sort_by(|a, b| b.count.cmp(&a.count).then_with(|| a.symbol.cmp(&b.symbol)));

    let target_symbol = requested.unwrap_or_else(|| {
        if let Some(top) = available_symbols.first() {
            top.symbol.clone()
        } else {
            "XAUUSD".into()
        }
    });

    let dominant_symbol_count = counts.get(&target_symbol).copied().unwrap_or(0);
    let now_ms = chrono::Utc::now().timestamp_millis() + 60_000;
    let effective_offset_opt = offset_opt
        .filter(|v| v.is_finite())
        .or_else(|| (provider == "propr" || provider == "demo").then_some(0.0));
    let offset = effective_offset_opt.unwrap_or_else(|| default_eet_offset_hours(now_ms));

    let mut trade_inputs: Vec<FingerprintTradeInput> = history
        .into_iter()
        .filter(|h| normalize_mt5_symbol(&h.symbol) == target_symbol)
        .map(|h| {
            let open_ms = h
                .open_time
                .as_deref()
                .map(|s| parse_trade_date_ms(s, effective_offset_opt))
                .filter(|&v| v > 0)
                .unwrap_or(0) as f64;
            let close_ms = parse_trade_date_ms(&h.close_time, effective_offset_opt) as f64;
            let duration_min = if open_ms > 0.0 && close_ms > open_ms {
                ((close_ms - open_ms) / 60_000.0).max(1.0)
            } else {
                1.0
            };
            FingerprintTradeInput {
                ticket: h.ticket,
                symbol: target_symbol.clone(),
                trade_type: h.side.to_ascii_uppercase(),
                volume: h.volume,
                open_price: h.open_price,
                close_price: h.close_price,
                sl: h.sl.unwrap_or(0.0),
                tp: h.tp.unwrap_or(0.0),
                open_time_utc_ms: open_ms,
                close_time_utc_ms: close_ms,
                net_pnl: h.profit + h.swap + h.commission,
                duration_min,
            }
        })
        .collect();

    trade_inputs.sort_by(|a, b| {
        a.open_time_utc_ms
            .total_cmp(&b.open_time_utc_ms)
            .then_with(|| a.close_time_utc_ms.total_cmp(&b.close_time_utc_ms))
    });

    let pos_inputs: Vec<FingerprintPositionInput> = positions
        .into_iter()
        .filter(|p| normalize_mt5_symbol(&p.symbol) == target_symbol)
        .map(|p| {
            let open_ms = parse_trade_date_ms(&p.open_time, effective_offset_opt) as f64;
            FingerprintPositionInput {
                ticket: p.ticket,
                symbol: target_symbol.clone(),
                trade_type: p.side.to_ascii_uppercase(),
                volume: p.volume,
                open_price: p.open_price,
                current_price: p.current_price,
                sl: p.sl,
                tp: p.tp,
                open_time_utc_ms: open_ms,
                floating_profit: p.profit + p.swap + p.commission,
            }
        })
        .collect();

    let payload = FingerprintInputPayload {
        dominant_symbol: target_symbol.clone(),
        total_history_count,
        dominant_symbol_count,
        broker_offset_hours: offset,
        history: trade_inputs,
        positions: pos_inputs,
    };

    let st = Arc::clone(&state);
    let (report, data_status) = match tokio::task::spawn_blocking(move || {
        let mut any_ok = false;
        let mut load_tf = |tf: &str, lim: usize| -> Vec<IctBar> {
            match st.candle_db.query_candles_strict_source(
                &QueryCandlesFilter {
                    symbol: &target_symbol,
                    timeframe: tf,
                    from_ts: None,
                    to_ts: Some(now_ms),
                    before_ts: None,
                    limit: Some(lim),
                    now_ms,
                },
                candle_source,
                1,
            ) {
                Ok(res) => {
                    if res.status == CandleQueryStatus::Ok {
                        any_ok = true;
                    }
                    to_ict_bars(&res.bars)
                }
                Err(_) => Vec::new(),
            }
        };
        let m1 = load_tf("m1", 35_000);
        let m5 = load_tf("m5", 15_000);
        let m15 = load_tf("m15", 8_000);
        let h1 = load_tf("h1", 5_000);
        let h4 = load_tf("h4", 2_500);
        let d1 = load_tf("d1", 400);
        let status = if any_ok {
            CandleQueryStatus::Ok
        } else {
            CandleQueryStatus::InsufficientData
        };
        (
            analyze_strategy_fingerprint(&payload, &m1, &m5, &m15, &h1, &h4, &d1),
            status,
        )
    })
    .await
    {
        Ok(r) => r,
        Err(e) => {
            return api_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "FINGERPRINT_FAILED",
                &e.to_string(),
            )
        }
    };

    Json(json!({
        "success": true,
        "provider": provider,
        "source": source_label,
        "dataSource": candle_source.as_str(),
        "dataStatus": data_status,
        "availableSymbols": available_symbols,
        "account": account_json,
        "report": report,
    }))
    .into_response()
}

pub async fn get_mt5_strategy_fingerprint(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<FingerprintQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để xem strategy fingerprint.",
        ));
    }
    let provider = normalize_provider(q.provider.as_deref()).unwrap_or("mt5");
    let candle_source = match resolve_candle_source(q.source.as_deref(), provider) {
        Ok(src) => src,
        Err(resp) => return resp,
    };

    let snap = state.mt5_worker.latest_snapshot();
    let source_label = if snap.connected {
        if snap.endpoint == "webhook" {
            "webhook"
        } else {
            "mcp"
        }
    } else {
        "offline"
    };
    let account_json = serde_json::to_value(&snap.account).unwrap_or(Value::Null);

    run_fingerprint_analysis(
        state,
        snap.history,
        snap.positions,
        snap.server_offset_hours,
        q.symbol.as_deref(),
        candle_source,
        provider,
        source_label,
        account_json,
    )
    .await
}

pub async fn post_mt5_strategy_fingerprint(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<FingerprintQuery>,
    raw_body: Bytes,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để xem strategy fingerprint.",
        ));
    }
    let body: FingerprintPostBody = if raw_body.is_empty() {
        FingerprintPostBody::default()
    } else {
        match serde_json::from_slice(&raw_body) {
            Ok(parsed) => parsed,
            Err(e) => {
                return api_error(
                    StatusCode::BAD_REQUEST,
                    "INVALID_JSON",
                    &format!("Invalid JSON body: {e}"),
                );
            }
        }
    };

    let raw_provider = body.provider.as_deref().or(q.provider.as_deref());
    let provider = if raw_provider.is_some_and(|s| !s.trim().is_empty()) {
        match normalize_provider(raw_provider) {
            Some(p) => p,
            None => {
                return api_error(
                    StatusCode::BAD_REQUEST,
                    "INVALID_PROVIDER",
                    "Invalid provider; expected mt5, propr, or demo",
                );
            }
        }
    } else {
        "mt5"
    };

    let explicit_source = body.source.as_deref().or(q.source.as_deref());
    let candle_source = match resolve_candle_source(explicit_source, provider) {
        Ok(src) => src,
        Err(resp) => return resp,
    };

    let requested_symbol = body.symbol.as_deref().or(q.symbol.as_deref());

    let (history, positions, offset_opt, source_label, account_json) =
        if let Some(trades) = body.trades {
            let pos = body.positions.unwrap_or_default();
            let account_json = body.account.unwrap_or(Value::Null);
            (
                trades,
                pos,
                body.server_offset_hours,
                provider,
                account_json,
            )
        } else if provider == "mt5" {
            let snap = state.mt5_worker.latest_snapshot();
            let src_label = if snap.connected {
                if snap.endpoint == "webhook" {
                    "webhook"
                } else {
                    "mcp"
                }
            } else {
                "offline"
            };
            let account_json = body
                .account
                .unwrap_or_else(|| serde_json::to_value(&snap.account).unwrap_or(Value::Null));
            let offset_opt = body
                .server_offset_hours
                .filter(|v| v.is_finite())
                .or(snap.server_offset_hours);
            (
                snap.history,
                body.positions.unwrap_or(snap.positions),
                offset_opt,
                src_label,
                account_json,
            )
        } else {
            (
                Vec::new(),
                body.positions.unwrap_or_default(),
                body.server_offset_hours,
                provider,
                body.account.unwrap_or(Value::Null),
            )
        };

    run_fingerprint_analysis(
        state,
        history,
        positions,
        offset_opt,
        requested_symbol,
        candle_source,
        provider,
        source_label,
        account_json,
    )
    .await
}
