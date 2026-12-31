use crate::http::guard::api_error;
use crate::market::{gate_client::parse_json_f64, schedule::to_unix_millis};
use crate::state::AppState;
use axum::{
    extract::{Query, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::Arc;

#[derive(Deserialize)]
pub struct MarketQuery {
    #[serde(default)]
    symbol: String,
    catalog: Option<bool>,
    tf: Option<String>,
}

// Public data only. Neither the terminal's selected feed nor broker credentials apply here.
pub async fn market(State(state): State<Arc<AppState>>, Query(q): Query<MarketQuery>) -> Response {
    let symbol = q.symbol.as_str();
    if q.catalog == Some(true) {
        let items = crate::demo::catalog(&state).await;
        return Json(json!({"symbols":items.as_ref()})).into_response();
    }
    if crate::demo::instrument(&state, symbol).await.is_none() {
        return api_error(
            StatusCode::BAD_REQUEST,
            "BAD_SYMBOL",
            "Unsupported instrument",
        );
    }
    let payload = if let Some(tf) = q.tf {
        if !matches!(tf.as_str(), "m1" | "m5" | "m15" | "h1" | "h4" | "d1") {
            return api_error(StatusCode::BAD_REQUEST, "BAD_TF", "Unsupported timeframe");
        }
        state
            .gate_rest
            .fetch_tradfi_klines(symbol, symbol, &tf, None, None, 200)
            .await
            .ok()
            .filter(|rows| !rows.is_empty())
            .map(|rows| json!({"source":"gate","symbol":symbol,"tf":tf,"candles":rows}))
    } else {
        state
            .gate_rest
            .fetch_tradfi_ticker(symbol)
            .await
            .ok()
            .and_then(|ticker| quote(symbol, &ticker))
    };
    match payload {
        Some(data) => ([(header::CACHE_CONTROL, "no-store")], Json(data)).into_response(),
        None => api_error(
            StatusCode::BAD_GATEWAY,
            "GATE_MARKET",
            "Gate market data unavailable",
        ),
    }
}

pub(crate) fn quote(symbol: &str, ticker: &Value) -> Option<Value> {
    let data = &ticker["data"];
    let bid = parse_json_f64(&data["bid_price"])?;
    let ask = parse_json_f64(&data["ask_price"])?;
    let timestamp = to_unix_millis(ticker["timestamp"].as_i64()?.max(0));
    if timestamp == 0 || !bid.is_finite() || !ask.is_finite() || bid <= 0.0 || ask < bid {
        return None;
    }
    // Gate can send last_update_ts=0. Never advance a known older quote to response time.
    let time = |key: &str| data[key].as_i64().filter(|v| *v > 0).map(to_unix_millis);
    Some(json!({
        "source":"gate", "symbol":symbol, "bid":bid, "ask":ask,
        "at":time("last_update_ts").map_or(timestamp, |at| at.min(timestamp)),
        "open":data["status"] == "open", "closesAt":time("close_time"),
        "reopens":time("next_open_time"),
        "mode":data["trade_mode"], "change":parse_json_f64(&data["price_change"])
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn gate_requires_two_sides_and_preserves_tick_age() {
        let mut ticker = json!({"timestamp":1798397641632_i64,"data":{
            "bid_price":"3636.69","ask_price":"3636.78","status":"closed","last_update_ts":0,
            "next_open_time":1799017260
        }});
        let q = quote("XAUUSD", &ticker).unwrap();
        assert_eq!(q["open"], false);
        assert_eq!(q["at"], ticker["timestamp"]);
        assert_eq!(q["reopens"], 1799017260000_i64);
        ticker["data"]["last_update_ts"] = json!(1798397600);
        assert_eq!(quote("XAUUSD", &ticker).unwrap()["at"], 1798397600000_i64);
        for bad in [json!("3600"), Value::Null, json!("NaN")] {
            ticker["data"]["ask_price"] = bad;
            assert!(quote("XAUUSD", &ticker).is_none());
        }
    }
}

// Always query the literal CFD symbol. The general chart resolver can alias
// BTCUSD to spot BTC_USDT and an unknown equity to the default gold chart.
pub(crate) async fn series(
    state: &AppState,
    symbol: &str,
    tf: &str,
    before: Option<i64>,
    limit: usize,
    candles_only: bool,
) -> Response {
    use crate::market::{
        schedule::timeframe_ms,
        series_fetcher::{
            aggregate_bars, analyze_series, format_iso_ms, resample_source_tf, ForexSeriesData,
        },
    };
    let Some(item) = crate::demo::instrument(state, symbol).await else {
        return api_error(
            StatusCode::BAD_REQUEST,
            "BAD_SYMBOL",
            "Unknown TradFi instrument",
        );
    };
    let (base, mult) = resample_source_tf(tf).unwrap_or((tf, 1));
    let count = limit.clamp(10, 500).saturating_mul(mult).min(500);
    let end = before.map(|ts| {
        ts.saturating_sub(1)
            .clamp(0, chrono::Utc::now().timestamp_millis())
    });
    let start = end.map(|ts| ts - timeframe_ms(base) * count as i64);
    let Ok(mut bars) = state
        .gate_rest
        .fetch_tradfi_klines(symbol, symbol, base, start, end, count)
        .await
    else {
        return api_error(
            StatusCode::BAD_GATEWAY,
            "GATE_MARKET",
            "Gate TradFi candles unavailable",
        );
    };
    bars.sort_by_key(|b| b.timestamp);
    bars.dedup_by_key(|b| b.timestamp);
    if mult > 1 {
        bars = aggregate_bars(&bars, tf, Some(symbol));
    }
    if let Some(end) = end {
        bars.retain(|b| b.timestamp <= end);
    }
    let data = ForexSeriesData {
        symbol: symbol.into(),
        label: item.label,
        timeframe: tf.into(),
        source: "gate".into(),
        cached: false,
        decimals: item.decimals,
        from: format_iso_ms(bars.first().map_or(0, |b| b.timestamp)),
        to: format_iso_ms(bars.last().map_or(0, |b| b.timestamp)),
        analysis: analyze_series(&bars, item.decimals),
        bars,
    };
    Json(super::desk_series::build_series_response_with_options(
        data,
        candles_only,
    ))
    .into_response()
}
