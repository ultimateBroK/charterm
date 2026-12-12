use crate::http::guard::{unauthorized_response, verify_webhook_secret_req, OptionalPeerIp};
use crate::mt5::types::{Mt5AccountSummary, Mt5HistoryTrade, Mt5Position};
use crate::state::AppState;
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::Arc;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebhookAccountIn {
    pub login: Value,
    pub name: Option<String>,
    pub server: Option<String>,
    pub currency: Option<String>,
    pub leverage: Option<i64>,
    pub balance: f64,
    pub equity: f64,
    pub margin: Option<f64>,
    pub free_margin: Option<f64>,
    pub margin_level: Option<f64>,
    pub profit: Option<f64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Mt5WebhookBody {
    pub account: WebhookAccountIn,
    pub positions: Option<Vec<Value>>,
    pub history: Option<Vec<Value>>,
    pub terminal_time: Option<String>,
    pub server_offset_hours: Option<f64>,
}

fn parse_login(val: &Value) -> Option<i64> {
    if let Some(n) = val.as_i64() {
        Some(n)
    } else if let Some(s) = val.as_str() {
        s.trim().parse::<i64>().ok()
    } else {
        None
    }
}

fn opt_f64(v: &Value, key: &str, default: f64) -> f64 {
    v.get(key)
        .and_then(|x| x.as_f64().or_else(|| x.as_str().and_then(|s| s.parse().ok())))
        .filter(|x| x.is_finite())
        .unwrap_or(default)
}

fn parse_positions(raw: Option<Vec<Value>>) -> Vec<Mt5Position> {
    raw.unwrap_or_default()
        .into_iter()
        .filter_map(|v| {
            let ticket = v.get("ticket").and_then(|x| x.as_i64())?;
            let symbol = v.get("symbol").and_then(|x| x.as_str())?.to_string();
            let side = v
                .get("type")
                .and_then(|x| x.as_str())
                .unwrap_or("BUY")
                .to_ascii_uppercase();
            Some(Mt5Position {
                ticket,
                symbol,
                side: if side.contains("SELL") { "SELL".into() } else { "BUY".into() },
                volume: opt_f64(&v, "volume", 0.0),
                open_price: opt_f64(&v, "openPrice", 0.0),
                current_price: opt_f64(&v, "currentPrice", 0.0),
                sl: opt_f64(&v, "sl", 0.0),
                tp: opt_f64(&v, "tp", 0.0),
                profit: opt_f64(&v, "profit", 0.0),
                swap: opt_f64(&v, "swap", 0.0),
                commission: opt_f64(&v, "commission", 0.0),
                open_time: v
                    .get("openTime")
                    .and_then(|x| x.as_str())
                    .unwrap_or("")
                    .to_string(),
                comment: v.get("comment").and_then(|x| x.as_str()).map(str::to_string),
            })
        })
        .collect()
}

fn parse_history(raw: Option<Vec<Value>>) -> Vec<Mt5HistoryTrade> {
    raw.unwrap_or_default()
        .into_iter()
        .filter_map(|v| {
            let ticket = v.get("ticket").and_then(|x| x.as_i64())?;
            let symbol = v.get("symbol").and_then(|x| x.as_str())?.to_string();
            let side = v
                .get("type")
                .and_then(|x| x.as_str())
                .unwrap_or("BUY")
                .to_ascii_uppercase();
            Some(Mt5HistoryTrade {
                ticket,
                symbol,
                side: if side.contains("SELL") { "SELL".into() } else { "BUY".into() },
                volume: opt_f64(&v, "volume", 0.0),
                open_price: opt_f64(&v, "openPrice", 0.0),
                close_price: opt_f64(&v, "closePrice", 0.0),
                sl: v.get("sl").and_then(|x| x.as_f64()).filter(|x| x.is_finite()),
                tp: v.get("tp").and_then(|x| x.as_f64()).filter(|x| x.is_finite()),
                profit: opt_f64(&v, "profit", 0.0),
                swap: opt_f64(&v, "swap", 0.0),
                commission: opt_f64(&v, "commission", 0.0),
                open_time: v.get("openTime").and_then(|x| x.as_str()).map(str::to_string),
                close_time: v
                    .get("closeTime")
                    .and_then(|x| x.as_str())
                    .unwrap_or("")
                    .to_string(),
                comment: v.get("comment").and_then(|x| x.as_str()).map(str::to_string),
            })
        })
        .collect()
}

pub async fn post_mt5_webhook(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    body_res: Result<Json<Mt5WebhookBody>, axum::extract::rejection::JsonRejection>,
) -> Response {
    if !verify_webhook_secret_req(&headers, peer_ip) {
        return unauthorized_response(Some("Invalid webhook secret or unauthorized request."));
    }

    let Json(body) = match body_res {
        Ok(b) => b,
        Err(e) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({ "ok": false, "success": false, "error": format!("Invalid webhook payload: {e}") })),
            )
                .into_response()
        }
    };

    let Some(login) = parse_login(&body.account.login) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "ok": false, "success": false, "error": "Invalid account.login" })),
        )
            .into_response();
    };
    if !body.account.balance.is_finite() || !body.account.equity.is_finite() {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "ok": false, "success": false, "error": "Non-finite balance or equity" })),
        )
            .into_response();
    }

    let summary = Mt5AccountSummary {
        login,
        name: body.account.name,
        broker: "MetaTrader 5".to_string(),
        server: body.account.server.unwrap_or_default(),
        currency: body.account.currency.unwrap_or_else(|| "USD".to_string()),
        balance: body.account.balance,
        equity: body.account.equity,
        margin: body.account.margin.filter(|v| v.is_finite()).unwrap_or(0.0),
        free_margin: body.account.free_margin.filter(|v| v.is_finite()).unwrap_or(0.0),
        margin_level: body.account.margin_level.filter(|v| v.is_finite()).unwrap_or(0.0),
        floating_profit: body.account.profit.filter(|v| v.is_finite()).unwrap_or(0.0),
        leverage: body.account.leverage.unwrap_or(400),
        is_live: true,
        initial_balance: None,
        total_realized_profit: None,
        last_updated: String::new(),
    };

    let positions = parse_positions(body.positions);
    let history = parse_history(body.history);
    let offset = body.server_offset_hours.filter(|v| v.is_finite());

    let stats = state
        .mt5_worker
        .apply_webhook_payload(summary, positions, history, offset)
        .await;

    Json(json!({
        "ok": true,
        "success": true,
        "message": "MT5 Account sync successfully",
        "stats": stats,
    }))
    .into_response()
}
