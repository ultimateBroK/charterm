use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::propr::order_builder::{
    build_propr_order_batch, build_propr_position_tp_sl_batch, ProprConditionalLegInput,
};
use crate::propr::symbol_map::resolve_propr_asset;
use crate::propr::{
    fetch_propr_live_mark, fetch_propr_snapshot, get_propr_config_status, load_propr_credentials,
    propr_request, resolve_propr_environment, resolve_propr_urls, save_propr_credentials,
    ProprApiError, ProprCredentials,
};
use crate::state::AppState;
use axum::body::Bytes;
use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::Json;
use futures_util::stream;
use serde::Deserialize;
use serde_json::{json, Value};
use std::convert::Infallible;
use std::sync::Arc;
use std::time::Duration;
use tokio_stream::wrappers::BroadcastStream;
use tokio_stream::StreamExt;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprAccountQuery {
    pub account_id: Option<String>,
    pub force: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprConfigBody {
    pub api_key: String,
    pub builder_code: Option<String>,
    pub env: Option<String>,
    pub test_connection: Option<bool>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprMarginQuery {
    pub account_id: String,
    pub symbol: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprMarginPutBody {
    pub account_id: String,
    pub config_id: Option<String>,
    pub symbol: String,
    pub margin_mode: String,
    pub leverage: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprCreateOrdersBody {
    pub account_id: String,
    pub symbol: String,
    pub order_kind: String,
    pub side: String,
    pub quantity: f64,
    pub limit_price: Option<f64>,
    pub mark_price: Option<f64>,
    pub time_in_force: Option<String>,
    pub reduce_only: Option<bool>,
    pub close_position: Option<bool>,
    pub position_id: Option<String>,
    pub conditional_legs: Option<Vec<ProprConditionalLegInput>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprCancelQuery {
    pub account_id: String,
    pub order_id: Option<String>,
    pub all: Option<String>,
    pub symbol: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProprUpdateTpSlBody {
    pub account_id: String,
    pub symbol: String,
    pub position_id: String,
    pub position_side: String,
    pub quantity: f64,
    pub tp_price: Option<f64>,
    pub sl_price: Option<f64>,
    pub conditional_legs: Option<Vec<ProprConditionalLegInput>>,
    pub mark_price: Option<f64>,
}

fn map_propr_err(err: ProprApiError, default_code: &str, prefix: &str) -> Response {
    let status = if err.status >= 400 && err.status < 500 {
        StatusCode::from_u16(err.status).unwrap_or(StatusCode::BAD_REQUEST)
    } else {
        StatusCode::BAD_GATEWAY
    };
    let code = if err.is_unauthorized() {
        "PROPR_UNAUTHORIZED"
    } else {
        default_code
    };
    api_error(status, code, &format!("{prefix} ({}): {}", err.status, err.message))
}

pub async fn get_propr_account(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    Query(q): Query<ProprAccountQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Truy cập tài khoản Propr yêu cầu localhost hoặc LAN PIN."));
    }
    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return Json(json!({
            "configured": false,
            "fetchedAt": chrono::Utc::now().timestamp_millis(),
            "stale": false,
            "accounts": [],
            "selectedAccountId": null,
            "selectedAccount": null,
            "openPositions": [],
            "openOrders": [],
            "recentOrders": [],
            "trades": [],
            "marks": {},
            "error": null
        }))
        .into_response();
    };
    let force = matches!(q.force.as_deref(), Some("1") | Some("true"));
    match fetch_propr_snapshot(&state, &creds, q.account_id.as_deref().filter(|s| !s.trim().is_empty()), force).await {
        Ok(snap) => Json(snap).into_response(),
        Err(err) => {
            let status = if matches!(err.status, 401 | 403) {
                StatusCode::from_u16(err.status).unwrap_or(StatusCode::UNAUTHORIZED)
            } else {
                StatusCode::BAD_GATEWAY
            };
            let code = if err.is_unauthorized() { "PROPR_UNAUTHORIZED" } else { "PROPR_UPSTREAM" };
            api_error(status, code, &format!("Propr API error ({}): {}", err.status, err.message))
        }
    }
}

pub async fn get_propr_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Truy cập cấu hình Propr yêu cầu localhost hoặc LAN PIN."));
    }
    Json(get_propr_config_status(&state)).into_response()
}

pub async fn post_propr_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Lưu cấu hình Propr yêu cầu localhost hoặc LAN PIN."));
    }
    let Ok(body) = serde_json::from_slice::<ProprConfigBody>(&raw_body) else {
        return api_error(StatusCode::BAD_REQUEST, "INVALID_BODY", "Invalid JSON payload");
    };
    let api_key = body.api_key.trim().to_string();
    if api_key.len() < 12 {
        return api_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "API Key tối thiểu 12 ký tự (pk_live_... hoặc pk_beta_...).",
        );
    }
    let env = resolve_propr_environment(body.env.as_deref(), Some(&api_key));
    let (def_base, ws_url) = resolve_propr_urls(&env, state.propr_api_base_override.as_deref());
    let creds = ProprCredentials {
        api_key: api_key.clone(),
        builder_code: body.builder_code.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()),
        env,
        base_url: def_base,
        ws_url,
        updated_at: None,
    };

    let test_conn = body.test_connection.unwrap_or(true);
    let mut verified_user: Option<Value> = None;
    if test_conn {
        match propr_request(&state, "GET", "/users/me", &creds, None).await {
            Ok(me) => {
                verified_user = Some(json!({
                    "userId": me["userId"],
                    "username": me["profile"]["username"].as_str().or_else(|| me["profile"]["name"].as_str()),
                }));
            }
            Err(err) => {
                return api_error(
                    StatusCode::BAD_REQUEST,
                    "PROPR_AUTH_FAILED",
                    &format!("Propr từ chối xác thực (HTTP {}): {}", err.status, err.message),
                );
            }
        }
    }

    let st = Arc::clone(&state);
    let creds_save = creds.clone();
    match tokio::task::spawn_blocking(move || save_propr_credentials(&st, &creds_save)).await {
        Ok(Ok(status)) => {
            state.propr_ws.reset_connection();
            let mut val = serde_json::to_value(&status).unwrap_or_else(|_| json!({}));
            if let Some(obj) = val.as_object_mut() {
                obj.insert("verified".into(), json!(test_conn));
                obj.insert("user".into(), verified_user.unwrap_or(Value::Null));
            }
            Json(val).into_response()
        }
        Ok(Err(e)) => api_error(StatusCode::BAD_REQUEST, "SAVE_FAILED", &e),
        Err(e) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "TASK_ERR", &e.to_string()),
    }
}

