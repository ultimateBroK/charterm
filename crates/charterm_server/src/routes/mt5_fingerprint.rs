use crate::db::candle_db::{CandleBar, CandleQueryStatus, HistoricalCandleSource, QueryCandlesFilter};
use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::mt5::counterfactual::{default_eet_offset_hours, normalize_mt5_symbol, parse_trade_date_ms};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use charterm_core::ict_smc::IctBar;
use charterm_core::strategy_fingerprint::{
    analyze_strategy_fingerprint, FingerprintInputPayload, FingerprintPositionInput,
    FingerprintTradeInput,
};
use serde::Deserialize;
use serde_json::json;
use std::collections::HashMap;
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct FingerprintQuery {
    pub symbol: Option<String>,
    pub source: Option<String>,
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

pub async fn get_mt5_strategy_fingerprint(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Query(q): Query<FingerprintQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để xem strategy fingerprint MT5.",
        ));
    }
    let candle_source = match q.source.as_deref() {
        Some(raw) if !raw.trim().is_empty() => match HistoricalCandleSource::parse_strict(raw) {
            Some(src) => src,
            None => {
                return api_error(
                    StatusCode::BAD_REQUEST,
                    "INVALID_SOURCE",
                    "Invalid candle source; expected gate, propr, or mt5",
                );
            }
        },
        _ => HistoricalCandleSource::Gate,
    };
    let snap = state.mt5_worker.latest_snapshot();
    let history = snap.history;
    let positions = snap.positions;
    let total_history_count = history.len();

    let requested = q
        .symbol
        .as_deref()
        .map(normalize_mt5_symbol)
        .filter(|s| !s.is_empty());

    let mut counts: HashMap<String, usize> = HashMap::new();
    for h in &history {
        let s = normalize_mt5_symbol(&h.symbol);
        if !s.is_empty() {
            *counts.entry(s).or_insert(0) += 1;
        }
    }

    let target_symbol = requested.unwrap_or_else(|| {
        if let Some((sym, _)) = counts.iter().max_by_key(|(_, &c)| c) {
            sym.clone()
        } else if let Some(pos) = positions.first() {
            let s = normalize_mt5_symbol(&pos.symbol);
            if s.is_empty() {
                "XAUUSD".into()
            } else {
                s
            }
        } else {
            "XAUUSD".into()
        }
    });

    let dominant_symbol_count = counts.get(&target_symbol).copied().unwrap_or(0);
    let now_ms = chrono::Utc::now().timestamp_millis() + 60_000;
    let offset_opt = snap.server_offset_hours;
    let offset = offset_opt.unwrap_or_else(|| default_eet_offset_hours(now_ms));

    let mut trade_inputs: Vec<FingerprintTradeInput> = history
        .into_iter()
        .filter(|h| normalize_mt5_symbol(&h.symbol) == target_symbol)
        .map(|h| {
            let open_ms = h
                .open_time
                .as_deref()
                .map(|s| parse_trade_date_ms(s, offset_opt))
                .filter(|&v| v > 0)
                .unwrap_or(0) as f64;
            let close_ms = parse_trade_date_ms(&h.close_time, offset_opt) as f64;
            let duration_min = if open_ms > 0.0 && close_ms > open_ms {
                ((close_ms - open_ms) / 60_000.0).max(1.0)
            } else {
                1.0
            };
            FingerprintTradeInput {
                ticket: h.ticket,
                symbol: target_symbol.clone(),
                trade_type: h.side,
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
            let open_ms = parse_trade_date_ms(&p.open_time, offset_opt) as f64;
            FingerprintPositionInput {
                ticket: p.ticket,
                symbol: target_symbol.clone(),
                trade_type: p.side,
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

    let source = if snap.connected {
        if snap.endpoint == "webhook" {
            "webhook"
        } else {
            "mcp"
        }
    } else {
        "offline"
    };

    Json(json!({
        "success": true,
        "source": source,
        "dataSource": candle_source.as_str(),
        "dataStatus": data_status,
        "account": snap.account,
        "report": report,
    }))
    .into_response()
}
