use crate::exness::client::{ExnessApiError, ExnessClient};
use crate::exness::symbol_map::exness_symbol_for;
use reqwest::Method;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExnessAccountInfo {
    pub account_id: String,
    pub stream_id: String,
    pub account_type: String,
    pub account_name: String,
    pub is_demo: bool,
    pub currency: String,
    pub leverage: String,
    pub margin_call_level: String,
    pub stopout_level: String,
    pub trade_mode: String,
    pub account_status: String,
    pub execution_mode: String,
}

impl ExnessAccountInfo {
    pub fn from_api_json(v: &Value) -> Self {
        let s = &v["settings"];
        Self {
            account_id: val_str(&v["account_id"]),
            stream_id: val_str(&v["stream_id"]),
            account_type: val_str(&v["account_type"]),
            account_name: val_str(&v["account_name"]),
            is_demo: v["is_demo"].as_bool().unwrap_or(false),
            currency: val_str(&s["currency"]),
            leverage: val_str(&s["leverage"]),
            margin_call_level: val_str(&s["margin_call_level"]),
            stopout_level: val_str(&s["stopout_level"]),
            trade_mode: val_str(&s["trade_mode"]),
            account_status: val_str(&s["account_status"]),
            execution_mode: val_str(&s["execution_mode"]),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExnessAccountState {
    pub balance: String,
    pub equity: String,
    pub used_margin: String,
    pub leverage: String,
    pub updated_at_ms: i64,
}

impl ExnessAccountState {
    pub fn from_api_json(v: &Value, now_ms: i64) -> Self {
        Self {
            balance: val_str(&v["balance"]),
            equity: val_str(&v["equity"]),
            used_margin: val_str(&v["used_margin"]),
            leverage: val_str(&v["leverage"]),
            updated_at_ms: now_ms,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExnessOrder {
    pub order_id: String,
    pub instrument: String,
    pub side: String,
    pub order_type: String,
    pub status: String,
    pub volume: String,
    pub price: Option<String>,
    pub stop_loss_price: Option<String>,
    pub take_profit_price: Option<String>,
    pub position_id: Option<String>,
    pub open_time: Option<String>,
    pub close_time: Option<String>,
    pub raw: Value,
}

impl ExnessOrder {
    pub fn from_api_json(v: &Value) -> Self {
        let inner = if v["order"].is_object() { &v["order"] } else { v };
        Self {
            order_id: first_str(inner, &["order_id", "id"]),
            instrument: val_str(&inner["instrument"]),
            side: first_str(inner, &["side", "direction"]),
            order_type: first_str(inner, &["order_type", "type"]),
            status: first_str(inner, &["state", "status"]),
            volume: val_str(&inner["volume"]),
            price: opt_str(&inner["price"]),
            stop_loss_price: opt_str(&inner["stop_loss_price"]),
            take_profit_price: opt_str(&inner["take_profit_price"]),
            position_id: opt_str(&inner["position_id"]),
            open_time: opt_str(&inner["open_time"])
                .or_else(|| opt_str(&inner["create_time"]))
                .or_else(|| opt_str(&inner["created_at"])),
            close_time: opt_str(&inner["close_time"])
                .or_else(|| opt_str(&inner["update_time"]))
                .or_else(|| opt_str(&inner["updated_at"]))
                .or_else(|| opt_str(&v["event_time"])),
            raw: v.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExnessPosition {
    pub position_id: String,
    pub instrument: String,
    pub side: String,
    pub volume: String,
    pub open_price: String,
    pub stop_loss_price: Option<String>,
    pub take_profit_price: Option<String>,
    pub swap: Option<String>,
    pub commission: Option<String>,
    pub profit: Option<String>,
    pub open_time: Option<String>,
    pub raw: Value,
}

impl ExnessPosition {
    pub fn from_api_json(v: &Value) -> Self {
        Self {
            position_id: first_str(v, &["position_id", "id"]),
            instrument: val_str(&v["instrument"]),
            side: first_str(v, &["side", "direction"]),
            volume: val_str(&v["volume"]),
            open_price: first_str(v, &["open_price", "price"]),
            stop_loss_price: opt_str(&v["stop_loss_price"]),
            take_profit_price: opt_str(&v["take_profit_price"]),
            swap: opt_str(&v["swap"]),
            commission: opt_str(&v["commission"]),
            profit: opt_str(&v["profit"]),
            open_time: opt_str(&v["open_time"])
                .or_else(|| opt_str(&v["create_time"]))
                .or_else(|| opt_str(&v["created_at"])),
            raw: v.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExnessDeal {
    pub deal_id: String,
    pub order_id: Option<String>,
    pub position_id: Option<String>,
    pub instrument: Option<String>,
    pub side: Option<String>,
    pub deal_type: String,
    pub volume: Option<String>,
    pub price: Option<String>,
    pub profit: Option<String>,
    pub commission: Option<String>,
    pub swap: Option<String>,
    pub time: Option<String>,
    pub raw: Value,
}

impl ExnessDeal {
    pub fn from_api_json(v: &Value) -> Self {
        let inner = if v["deal"].is_object() { &v["deal"] } else { v };
        let profit = if inner["profit"].is_object() {
            opt_str(&inner["profit"]["amount"])
        } else {
            opt_str(&inner["profit"])
        };
        Self {
            deal_id: first_str(inner, &["deal_id", "id"]),
            order_id: opt_str(&inner["order_id"]),
            position_id: opt_str(&inner["position_id"]),
            instrument: opt_str(&inner["instrument"]),
            side: {
                let s = first_str(inner, &["side", "direction"]);
                if s.is_empty() { None } else { Some(s) }
            },
            deal_type: first_str(inner, &["type", "deal_type"]),
            volume: opt_str(&inner["volume"]),
            price: opt_str(&inner["price"]),
            profit,
            commission: opt_str(&inner["commission"]),
            swap: opt_str(&inner["swap"]),
            time: opt_str(&inner["time"])
                .or_else(|| opt_str(&inner["create_time"]))
                .or_else(|| opt_str(&inner["created_at"]))
                .or_else(|| opt_str(&v["event_time"])),
            raw: v.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExnessSnapshot {
    pub account_state: ExnessAccountState,
    pub orders: Vec<ExnessOrder>,
    pub positions: Vec<ExnessPosition>,
}

impl ExnessSnapshot {
    pub fn from_api_json(v: &Value, now_ms: i64) -> Self {
        let account_state = ExnessAccountState::from_api_json(&v["account_state"], now_ms);
        let orders = v["orders"]
            .as_array()
            .map(|a| a.iter().map(ExnessOrder::from_api_json).collect())
            .unwrap_or_default();
        let positions = v["positions"]
            .as_array()
            .map(|a| a.iter().map(ExnessPosition::from_api_json).collect())
            .unwrap_or_default();
        Self {
            account_state,
            orders,
            positions,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessTradeAck {
    pub operation_id: String,
    pub client_request_id: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessOperationStatus {
    pub operation_id: String,
    pub client_request_id: Option<String>,
    pub status: String,
    pub error_code: Option<i64>,
    pub error_message: Option<String>,
    pub updated_at_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessHistoryPage<T> {
    pub items: Vec<T>,
    pub next_cursor: Option<String>,
}

pub fn format_decimal_with_digits(val: f64, digits: u32) -> String {
    let prec = digits as usize;
    format!("{val:.prec$}")
}

pub fn format_volume_with_step(volume: f64, step: &str, min_vol: &str, max_vol: &str) -> Result<String, String> {
    if !volume.is_finite() || volume <= 0.0 {
        return Err("Volume must be a positive number".to_string());
    }
    let min_v = min_vol.parse::<f64>().unwrap_or(0.01);
    let max_v = max_vol.parse::<f64>().unwrap_or(200.0);
    let step_v = step.parse::<f64>().unwrap_or(0.01).max(1e-8);
    let snapped = (volume / step_v).round() * step_v;
    if snapped + 1e-9 < min_v || snapped - 1e-9 > max_v {
        return Err(format!("Volume {snapped} outside [{min_v}, {max_v}]"));
    }
    let digits = crate::exness::market::decimal_places(step);
    Ok(format_decimal_with_digits(snapped, digits))
}

/// Generates an Exness-compliant idempotency key (5..128 chars from [A-Za-z0-9._-~]).
pub fn build_order_idempotency_key(raw: Option<&str>) -> String {
    if let Some(candidate) = raw.map(str::trim).filter(|s| s.len() >= 5 && s.len() <= 128) {
        let valid = candidate
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-' | '~'));
        if valid {
            return candidate.to_string();
        }
    }
    let ulid = crate::propr::order_builder::generate_ulid(chrono::Utc::now().timestamp_millis());
    format!("exn-{ulid}")
}

pub async fn fetch_account_info(client: &ExnessClient) -> Result<ExnessAccountInfo, ExnessApiError> {
    let path = format!("/v1/configuration/accounts/{}/account", client.account_id());
    let (_, json) = client.signed_get_json("getAccountInfo", &path).await?;
    Ok(ExnessAccountInfo::from_api_json(&json))
}

pub async fn fetch_snapshot(client: &ExnessClient) -> Result<ExnessSnapshot, ExnessApiError> {
    let path = format!("/v1/trading/accounts/{}/snapshot", client.account_id());
    let (_, json) = client.signed_get_json("getTradingStateSnapshot", &path).await?;
    Ok(ExnessSnapshot::from_api_json(&json, chrono::Utc::now().timestamp_millis()))
}

pub async fn fetch_orders_history(
    client: &ExnessClient,
    from_iso: Option<&str>,
    to_iso: Option<&str>,
    limit: Option<usize>,
    cursor: Option<&str>,
) -> Result<ExnessHistoryPage<ExnessOrder>, ExnessApiError> {
    let query = build_history_query(from_iso, to_iso, limit, cursor);
    let path = format!("/v1/history/accounts/{}/orders{query}", client.account_id());
    let (_, json) = client.signed_get_json("getOrdersHistory", &path).await?;
    let items = json["orders"]
        .as_array()
        .or_else(|| json["items"].as_array())
        .map(|a| a.iter().map(ExnessOrder::from_api_json).collect())
        .unwrap_or_default();
    Ok(ExnessHistoryPage {
        items,
        next_cursor: opt_str(&json["next_cursor"]),
    })
}

pub async fn fetch_deals_history(
    client: &ExnessClient,
    from_iso: Option<&str>,
    to_iso: Option<&str>,
    limit: Option<usize>,
    cursor: Option<&str>,
) -> Result<ExnessHistoryPage<ExnessDeal>, ExnessApiError> {
    let query = build_history_query(from_iso, to_iso, limit, cursor);
    let path = format!("/v1/history/accounts/{}/deals{query}", client.account_id());
    let (_, json) = client.signed_get_json("getDealsHistory", &path).await?;
    let items = json["deals"]
        .as_array()
        .or_else(|| json["items"].as_array())
        .map(|a| a.iter().map(ExnessDeal::from_api_json).collect())
        .unwrap_or_default();
    Ok(ExnessHistoryPage {
        items,
        next_cursor: opt_str(&json["next_cursor"]),
    })
}

pub async fn fetch_operation_status(
    client: &ExnessClient,
    operation_id: &str,
) -> Result<ExnessOperationStatus, ExnessApiError> {
    let path = format!(
        "/v1/trading/accounts/{}/operations/{}",
        client.account_id(),
        operation_id.trim()
    );
    let (_, json) = client.signed_get_json("getOperationStatus", &path).await?;
    Ok(ExnessOperationStatus {
        operation_id: first_str(&json, &["operation_id"]).if_empty(operation_id),
        client_request_id: opt_str(&json["client_request_id"]),
        status: val_str(&json["status"]),
        error_code: json["error_code"].as_i64(),
        error_message: opt_str(&json["error_message"]),
        updated_at_ms: chrono::Utc::now().timestamp_millis(),
    })
}

pub async fn open_position(
    client: &ExnessClient,
    symbol: &str,
    side: &str,
    volume: String,
    stop_loss_price: Option<String>,
    take_profit_price: Option<String>,
    idempotency_key: &str,
) -> Result<ExnessTradeAck, ExnessApiError> {
    let inst = exness_symbol_for(symbol);
    let mut body = json!({
        "instrument": inst,
        "side": side.to_ascii_lowercase(),
        "volume": volume,
    });
    if let Some(sl) = stop_loss_price {
        body["stop_loss_price"] = Value::String(sl);
    }
    if let Some(tp) = take_profit_price {
        body["take_profit_price"] = Value::String(tp);
    }
    let path = format!("/v1/trading/accounts/{}/positions", client.account_id());
    let (_, json) = client
        .signed_mutate_json("openPosition", Method::POST, &path, Some(&body), idempotency_key)
        .await?;
    Ok(parse_ack(&json, idempotency_key))
}

pub async fn close_position(
    client: &ExnessClient,
    position_id: &str,
    volume: Option<String>,
    idempotency_key: &str,
) -> Result<ExnessTradeAck, ExnessApiError> {
    let path = format!(
        "/v1/trading/accounts/{}/positions/{}",
        client.account_id(),
        position_id.trim()
    );
    let body = volume.map(|v| json!({ "volume": v }));
    let (_, json) = client
        .signed_mutate_json(
            "closePosition",
            Method::DELETE,
            &path,
            body.as_ref(),
            idempotency_key,
        )
        .await?;
    Ok(parse_ack(&json, idempotency_key))
}

pub async fn place_pending_order(
    client: &ExnessClient,
    symbol: &str,
    side: &str,
    order_type: &str,
    volume: String,
    price: String,
    stop_loss_price: Option<String>,
    take_profit_price: Option<String>,
    idempotency_key: &str,
) -> Result<ExnessTradeAck, ExnessApiError> {
    let inst = exness_symbol_for(symbol);
    let mut body = json!({
        "instrument": inst,
        "side": side.to_ascii_lowercase(),
        "type": order_type.to_ascii_lowercase(),
        "volume": volume,
        "price": price,
    });
    if let Some(sl) = stop_loss_price {
        body["stop_loss_price"] = Value::String(sl);
    }
    if let Some(tp) = take_profit_price {
        body["take_profit_price"] = Value::String(tp);
    }
    let path = format!("/v1/trading/accounts/{}/orders", client.account_id());
    let (_, json) = client
        .signed_mutate_json("placePendingOrder", Method::POST, &path, Some(&body), idempotency_key)
        .await?;
    Ok(parse_ack(&json, idempotency_key))
}

pub async fn modify_order(
    client: &ExnessClient,
    order_id: &str,
    price: Option<String>,
    stop_loss_price: Option<String>,
    take_profit_price: Option<String>,
    idempotency_key: &str,
) -> Result<ExnessTradeAck, ExnessApiError> {
    let mut map = serde_json::Map::new();
    if let Some(p) = price {
        map.insert("price".to_string(), Value::String(p));
    }
    if let Some(sl) = stop_loss_price {
        map.insert("stop_loss_price".to_string(), Value::String(sl));
    }
    if let Some(tp) = take_profit_price {
        map.insert("take_profit_price".to_string(), Value::String(tp));
    }
    if map.is_empty() {
        return Err(ExnessApiError::local("No order fields provided to modify"));
    }
    let path = format!(
        "/v1/trading/accounts/{}/orders/{}",
        client.account_id(),
        order_id.trim()
    );
    let body = Value::Object(map);
    let (_, json) = client
        .signed_mutate_json("modifyOrder", Method::PATCH, &path, Some(&body), idempotency_key)
        .await?;
    Ok(parse_ack(&json, idempotency_key))
}

pub async fn cancel_order(
    client: &ExnessClient,
    order_id: &str,
    idempotency_key: &str,
) -> Result<ExnessTradeAck, ExnessApiError> {
    let path = format!(
        "/v1/trading/accounts/{}/orders/{}",
        client.account_id(),
        order_id.trim()
    );
    let (_, json) = client
        .signed_mutate_json("cancelPendingOrder", Method::DELETE, &path, None, idempotency_key)
        .await?;
    Ok(parse_ack(&json, idempotency_key))
}

fn build_history_query(
    from_iso: Option<&str>,
    to_iso: Option<&str>,
    limit: Option<usize>,
    cursor: Option<&str>,
) -> String {
    let mut parts = Vec::new();
    if let Some(c) = cursor.filter(|s| !s.trim().is_empty()) {
        // Exness forbids combining cursor with filters other than limit.
        parts.push(format!("cursor={}", pct_encode_query(c)));
        if let Some(l) = limit {
            parts.push(format!("limit={}", l.clamp(1, 500)));
        }
    } else {
        if let Some(f) = from_iso.filter(|s| !s.trim().is_empty()) {
            parts.push(format!("from={}", pct_encode_query(f)));
        }
        if let Some(t) = to_iso.filter(|s| !s.trim().is_empty()) {
            parts.push(format!("to={}", pct_encode_query(t)));
        }
        if let Some(l) = limit {
            parts.push(format!("limit={}", l.clamp(1, 500)));
        }
    }
    if parts.is_empty() {
        String::new()
    } else {
        format!("?{}", parts.join("&"))
    }
}

fn pct_encode_query(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

fn parse_ack(json: &Value, idempotency_key: &str) -> ExnessTradeAck {
    ExnessTradeAck {
        operation_id: first_str(json, &["operation_id"]),
        client_request_id: first_str(json, &["client_request_id"]).if_empty(idempotency_key),
        status: first_str(json, &["status"]).if_empty("accepted"),
    }
}

fn val_str(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        Value::Number(n) => n.to_string(),
        Value::Bool(b) => b.to_string(),
        _ => String::new(),
    }
}

fn opt_str(v: &Value) -> Option<String> {
    let s = val_str(v);
    if s.is_empty() { None } else { Some(s) }
}

fn first_str(v: &Value, keys: &[&str]) -> String {
    for k in keys {
        let s = val_str(&v[*k]);
        if !s.is_empty() {
            return s;
        }
    }
    String::new()
}

trait StringExt {
    fn if_empty(self, fallback: &str) -> String;
}

impl StringExt for String {
    fn if_empty(self, fallback: &str) -> String {
        if self.is_empty() { fallback.to_string() } else { self }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_volume_and_idempotency_keys() {
        assert_eq!(format_volume_with_step(0.123, "0.01", "0.01", "200").unwrap(), "0.12");
        assert!(format_volume_with_step(0.001, "0.01", "0.01", "200").is_err());
        assert_eq!(format_decimal_with_digits(3550.5, 3), "3550.500");
        assert_eq!(build_order_idempotency_key(Some("order-001")), "order-001");
        let auto = build_order_idempotency_key(Some("ab"));
        assert!(auto.starts_with("exn-") && auto.len() >= 10);
    }

    #[test]
    fn parses_nested_exness_deal_payload() {
        let deal = ExnessDeal::from_api_json(&json!({
            "deal": {
                "deal_id": "68408624",
                "type": "balance",
                "profit": { "amount": "100000", "currency": "USD" },
                "create_time": "2027-01-01T11:30:53.036131+00:00"
            },
            "event_time": "2027-01-01T11:30:53.036131+00:00"
        }));
        assert_eq!(deal.deal_id, "68408624");
        assert_eq!(deal.deal_type, "balance");
        assert_eq!(deal.profit.as_deref(), Some("100000"));
        assert_eq!(deal.time.as_deref(), Some("2027-01-01T11:30:53.036131+00:00"));
    }

    #[test]
    fn parses_nested_exness_order_and_open_deal_direction() {
        let ord = ExnessOrder::from_api_json(&json!({
            "event_time": "2027-01-01T14:12:05.518123+00:00",
            "order": {
                "order_id": "67947722",
                "instrument": "BTCUSD",
                "direction": "buy",
                "order_type": "market",
                "state": "filled",
                "volume": "10",
                "price": "49378.42",
                "position_id": "33327240",
                "create_time": "2027-01-01T14:12:05.515818+00:00",
                "update_time": "2027-01-01T14:12:05.518123+00:00"
            }
        }));
        assert_eq!(ord.order_id, "67947722");
        assert_eq!(ord.instrument, "BTCUSD");
        assert_eq!(ord.side, "buy");
        assert_eq!(ord.order_type, "market");
        assert_eq!(ord.status, "filled");
        assert_eq!(ord.volume, "10");
        assert_eq!(ord.price.as_deref(), Some("49378.42"));
        assert_eq!(ord.position_id.as_deref(), Some("33327240"));
        assert_eq!(ord.open_time.as_deref(), Some("2027-01-01T14:12:05.515818+00:00"));
        assert_eq!(ord.close_time.as_deref(), Some("2027-01-01T14:12:05.518123+00:00"));

        let deal = ExnessDeal::from_api_json(&json!({
            "deal": {
                "deal_id": "68466935",
                "direction": "buy",
                "instrument": "BTCUSD",
                "type": "open",
                "volume": "10",
                "price": "49376.78",
                "profit": { "amount": "0" }
            }
        }));
        assert_eq!(deal.side.as_deref(), Some("buy"));
    }
}