pub async fn get_propr_margin_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    Query(q): Query<ProprMarginQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Truy cập margin config Propr yêu cầu localhost hoặc LAN PIN."));
    }
    if q.account_id.trim().is_empty() || q.symbol.trim().is_empty() {
        return api_error(StatusCode::BAD_REQUEST, "VALIDATION_ERROR", "accountId and symbol required");
    }
    let preset = resolve_propr_asset(&q.symbol);
    let mark_price = fetch_propr_live_mark(&state, &q.symbol).await;
    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return Json(json!({
            "configured": false,
            "asset": preset.asset,
            "config": null,
            "markPrice": mark_price,
            "tradingMeta": null
        }))
        .into_response();
    };
    let path = format!("/accounts/{}/margin-config?asset={}", q.account_id.trim(), preset.asset);
    match propr_request(&state, "GET", &path, &creds, None).await {
        Ok(cfg) => Json(json!({
            "configured": true,
            "asset": preset.asset,
            "config": cfg,
            "markPrice": mark_price,
            "tradingMeta": null
        }))
        .into_response(),
        Err(err) => Json(json!({
            "configured": true,
            "asset": preset.asset,
            "config": null,
            "markPrice": mark_price,
            "tradingMeta": null,
            "warning": err.message
        }))
        .into_response(),
    }
}

pub async fn put_propr_margin_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Cập nhật margin config Propr yêu cầu localhost hoặc LAN PIN."));
    }
    let Ok(body) = serde_json::from_slice::<ProprMarginPutBody>(&raw_body) else {
        return api_error(StatusCode::BAD_REQUEST, "INVALID_BODY", "Invalid JSON margin payload");
    };
    if body.account_id.trim().is_empty()
        || body.symbol.trim().is_empty()
        || !matches!(body.margin_mode.as_str(), "cross" | "isolated")
        || !(1..=100).contains(&body.leverage)
    {
        return api_error(StatusCode::BAD_REQUEST, "VALIDATION_ERROR", "Invalid marginMode/leverage");
    }
    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return api_error(StatusCode::BAD_REQUEST, "PROPR_NOT_CONFIGURED", "Propr API Key chưa được cấu hình.");
    };
    let preset = resolve_propr_asset(&body.symbol);
    let config_id = match body.config_id.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(id) => id.to_string(),
        None => {
            let get_path = format!("/accounts/{}/margin-config?asset={}", body.account_id.trim(), preset.asset);
            match propr_request(&state, "GET", &get_path, &creds, None).await {
                Ok(cur) => cur["configId"].as_str().unwrap_or("default").to_string(),
                Err(err) => return map_propr_err(err, "PROPR_MARGIN_UPDATE_FAILED", "Propr margin update failed"),
            }
        }
    };
    let put_path = format!("/accounts/{}/margin-config/{config_id}", body.account_id.trim());
    let payload = json!({
        "exchange": "hyperliquid",
        "asset": preset.asset,
        "marginMode": body.margin_mode,
        "leverage": body.leverage,
    });
    match propr_request(&state, "PUT", &put_path, &creds, Some(&payload)).await {
        Ok(updated) => {
            *state.propr_cache.lock() = None;
            Json(json!({ "config": updated })).into_response()
        }
        Err(err) => map_propr_err(err, "PROPR_MARGIN_UPDATE_FAILED", "Propr margin update failed"),
    }
}

pub async fn post_propr_orders(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Đặt lệnh Propr yêu cầu localhost hoặc LAN PIN."));
    }
    let Ok(body) = serde_json::from_slice::<ProprCreateOrdersBody>(&raw_body) else {
        return api_error(StatusCode::BAD_REQUEST, "INVALID_BODY", "Invalid JSON order payload");
    };
    if !matches!(body.order_kind.as_str(), "market" | "limit" | "chase")
        || !matches!(body.side.as_str(), "buy" | "sell")
        || body.quantity <= 0.0
    {
        return api_error(StatusCode::BAD_REQUEST, "VALIDATION_ERROR", "Invalid order parameters");
    }
    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return api_error(StatusCode::BAD_REQUEST, "PROPR_NOT_CONFIGURED", "Propr API Key chưa được cấu hình.");
    };

    let legs = body.conditional_legs.unwrap_or_default();
    let batch = match build_propr_order_batch(
        &body.account_id,
        &body.symbol,
        &body.order_kind,
        &body.side,
        body.quantity,
        body.limit_price,
        body.mark_price,
        body.time_in_force.as_deref(),
        body.reduce_only.unwrap_or(false),
        body.close_position.unwrap_or(false),
        body.position_id.as_deref(),
        &legs,
    ) {
        Ok(b) => b,
        Err(msg) => return api_error(StatusCode::BAD_REQUEST, "PROPR_ORDER_INVALID", &msg),
    };

    let payload = serde_json::to_value(&batch).unwrap_or_else(|_| json!({}));
    let path = format!("/accounts/{}/orders", body.account_id.trim());
    match propr_request(&state, "POST", &path, &creds, Some(&payload)).await {
        Ok(res) => {
            *state.propr_cache.lock() = None;
            Json(json!({
                "orders": res.get("data").cloned().unwrap_or_else(|| json!([])),
                "orderGroupId": batch.order_group_id
            }))
            .into_response()
        }
        Err(err) => map_propr_err(err, "PROPR_ORDER_REJECTED", "Propr order rejected"),
    }
}

pub async fn delete_propr_orders(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    Query(q): Query<ProprCancelQuery>,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Huỷ lệnh Propr yêu cầu localhost hoặc LAN PIN."));
    }
    let cancel_all = matches!(q.all.as_deref(), Some("1") | Some("true"));
    if q.account_id.trim().is_empty() || (!cancel_all && q.order_id.as_deref().map(str::trim).unwrap_or("").is_empty()) {
        return api_error(StatusCode::BAD_REQUEST, "VALIDATION_ERROR", "Cần orderId hoặc all=1 để hủy lệnh Propr.");
    }
    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return api_error(StatusCode::BAD_REQUEST, "PROPR_NOT_CONFIGURED", "Propr API Key chưa được cấu hình.");
    };

    if cancel_all {
        let base_q = q
            .symbol
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .map(|s| format!("?base={}", resolve_propr_asset(s).base))
            .unwrap_or_default();
        let path = format!("/accounts/{}/orders/cancel-all{base_q}", q.account_id.trim());
        match propr_request(&state, "POST", &path, &creds, None).await {
            Ok(res) => {
                *state.propr_cache.lock() = None;
                let orders = res.get("data").and_then(|v| v.as_array()).cloned().unwrap_or_default();
                let count = orders.len();
                Json(json!({ "orders": orders, "cancelledCount": count })).into_response()
            }
            Err(err) => map_propr_err(err, "PROPR_CANCEL_FAILED", "Propr cancel failed"),
        }
    } else {
        let oid = q.order_id.as_deref().unwrap_or("").trim();
        let path = format!("/accounts/{}/orders/{oid}/cancel", q.account_id.trim());
        match propr_request(&state, "POST", &path, &creds, None).await {
            Ok(order) => {
                *state.propr_cache.lock() = None;
                Json(json!({ "order": order })).into_response()
            }
            Err(err) => map_propr_err(err, "PROPR_CANCEL_FAILED", "Propr cancel failed"),
        }
    }
}

pub async fn put_propr_orders(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Cập nhật TP/SL Propr yêu cầu localhost hoặc LAN PIN."));
    }
    let Ok(body) = serde_json::from_slice::<ProprUpdateTpSlBody>(&raw_body) else {
        return api_error(StatusCode::BAD_REQUEST, "INVALID_BODY", "Invalid JSON TP/SL payload");
    };
    if body.account_id.trim().is_empty()
        || body.symbol.trim().is_empty()
        || body.position_id.trim().is_empty()
        || !matches!(body.position_side.as_str(), "long" | "short")
        || body.quantity <= 0.0
    {
        return api_error(StatusCode::BAD_REQUEST, "VALIDATION_ERROR", "Invalid TP/SL update fields");
    }
    let (creds_opt, _) = load_propr_credentials(&state);
    let Some(creds) = creds_opt else {
        return api_error(StatusCode::BAD_REQUEST, "PROPR_NOT_CONFIGURED", "Propr API Key chưa được cấu hình.");
    };

    let ref_px = body.mark_price.filter(|p| *p > 0.0).unwrap_or(0.0);
    let is_long = body.position_side == "long";
    if ref_px > 0.0 {
        if let Some(ref legs) = body.conditional_legs {
            for leg in legs {
                if leg.kind == "tp" {
                    let ok = if is_long { leg.trigger_price > ref_px } else { leg.trigger_price < ref_px };
                    if !ok {
                        return api_error(StatusCode::BAD_REQUEST, "PROPR_INVALID_TP", "Take Profit violates mark price direction");
                    }
                } else {
                    let ok = if is_long { leg.trigger_price < ref_px } else { leg.trigger_price > ref_px };
                    if !ok {
                        return api_error(StatusCode::BAD_REQUEST, "PROPR_INVALID_SL", "Stop Loss violates mark price direction");
                    }
                }
            }
        } else {
            if let Some(tp) = body.tp_price {
                let ok = if is_long { tp > ref_px } else { tp < ref_px };
                if !ok {
                    return api_error(StatusCode::BAD_REQUEST, "PROPR_INVALID_TP", "Take Profit violates mark price direction");
                }
            }
            if let Some(sl) = body.sl_price {
                let ok = if is_long { sl < ref_px } else { sl > ref_px };
                if !ok {
                    return api_error(StatusCode::BAD_REQUEST, "PROPR_INVALID_SL", "Stop Loss violates mark price direction");
                }
            }
        }
    }

    let preset = resolve_propr_asset(&body.symbol);
    let list_path = format!("/accounts/{}/orders?limit=100", body.account_id.trim());
    let existing = match propr_request(&state, "GET", &list_path, &creds, None).await {
        Ok(v) => v["data"].as_array().cloned().unwrap_or_default(),
        Err(err) => return map_propr_err(err, "PROPR_TPSL_REJECTED", "Propr TP/SL update rejected"),
    };

    let mut cancelled_ids = Vec::new();
    for ord in existing {
        let st = ord["status"].as_str().unwrap_or("").to_ascii_lowercase();
        if !matches!(st.as_str(), "open" | "pending" | "partially_filled") {
            continue;
        }
        if ord["reduceOnly"].as_bool() != Some(true) {
            continue;
        }
        let pid_match = match ord["positionId"].as_str() {
            Some(pid) if !pid.is_empty() => pid == body.position_id,
            _ => ord["asset"].as_str().unwrap_or("").eq_ignore_ascii_case(&preset.asset),
        };
        if !pid_match {
            continue;
        }
        let ot = ord["type"].as_str().unwrap_or("").to_ascii_lowercase();
        let is_tp = matches!(ot.as_str(), "take_profit_market" | "take_profit_limit");
        let is_sl = matches!(ot.as_str(), "stop_market" | "stop_limit");
        let should_cancel = if body.conditional_legs.is_some() {
            is_tp || is_sl
        } else {
            (is_tp && body.tp_price.is_some()) || (is_sl && body.sl_price.is_some())
        };
        if !should_cancel {
            continue;
        }
        if let Some(oid) = ord["orderId"].as_str() {
            let cpath = format!("/accounts/{}/orders/{oid}/cancel", body.account_id.trim());
            match propr_request(&state, "POST", &cpath, &creds, None).await {
                Ok(_) => cancelled_ids.push(oid.to_string()),
                Err(e) if e.status == 400 && e.message.contains("order_status_invalid") => {}
                Err(e) => return map_propr_err(e, "PROPR_TPSL_REJECTED", "Propr TP/SL update rejected"),
            }
        }
    }

    let batch = match build_propr_position_tp_sl_batch(
        &body.account_id,
        &body.symbol,
        &body.position_side,
        body.quantity,
        body.tp_price,
        body.sl_price,
        body.conditional_legs.as_deref(),
    ) {
        Ok(b) => b,
        Err(msg) => return api_error(StatusCode::BAD_REQUEST, "PROPR_TPSL_INVALID", &msg),
    };

    let created = if !batch.orders.is_empty() {
        let ppath = format!("/accounts/{}/orders", body.account_id.trim());
        let pval = serde_json::to_value(&batch).unwrap_or_else(|_| json!({}));
        match propr_request(&state, "POST", &ppath, &creds, Some(&pval)).await {
            Ok(r) => r.get("data").cloned().unwrap_or_else(|| json!([])),
            Err(e) => return map_propr_err(e, "PROPR_TPSL_REJECTED", "Propr TP/SL update rejected"),
        }
    } else {
        json!([])
    };

    *state.propr_cache.lock() = None;
    Json(json!({
        "cancelledOrderIds": cancelled_ids,
        "orders": created
    }))
    .into_response()
}

pub async fn get_propr_stream(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
) -> Response {
    if !verify_lan_access_req(&headers, peer.0).authorized {
        return forbidden_response(Some("Propr live stream yêu cầu localhost hoặc LAN PIN."));
    }
    let (creds_opt, _) = load_propr_credentials(&state);
    if creds_opt.is_none() {
        return api_error(StatusCode::BAD_REQUEST, "PROPR_NOT_CONFIGURED", "Propr API Key chưa được cấu hình.");
    }

    let (init_status, rx) = state.propr_ws.subscribe();
    let initial = stream::once(async move {
        Ok::<Event, Infallible>(Event::default().data(init_status.to_string()))
    });
    let updates = BroadcastStream::new(rx).filter_map(|msg| match msg {
        Ok(evt) => Some(Ok::<Event, Infallible>(Event::default().data(evt.to_string()))),
        Err(_) => None,
    });
    let sse = Sse::new(initial.chain(updates))
        .keep_alive(KeepAlive::new().interval(Duration::from_secs(15)).text("heartbeat"));

    let mut resp = sse.into_response();
    let h = resp.headers_mut();
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache, no-transform"));
    h.insert("x-accel-buffering", HeaderValue::from_static("no"));
    resp
}
